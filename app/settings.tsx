import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Switch,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  Share,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { useAuth, useProfile, useUserSettings } from '@/context/AuthContext';
import { getLocalRecoveryCode, issueRecoveryCode } from '@/lib/auth';
import { formatProfilePills } from '@/lib/profileFields';
import { supabase } from '@/lib/supabase';
import { unblockUser } from '@/hooks/useSafety';
import { haptics } from '@/lib/haptics';

type BlockedRow = {
  blocked_id: string;
  profiles: { display_name: string } | null;
};

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const profile = useProfile();
  const settings = useUserSettings();
  const { updateSettings, logout, deleteAccount } = useAuth();

  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [rotatingCode, setRotatingCode] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<BlockedRow[]>([]);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    getLocalRecoveryCode().then(setRecoveryCode);
  }, []);

  const loadBlocked = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('blocks')
      .select('blocked_id, profiles!blocks_blocked_id_fkey(display_name)')
      .eq('blocker_id', profile.id);
    setBlockedUsers((data as unknown as BlockedRow[]) ?? []);
  }, [profile]);

  useEffect(() => {
    loadBlocked();
  }, [loadBlocked]);

  if (!profile || !settings) return null;

  const vibeSummary = formatProfilePills(profile).join(' · ');

  const handleRotateCode = () => {
    Alert.alert(
      'Generate new recovery code?',
      'Your previous code will stop working immediately. Make sure to save the new one.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Generate new code',
          onPress: async () => {
            setRotatingCode(true);
            const next = await issueRecoveryCode('rotate');
            setRotatingCode(false);
            if (next) {
              setRecoveryCode(next);
              setShowCode(true);
            } else {
              Alert.alert('Error', 'Could not rotate recovery code.');
            }
          },
        },
      ],
    );
  };

  const handleToggleSensitive = (nextVal: boolean) => {
    if (nextVal) {
      Alert.alert(
        'Mature & Sensitive Content (18+)',
        'By enabling this, you confirm you are at least 18 years old and want to see sensitive confessions.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: "I'm 18+, Enable",
            onPress: () => updateSettings({ sensitive_enabled: true }).catch(() => {}),
          },
        ],
      );
    } else {
      updateSettings({ sensitive_enabled: false }).catch(() => {});
    }
  };

  const handleSaveCode = async () => {
    if (!recoveryCode) return;
    haptics.pop();
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(recoveryCode);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
        return;
      }
      await Share.share({
        message: `Nana recovery code: ${recoveryCode}`,
        title: 'Nana recovery code',
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Log out?',
      'Save your recovery code first. It is the only way back into this anonymous account.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log out',
          style: 'destructive',
          onPress: async () => {
            await logout();
          },
        },
      ],
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete account forever?',
      'All your confessions, replies, chat photos, and profile data will be permanently erased.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Forever',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteAccount();
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Could not delete account.');
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.title}>Settings</Text>
        <View style={{ width: 26 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Sub-menu Entry */}
        <Text style={styles.sectionTitle}>Profile</Text>
        <Pressable
          style={({ pressed }) => [styles.card, styles.navRow, pressed && { opacity: 0.85 }]}
          onPress={() => router.push('/edit-profile')}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Edit profile &amp; vibe tags</Text>
            <Text style={styles.rowSub} numberOfLines={1}>
              {profile.display_name}
              {vibeSummary ? ` · ${vibeSummary}` : ' · No vibe tags set'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Pressable>

        {/* Preferences */}
        <Text style={styles.sectionTitle}>Preferences</Text>
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingRight: spacing.md }}>
              <Text style={styles.rowTitle}>Allow private DMs by default</Text>
              <Text style={styles.rowSub}>You can still toggle this per confession or reply.</Text>
            </View>
            <Switch
              value={settings.default_allow_dms}
              onValueChange={(v) => updateSettings({ default_allow_dms: v }).catch(() => {})}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.switchRow}>
            <View style={{ flex: 1, paddingRight: spacing.md }}>
              <Text style={styles.rowTitle}>Show Mature / Sensitive (18+)</Text>
              <Text style={styles.rowSub}>Off by default. Includes sensitive confessions in feeds.</Text>
            </View>
            <Switch
              value={settings.sensitive_enabled}
              onValueChange={handleToggleSensitive}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Recovery Code */}
        <Text style={styles.sectionTitle}>Account recovery</Text>
        <View style={styles.card}>
          <Text style={styles.rowSub}>
            Nana doesn&apos;t use emails or passwords. Save this code somewhere safe to restore your
            account on a new device.
          </Text>

          <Pressable
            style={styles.codeBox}
            onPress={() => {
              haptics.tick();
              setShowCode((v) => !v);
            }}
          >
            <Text style={styles.codeText}>
              {showCode ? (recoveryCode ?? 'Tap New code below') : '•••••-•••••-••••-••••'}
            </Text>
            <Ionicons
              name={showCode ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color={colors.textSecondary}
            />
          </Pressable>

          <View style={styles.codeActions}>
            <Pressable
              style={[styles.secondaryBtn, styles.codeActionBtn, !recoveryCode && { opacity: 0.45 }]}
              onPress={handleSaveCode}
              disabled={!recoveryCode}
            >
              <Ionicons
                name={copiedCode ? 'checkmark' : 'copy-outline'}
                size={15}
                color={colors.textPrimary}
              />
              <Text style={styles.secondaryBtnText}>
                {copiedCode ? 'Copied' : Platform.OS === 'web' ? 'Copy code' : 'Copy / Save'}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.secondaryBtn, styles.codeActionBtn]}
              onPress={handleRotateCode}
              disabled={rotatingCode}
            >
              {rotatingCode ? (
                <ActivityIndicator size="small" color={colors.textPrimary} />
              ) : (
                <Text style={styles.secondaryBtnText}>New code</Text>
              )}
            </Pressable>
          </View>
        </View>

        {/* Blocked Users */}
        {blockedUsers.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Blocked users</Text>
            <View style={styles.card}>
              {blockedUsers.map((b, idx) => (
                <View key={b.blocked_id} style={[styles.blockedRow, idx > 0 && styles.dividerTop]}>
                  <Text style={styles.rowTitle}>
                    {b.profiles?.display_name ?? 'Anonymous user'}
                  </Text>
                  <Pressable
                    style={styles.unblockBtn}
                    onPress={async () => {
                      await unblockUser(profile.id, b.blocked_id);
                      loadBlocked();
                    }}
                  >
                    <Text style={styles.unblockText}>Unblock</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </>
        )}

        {/* Account */}
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.card}>
          <Pressable style={styles.dangerRow} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={20} color={colors.textPrimary} />
            <Text style={styles.rowTitle}>Log out</Text>
          </Pressable>

          <View style={styles.divider} />

          <Pressable style={styles.dangerRow} onPress={handleDeleteAccount} disabled={deleting}>
            <Ionicons name="trash-outline" size={20} color={colors.error} />
            <Text style={[styles.rowTitle, { color: colors.error }]}>
              {deleting ? 'Deleting account…' : 'Delete account permanently'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
  },
  title: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 17,
    color: colors.textPrimary,
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  sectionTitle: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowTitle: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 15,
    color: colors.textPrimary,
  },
  rowSub: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  dividerTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.sm,
  },
  codeBox: {
    marginTop: spacing.md,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  codeText: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 14,
    letterSpacing: 1,
    color: colors.textPrimary,
  },
  codeActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  codeActionBtn: {
    flex: 1,
    marginTop: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtn: {
    marginTop: spacing.sm,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 13,
    color: colors.textPrimary,
  },
  blockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  unblockBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.background,
  },
  unblockText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 12,
    color: colors.textPrimary,
  },
  dangerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 4,
  },
});
