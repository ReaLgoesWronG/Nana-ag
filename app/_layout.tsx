import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { useAppFonts } from '@/hooks/useFonts';
import { registerForPushNotifications } from '@/lib/notifications';
import { colors, radius, spacing, typography } from '@/constants/theme';
import RecoverScreen from './recover';

function RootGate() {
  const { state, retryInit } = useAuth();
  const router = useRouter();

  const userId = state.status === 'authenticated' ? state.profile.id : null;

  // Register Expo push token & handle deep links on notification tap
  useEffect(() => {
    if (!userId) return;
    registerForPushNotifications(userId).catch(() => {});

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as
        | { type?: string; chatId?: string; postId?: string }
        | undefined;
      if (data?.chatId) {
        router.push(`/chat/${data.chatId}`);
      } else if (data?.postId) {
        router.push(`/post/${data.postId}`);
      } else if (data?.type === 'dm') {
        router.push('/(tabs)/chats');
      } else {
        router.push('/(tabs)/notifications');
      }
    });

    return () => sub.remove();
  }, [userId, router]);

  if (state.status === 'loading') {
    return (
      <View style={styles.center}>
        <Text style={styles.logo}>nana</Text>
        <ActivityIndicator color={colors.accent} style={{ marginTop: spacing.lg }} />
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.logo}>nana</Text>
        <Text style={styles.errorText}>{state.error.message}</Text>
        <Pressable style={styles.retryBtn} onPress={retryInit}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  if (state.status === 'unauthenticated') {
    return <RecoverScreen />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="compose"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen name="post/[id]" />
      <Stack.Screen name="chat/[id]" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="edit-profile" />
      <Stack.Screen name="recover" options={{ presentation: 'modal' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const { fontsLoaded } = useAppFonts();

  if (!fontsLoaded) {
    return (
      <View style={styles.center}>
        <Text style={styles.logoFallback}>nana</Text>
        <StatusBar style="light" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style="light" />
          <RootGate />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
  },
  logo: {
    fontFamily: typography.display.fontFamily,
    fontSize: 48,
    color: colors.accent,
    letterSpacing: -2,
  },
  logoFallback: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.accent,
    letterSpacing: -2,
  },
  errorText: {
    marginTop: spacing.md,
    fontFamily: typography.body.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: spacing.xl,
    backgroundColor: colors.accent,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
  },
  retryText: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 15,
    color: '#FFFFFF',
  },
});
