import { supabase } from './supabase';
import { generateDisplayName } from './displayName';
import { getStoredItem, setStoredItem, removeStoredItem } from './storage';
import type { Tables } from '@/types/database';

export type UserProfile = Tables<'profiles'>;
export type UserSettings = Tables<'user_settings'>;

const RECOVERY_CODE_KEY = 'nana_v2_recovery_code';
const NAME_NOTICE_KEY = 'nana_v2_name_notice_dismissed';

export async function getLocalRecoveryCode(): Promise<string | null> {
  return getStoredItem(RECOVERY_CODE_KEY);
}

export async function isNameNoticeDismissed(): Promise<boolean> {
  return (await getStoredItem(NAME_NOTICE_KEY)) === '1';
}

export async function dismissNameNotice(): Promise<void> {
  await setStoredItem(NAME_NOTICE_KEY, '1');
}

export async function fetchProfileAndSettings(
  userId: string,
): Promise<{ profile: UserProfile | null; settings: UserSettings | null }> {
  const [profileRes, settingsRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  if (profileRes.error) throw profileRes.error;
  if (settingsRes.error) throw settingsRes.error;

  return {
    profile: profileRes.data,
    settings: settingsRes.data,
  };
}

/**
 * Registers or rotates a high-entropy salted recovery code via the
 * `account-recovery` Edge Function and saves it securely on-device.
 */
export async function issueRecoveryCode(action: 'register' | 'rotate' = 'register'): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke('account-recovery', {
    body: { action },
  });

  if (error || !data?.code) {
    console.warn('Could not issue recovery code:', error?.message ?? data?.error);
    return null;
  }

  await setStoredItem(RECOVERY_CODE_KEY, data.code as string);
  return data.code as string;
}

async function createProfileForUser(userId: string): Promise<{
  profile: UserProfile;
  settings: UserSettings;
}> {
  const displayName = generateDisplayName();

  const { data: profile, error: insertErr } = await supabase
    .from('profiles')
    .insert({ id: userId, display_name: displayName })
    .select()
    .single();

  if (insertErr || !profile) {
    throw insertErr ?? new Error('Could not create profile.');
  }

  // Trigger creates user_settings automatically; fetch it cleanly
  const { data: settings, error: settingsErr } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (settingsErr || !settings) {
    throw settingsErr ?? new Error('Could not load user settings.');
  }

  // Issue strong server-salted recovery code in background (non-blocking if offline)
  await issueRecoveryCode('register');

  return { profile, settings };
}

/**
 * Silent anonymous sign-in. Zero signup friction: first launch auto-creates
 * an anonymous auth account with a generated display name.
 */
export async function signInSilently(): Promise<{
  profile: UserProfile;
  settings: UserSettings;
  isNew: boolean;
}> {
  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr) throw sessionErr;

  let userId: string;
  let isNew = false;

  if (sessionData?.session?.user) {
    userId = sessionData.session.user.id;
  } else {
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.user) {
      throw new Error(
        error?.message?.includes('Anonymous')
          ? 'Anonymous sign-ins must be enabled in Supabase Authentication settings.'
          : (error?.message ?? 'Unable to start anonymous session.'),
      );
    }
    userId = data.user.id;
    isNew = true;
  }

  const existing = await fetchProfileAndSettings(userId);
  if (existing.profile && existing.settings) {
    // Ensure a local recovery code exists if previously missed
    const existingCode = await getLocalRecoveryCode();
    if (!existingCode) {
      issueRecoveryCode('register').catch(() => {});
    }
    return {
      profile: existing.profile,
      settings: existing.settings,
      isNew,
    };
  }

  const created = await createProfileForUser(userId);
  return { ...created, isNew: true };
}

/**
 * Real account recovery: verifies the salted recovery code server-side,
 * receives a one-time magiclink token_hash, and establishes a genuine
 * Supabase Auth session with the original auth.uid().
 */
export async function recoverAccount(plainCode: string): Promise<{
  profile: UserProfile;
  settings: UserSettings;
}> {
  const normalized = plainCode.toUpperCase().trim().replace(/\s+/g, '');

  const { data, error } = await supabase.functions.invoke('account-recovery', {
    body: { action: 'recover', code: normalized },
  });

  if (error || !data?.token_hash) {
    const msg =
      (data as { error?: string } | null)?.error ??
      error?.message ??
      'Recovery code not found. Double-check and try again.';
    throw new Error(msg);
  }

  const { data: otpData, error: otpErr } = await supabase.auth.verifyOtp({
    token_hash: data.token_hash as string,
    type: 'magiclink',
  });

  if (otpErr || !otpData.user) {
    throw new Error(otpErr?.message ?? 'Could not restore session.');
  }

  await setStoredItem(RECOVERY_CODE_KEY, normalized);

  const fetched = await fetchProfileAndSettings(otpData.user.id);
  if (!fetched.profile || !fetched.settings) {
    throw new Error('Recovered account profile was not found.');
  }

  return { profile: fetched.profile, settings: fetched.settings };
}

export async function signOutAccount(): Promise<void> {
  await supabase.auth.signOut();
  await removeStoredItem(RECOVERY_CODE_KEY);
}

export async function deleteAccountPermanently(): Promise<void> {
  const { data, error } = await supabase.functions.invoke('account-recovery', {
    body: { action: 'delete_account' },
  });

  if (error || data?.error) {
    throw new Error(data?.error ?? error?.message ?? 'Failed to delete account.');
  }

  await supabase.auth.signOut();
  await removeStoredItem(RECOVERY_CODE_KEY);
  await removeStoredItem(NAME_NOTICE_KEY);
}
