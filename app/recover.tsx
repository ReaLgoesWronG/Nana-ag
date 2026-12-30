import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { haptics } from '@/lib/haptics';

export default function RecoverScreen() {
  const insets = useSafeAreaInsets();
  const { recover, startFreshAnonymous } = useAuth();

  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRecover = async () => {
    if (!code.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      await recover(code);
      haptics.success();
    } catch (err) {
      haptics.error();
      setError(err instanceof Error ? err.message : 'Recovery code not found.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.xl }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.content}>
        <Text style={styles.logo}>nana</Text>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>
          Enter your recovery code to restore your anonymous account, or start fresh.
        </Text>

        <TextInput
          style={styles.input}
          value={code}
          onChangeText={(t) => {
            setCode(t.toUpperCase());
            if (error) setError(null);
          }}
          placeholder="VELVET-ECHO-4821-9034"
          placeholderTextColor={colors.textTertiary}
          autoCapitalize="characters"
          autoCorrect={false}
        />

        {error && <Text style={styles.error}>{error}</Text>}

        <Pressable
          style={[styles.primaryBtn, (!code.trim() || loading) && styles.btnDisabled]}
          onPress={handleRecover}
          disabled={!code.trim() || loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryText}>Restore account</Text>
          )}
        </Pressable>

        <Pressable style={styles.secondaryBtn} onPress={startFreshAnonymous} disabled={loading}>
          <Text style={styles.secondaryText}>Start a fresh anonymous account</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.xl,
    justifyContent: 'center',
  },
  content: {
    gap: spacing.md,
  },
  logo: {
    fontFamily: typography.display.fontFamily,
    fontSize: 44,
    color: colors.accent,
    letterSpacing: -2,
    textAlign: 'center',
  },
  title: {
    fontFamily: typography.headline.fontFamily,
    fontSize: 22,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: typography.body.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    color: colors.textPrimary,
    fontFamily: typography.subhead.fontFamily,
    fontSize: 15,
    letterSpacing: 1,
    textAlign: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  error: {
    fontFamily: typography.body.fontFamily,
    fontSize: 13,
    color: colors.error,
    textAlign: 'center',
  },
  primaryBtn: {
    backgroundColor: colors.accent,
    paddingVertical: 14,
    borderRadius: radius.pill,
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  primaryText: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 15,
    color: '#FFFFFF',
  },
  secondaryBtn: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 14,
    color: colors.textSecondary,
  },
});
