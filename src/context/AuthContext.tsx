import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import {
  signInSilently,
  recoverAccount,
  signOutAccount,
  deleteAccountPermanently,
  fetchProfileAndSettings,
  isNameNoticeDismissed,
  dismissNameNotice as persistDismissNameNotice,
  type UserProfile,
  type UserSettings,
} from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export type AuthState =
  | { status: 'loading' }
  | { status: 'authenticated'; profile: UserProfile; settings: UserSettings; isNew: boolean }
  | { status: 'unauthenticated' }
  | { status: 'error'; error: Error };

type AuthContextValue = {
  state: AuthState;
  showNameNotice: boolean;
  dismissNameNotice: () => Promise<void>;
  retryInit: () => Promise<void>;
  startFreshAnonymous: () => Promise<void>;
  recover: (code: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  /** Refreshes profile & settings IN PLACE — never resets status to 'loading'. */
  refreshProfile: () => Promise<void>;
  updateSettings: (patch: Partial<Pick<UserSettings, 'sensitive_enabled' | 'default_allow_dms'>>) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const [showNameNotice, setShowNameNotice] = useState(false);

  const initialize = useCallback(async () => {
    try {
      setState({ status: 'loading' });
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Connection timed out. Please check your internet and retry.')), 12000),
      );

      const result = await Promise.race([signInSilently(), timeoutPromise]);
      const dismissed = await isNameNoticeDismissed();
      setShowNameNotice(!dismissed);
      setState({
        status: 'authenticated',
        profile: result.profile,
        settings: result.settings,
        isNew: result.isNew,
      });
    } catch (err) {
      setState({ status: 'error', error: err as Error });
    }
  }, []);

  useEffect(() => {
    initialize();
  }, [initialize]);

  const dismissNameNotice = useCallback(async () => {
    setShowNameNotice(false);
    await persistDismissNameNotice();
  }, []);

  const recover = useCallback(async (code: string) => {
    const result = await recoverAccount(code);
    setShowNameNotice(false);
    setState({
      status: 'authenticated',
      profile: result.profile,
      settings: result.settings,
      isNew: false,
    });
  }, []);

  const logout = useCallback(async () => {
    await signOutAccount();
    setState({ status: 'unauthenticated' });
  }, []);

  const deleteAccount = useCallback(async () => {
    await deleteAccountPermanently();
    setState({ status: 'unauthenticated' });
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data?.user) return;
    const fetched = await fetchProfileAndSettings(data.user.id);
    if (fetched.profile && fetched.settings) {
      setState((prev) => ({
        status: 'authenticated',
        profile: fetched.profile!,
        settings: fetched.settings!,
        isNew: prev.status === 'authenticated' ? prev.isNew : false,
      }));
    }
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<Pick<UserSettings, 'sensitive_enabled' | 'default_allow_dms'>>) => {
      if (state.status !== 'authenticated') return;
      const userId = state.profile.id;
      const previous = state.settings;

      // Optimistic update
      setState({
        ...state,
        settings: { ...previous, ...patch },
      });

      const { data, error } = await supabase
        .from('user_settings')
        .update(patch)
        .eq('user_id', userId)
        .select()
        .single();

      if (error || !data) {
        // Revert and surface error
        setState((prev) =>
          prev.status === 'authenticated' ? { ...prev, settings: previous } : prev,
        );
        throw error ?? new Error('Could not save settings.');
      }

      setState((prev) =>
        prev.status === 'authenticated' ? { ...prev, settings: data } : prev,
      );
    },
    [state],
  );

  return (
    <AuthContext.Provider
      value={{
        state,
        showNameNotice,
        dismissNameNotice,
        retryInit: initialize,
        startFreshAnonymous: initialize,
        recover,
        logout,
        deleteAccount,
        refreshProfile,
        updateSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function useProfile(): UserProfile | null {
  const { state } = useAuth();
  return state.status === 'authenticated' ? state.profile : null;
}

export function useUserSettings(): UserSettings | null {
  const { state } = useAuth();
  return state.status === 'authenticated' ? state.settings : null;
}
