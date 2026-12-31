import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '@/constants/theme';

/**
 * Shared smoked glass tokens matching Nana's D / Smoked73 / Hair+Scrim spec.
 */
export const SMOKED_PILL_BG = 'rgba(16, 16, 20, 0.73)';
export const SMOKED_PILL_BORDER = 'rgba(255, 255, 255, 0.11)';
export const HEADER_ROW_HEIGHT = 54;
export const HEADER_VEIL_FEATHER = 22;

export function useSoftVeilTopPadding(extra = 6): number {
  const insets = useSafeAreaInsets();
  return insets.top + HEADER_ROW_HEIGHT + extra;
}

type Props = {
  left?: React.ReactNode;
  center?: React.ReactNode;
  right?: React.ReactNode;
  children?: React.ReactNode;
  rowHeight?: number;
  featherHeight?: number;
  contentStyle?: StyleProp<ViewStyle>;
};

/**
 * Editorial Soft Veil top header (Option D):
 * Seamless top-to-transparent dark scrim with zero hard horizontal edge,
 * floating above scrollable content so confession cards glide organically underneath.
 */
export default function SoftVeilHeader({
  left,
  center,
  right,
  children,
  rowHeight = HEADER_ROW_HEIGHT,
  featherHeight = HEADER_VEIL_FEATHER,
  contentStyle,
}: Props) {
  const insets = useSafeAreaInsets();
  const veilHeight = insets.top + rowHeight + featherHeight;

  return (
    <View pointerEvents="box-none" style={[styles.root, { height: veilHeight }]}>
      <LinearGradient
        pointerEvents="none"
        colors={[
          'rgba(0, 0, 0, 0.94)',
          'rgba(0, 0, 0, 0.78)',
          'rgba(0, 0, 0, 0.40)',
          'rgba(0, 0, 0, 0)',
        ]}
        locations={[0, 0.46, 0.78, 1]}
        style={[styles.veil, { height: veilHeight }]}
      />

      <View
        pointerEvents="box-none"
        style={[
          styles.row,
          {
            marginTop: insets.top,
            height: rowHeight,
          },
          contentStyle,
        ]}
      >
        {children ?? (
          <>
            <View pointerEvents="box-none" style={styles.leftSlot}>
              {left}
            </View>
            {center ? (
              <View pointerEvents="box-none" style={styles.centerSlot}>
                {center}
              </View>
            ) : null}
            <View pointerEvents="box-none" style={styles.rightSlot}>
              {right}
            </View>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 20,
  },
  veil: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  leftSlot: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  centerSlot: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightSlot: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
