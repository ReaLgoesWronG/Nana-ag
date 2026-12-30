import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { colors, typography } from '@/constants/theme';
import { haptics } from '@/lib/haptics';
import { useProfile } from '@/context/AuthContext';
import { useUserChats } from '@/hooks/useUserChats';
import { useNotifications } from '@/hooks/useNotifications';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

function AnimatedTabIcon({
  name,
  color,
  focused,
  hasDot,
}: {
  name: IoniconName;
  color: string;
  focused: boolean;
  hasDot?: boolean;
}) {
  const scale = useSharedValue(1);

  useEffect(() => {
    if (focused) {
      scale.value = withSequence(
        withSpring(0.86, { damping: 14, stiffness: 450 }),
        withSpring(1.12, { damping: 10, stiffness: 320 }),
        withSpring(1, { damping: 14, stiffness: 260 }),
      );
    }
  }, [focused, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      <Ionicons name={name} size={22} color={color} />
      {hasDot && <View style={styles.dot} />}
    </Animated.View>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const { unreadCount: unreadChats } = useUserChats(profile?.id ?? null);
  const { unreadCount: unreadNotifs } = useNotifications(profile?.id ?? null);

  return (
    <Tabs
      screenListeners={{
        tabPress: () => haptics.tick(),
      }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.borderSubtle,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 58 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        tabBarLabelStyle: {
          fontFamily: typography.captionMed.fontFamily,
          fontSize: 10,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <AnimatedTabIcon
              name={focused ? 'sparkles' : 'sparkles-outline'}
              color={color as string}
              focused={focused}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="chats"
        options={{
          title: 'Chats',
          tabBarIcon: ({ color, focused }) => (
            <AnimatedTabIcon
              name={focused ? 'chatbubbles' : 'chatbubbles-outline'}
              color={color as string}
              focused={focused}
              hasDot={unreadChats > 0}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: 'Activity',
          tabBarIcon: ({ color, focused }) => (
            <AnimatedTabIcon
              name={focused ? 'notifications' : 'notifications-outline'}
              color={color as string}
              focused={focused}
              hasDot={unreadNotifs > 0}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <AnimatedTabIcon
              name={focused ? 'person' : 'person-outline'}
              color={color as string}
              focused={focused}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    top: -1,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
    borderWidth: 1.5,
    borderColor: colors.tabBar,
  },
});
