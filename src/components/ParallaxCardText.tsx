import React from 'react';
import { View, StyleSheet, type StyleProp, type TextStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useCardMotion } from './CardSurface';

type Props = {
  children: string;
  fontSize: number;
  lineHeight: number;
  fontFamily?: string;
  letterSpacing?: number;
  numberOfLines?: number;
  variant?: 'grid' | 'hero';
  style?: StyleProp<TextStyle>;
};

const DARK_INK = '#14110F';
const LIGHT_INK = '#FFFFFF';

/**
 * Clean, velvety card typography:
 *  - Matte cards: single razor-sharp text layer with gentle native contrast shadow (zero doubling!)
 *  - Shimmer / Aurora / Prism Foil: subtle, tightly-hugged soft depth shadow (2–4px max)
 *    moving opposite to wrist tilt so the text feels gently embossed/lifted off the card face.
 */
export default function ParallaxCardText({
  children,
  fontSize,
  lineHeight,
  fontFamily = 'BricolageGrotesque_700Bold',
  letterSpacing,
  numberOfLines,
  variant = 'grid',
  style,
}: Props) {
  const motion = useCardMotion();
  const isLightSurface = motion?.isLightSurface ?? false;
  const finish = motion?.finish ?? 'matte';
  const hasMotion = finish !== 'matte';

  // Tight, refined parallax throw so shadow stays softly tucked behind the letters (no double-vision)
  const shadowThrow = !hasMotion ? 0 : variant === 'hero' ? 4.5 : 2.5;
  const textThrow = !hasMotion ? 0 : variant === 'hero' ? 2 : 1.1;
  const baseDropY = variant === 'hero' ? 2.5 : 1.5;

  const shadowAnimStyle = useAnimatedStyle(() => {
    const mx = motion ? motion.motionX.value : 0;
    const my = motion ? motion.motionY.value : 0;
    return {
      transform: [
        { translateX: -mx * shadowThrow },
        { translateY: baseDropY - my * shadowThrow },
      ],
    };
  }, [shadowThrow, baseDropY]);

  const textAnimStyle = useAnimatedStyle(() => {
    const mx = motion ? motion.motionX.value : 0;
    const my = motion ? motion.motionY.value : 0;
    return {
      transform: [
        { translateX: mx * textThrow },
        { translateY: my * textThrow },
      ],
    };
  }, [textThrow]);

  const sharedTextStyle: TextStyle = {
    fontFamily,
    fontSize,
    lineHeight,
    textAlign: 'center',
    letterSpacing: letterSpacing ?? (variant === 'hero' ? -0.3 : -0.1),
  };

  return (
    <View style={styles.wrap}>
      {/* Soft elevation shadow — rendered ONLY on motion finishes, softly tucked under the letters */}
      {hasMotion && (
        <Animated.Text
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          numberOfLines={numberOfLines}
          style={[
            sharedTextStyle,
            styles.shadowLayer,
            isLightSurface ? styles.shadowOnLight : styles.shadowOnDark,
            style,
            shadowAnimStyle,
          ]}
        >
          {children}
        </Animated.Text>
      )}

      {/* Crisp Foreground Typography */}
      <Animated.Text
        numberOfLines={numberOfLines}
        style={[
          sharedTextStyle,
          isLightSurface ? styles.inkDark : styles.inkLight,
          style,
          hasMotion ? textAnimStyle : undefined,
        ]}
      >
        {children}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  shadowLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  shadowOnDark: {
    color: 'rgba(0, 0, 0, 0.14)',
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 14,
  },
  shadowOnLight: {
    color: 'rgba(20, 17, 15, 0.05)',
    textShadowColor: 'rgba(20, 17, 15, 0.14)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 10,
  },
  inkLight: {
    color: LIGHT_INK,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 8,
  },
  inkDark: {
    color: DARK_INK,
    textShadowColor: 'rgba(255, 255, 255, 0.28)',
    textShadowOffset: { width: 0, height: 0.5 },
    textShadowRadius: 2,
  },
});
