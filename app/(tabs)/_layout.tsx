import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import { useProfile } from '@/context/AuthContext';
import { useUserChats } from '@/hooks/useUserChats';
import { useNotifications } from '@/hooks/useNotifications';
import FloatingCradledTabBar from '@/components/FloatingCradledTabBar';

export default function TabsLayout() {
  const router = useRouter();
  const profile = useProfile();
  const { unreadCount: unreadChats } = useUserChats(profile?.id ?? null);
  const { unreadCount: unreadNotifs } = useNotifications(profile?.id ?? null);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
      }}
      tabBar={(props) => (
        <FloatingCradledTabBar
          {...props}
          unreadChats={unreadChats}
          unreadNotifs={unreadNotifs}
          onPressCompose={() => router.push('/compose')}
        />
      )}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="chats" options={{ title: 'Chats' }} />
      <Tabs.Screen name="create" options={{ title: '' }} />
      <Tabs.Screen name="notifications" options={{ title: 'Activity' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
