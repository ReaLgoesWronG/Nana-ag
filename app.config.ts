import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Nana',
  slug: 'nana',
  scheme: 'nana',
  version: '2.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#000000',
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'app.nana.confessions',
  },
  android: {
    package: 'app.nana.confessions',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#000000',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    bundler: 'metro',
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-secure-store',
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Nana uses your approximate city (never your exact location) if you choose to tag a post.',
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/icon.png',
        color: '#FF385C',
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Nana needs photo access to share images in private chats.',
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
