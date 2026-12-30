import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const isAndroid = Platform.OS === 'android';
const isIOS = Platform.OS === 'ios';

/**
 * Creamy, hardware-tuned haptic vocabulary for Nana:
 * Uses Android's native low-latency primitives (`performAndroidHapticsAsync`)
 * instead of generic buzz fallbacks, and iOS Taptic Engine Soft/Light impacts.
 */
export const haptics = {
  /** Creamy mechanical detent for tabs, swatches, chips, and feed swipes */
  tick() {
    if (isAndroid) {
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick).catch(() => {});
    } else if (isIOS) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
    }
  },

  /** Distinct tactile toggle-on / toggle-off clicks */
  toggle(enabled: boolean) {
    if (isAndroid) {
      Haptics.performAndroidHapticsAsync(
        enabled ? Haptics.AndroidHaptics.Toggle_On : Haptics.AndroidHaptics.Toggle_Off,
      ).catch(() => {});
    } else if (isIOS) {
      Haptics.impactAsync(
        enabled ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Soft,
      ).catch(() => {});
    }
  },

  /** Clean tactile pop for likes, sending messages, revealing photos, FAB, Prism Foil */
  pop() {
    if (isAndroid) {
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Context_Click).catch(() => {});
    } else if (isIOS) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  },

  /** Soft gesture settle (swipe-to-dismiss lightbox, feed snap) */
  settle() {
    if (isAndroid) {
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Gesture_End).catch(() => {});
    } else if (isIOS) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft).catch(() => {});
    }
  },

  /** Weighty anchor for long-press reactions and starting a private 1:1 chat */
  thud() {
    if (isAndroid) {
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Long_Press).catch(() => {});
    } else if (isIOS) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
  },

  /** Warm confirmation for publish, reply sent, profile saved, allow photo sharing */
  success() {
    if (isAndroid) {
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm).catch(() => {});
    } else if (isIOS) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  },

  /** Deliberate caution for ending a chat or blocking */
  warning() {
    if (isAndroid) {
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject).catch(() => {});
    } else if (isIOS) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
  },

  /** Clean rejection feedback for anti-spam block or invalid recovery code */
  error() {
    if (isAndroid) {
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject).catch(() => {});
    } else if (isIOS) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
  },
};
