import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { pickRandomReplyGradient, serializeBackground } from '@/constants/backgrounds';
import { submitModeratedPost } from '@/lib/moderation';
import { haptics } from '@/lib/haptics';
import { useProfile, useUserSettings } from '@/context/AuthContext';
import type { Post } from '@/lib/postUtils';

type Props = {
  rootPostId: string;
  replyTarget: Post | null;
  onClearTarget: () => void;
  onPosted: () => void;
};

export default function ReplyComposer({
  rootPostId,
  replyTarget,
  onClearTarget,
  onPosted,
}: Props) {
  const profile = useProfile();
  const settings = useUserSettings();
  const [draft, setDraft] = useState('');
  const [allowDms, setAllowDms] = useState(settings?.default_allow_dms ?? true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isL2 = Boolean(replyTarget);
  const parentId = replyTarget ? replyTarget.id : rootPostId;
  const remaining = 280 - draft.length;

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed || !profile || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const bg = serializeBackground(pickRandomReplyGradient());
      await submitModeratedPost({
        display_name: profile.display_name,
        content: trimmed,
        parent_post_id: parentId,
        background_type: bg.background_type,
        background_value: bg.background_value,
        card_finish: 'matte',
        allow_dms: isL2 ? false : allowDms,
        is_sensitive: false,
      });

      haptics.success();
      setDraft('');
      onPosted();
    } catch (err) {
      haptics.error();
      // Preserve draft so the user never loses what they typed
      setError(err instanceof Error ? err.message : 'Failed to post reply.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.wrapper}>
      {replyTarget && (
        <View style={styles.targetBanner}>
          <Text style={styles.targetText} numberOfLines={1}>
            Replying to <Text style={styles.targetName}>{replyTarget.display_name}</Text>
          </Text>
          <Pressable onPress={onClearTarget} hitSlop={8} accessibilityLabel="Cancel reply target">
            <Ionicons name="close-circle" size={16} color={colors.textSecondary} />
          </Pressable>
        </View>
      )}

      {error && <Text style={styles.errorText}>{error}</Text>}

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={(t) => {
            setDraft(t);
            if (error) setError(null);
          }}
          placeholder={replyTarget ? `Reply to ${replyTarget.display_name}…` : 'Add an anonymous reply…'}
          placeholderTextColor={colors.textSecondary}
          multiline
          maxLength={280}
          editable={!submitting}
        />

        <Pressable
          style={[styles.sendBtn, (!draft.trim() || submitting) && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!draft.trim() || submitting}
          accessibilityRole="button"
          accessibilityLabel="Post reply"
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
          )}
        </Pressable>
      </View>

      <View style={styles.controlsRow}>
        {!isL2 ? (
          <Pressable
            style={[styles.dmToggle, !allowDms && styles.dmToggleOff]}
            onPress={() => {
              haptics.tick();
              setAllowDms((v) => !v);
            }}
            accessibilityRole="switch"
            accessibilityState={{ checked: allowDms }}
          >
            <Ionicons
              name={allowDms ? 'chatbubble-outline' : 'lock-closed-outline'}
              size={12}
              color={allowDms ? colors.textPrimary : colors.textSecondary}
            />
            <Text style={[styles.dmToggleText, !allowDms && styles.dmToggleTextOff]}>
              {allowDms ? 'DMs open on this reply' : 'DMs off on this reply'}
            </Text>
          </Pressable>
        ) : (
          <Text style={styles.l2Hint}>Nested replies don&apos;t support DMs</Text>
        )}

        {draft.length > 220 && (
          <Text style={[styles.counter, remaining <= 20 && styles.counterWarn]}>
            {remaining}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: 6,
  },
  targetBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
  },
  targetText: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
    flex: 1,
    marginRight: spacing.sm,
  },
  targetName: {
    color: colors.textPrimary,
    fontFamily: typography.captionMed.fontFamily,
  },
  errorText: {
    fontFamily: typography.body.fontFamily,
    fontSize: 12,
    color: colors.error,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 104,
    backgroundColor: colors.surface,
    borderRadius: 20,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    color: colors.textPrimary,
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 14,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: colors.surfaceElevated,
    opacity: 0.6,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  dmToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  dmToggleOff: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  dmToggleText: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textPrimary,
  },
  dmToggleTextOff: {
    color: colors.textSecondary,
  },
  l2Hint: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textTertiary,
  },
  counter: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
  },
  counterWarn: {
    color: colors.warning,
  },
});
