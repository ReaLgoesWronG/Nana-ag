import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { useAuth, useProfile } from '@/context/AuthContext';
import {
  AGE_RANGE_OPTIONS,
  GENDER_OPTIONS,
  MBTI_OPTIONS,
  ZODIAC_OPTIONS,
  cooldownDaysRemaining,
  type AgeRangeType,
  type GenderType,
  type MbtiType,
  type ZodiacType,
} from '@/lib/profileFields';
import { supabase } from '@/lib/supabase';
import { haptics } from '@/lib/haptics';

export default function EditProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const profile = useProfile();
  const { refreshProfile } = useAuth();

  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [gender, setGender] = useState<GenderType | null>(profile?.gender ?? null);
  const [ageRange, setAgeRange] = useState<AgeRangeType | null>(profile?.age_range ?? null);
  const [zodiac, setZodiac] = useState<ZodiacType | null>(profile?.zodiac ?? null);
  const [mbti, setMbti] = useState<MbtiType | null>(profile?.myers_briggs ?? null);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  if (!profile) return null;

  const genderLockDays = profile.gender ? cooldownDaysRemaining(profile.gender_updated_at) : 0;
  const ageLockDays = profile.age_range ? cooldownDaysRemaining(profile.age_range_updated_at) : 0;
  const zodiacLockDays = profile.zodiac ? cooldownDaysRemaining(profile.zodiac_updated_at) : 0;

  const handleSave = async () => {
    const trimmed = displayName.trim();
    if (trimmed.length < 2 || trimmed.length > 30) {
      Alert.alert('Invalid name', 'Display name must be 2–30 characters.');
      return;
    }

    setSaving(true);
    setSavedBanner(false);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          display_name: trimmed,
          gender,
          age_range: ageRange,
          zodiac,
          myers_briggs: mbti,
        })
        .eq('id', profile.id);

      if (error) throw error;
      await refreshProfile();
      haptics.success();
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2200);
    } catch (err) {
      Alert.alert('Could not save profile', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.title}>Edit profile</Text>
        <Pressable
          style={[styles.headerSaveBtn, saving && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.headerSaveText}>{savedBanner ? 'Saved!' : 'Save'}</Text>
          )}
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Display Name */}
        <Text style={styles.sectionTitle}>Display name</Text>
        <View style={styles.card}>
          <TextInput
            style={styles.input}
            value={displayName}
            onChangeText={setDisplayName}
            maxLength={30}
            placeholder="Your anonymous handle"
            placeholderTextColor={colors.textSecondary}
          />
          <Text style={styles.hint}>Editable anytime, no cooldown.</Text>
        </View>

        {/* Vibe Tags */}
        <Text style={styles.sectionTitle}>Chat vibe tags (optional)</Text>
        <View style={styles.card}>
          <Text style={styles.hintTop}>
            Shown quietly in 1:1 chats as icebreakers — never displayed on public feed cards. Tap a
            selected chip again to clear it.
          </Text>

          <Text style={styles.subLabel}>
            Age range{ageLockDays > 0 ? ` · Locked ${ageLockDays}d` : ''}
          </Text>
          <View style={styles.chipWrap}>
            {AGE_RANGE_OPTIONS.map((opt) => {
              const active = ageRange === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  disabled={ageLockDays > 0}
                  onPress={() => {
                    haptics.tick();
                    setAgeRange(active ? null : opt.value);
                  }}
                  style={[
                    styles.chip,
                    active && styles.chipActive,
                    ageLockDays > 0 && styles.chipDisabled,
                  ]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.subLabel}>
            Gender{genderLockDays > 0 ? ` · Locked ${genderLockDays}d` : ''}
          </Text>
          <View style={styles.chipWrap}>
            {GENDER_OPTIONS.map((opt) => {
              const active = gender === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  disabled={genderLockDays > 0}
                  onPress={() => {
                    haptics.tick();
                    setGender(active ? null : opt.value);
                  }}
                  style={[
                    styles.chip,
                    active && styles.chipActive,
                    genderLockDays > 0 && styles.chipDisabled,
                  ]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.subLabel}>
            Zodiac{zodiacLockDays > 0 ? ` · Locked ${zodiacLockDays}d` : ''}
          </Text>
          <View style={styles.chipWrap}>
            {ZODIAC_OPTIONS.map((opt) => {
              const active = zodiac === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  disabled={zodiacLockDays > 0}
                  onPress={() => {
                    haptics.tick();
                    setZodiac(active ? null : opt.value);
                  }}
                  style={[
                    styles.chip,
                    active && styles.chipActive,
                    zodiacLockDays > 0 && styles.chipDisabled,
                  ]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.subLabel}>Personality (MBTI · editable anytime)</Text>
          <View style={styles.chipWrap}>
            {MBTI_OPTIONS.map((opt) => {
              const active = mbti === opt;
              return (
                <Pressable
                  key={opt}
                  onPress={() => {
                    haptics.tick();
                    setMbti(active ? null : opt);
                  }}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
  headerSaveBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: radius.pill,
    minWidth: 64,
    alignItems: 'center',
  },
  headerSaveText: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 13,
    color: '#FFFFFF',
  },
  scroll: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  sectionTitle: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    color: colors.textPrimary,
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 15,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  hint: {
    marginTop: spacing.sm,
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
  },
  hintTop: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  subLabel: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: spacing.md,
    marginBottom: spacing.xs + 2,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  chipDisabled: {
    opacity: 0.45,
  },
  chipText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.textPrimary,
  },
});
