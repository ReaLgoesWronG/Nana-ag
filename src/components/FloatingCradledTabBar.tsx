import React, { useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient as ExpoLinearGradient } from 'expo-linear-gradient';
import Svg, {
  ClipPath,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { colors, radius, typography } from '@/constants/theme';
import { haptics } from '@/lib/haptics';
import { emitTabReselect } from '@/lib/tabEvents';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

type TabMeta = {
  routeName: string;
  label: string;
  labelWidth: number;
  activeIcon: IoniconName;
  inactiveIcon: IoniconName;
};

const LEFT_TABS: TabMeta[] = [
  {
    routeName: 'index',
    label: 'Home',
    labelWidth: 38,
    activeIcon: 'sparkles',
    inactiveIcon: 'sparkles-outline',
  },
  {
    routeName: 'chats',
    label: 'Chats',
    labelWidth: 38,
    activeIcon: 'chatbubbles',
    inactiveIcon: 'chatbubbles-outline',
  },
];

const RIGHT_TABS: TabMeta[] = [
  {
    routeName: 'notifications',
    label: 'Activity',
    labelWidth: 46,
    activeIcon: 'notifications',
    inactiveIcon: 'notifications-outline',
  },
  {
    routeName: 'profile',
    label: 'Profile',
    labelWidth: 40,
    activeIcon: 'person',
    inactiveIcon: 'person-outline',
  },
];

// Geometry constants for the Floating Cradled Hybrid pill
const TOP_PAD = 10;
const PILL_HEIGHT = 58;
const SVG_HEIGHT = TOP_PAD + PILL_HEIGHT; // 68
const END_RADIUS = PILL_HEIGHT / 2; // 29
const FAB_SIZE = 54;
const CRADLE_GAP = 7;
const CRADLE_RADIUS = FAB_SIZE / 2 + CRADLE_GAP; // 34
const CRADLE_CY = 12; // FAB center Y inside SVG coords -> top: -15
const ARC_DX = 31.5;
const ARC_DY = Math.sqrt(CRADLE_RADIUS * CRADLE_RADIUS - ARC_DX * ARC_DX); // ~12.8

const GLIDE_EASING = Easing.out(Easing.cubic);

type TabRoute = {
  key: string;
  name: string;
  params?: object;
};

type Props = {
  state: {
    index: number;
    routes: TabRoute[];
  };
  navigateToTab?: (routeKey: string) => void;
  navigation?: {
    emit: (event: {
      type: 'tabPress';
      target: string;
      canPreventDefault: boolean;
    }) => { defaultPrevented: boolean };
    navigate: (name: string, params?: object) => void;
  };
  unreadChats: number;
  unreadNotifs: number;
  onPressCompose: () => void;
};

/**
 * Calm, zero-bounce expanding capsule tab item.
 * Driven purely by one `progress` timing curve (no Reanimated layout transitions) so:
 * - Returning from modal screens never triggers vertical bounce.
 * - The label glides out smoothly from behind the icon while clipped 100% inside the capsule.
 */
function TabPillItem({
  meta,
  focused,
  hasDot,
  onPress,
}: {
  meta: TabMeta;
  focused: boolean;
  hasDot: boolean;
  onPress: () => void;
}) {
  const progress = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(focused ? 1 : 0, {
      duration: 210,
      easing: GLIDE_EASING,
    });
  }, [focused, progress]);

  const slotStyle = useAnimatedStyle(() => ({
    flex: interpolate(progress.value, [0, 1], [0.88, 1.72], Extrapolation.CLAMP),
  }));

  const capsuleStyle = useAnimatedStyle(() => {
    const bgAlpha = interpolate(progress.value, [0, 1], [0, 0.12], Extrapolation.CLAMP);
    const borderAlpha = interpolate(progress.value, [0, 1], [0, 0.11], Extrapolation.CLAMP);
    const padH = interpolate(progress.value, [0, 1], [8, 11], Extrapolation.CLAMP);
    return {
      backgroundColor: `rgba(255, 255, 255, ${bgAlpha.toFixed(3)})`,
      borderColor: `rgba(255, 255, 255, ${borderAlpha.toFixed(3)})`,
      paddingHorizontal: padH,
    };
  });

  // Label clip container expands smoothly from 0 -> labelWidth while text slides from behind icon
  const labelMaskStyle = useAnimatedStyle(() => {
    const maxW = interpolate(
      progress.value,
      [0, 1],
      [0, meta.labelWidth + 4],
      Extrapolation.CLAMP,
    );
    const ml = interpolate(progress.value, [0, 1], [0, 5], Extrapolation.CLAMP);
    return {
      maxWidth: maxW,
      marginLeft: ml,
    };
  });

  const labelTextStyle = useAnimatedStyle(() => {
    const opacity = interpolate(progress.value, [0.22, 0.9], [0, 1], Extrapolation.CLAMP);
    const tx = interpolate(progress.value, [0, 1], [-12, 0], Extrapolation.CLAMP);
    return {
      opacity,
      transform: [{ translateX: tx }],
    };
  });

  return (
    <Animated.View style={[styles.tabSlot, slotStyle]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={meta.label}
        hitSlop={4}
        style={styles.tabPressable}
      >
        <Animated.View style={[styles.capsule, capsuleStyle]}>
          <View style={styles.iconWrap}>
            <Ionicons
              name={focused ? meta.activeIcon : meta.inactiveIcon}
              size={focused ? 18 : 20}
              color={focused ? colors.textPrimary : colors.textTertiary}
            />
            {hasDot && <View style={styles.unreadDot} />}
          </View>

          <Animated.View style={[styles.labelMask, labelMaskStyle]}>
            <Animated.View style={labelTextStyle}>
              <Text style={styles.capsuleLabel} numberOfLines={1}>
                {meta.label}
              </Text>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

function CenterCradledFab({ onPress }: { onPress: () => void }) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.fabWrap, animStyle]}>
      {/* Soft ambient rose halo */}
      <View pointerEvents="none" style={styles.fabHalo} />
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          scale.value = withTiming(0.93, { duration: 90, easing: GLIDE_EASING });
        }}
        onPressOut={() => {
          scale.value = withTiming(1, { duration: 150, easing: GLIDE_EASING });
        }}
        style={styles.fabBtn}
        accessibilityRole="button"
        accessibilityLabel="Create a new confession"
      >
        <Ionicons name="add" size={27} color="#FFFFFF" />
      </Pressable>
    </Animated.View>
  );
}

export default function FloatingCradledTabBar({
  state,
  navigateToTab,
  navigation,
  unreadChats,
  unreadNotifs,
  onPressCompose,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();

  // Ergonomic max width so the dock stays compact and centered on unfolded foldables/tablets
  const pillWidth = Math.min(Math.max(screenWidth - 24, 280), 416);
  const cx = pillWidth / 2;

  const { pillPath, rimStops } = useMemo(() => {
    const arcY = Number((CRADLE_CY + ARC_DY).toFixed(2));
    const d = [
      `M ${END_RADIUS},${TOP_PAD}`,
      `L ${cx - 54},${TOP_PAD}`,
      `C ${cx - 42},${TOP_PAD} ${cx - 37},11.27 ${cx - ARC_DX},${arcY}`,
      `A ${CRADLE_RADIUS},${CRADLE_RADIUS} 0 0,0 ${cx + ARC_DX},${arcY}`,
      `C ${cx + 37},11.27 ${cx + 42},${TOP_PAD} ${cx + 54},${TOP_PAD}`,
      `L ${pillWidth - END_RADIUS},${TOP_PAD}`,
      `A ${END_RADIUS},${END_RADIUS} 0 0,1 ${pillWidth - END_RADIUS},${SVG_HEIGHT}`,
      `L ${END_RADIUS},${SVG_HEIGHT}`,
      `A ${END_RADIUS},${END_RADIUS} 0 0,1 ${END_RADIUS},${TOP_PAD}`,
      'Z',
    ].join(' ');

    const pct = (x: number) => `${Math.max(0, Math.min(100, (x / pillWidth) * 100)).toFixed(1)}%`;
    return {
      pillPath: d,
      rimStops: {
        leftOuter: pct(cx - 56),
        leftInner: pct(cx - 34),
        rightInner: pct(cx + 34),
        rightOuter: pct(cx + 56),
      },
    };
  }, [pillWidth, cx]);

  const activeRouteName = state.routes[state.index]?.name ?? 'index';

  const navigateTo = (routeName: string) => {
    const route = state.routes.find((r) => r.name === routeName);
    if (!route) return;
    haptics.tick();
    const isFocused = activeRouteName === routeName;
    if (isFocused) {
      emitTabReselect(routeName);
      return;
    }
    if (navigateToTab) {
      navigateToTab(route.key);
      return;
    }
    if (navigation) {
      const event = navigation.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (!event.defaultPrevented) {
        navigation.navigate(route.name, route.params);
      }
    }
  };

  const bottomOffset = Math.max(insets.bottom, 10) + 6;

  return (
    <View pointerEvents="box-none" style={styles.rootOverlay}>
      {/* Subtle bottom fade so cards glide gracefully beneath the floating pill */}
      <ExpoLinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.48)', 'rgba(0,0,0,0.78)']}
        locations={[0, 0.55, 1]}
        style={[styles.bottomVignette, { height: bottomOffset + 64 }]}
      />

      {/* Centered Floating Cradled Pill */}
      <View
        pointerEvents="box-none"
        style={[
          styles.pillAnchor,
          {
            width: pillWidth,
            height: SVG_HEIGHT,
            marginBottom: bottomOffset,
          },
        ]}
      >
        {/* Sculpted Smoked Translucent SVG Pill + Rose Cradle Rim Light */}
        <Svg
          width={pillWidth}
          height={SVG_HEIGHT}
          viewBox={`0 0 ${pillWidth} ${SVG_HEIGHT}`}
          style={styles.svgLayer}
          pointerEvents="none"
        >
          <Defs>
            <ClipPath id="nanaPillClip">
              <Path d={pillPath} />
            </ClipPath>

            {/* Soft bounce-light wash inside the smoked glass directly beneath the Rose FAB */}
            <RadialGradient
              id="nanaCradleBounce"
              cx={cx}
              cy={CRADLE_CY + 6}
              rx={74}
              ry={44}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0%" stopColor={colors.accent} stopOpacity={0.28} />
              <Stop offset="48%" stopColor={colors.accent} stopOpacity={0.08} />
              <Stop offset="100%" stopColor={colors.accent} stopOpacity={0} />
            </RadialGradient>

            {/* Perimeter hairline that catches warm rose light along the cradle curve */}
            <LinearGradient id="nanaRimLight" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.11} />
              <Stop offset={rimStops.leftOuter} stopColor="#FFFFFF" stopOpacity={0.11} />
              <Stop offset={rimStops.leftInner} stopColor={colors.accent} stopOpacity={0.48} />
              <Stop offset="50%" stopColor="#FF7A94" stopOpacity={0.88} />
              <Stop offset={rimStops.rightInner} stopColor={colors.accent} stopOpacity={0.48} />
              <Stop offset={rimStops.rightOuter} stopColor="#FFFFFF" stopOpacity={0.11} />
              <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.11} />
            </LinearGradient>
          </Defs>

          {/* Smoked translucent obsidian surface (harmonized with top Smoked73 pills) */}
          <Path d={pillPath} fill="rgba(16, 16, 20, 0.82)" />

          {/* Ambient rose light spill clipped cleanly inside the pill */}
          <Rect
            x={0}
            y={0}
            width={pillWidth}
            height={SVG_HEIGHT}
            fill="url(#nanaCradleBounce)"
            clipPath="url(#nanaPillClip)"
          />

          {/* Lit rim outline */}
          <Path d={pillPath} fill="none" stroke="url(#nanaRimLight)" strokeWidth={1.25} />
        </Svg>

        {/* Center Floating Rose Compose FAB (7px transparent gap around the cradle) */}
        <CenterCradledFab
          onPress={() => {
            haptics.pop();
            onPressCompose();
          }}
        />

        {/* Flanking Tabs (Active-only Expanding Capsule) */}
        <View style={styles.tabsRow} pointerEvents="box-none">
          <View style={styles.sideGroup}>
            {LEFT_TABS.map((tab) => (
              <TabPillItem
                key={tab.routeName}
                meta={tab}
                focused={activeRouteName === tab.routeName}
                hasDot={tab.routeName === 'chats' && unreadChats > 0}
                onPress={() => navigateTo(tab.routeName)}
              />
            ))}
          </View>

          <View style={styles.cradleSpacer} pointerEvents="none" />

          <View style={styles.sideGroup}>
            {RIGHT_TABS.map((tab) => (
              <TabPillItem
                key={tab.routeName}
                meta={tab}
                focused={activeRouteName === tab.routeName}
                hasDot={tab.routeName === 'notifications' && unreadNotifs > 0}
                onPress={() => navigateTo(tab.routeName)}
              />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rootOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bottomVignette: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  pillAnchor: {
    position: 'relative',
    alignItems: 'center',
  },
  svgLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  fabWrap: {
    position: 'absolute',
    top: CRADLE_CY - FAB_SIZE / 2, // -15: aligns center exactly with SVG arc center
    alignSelf: 'center',
    width: FAB_SIZE,
    height: FAB_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
  },
  fabHalo: {
    position: 'absolute',
    width: FAB_SIZE + 12,
    height: FAB_SIZE + 12,
    borderRadius: (FAB_SIZE + 12) / 2,
    backgroundColor: 'rgba(255, 56, 92, 0.22)',
  },
  fabBtn: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 14,
    elevation: Platform.OS === 'android' ? 10 : 0,
  },
  tabsRow: {
    position: 'absolute',
    top: TOP_PAD,
    left: 8,
    right: 8,
    height: PILL_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
  },
  sideGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  cradleSpacer: {
    width: 74,
  },
  tabSlot: {
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPressable: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  labelMask: {
    overflow: 'hidden',
    justifyContent: 'center',
  },
  unreadDot: {
    position: 'absolute',
    top: -1,
    right: -3,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
    borderWidth: 1.5,
    borderColor: '#121216',
  },
  capsuleLabel: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 11.5,
    lineHeight: 14,
    color: colors.textPrimary,
    letterSpacing: -0.1,
  },
});
