import React, { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { View, StyleSheet, Platform, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  withSequence,
  type SharedValue,
} from 'react-native-reanimated';
import { subscribeTilt } from '@/lib/tiltSensor';
import {
  angleToGradientPoints,
  getShadeOpacity,
  parseGradientColors,
  shouldUseDarkInk,
  type BackgroundType,
  type CardFinish,
  type CardShade,
} from '@/constants/backgrounds';

export type CardMotionContextValue = {
  motionX: SharedValue<number>;
  motionY: SharedValue<number>;
  finish: CardFinish;
  isLightSurface: boolean;
  interactiveTilt: boolean;
};

const CardMotionContext = createContext<CardMotionContextValue | null>(null);

export function useCardMotion(): CardMotionContextValue | null {
  return useContext(CardMotionContext);
}

type Props = {
  backgroundType: BackgroundType;
  backgroundValue: string;
  finish: CardFinish;
  shade?: CardShade;
  /** Deterministic seed (e.g. post.id) so multiple Aurora cards drift out of phase */
  animationSeed?: string;
  /** Enables subtle physical 3D perspective tilt of the whole card (Composer & Post Detail) */
  interactiveTilt?: boolean;
  style?: StyleProp<ViewStyle>;
  borderRadius?: number;
  children: ReactNode;
};

function hashSeed(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Renders Nana's tactile card surface (Matte, Shimmer, Aurora, Prism Foil).
 * - Backdrop stays 100% locked edge-to-edge (zero "window" cutoff edges).
 * - Only feathered specular/iridescent light glides across the face with phone tilt.
 * - Full-width cards (Composer / Post Detail) tilt subtly in real 3D perspective.
 */
export default function CardSurface({
  backgroundType,
  backgroundValue,
  finish,
  shade = 'vivid',
  animationSeed = '',
  interactiveTilt = false,
  style,
  borderRadius = 20,
  children,
}: Props) {
  const isGradient = backgroundType === 'gradient';
  const gradientColors = useMemo(
    () =>
      isGradient
        ? parseGradientColors(backgroundValue)
        : (['#1C1C1E', '#2C2C2E'] as [string, string]),
    [isGradient, backgroundValue],
  );
  const solidColor = isGradient ? '#1C1C1E' : backgroundValue || '#1C1C1E';
  const points = useMemo(() => angleToGradientPoints(135), []);

  const shadeOpacity = getShadeOpacity(shade);
  const isLightSurface = useMemo(
    () => shouldUseDarkInk(backgroundType, backgroundValue, shade),
    [backgroundType, backgroundValue, shade],
  );

  // Live sensor-driven tilt (-1..1) shared with ParallaxCardText
  const motionX = useSharedValue(0);
  const motionY = useSharedValue(0);
  // Slow living nebula driver (Aurora only)
  const auroraPhase = useSharedValue(0);
  // Smooth animated shade glaze (Vivid <-> Deep <-> Noir crossfade)
  const animShadeOpacity = useSharedValue(shadeOpacity);

  useEffect(() => {
    animShadeOpacity.value = withTiming(shadeOpacity, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
  }, [shadeOpacity, animShadeOpacity]);

  const shadeOverlayStyle = useAnimatedStyle(() => ({
    opacity: animShadeOpacity.value,
  }));

  const { phaseDelay, durationJitter } = useMemo(() => {
    if (!animationSeed) return { phaseDelay: 0, durationJitter: 0 };
    const h = hashSeed(animationSeed);
    return {
      phaseDelay: h % 2800,
      durationJitter: ((h >> 8) % 1400) - 700,
    };
  }, [animationSeed]);

  // 1. Live Accelerometer tilt for all non-matte finishes
  useEffect(() => {
    if (finish === 'matte') {
      motionX.value = 0;
      motionY.value = 0;
      return;
    }

    if (Platform.OS === 'web') {
      motionX.value = withDelay(
        phaseDelay,
        withRepeat(
          withSequence(
            withTiming(0.65, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
            withTiming(-0.65, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
          ),
          -1,
          true,
        ),
      );
      motionY.value = withDelay(
        phaseDelay + 700,
        withRepeat(
          withSequence(
            withTiming(0.4, { duration: 3400, easing: Easing.inOut(Easing.sin) }),
            withTiming(-0.4, { duration: 3400, easing: Easing.inOut(Easing.sin) }),
          ),
          -1,
          true,
        ),
      );
      return;
    }

    const unsubscribe = subscribeTilt(({ x, y }) => {
      motionX.value = withTiming(x, { duration: 55, easing: Easing.out(Easing.quad) });
      motionY.value = withTiming(y, { duration: 55, easing: Easing.out(Easing.quad) });
    });

    return unsubscribe;
  }, [finish, motionX, motionY, phaseDelay]);

  // 2. Aurora gentle breathing drift
  useEffect(() => {
    if (finish !== 'aurora') return;
    const halfDur = Math.max(3000, 4200 + durationJitter);
    auroraPhase.value = withDelay(
      phaseDelay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: halfDur, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: halfDur, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );
  }, [finish, auroraPhase, phaseDelay, durationJitter]);

  // Whole-card subtle 3D perspective tilt on Composer & Post Detail
  const card3dTiltStyle = useAnimatedStyle(() => {
    if (!interactiveTilt || finish === 'matte') return {};
    return {
      transform: [
        { perspective: 900 },
        { rotateY: `${motionX.value * 6.5}deg` },
        { rotateX: `${-motionY.value * 5.5}deg` },
      ],
    };
  }, [interactiveTilt, finish]);

  // Feathered specular ribbon for Shimmer (fades to transparent on both sides — never shows an edge)
  const shimmerStyle = useAnimatedStyle(() => {
    const travel = motionX.value * 135 + motionY.value * 40;
    const intensity = Math.min(1, 0.22 + (Math.abs(motionX.value) + Math.abs(motionY.value)) * 0.58);
    return {
      opacity: intensity,
      transform: [{ translateX: travel }, { rotate: '25deg' }],
    };
  });

  // Prism Foil: localized iridescent reflection band (keeps underlying card color rich & vivid!)
  const prismPrimaryRibbonStyle = useAnimatedStyle(() => {
    const travel = motionX.value * 150 + motionY.value * 45;
    const tiltMag = Math.abs(motionX.value) + Math.abs(motionY.value);
    return {
      opacity: Math.min(0.95, 0.28 + tiltMag * 0.52),
      transform: [{ translateX: travel }, { rotate: '26deg' }],
    };
  });

  // Secondary counter-moving pearl glint for true multi-angle holographic feel
  const prismSecondaryRibbonStyle = useAnimatedStyle(() => {
    const travel = -motionX.value * 95 + motionY.value * 60;
    const tiltMag = Math.abs(motionX.value) + Math.abs(motionY.value);
    return {
      opacity: Math.min(0.75, 0.14 + tiltMag * 0.44),
      transform: [{ translateX: travel }, { rotate: '-22deg' }],
    };
  });

  // Dynamic metallic rim shimmer on Prism Foil
  const prismRimStyle = useAnimatedStyle(() => {
    const tiltMag = Math.abs(motionX.value) + Math.abs(motionY.value);
    return {
      opacity: Math.min(1, 0.35 + tiltMag * 0.55),
    };
  });

  // Oversized soft Aurora clouds (feathered to transparent — no edges ever visible)
  const auroraTopStyle = useAnimatedStyle(() => ({
    opacity: 0.36 + auroraPhase.value * 0.26,
    transform: [
      { translateX: -24 + auroraPhase.value * 48 + motionX.value * 16 },
      { translateY: -14 + auroraPhase.value * 28 + motionY.value * 12 },
      { scale: 1.06 + auroraPhase.value * 0.12 },
    ],
  }));

  const auroraBottomStyle = useAnimatedStyle(() => ({
    opacity: 0.52 - auroraPhase.value * 0.22,
    transform: [
      { translateX: 26 - auroraPhase.value * 46 - motionX.value * 14 },
      { translateY: 16 - auroraPhase.value * 28 - motionY.value * 10 },
      { scale: 1.12 - auroraPhase.value * 0.1 },
    ],
  }));

  const contextValue = useMemo<CardMotionContextValue>(
    () => ({ motionX, motionY, finish, isLightSurface, interactiveTilt }),
    [motionX, motionY, finish, isLightSurface, interactiveTilt],
  );

  const overlays = (
    <>
      {/* 1. Finish Light Layer (backdrop stays 100% locked edge-to-edge) */}
      {finish === 'shimmer' && (
        <>
          <Animated.View pointerEvents="none" style={[styles.lightRibbon, shimmerStyle]}>
            <LinearGradient
              colors={[
                'transparent',
                isLightSurface ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.1)',
                isLightSurface ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.34)',
                isLightSurface ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.1)',
                'transparent',
              ]}
              locations={[0, 0.28, 0.5, 0.72, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <View
            pointerEvents="none"
            style={[
              styles.subtleBevel,
              {
                borderRadius,
                borderColor: isLightSurface ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.16)',
              },
            ]}
          />
        </>
      )}

      {finish === 'aurora' && (
        <>
          <Animated.View pointerEvents="none" style={[styles.auroraCloudTop, auroraTopStyle]}>
            <LinearGradient
              colors={['rgba(255, 92, 138, 0.62)', 'rgba(175, 82, 222, 0.34)', 'transparent']}
              locations={[0, 0.48, 1]}
              start={{ x: 0.15, y: 0.1 }}
              end={{ x: 0.85, y: 0.9 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.auroraCloudBottom, auroraBottomStyle]}>
            <LinearGradient
              colors={['transparent', 'rgba(0, 212, 255, 0.38)', 'rgba(23, 166, 151, 0.55)']}
              locations={[0, 0.55, 1]}
              start={{ x: 0.15, y: 0.1 }}
              end={{ x: 0.85, y: 0.9 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
          <View
            pointerEvents="none"
            style={[
              styles.subtleBevel,
              { borderRadius, borderColor: 'rgba(255,255,255,0.18)' },
            ]}
          />
        </>
      )}

      {finish === 'prism_foil' && (
        <>
          {/* Localized holographic spectrum ribbon — base card stays rich & vivid */}
          <Animated.View pointerEvents="none" style={[styles.prismRibbon, prismPrimaryRibbonStyle]}>
            <LinearGradient
              colors={[
                'transparent',
                'rgba(255, 72, 136, 0.32)',
                'rgba(255, 220, 96, 0.38)',
                'rgba(255, 255, 255, 0.56)',
                'rgba(64, 236, 224, 0.38)',
                'rgba(176, 108, 255, 0.32)',
                'transparent',
              ]}
              locations={[0, 0.2, 0.36, 0.5, 0.64, 0.8, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>

          {/* Subtle opposing cross-reflection */}
          <Animated.View pointerEvents="none" style={[styles.prismSecondaryRibbon, prismSecondaryRibbonStyle]}>
            <LinearGradient
              colors={[
                'transparent',
                'rgba(120, 220, 255, 0.22)',
                'rgba(255, 140, 210, 0.26)',
                'transparent',
              ]}
              locations={[0, 0.38, 0.62, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>

          {/* Reactive metallic rim */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.prismBorder,
              {
                borderRadius,
                borderColor: isLightSurface ? 'rgba(20,17,15,0.22)' : 'rgba(255,255,255,0.48)',
              },
              prismRimStyle,
            ]}
          />
        </>
      )}

      {/* 2. Smoothly Animated Atmospheric Shade Glaze (Vivid / Deep / Noir) */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: 'rgb(8, 8, 12)' },
          shadeOverlayStyle,
        ]}
      />

      {/* 3. Subtle center contrast vignette on dark/vivid white-ink cards */}
      {!isLightSurface && (
        <LinearGradient
          colors={['rgba(0,0,0,0.04)', 'rgba(0,0,0,0.22)', 'rgba(0,0,0,0.06)']}
          locations={[0, 0.5, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
    </>
  );

  const surfaceNode = isGradient ? (
    <LinearGradient
      colors={gradientColors}
      start={points.start}
      end={points.end}
      style={[styles.base, { borderRadius }, style]}
    >
      {overlays}
      {children}
    </LinearGradient>
  ) : (
    <View style={[styles.base, { backgroundColor: solidColor, borderRadius }, style]}>
      {overlays}
      {children}
    </View>
  );

  return (
    <CardMotionContext.Provider value={contextValue}>
      {interactiveTilt && finish !== 'matte' ? (
        <Animated.View style={card3dTiltStyle}>{surfaceNode}</Animated.View>
      ) : (
        surfaceNode
      )}
    </CardMotionContext.Provider>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
  lightRibbon: {
    position: 'absolute',
    top: '-35%',
    bottom: '-35%',
    left: '15%',
    width: '70%',
  },
  prismRibbon: {
    position: 'absolute',
    top: '-40%',
    bottom: '-40%',
    left: '5%',
    width: '90%',
  },
  prismSecondaryRibbon: {
    position: 'absolute',
    top: '-40%',
    bottom: '-40%',
    left: '15%',
    width: '70%',
  },
  auroraCloudTop: {
    position: 'absolute',
    top: '-30%',
    left: '-30%',
    right: '-15%',
    height: '95%',
    borderRadius: 999,
  },
  auroraCloudBottom: {
    position: 'absolute',
    bottom: '-30%',
    left: '-15%',
    right: '-30%',
    height: '95%',
    borderRadius: 999,
  },
  subtleBevel: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 1,
  },
  prismBorder: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 1.5,
  },
});
