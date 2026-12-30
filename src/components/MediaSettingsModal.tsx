import React from 'react';
import { View, Text, StyleSheet, Modal, Pressable } from 'react-native';
import { colors, radius, spacing, typography } from '@/constants/theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  otherName: string;
  myReceiveEnabled: boolean;
  theirReceiveEnabled: boolean;
  onToggleMine: () => void;
};

/**
 * Centered Allow/Cancel modal for directional chat media consent.
 * Reached from: inline request card, header menu, or media status events.
 */
export default function MediaSettingsModal({
  visible,
  onClose,
  otherName,
  myReceiveEnabled,
  theirReceiveEnabled,
  onToggleMine,
}: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>Photo sharing</Text>

          <Text style={styles.body}>
            {myReceiveEnabled
              ? `${otherName} can send you photos in this chat. Turning this off blocks future photos — photos already shared stay visible until the chat ends.`
              : `Let ${otherName} send you photos in this chat? Photos stay hidden until you tap to view, and you can turn this off anytime.`}
          </Text>

          <View style={styles.statusBox}>
            <Text style={styles.statusLabel}>
              {theirReceiveEnabled
                ? `You can send photos to ${otherName}.`
                : `${otherName} hasn't enabled receiving photos yet.`}
            </Text>
          </View>

          <View style={styles.actions}>
            <Pressable
              style={styles.cancelBtn}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cancel"
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={styles.primaryBtn}
              onPress={() => {
                onToggleMine();
                onClose();
              }}
              accessibilityRole="button"
              accessibilityLabel={myReceiveEnabled ? 'Turn off photo sharing' : 'Allow photo sharing'}
            >
              <Text style={styles.primaryText}>{myReceiveEnabled ? 'Turn off' : 'Allow'}</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.xl,
    width: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  title: {
    fontFamily: typography.headline.fontFamily,
    fontSize: 18,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  body: {
    fontFamily: typography.body.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.88)',
  },
  statusBox: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  statusLabel: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  cancelBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  cancelText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 14,
    color: colors.textSecondary,
  },
  primaryBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  primaryText: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 14,
    color: '#FFFFFF',
  },
});
