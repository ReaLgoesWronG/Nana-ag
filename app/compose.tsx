import React, { useState, useMemo, useRef, useEffect, type ComponentRef } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Keyboard,
  Alert,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown, useAnimatedStyle } from 'react-native-reanimated';
import CardSurface, { useCardMotion } from '@/components/CardSurface';
import ParallaxCardText from '@/components/ParallaxCardText';
import { haptics } from '@/lib/haptics';
import { colors, radius, spacing, tabularNums, typography } from '@/constants/theme';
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
import { useKeyboardAvoidance } from '@/hooks/useKeyboardAvoidance';

type ComposeStep = 'write' | 'style';

/** Editable text inside CardSurface during Step 1 (Write) */
function LiveCardEditor({
  inputRef,
  value,
  onChangeText,
  fontSize,
  isLightSurface,
}: {
  inputRef: React.RefObject<ComponentRef<typeof TextInput> | null>;
  value: string;
  onChangeText: (t: string) => void;
  fontSize: number;
  isLightSurface: boolean;
}) {
  const motion = useCardMotion();
  const hasMotion = (motion?.finish ?? 'matte') !== 'matte';
  const lineHeight = fontSize * 1.28;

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
  const placeholderColor = isLightSurface ? 'rgba(20,17,15,0.44)' : 'rgba(255,255,255,0.56)';

  return (
    <View style={styles.cardInputWrap}>
      <Animated.View style={[{ width: '100%' }, hasMotion ? inputStyle : undefined]}>
        <TextInput
          ref={inputRef}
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
  const { width, height } = useWindowDimensions();
  const profile = useProfile();
  const settings = useUserSettings();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [step, setStep] = useState<ComposeStep>('write');
  const [content, setContent] = useState('');
  const [palette, setPalette] = useState<CardPalette>(
    () => GRADIENT_PALETTES[Math.floor(Math.random() * GRADIENT_PALETTES.length)],
  );
  const [finish, setFinish] = useState<CardFinish>('matte');
  const [shade, setShade] = useState<CardShade>('vivid');
  const [stageHeight, setStageHeight] = useState(0);

  const {
    containerRef,
    paddingBottom: keyboardPaddingBottom,
    onContainerLayout,
  } = useKeyboardAvoidance();

  const [allowDms, setAllowDms] = useState(settings?.default_allow_dms ?? true);
  const [isSensitive, setIsSensitive] = useState(false);
  const [locationLabel, setLocationLabel] = useState<string | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Re-focus text input cleanly when stepping back from Style -> Write
  useEffect(() => {
    if (step === 'write') {
      const t = setTimeout(() => inputRef.current?.focus(), 80);
      return () => clearTimeout(t);
    }
  }, [step]);

  const maxW = Math.min(width - spacing.xl * 2, 340);
  // Step 1: fills the stage above the keyboard; Step 2: balanced hero above the styling studio
  const writeAvailH = stageHeight > 0 ? Math.max(180, stageHeight - spacing.lg * 2) : height * 0.42;
  const cardWidth = step === 'write' ? maxW : Math.min(maxW, 316);
  const cardHeight =
    step === 'write'
      ? Math.min(cardWidth * 1.0, writeAvailH)
      : Math.min(cardWidth * 0.92, height * 0.36);

  const serialized = serializeBackground(palette);
  const fontSize = scaleFontSize(content.length, cardHeight < 250 ? 'grid' : 'hero');
  const remaining = 280 - content.length;

  const isLightSurface = useMemo(
    () => shouldUseDarkInk(serialized.background_type, serialized.background_value, shade),
    [serialized.background_type, serialized.background_value, shade],
  );

  const badgeBg = isLightSurface ? 'rgba(20, 17, 15, 0.12)' : 'rgba(0, 0, 0, 0.44)';
  const badgeFg = isLightSurface ? '#14110F' : 'rgba(255, 255, 255, 0.94)';

  const handleGoToStyle = () => {
    if (!content.trim()) return;
    haptics.pop();
    Keyboard.dismiss();
    setError(null);
    setStep('style');
  };

  const handleBackToWrite = () => {
    haptics.tick();
    setError(null);
    setStep('write');
  };

  const handleToggleLocation = async () => {
    if (locationLabel) {
      haptics.toggle(false);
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
    haptics.toggle(true);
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
          'Published as 18+',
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
    <View
      ref={containerRef}
      onLayout={onContainerLayout}
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          paddingBottom: step === 'write' ? keyboardPaddingBottom : 0,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        {step === 'write' ? (
          <Pressable
            onPress={() => {
              Keyboard.dismiss();
              router.back();
            }}
            hitSlop={10}
            accessibilityLabel="Close composer"
          >
            <Ionicons name="close" size={26} color={colors.textPrimary} />
          </Pressable>
        ) : (
          <Pressable
            style={styles.editBackBtn}
            onPress={handleBackToWrite}
            hitSlop={10}
            accessibilityLabel="Back to edit text"
          >
            <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
            <Text style={styles.editBackText}>Edit</Text>
          </Pressable>
        )}

        <Text style={styles.headerTitle}>
          {step === 'write' ? 'Write confession' : 'Style card'}
        </Text>

        {step === 'write' ? (
          <Pressable
            style={[styles.primaryBtn, !content.trim() && styles.primaryBtnDisabled]}
            onPress={handleGoToStyle}
            disabled={!content.trim()}
          >
            <Text style={styles.primaryBtnText}>Next</Text>
            <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
          </Pressable>
        ) : (
          <Pressable
            style={[styles.primaryBtn, (!content.trim() || submitting) && styles.primaryBtnDisabled]}
            onPress={handlePublish}
            disabled={!content.trim() || submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Post</Text>
            )}
          </Pressable>
        )}
      </View>

      {/* STEP 1: Distraction-free Writing Stage (zero toolbars near keyboard) */}
      {step === 'write' ? (
        <View
          style={styles.writeStage}
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height);
            if (Math.abs(h - stageHeight) > 4) setStageHeight(h);
          }}
        >
          <CardSurface
            backgroundType={serialized.background_type}
            backgroundValue={serialized.background_value}
            finish={finish}
            shade={shade}
            interactiveTilt={false}
            borderRadius={radius.card}
            style={{ width: cardWidth, height: cardHeight }}
          >
            <LiveCardEditor
              inputRef={inputRef}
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
                { backgroundColor: isLightSurface ? 'rgba(20,17,15,0.09)' : 'rgba(0,0,0,0.42)' },
              ]}
            >
              <Text
                style={[
                  styles.cardAuthor,
                  { color: isLightSurface ? 'rgba(20,17,15,0.72)' : 'rgba(255,255,255,0.78)' },
                ]}
              >
                {profile?.display_name ?? ''}
              </Text>
              <Text
                style={[
                  styles.charCount,
                  tabularNums,
                  { color: isLightSurface ? 'rgba(20,17,15,0.58)' : 'rgba(255,255,255,0.68)' },
                  remaining <= 20 && styles.charCountWarn,
                ]}
              >
                {remaining}
              </Text>
            </View>
          </CardSurface>
        </View>
      ) : (
        /* STEP 2: Full-Size Tiltable Card + Spacious All-in-One Studio Panel (keyboard closed!) */
        <View style={styles.styleContainer}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[
              styles.styleScroll,
              { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.md },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {error && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle" size={16} color={colors.error} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Interactive tiltable card preview (tap text to go back and edit) */}
            <Pressable style={styles.previewWrap} onPress={handleBackToWrite}>
              <CardSurface
                backgroundType={serialized.background_type}
                backgroundValue={serialized.background_value}
                finish={finish}
                shade={shade}
                interactiveTilt
                borderRadius={radius.card}
                style={{ width: cardWidth, height: cardHeight }}
              >
                {(isSensitive || !allowDms) && (
                  <View style={styles.previewBadges}>
                    {isSensitive && (
                      <View style={[styles.microBadge, { backgroundColor: badgeBg }]}>
                        <Text style={[styles.microBadgeText, { color: badgeFg }]}>18+</Text>
                      </View>
                    )}
                    {!allowDms && (
                      <View style={[styles.microBadge, { backgroundColor: badgeBg }]}>
                        <Ionicons name="lock-closed-outline" size={11} color={badgeFg} />
                      </View>
                    )}
                  </View>
                )}

                <View style={styles.previewTextArea}>
                  <ParallaxCardText
                    fontSize={fontSize}
                    lineHeight={fontSize * 1.28}
                    variant="hero"
                  >
                    {content.trim()}
                  </ParallaxCardText>
                </View>

                <View
                  style={[
                    styles.cardBottomRow,
                    { backgroundColor: isLightSurface ? 'rgba(20,17,15,0.09)' : 'rgba(0,0,0,0.42)' },
                  ]}
                >
                  <Text
                    style={[
                      styles.cardAuthor,
                      { color: isLightSurface ? 'rgba(20,17,15,0.72)' : 'rgba(255,255,255,0.78)' },
                    ]}
                    numberOfLines={1}
                  >
                    {profile?.display_name ?? ''}
                    {locationLabel ? ` · ${locationLabel}` : ''}
                  </Text>
                  <Text
                    style={[
                      styles.editHint,
                      { color: isLightSurface ? 'rgba(20,17,15,0.52)' : 'rgba(255,255,255,0.58)' },
                    ]}
                  >
                    Tap to edit
                  </Text>
                </View>
              </CardSurface>
            </Pressable>

            {/* All-in-one Styling Studio (zero hidden tabs, zero keyboard collision) */}
            <Animated.View entering={FadeInDown.duration(220)} style={styles.studioPanel}>
              {/* 1. Backdrop Swatches */}
              <View style={styles.studioSection}>
                <View style={styles.sectionRow}>
                  <Text style={styles.sectionLabel}>Backdrop</Text>
                  <Text style={styles.sectionMeta}>{palette.label}</Text>
                </View>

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

                {/* Tint Glaze */}
                <View style={styles.shadeRow}>
                  <Text style={styles.shadeLabel}>Tint</Text>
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
              </View>

              {/* 2. Card Finishes */}
              <View style={styles.studioSection}>
                <Text style={[styles.sectionLabel, { paddingHorizontal: spacing.lg }]}>Finish</Text>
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
              </View>

              {/* 3. Post Options */}
              <View style={styles.studioSection}>
                <Text style={[styles.sectionLabel, { paddingHorizontal: spacing.lg }]}>Options</Text>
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
                      {allowDms ? 'Private DMs on' : 'Replies only'}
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
              </View>
            </Animated.View>
          </ScrollView>
        </View>
      )}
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
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
  },
  editBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginLeft: -6,
  },
  editBackText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 15,
    color: colors.textPrimary,
  },
  headerTitle: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 16,
    color: colors.textPrimary,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.accent,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
    minWidth: 72,
  },
  primaryBtnDisabled: {
    backgroundColor: colors.surfaceElevated,
    opacity: 0.6,
  },
  primaryBtnText: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 14,
    color: '#FFFFFF',
  },
  writeStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  cardInputWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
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
    paddingVertical: spacing.sm + 2,
    gap: spacing.sm,
  },
  cardAuthor: {
    flex: 1,
    fontFamily: typography.meta.fontFamily,
    fontSize: 12,
  },
  charCount: {
    fontFamily: typography.meta.fontFamily,
    fontSize: 12,
  },
  charCountWarn: {
    color: colors.warning,
  },
  editHint: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
  },
  styleContainer: {
    flex: 1,
  },
  styleScroll: {
    paddingTop: spacing.lg,
    gap: spacing.lg,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(229, 86, 111, 0.14)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(229, 86, 111, 0.4)',
  },
  errorText: {
    flex: 1,
    fontFamily: typography.body.fontFamily,
    fontSize: 13,
    color: '#FF9AA8',
  },
  previewWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  previewBadges: {
    position: 'absolute',
    top: spacing.sm + 2,
    left: spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    zIndex: 2,
  },
  microBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
  },
  microBadgeText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    lineHeight: 13,
  },
  previewTextArea: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
  studioPanel: {
    gap: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderSubtle,
  },
  studioSection: {
    gap: spacing.sm + 2,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  sectionLabel: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 13,
    color: colors.textSecondary,
  },
  sectionMeta: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textTertiary,
  },
  swatchRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  swatchOuter: {
    width: 40,
    height: 40,
    borderRadius: 20,
    padding: 2.5,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchOuterActive: {
    borderColor: '#FFFFFF',
  },
  swatchInner: {
    flex: 1,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  shadeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  shadeLabel: {
    fontFamily: typography.meta.fontFamily,
    fontSize: 12,
    color: colors.textTertiary,
  },
  shadeSegment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    padding: 2,
    gap: 2,
  },
  shadeBtn: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  shadeBtnActive: {
    backgroundColor: colors.surfaceElevated,
  },
  shadeText: {
    fontFamily: typography.meta.fontFamily,
    fontSize: 12,
    color: colors.textTertiary,
  },
  shadeTextActive: {
    color: colors.textPrimary,
  },
  finishRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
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
    backgroundColor: colors.accentSoft,
  },
  finishTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  finishName: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 13,
    color: colors.textPrimary,
  },
  finishNameActive: {
    color: '#FFFFFF',
  },
  newPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  newPillText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    lineHeight: 13,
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
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionPillMuted: {
    backgroundColor: colors.background,
  },
  optionPillAccent: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  optionText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 12,
    color: colors.textPrimary,
  },
  optionTextMuted: {
    color: colors.textSecondary,
  },
});
