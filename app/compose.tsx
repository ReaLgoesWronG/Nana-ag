import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import CardSurface, { useCardMotion } from '@/components/CardSurface';
import { haptics } from '@/lib/haptics';
import { colors, radius, spacing, typography } from '@/constants/theme';
import {
  ALL_PALETTES,
  CARD_FINISHES,
  CARD_SHADES,
  GRADIENT_PALETTES,
  serializeBackground,
  shouldUseDarkInk,
  type CardFinish,
  type CardPalette,
  type CardShade,
} from '@/constants/backgrounds';
import { scaleFontSize } from '@/lib/postUtils';
import { submitModeratedPost } from '@/lib/moderation';
import { getCoarseLocationLabel } from '@/lib/location';
import { useProfile, useUserSettings } from '@/context/AuthContext';

/** Live editable text inside CardSurface with real 3D parallax depth shadow preview */
function LiveParallaxInput({
  value,
  onChangeText,
  fontSize,
  isLightSurface,
}: {
  value: string;
  onChangeText: (t: string) => void;
  fontSize: number;
  isLightSurface: boolean;
}) {
  const motion = useCardMotion();
  const hasMotion = (motion?.finish ?? 'matte') !== 'matte';
  const lineHeight = fontSize * 1.32;

  const shadowStyle = useAnimatedStyle(() => {
    const mx = motion ? motion.motionX.value : 0;
    const my = motion ? motion.motionY.value : 0;
    return {
      transform: [
        { translateX: hasMotion ? -mx * 4.5 : 0 },
        { translateY: 2.5 + (hasMotion ? -my * 4.5 : 0) },
      ],
    };
  }, [hasMotion]);

  const inputStyle = useAnimatedStyle(() => {
    const mx = motion ? motion.motionX.value : 0;
    const my = motion ? motion.motionY.value : 0;
    return {
      transform: [
        { translateX: hasMotion ? mx * 2 : 0 },
        { translateY: hasMotion ? my * 2 : 0 },
      ],
    };
  }, [hasMotion]);

  const inkColor = isLightSurface ? '#14110F' : '#FFFFFF';
  const placeholderColor = isLightSurface ? 'rgba(20,17,15,0.42)' : 'rgba(255,255,255,0.52)';

  return (
    <View style={styles.cardInputWrap}>
      {/* Soft elevation shadow mirror — only shown on motion finishes (zero doubling on Matte) */}
      {hasMotion && value.length > 0 && (
        <Animated.Text
          pointerEvents="none"
          aria-hidden
          style={[
            styles.shadowMirror,
            {
              fontSize,
              lineHeight,
              color: isLightSurface ? 'rgba(20,17,15,0.05)' : 'rgba(0,0,0,0.14)',
              textShadowColor: isLightSurface ? 'rgba(20,17,15,0.14)' : 'rgba(0,0,0,0.45)',
              textShadowRadius: isLightSurface ? 10 : 14,
            },
            shadowStyle,
          ]}
        >
          {value}
        </Animated.Text>
      )}

      <Animated.View style={[{ width: '100%' }, hasMotion ? inputStyle : undefined]}>
        <TextInput
          style={[
            styles.cardInput,
            {
              fontSize,
              lineHeight,
              color: inkColor,
              textShadowColor: isLightSurface ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.3)',
              textShadowOffset: { width: 0, height: isLightSurface ? 0.5 : 1.5 },
              textShadowRadius: isLightSurface ? 2 : 8,
            },
          ]}
          value={value}
          onChangeText={onChangeText}
          placeholder="Say what you can't say out loud…"
          placeholderTextColor={placeholderColor}
          multiline
          maxLength={280}
          textAlign="center"
          autoFocus
        />
      </Animated.View>
    </View>
  );
}

export default function ComposeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const profile = useProfile();
  const settings = useUserSettings();

  const [content, setContent] = useState('');
  const [palette, setPalette] = useState<CardPalette>(
    () => GRADIENT_PALETTES[Math.floor(Math.random() * GRADIENT_PALETTES.length)],
  );
  const [finish, setFinish] = useState<CardFinish>('matte');
  const [shade, setShade] = useState<CardShade>('vivid');
  const [allowDms, setAllowDms] = useState(settings?.default_allow_dms ?? true);
  const [isSensitive, setIsSensitive] = useState(false);
  const [locationLabel, setLocationLabel] = useState<string | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cardWidth = Math.min(width - spacing.xl * 2, 340);
  const cardHeight = cardWidth * 1.12;
  const serialized = serializeBackground(palette);
  const fontSize = scaleFontSize(content.length, 'hero');
  const remaining = 280 - content.length;

  const isLightSurface = useMemo(
    () => shouldUseDarkInk(serialized.background_type, serialized.background_value, shade),
    [serialized.background_type, serialized.background_value, shade],
  );

  const handleToggleLocation = async () => {
    if (locationLabel) {
      setLocationLabel(null);
      return;
    }
    setLoadingLocation(true);
    const label = await getCoarseLocationLabel();
    setLoadingLocation(false);
    if (!label) {
      Alert.alert(
        'City unavailable',
        'Location permission was denied or your city could not be determined.',
      );
      return;
    }
    setLocationLabel(label);
  };

  const handlePublish = async () => {
    const trimmed = content.trim();
    if (!trimmed || !profile || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const result = await submitModeratedPost({
        display_name: profile.display_name,
        content: trimmed,
        background_type: serialized.background_type,
        background_value: serialized.background_value,
        card_finish: finish,
        card_shade: shade,
        location_label: locationLabel,
        allow_dms: allowDms,
        is_sensitive: isSensitive,
      });

      haptics.success();

      if (result.autoSensitive && !isSensitive) {
        Alert.alert(
          'Published (Marked 18+)',
          'Your confession was posted and automatically tagged as Mature/Sensitive.',
        );
      }

      router.back();
    } catch (err) {
      haptics.error();
      setError(err instanceof Error ? err.message : 'Failed to publish confession.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Top Bar */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Close composer">
          <Ionicons name="close" size={26} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>New confession</Text>
        <Pressable
          style={[styles.postBtn, (!content.trim() || submitting) && styles.postBtnDisabled]}
          onPress={handlePublish}
          disabled={!content.trim() || submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.postBtnText}>Post</Text>
          )}
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {error && (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={16} color={colors.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Live Interactive 3D Card Preview */}
        <View style={styles.previewWrap}>
          <CardSurface
            backgroundType={serialized.background_type}
            backgroundValue={serialized.background_value}
            finish={finish}
            shade={shade}
            interactiveTilt
            borderRadius={radius.card}
            style={{ width: cardWidth, height: cardHeight }}
          >
            <LiveParallaxInput
              value={content}
              onChangeText={(t) => {
                setContent(t);
                if (error) setError(null);
              }}
              fontSize={fontSize}
              isLightSurface={isLightSurface}
            />

            <View
              style={[
                styles.cardBottomRow,
                { backgroundColor: isLightSurface ? 'rgba(20,17,15,0.1)' : 'rgba(0,0,0,0.42)' },
              ]}
            >
              <Text
                style={[
                  styles.cardAuthor,
                  { color: isLightSurface ? 'rgba(20,17,15,0.75)' : 'rgba(255,255,255,0.78)' },
                ]}
              >
                {profile?.display_name ?? ''}
              </Text>
              <Text
                style={[
                  styles.charCount,
                  { color: isLightSurface ? 'rgba(20,17,15,0.55)' : 'rgba(255,255,255,0.62)' },
                  remaining <= 20 && styles.charCountWarn,
                ]}
              >
                {remaining}
              </Text>
            </View>
          </CardSurface>
        </View>

        {/* Shade / Tint Segmented Row (Vivid / Deep / Noir) */}
        <View style={styles.labelRow}>
          <Text style={styles.sectionLabel}>Backdrop &amp; tint</Text>
          <View style={styles.shadeSegment}>
            {CARD_SHADES.map((s) => {
              const active = shade === s.id;
              return (
                <Pressable
                  key={s.id}
                  style={[styles.shadeBtn, active && styles.shadeBtnActive]}
                  onPress={() => {
                    setShade(s.id);
                    haptics.tick();
                  }}
                >
                  <Text style={[styles.shadeText, active && styles.shadeTextActive]}>
                    {s.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Expanded Palette Swatches */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.swatchRow}
        >
          {ALL_PALETTES.map((p) => {
            const active = palette.id === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => {
                  setPalette(p);
                  haptics.tick();
                }}
                style={[styles.swatchOuter, active && styles.swatchOuterActive]}
                accessibilityLabel={`Backdrop ${p.label}`}
              >
                {p.type === 'gradient' ? (
                  <LinearGradient
                    colors={p.value}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.swatchInner}
                  />
                ) : (
                  <View style={[styles.swatchInner, { backgroundColor: p.value }]} />
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Marvel Snap-inspired Card Finish Selector */}
        <Text style={[styles.sectionLabel, { marginHorizontal: spacing.lg, marginBottom: spacing.sm }]}>
          Card finish &amp; 3D motion
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.finishRow}
        >
          {CARD_FINISHES.map((item) => {
            const active = finish === item.id;
            return (
              <Pressable
                key={item.id}
                style={[styles.finishChip, active && styles.finishChipActive]}
                onPress={() => {
                  setFinish(item.id);
                  if (item.id === 'prism_foil') haptics.pop();
                  else haptics.tick();
                }}
              >
                <View style={styles.finishTop}>
                  <Text style={[styles.finishName, active && styles.finishNameActive]}>
                    {item.label}
                  </Text>
                  {item.badge && (
                    <View style={styles.newPill}>
                      <Text style={styles.newPillText}>{item.badge}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.finishTagline}>{item.tagline}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Post Controls */}
        <View style={styles.toggles}>
          <Pressable
            style={[styles.optionPill, !allowDms && styles.optionPillMuted]}
            onPress={() => {
              const next = !allowDms;
              haptics.toggle(next);
              setAllowDms(next);
            }}
          >
            <Ionicons
              name={allowDms ? 'chatbubble-outline' : 'lock-closed-outline'}
              size={15}
              color={allowDms ? colors.textPrimary : colors.textSecondary}
            />
            <Text style={[styles.optionText, !allowDms && styles.optionTextMuted]}>
              {allowDms ? 'Private DMs on' : 'Replies only (no DMs)'}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.optionPill, isSensitive && styles.optionPillAccent]}
            onPress={() => {
              const next = !isSensitive;
              haptics.toggle(next);
              setIsSensitive(next);
            }}
          >
            <Ionicons
              name={isSensitive ? 'eye-off' : 'eye-off-outline'}
              size={15}
              color={isSensitive ? colors.accent : colors.textSecondary}
            />
            <Text style={[styles.optionText, isSensitive && { color: colors.accent }]}>
              Mature (18+)
            </Text>
          </Pressable>

          <Pressable
            style={[styles.optionPill, locationLabel ? styles.optionPillAccent : null]}
            onPress={handleToggleLocation}
            disabled={loadingLocation}
          >
            {loadingLocation ? (
              <ActivityIndicator size="small" color={colors.textSecondary} />
            ) : (
              <Ionicons
                name={locationLabel ? 'location' : 'location-outline'}
                size={15}
                color={locationLabel ? colors.accent : colors.textSecondary}
              />
            )}
            <Text style={[styles.optionText, locationLabel ? { color: colors.accent } : null]}>
              {locationLabel ?? 'Add city'}
            </Text>
          </Pressable>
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
  },
  headerTitle: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 16,
    color: colors.textPrimary,
  },
  postBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: radius.pill,
    minWidth: 68,
    alignItems: 'center',
  },
  postBtnDisabled: {
    backgroundColor: colors.surfaceElevated,
    opacity: 0.6,
  },
  postBtnText: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 14,
    color: '#FFFFFF',
  },
  scroll: {
    paddingTop: spacing.lg,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255, 59, 48, 0.14)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 59, 48, 0.4)',
  },
  errorText: {
    flex: 1,
    fontFamily: typography.body.fontFamily,
    fontSize: 13,
    color: '#FF8A80',
  },
  previewWrap: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  cardInputWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  shadowMirror: {
    position: 'absolute',
    left: spacing.xl,
    right: spacing.xl,
    fontFamily: 'DMSans_700Bold',
    textAlign: 'center',
    letterSpacing: -0.3,
    textShadowOffset: { width: 0, height: 2 },
  },
  cardInput: {
    fontFamily: 'DMSans_700Bold',
    textAlignVertical: 'center',
    letterSpacing: -0.3,
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  cardAuthor: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
  },
  charCount: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
  },
  charCountWarn: {
    color: colors.warning,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionLabel: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  shadeSegment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    padding: 2,
    gap: 2,
  },
  shadeBtn: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  shadeBtnActive: {
    backgroundColor: colors.surfaceElevated,
  },
  shadeText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
  },
  shadeTextActive: {
    color: colors.textPrimary,
  },
  swatchRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  swatchOuter: {
    width: 44,
    height: 44,
    borderRadius: 22,
    padding: 3,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchOuterActive: {
    borderColor: '#FFFFFF',
  },
  swatchInner: {
    flex: 1,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  finishRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  finishChip: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    minWidth: 136,
  },
  finishChipActive: {
    borderColor: colors.accent,
    backgroundColor: 'rgba(255, 56, 92, 0.12)',
  },
  finishTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  finishName: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 13,
    color: colors.textPrimary,
  },
  finishNameActive: {
    color: '#FFFFFF',
  },
  newPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    backgroundColor: colors.accent,
  },
  newPillText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 9,
    color: '#FFFFFF',
  },
  finishTagline: {
    marginTop: 2,
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
  },
  toggles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  optionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionPillMuted: {
    backgroundColor: colors.surfaceAlt,
  },
  optionPillAccent: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  optionText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 13,
    color: colors.textPrimary,
  },
  optionTextMuted: {
    color: colors.textSecondary,
  },
});
