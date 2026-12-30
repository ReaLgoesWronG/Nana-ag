import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '@/constants/theme';
import {
  REPORT_REASONS,
  blockUser,
  submitReport,
  type ReportReason,
  type ReportTargetType,
} from '@/hooks/useSafety';

type Props = {
  visible: boolean;
  onClose: () => void;
  reporterId: string;
  targetType: ReportTargetType;
  targetPostId?: string;
  targetChatId?: string;
  targetUserId?: string;
  targetName?: string;
  onSubmitted?: (didBlock: boolean) => void;
};

export default function ReportModal({
  visible,
  onClose,
  reporterId,
  targetType,
  targetPostId,
  targetChatId,
  targetUserId,
  targetName,
  onSubmitted,
}: Props) {
  const [selected, setSelected] = useState<ReportReason>('harassment');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await submitReport({
        reporterId,
        targetType,
        targetPostId,
        targetChatId,
        targetUserId,
        reason: selected,
      });

      if (alsoBlock && targetUserId && targetUserId !== reporterId) {
        await blockUser(reporterId, targetUserId);
      }

      onClose();
      onSubmitted?.(alsoBlock);
      Alert.alert(
        'Report received',
        alsoBlock
          ? 'Thanks for keeping Nana safe. This person has also been blocked.'
          : 'Thanks for keeping Nana safe. Our team will review this.',
      );
    } catch (err) {
      Alert.alert('Could not submit report', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={styles.card} onPress={() => {}}>
          <Text style={styles.title}>Report {targetName ? targetName : targetType}</Text>
          <Text style={styles.subtitle}>Reports are anonymous.</Text>

          <View style={styles.reasons}>
            {REPORT_REASONS.map((r) => {
              const active = selected === r.value;
              return (
                <Pressable
                  key={r.value}
                  style={[styles.reasonRow, active && styles.reasonRowActive]}
                  onPress={() => setSelected(r.value)}
                >
                  <Ionicons
                    name={active ? 'radio-button-on' : 'radio-button-off'}
                    size={18}
                    color={active ? colors.accent : colors.textSecondary}
                  />
                  <Text style={styles.reasonLabel}>{r.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {targetUserId && targetUserId !== reporterId && (
            <Pressable
              style={styles.blockRow}
              onPress={() => setAlsoBlock((b) => !b)}
            >
              <Ionicons
                name={alsoBlock ? 'checkbox' : 'square-outline'}
                size={20}
                color={alsoBlock ? colors.accent : colors.textSecondary}
              />
              <Text style={styles.blockLabel}>Also block this person quietly</Text>
            </Pressable>
          )}

          <View style={styles.actions}>
            <Pressable style={styles.cancelBtn} onPress={onClose} disabled={submitting}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.submitBtn} onPress={handleSubmit} disabled={submitting}>
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.submitText}>Submit report</Text>
              )}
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
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  title: {
    fontFamily: typography.headline.fontFamily,
    fontSize: 18,
    color: colors.textPrimary,
  },
  subtitle: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: spacing.md,
  },
  reasons: {
    gap: 6,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 9,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  reasonRowActive: {
    borderWidth: 1,
    borderColor: colors.accent,
  },
  reasonLabel: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 14,
    color: colors.textPrimary,
  },
  blockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingVertical: 4,
  },
  blockLabel: {
    fontFamily: typography.body.fontFamily,
    fontSize: 13,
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
  submitBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    minWidth: 112,
    alignItems: 'center',
  },
  submitText: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 14,
    color: '#FFFFFF',
  },
});
