import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Modal,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, tabularNums, typography } from '@/constants/theme';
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

type PickerField = 'age' | 'gender' | 'zodiac' | 'mbti' | null;

type PickerOption = { value: string; label: string };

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
  const [activePicker, setActivePicker] = useState<PickerField>(null);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  if (!profile) return null;

  const genderLockDays = profile.gender ? cooldownDaysRemaining(profile.gender_updated_at) : 0;
  const ageLockDays = profile.age_range ? cooldownDaysRemaining(profile.age_range_updated_at) : 0;
  const zodiacLockDays = profile.zodiac ? cooldownDaysRemaining(profile.zodiac_updated_at) : 0;

  const ageLabel = AGE_RANGE_OPTIONS.find((o) => o.value === ageRange)?.label ?? null;
  const genderLabel = GENDER_OPTIONS.find((o) => o.value === gender)?.label ?? null;
  const zodiacLabel = ZODIAC_OPTIONS.find((o) => o.value === zodiac)?.label ?? null;

  const handleSave = async () => {
    const trimmed = displayName.trim();
    if (trimmed.length < 2 || trimmed.length > 30) {
      Alert.alert('Invalid name', 'Display name must be 2 to 30 characters.');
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

  const getPickerConfig = (): {
    title: string;
    subtitle: string;
    options: PickerOption[];
    selected: string | null;
    onSelect: (val: string | null) => void;
    compactGrid?: boolean;
  } | null => {
    if (activePicker === 'age') {
      return {
        title: 'Age range',
        subtitle: 'Has a 7-day cooldown after saving.',
        options: AGE_RANGE_OPTIONS,
        selected: ageRange,
        onSelect: (v) => setAgeRange(v as AgeRangeType | null),
      };
    }
    if (activePicker === 'gender') {
      return {
        title: 'Gender',
        subtitle: 'Has a 7-day cooldown after saving.',
        options: GENDER_OPTIONS,
        selected: gender,
        onSelect: (v) => setGender(v as GenderType | null),
      };
    }
    if (activePicker === 'zodiac') {
      return {
        title: 'Zodiac',
        subtitle: 'Has a 7-day cooldown after saving.',
        options: ZODIAC_OPTIONS,
        selected: zodiac,
        onSelect: (v) => setZodiac(v as ZodiacType | null),
        compactGrid: true,
      };
    }
    if (activePicker === 'mbti') {
      return {
        title: 'Personality (MBTI)',
        subtitle: 'Editable anytime, no cooldown.',
        options: MBTI_OPTIONS.map((m) => ({ value: m, label: m })),
        selected: mbti,
        onSelect: (v) => setMbti(v as MbtiType | null),
        compactGrid: true,
      };
    }
    return null;
  };

  const pickerConfig = getPickerConfig();

  const renderPickerRow = ({
    label,
    value,
    lockDays,
    field,
    isLast = false,
  }: {
    label: string;
    value: string | null;
    lockDays: number;
    field: Exclude<PickerField, null>;
    isLast?: boolean;
  }) => {
    const locked = lockDays > 0;
    return (
      <Pressable
        style={({ pressed }) => [
          styles.pickerRow,
          !isLast && styles.pickerRowBorder,
          pressed && !locked && styles.pickerRowPressed,
          locked && { opacity: 0.55 },
        ]}
        disabled={locked}
        onPress={() => {
          haptics.tick();
          setActivePicker(field);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ?? 'Not set'}`}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.rowLabel}>{label}</Text>
          {locked && <Text style={styles.rowLock}>Locked for {lockDays}d</Text>}
        </View>

        <Text style={[styles.rowValue, !value && styles.rowValueEmpty]}>
          {value ?? 'Not set'}
        </Text>

        <Ionicons
          name={locked ? 'lock-closed-outline' : 'chevron-forward'}
          size={16}
          color={colors.textTertiary}
        />
      </Pressable>
    );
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
            <Text style={styles.headerSaveText}>{savedBanner ? 'Saved' : 'Save'}</Text>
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
            placeholderTextColor={colors.textTertiary}
          />
          <Text style={styles.hint}>Editable anytime, no cooldown.</Text>
        </View>

        {/* Vibe Tags as 4 calm picker rows */}
        <Text style={styles.sectionTitle}>Chat vibe tags</Text>
        <Text style={styles.sectionSubtitle}>
          Shown quietly in 1:1 chats as icebreakers. Never displayed on public feed cards.
        </Text>
        <View style={styles.pickerCard}>
          {renderPickerRow({
            label: 'Age range',
            value: ageLabel,
            lockDays: ageLockDays,
            field: 'age',
          })}
          {renderPickerRow({
            label: 'Gender',
            value: genderLabel,
            lockDays: genderLockDays,
            field: 'gender',
          })}
          {renderPickerRow({
            label: 'Zodiac',
            value: zodiacLabel,
            lockDays: zodiacLockDays,
            field: 'zodiac',
          })}
          {renderPickerRow({
            label: 'Personality (MBTI)',
            value: mbti,
            lockDays: 0,
            field: 'mbti',
            isLast: true,
          })}
        </View>
      </ScrollView>

      {/* Centered selection modal */}
      <Modal
        visible={Boolean(pickerConfig)}
        transparent
        animationType="fade"
        onRequestClose={() => setActivePicker(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setActivePicker(null)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            {pickerConfig && (
              <>
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalTitle}>{pickerConfig.title}</Text>
                    <Text style={styles.modalSub}>{pickerConfig.subtitle}</Text>
                  </View>
                  <Pressable onPress={() => setActivePicker(null)} hitSlop={8}>
                    <Ionicons name="close" size={20} color={colors.textSecondary} />
                  </Pressable>
                </View>

                <ScrollView
                  style={styles.modalScroll}
                  contentContainerStyle={
                    pickerConfig.compactGrid ? styles.modalGrid : styles.modalList
                  }
                  showsVerticalScrollIndicator={false}
                >
                  {pickerConfig.options.map((opt) => {
                    const active = pickerConfig.selected === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        style={[
                          pickerConfig.compactGrid ? styles.gridOption : styles.listOption,
                          active && styles.optionActive,
                        ]}
                        onPress={() => {
                          haptics.tick();
                          pickerConfig.onSelect(active ? null : opt.value);
                          setActivePicker(null);
                        }}
                      >
                        <Text
                          style={[
                            styles.optionText,
                            active && styles.optionTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                        {!pickerConfig.compactGrid && active && (
                          <Ionicons name="checkmark" size={16} color={colors.accent} />
                        )}
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {pickerConfig.selected && (
                  <Pressable
                    style={styles.clearBtn}
                    onPress={() => {
                      haptics.tick();
                      pickerConfig.onSelect(null);
                      setActivePicker(null);
                    }}
                  >
                    <Text style={styles.clearBtnText}>Clear selection</Text>
                  </Pressable>
                )}
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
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
    fontFamily: typography.subhead.fontFamily,
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: spacing.lg,
    marginBottom: spacing.xs + 2,
  },
  sectionSubtitle: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    lineHeight: 17,
    color: colors.textTertiary,
    marginBottom: spacing.sm + 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
  },
  pickerCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: 15,
    gap: spacing.sm,
  },
  pickerRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  pickerRowPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  rowLabel: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 15,
    color: colors.textPrimary,
  },
  rowLock: {
    marginTop: 2,
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textTertiary,
    ...tabularNums,
  },
  rowValue: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 14,
    color: colors.textSecondary,
  },
  rowValueEmpty: {
    color: colors.textTertiary,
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
    color: colors.textTertiary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    width: '100%',
    maxHeight: '72%',
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  modalTitle: {
    fontFamily: typography.headline.fontFamily,
    fontSize: 17,
    color: colors.textPrimary,
  },
  modalSub: {
    marginTop: 2,
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
  },
  modalScroll: {
    maxHeight: 320,
  },
  modalList: {
    gap: 6,
  },
  modalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  listOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  gridOption: {
    width: '31%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  optionActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  optionText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 13,
    color: colors.textSecondary,
  },
  optionTextActive: {
    color: colors.textPrimary,
  },
  clearBtn: {
    marginTop: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  clearBtnText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 13,
    color: colors.textSecondary,
  },
});
