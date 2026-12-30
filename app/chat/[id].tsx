import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeInDown,
  FadeInUp,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { colors, radius, spacing, tabularNums, typography } from '@/constants/theme';
import { getSwatchColor } from '@/constants/backgrounds';
import { formatProfilePills } from '@/lib/profileFields';
import { relativeTime } from '@/lib/postUtils';
import { supabase } from '@/lib/supabase';
import { useProfile } from '@/context/AuthContext';
import { useChat, type ChatMessage } from '@/hooks/useChat';
import { useKeyboardAvoidance } from '@/hooks/useKeyboardAvoidance';
import { blockUser } from '@/hooks/useSafety';
import { haptics } from '@/lib/haptics';
import MediaSettingsModal from '@/components/MediaSettingsModal';
import ImageLightboxModal from '@/components/ImageLightboxModal';
import ReportModal from '@/components/ReportModal';

const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '🔥', '👍'];

function ObscuredPhotoBubble({
  storagePath,
  isMine,
  onOpenLightbox,
}: {
  storagePath: string;
  isMine: boolean;
  onOpenLightbox: (signedUrl: string) => void;
}) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);

  const handleTap = async () => {
    haptics.pop();
    if (signedUrl) {
      onOpenLightbox(signedUrl);
      return;
    }
    setLoadingUrl(true);
    const { data } = await supabase.storage
      .from('chat-images')
      .createSignedUrl(storagePath, 3600);
    setLoadingUrl(false);
    if (data?.signedUrl) {
      setSignedUrl(data.signedUrl);
      onOpenLightbox(data.signedUrl);
    } else {
      Alert.alert('Photo unavailable', 'This photo could not be loaded.');
    }
  };

  return (
    <Pressable
      onPress={handleTap}
      style={[styles.photoCard, isMine && styles.photoCardMine]}
      accessibilityRole="button"
      accessibilityLabel="Tap to view photo in lightbox"
    >
      {loadingUrl ? (
        <ActivityIndicator color={colors.accent} />
      ) : (
        <>
          <Ionicons name="eye-off-outline" size={24} color="rgba(255,255,255,0.85)" />
          <Text style={styles.photoCardTitle}>Photo hidden</Text>
          <Text style={styles.photoCardSub}>Tap to view</Text>
        </>
      )}
    </Pressable>
  );
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const profile = useProfile();

  const {
    chat,
    originPost,
    partnerProfile,
    messages,
    isFavorited,
    loading,
    sending,
    uploadingImage,
    error,
    myReceiveEnabled,
    theirReceiveEnabled,
    otherUserId,
    otherUserName,
    hasPendingOutgoingRequest,
    sendMessage,
    requestMedia,
    setMyReceiveEnabled,
    respondToMediaRequest,
    pickAndSendImage,
    reactToMessage,
    toggleFavorite,
    endChat,
    hideEndedChat,
  } = useChat(id ?? null, profile?.id ?? null);

  const [draft, setDraft] = useState('');
  const [showMediaModal, setShowMediaModal] = useState(false);
  const [lightboxUri, setLightboxUri] = useState<string | null>(null);
  const [reactingMessageId, setReactingMessageId] = useState<string | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);
  const {
    containerRef,
    keyboardVisible,
    paddingBottom: keyboardPaddingBottom,
    onContainerLayout,
  } = useKeyboardAvoidance();

  const listRef = useRef<FlatList<ChatMessage>>(null);
  const prevTheirReceiveRef = useRef(theirReceiveEnabled);
  const attachPulseScale = useSharedValue(1);

  // Photo consent unlock pulse when partner enables receiving photos!
  useEffect(() => {
    if (theirReceiveEnabled && !prevTheirReceiveRef.current) {
      haptics.success();
      attachPulseScale.value = withSequence(
        withSpring(1.26, { damping: 9, stiffness: 320 }),
        withSpring(0.95, { damping: 12, stiffness: 280 }),
        withSpring(1.16, { damping: 10, stiffness: 300 }),
        withSpring(1, { damping: 14, stiffness: 240 }),
      );
    }
    prevTheirReceiveRef.current = theirReceiveEnabled;
  }, [theirReceiveEnabled, attachPulseScale]);

  const attachAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: attachPulseScale.value }],
  }));

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
    }
  }, [messages.length]);

  const isEnded = chat?.status === 'ended' || chat?.status === 'blocked';
  const vibePills = formatProfilePills(partnerProfile);
  const originSwatch = originPost
    ? getSwatchColor(originPost.background_type, originPost.background_value)
    : colors.accent;

  const handleSend = async () => {
    if (!draft.trim()) return;
    haptics.pop();
    const text = draft;
    setDraft('');
    try {
      await sendMessage(text);
    } catch (err) {
      setDraft(text);
      Alert.alert('Message failed', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const handleAttachPress = async () => {
    if (isEnded) return;
    if (theirReceiveEnabled) {
      try {
        await pickAndSendImage();
      } catch (err) {
        Alert.alert('Photo upload failed', err instanceof Error ? err.message : 'Try again.');
      }
    } else if (!hasPendingOutgoingRequest) {
      try {
        await requestMedia();
      } catch (err) {
        Alert.alert('Could not request', err instanceof Error ? err.message : 'Try again.');
      }
    }
  };

  const handleConfirmEndChat = () => {
    Alert.alert(
      'End this chat?',
      'No new messages can be sent, and all shared photos will be permanently deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'End Chat',
          style: 'destructive',
          onPress: async () => {
            try {
              await endChat();
              haptics.warning();
            } catch (err) {
              Alert.alert('Error', err instanceof Error ? err.message : 'Could not end chat.');
            }
          },
        },
      ],
    );
  };

  const handleHeaderMenu = () => {
    if (!profile || !otherUserId) return;
    const buttons: { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void }[] = [
      { text: 'Photo sharing settings', onPress: () => setShowMediaModal(true) },
    ];

    if (!isEnded) {
      buttons.push({
        text: 'End Chat',
        style: 'destructive',
        onPress: handleConfirmEndChat,
      });
    }

    buttons.push(
      {
        text: 'Report chat',
        onPress: () => setShowReportModal(true),
      },
      {
        text: 'Block user',
        style: 'destructive',
        onPress: () => {
          Alert.alert(
            `Block ${otherUserName}?`,
            'They will be moved to your Blocked list quietly and will no longer see your posts.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Block',
                style: 'destructive',
                onPress: async () => {
                  try {
                    await blockUser(profile.id, otherUserId);
                    router.back();
                  } catch (err) {
                    Alert.alert('Error', err instanceof Error ? err.message : 'Could not block.');
                  }
                },
              },
            ],
          );
        },
      },
      { text: 'Cancel', style: 'cancel' },
    );

    Alert.alert(otherUserName || 'Chat options', undefined, buttons);
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isMine = item.sender_id === profile?.id;

    // 1. System event (e.g. chat_ended)
    if (item.type === 'system') {
      const actor = isMine ? 'You' : otherUserName;
      const text =
        item.event_kind === 'chat_ended'
          ? `${actor} ended this chat. Shared photos were deleted.`
          : item.content;
      return (
        <View style={styles.systemLine}>
          <Text style={styles.systemText}>{text}</Text>
        </View>
      );
    }

    // 2. Media status event (tappable -> opens MediaSettingsModal)
    if (item.type === 'media_status') {
      const actor = isMine ? 'You' : otherUserName;
      const text =
        item.event_kind === 'media_enabled'
          ? `${actor} enabled photo sharing`
          : `${actor} turned off photo sharing`;
      return (
        <Pressable style={styles.systemLine} onPress={() => setShowMediaModal(true)}>
          <Text style={styles.statusEventText}>{text}</Text>
        </Pressable>
      );
    }

    // 3. Directional media request (non-blocking inline card)
    if (item.type === 'media_request') {
      const status = item.request_status ?? 'pending';
      return (
        <Pressable style={styles.requestCard} onPress={() => setShowMediaModal(true)}>
          <View style={styles.requestHeader}>
            <Ionicons name="image-outline" size={16} color={colors.accent} />
            <Text style={styles.requestTitle}>
              {isMine ? 'Photo sharing request' : `${otherUserName} wants to share photos`}
            </Text>
          </View>

          {isMine ? (
            <Text style={styles.requestSub}>
              {status === 'pending'
                ? 'Request sent. Waiting for them to allow.'
                : status === 'allowed'
                  ? 'Allowed. You can now send photos.'
                  : 'Declined.'}
            </Text>
          ) : status === 'pending' && !isEnded ? (
            <View style={styles.requestActions}>
              <Pressable
                style={styles.declineBtn}
                onPress={() => respondToMediaRequest(item.id, false)}
              >
                <Text style={styles.declineText}>Decline</Text>
              </Pressable>
              <Pressable
                style={styles.allowBtn}
                onPress={() => {
                  haptics.success();
                  respondToMediaRequest(item.id, true);
                }}
              >
                <Text style={styles.allowText}>Allow</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={styles.requestSub}>
              {status === 'allowed' ? 'You allowed photo sharing.' : 'Declined.'}
            </Text>
          )}
        </Pressable>
      );
    }

    // 4. Text or Image bubble with spring entrance + long-press lift
    const isImage = item.type === 'image';
    const isSelectedForReaction = reactingMessageId === item.id;

    return (
      <Animated.View
        entering={FadeInUp.duration(210)}
        style={[
          styles.bubbleRow,
          isMine && styles.bubbleRowMine,
          isSelectedForReaction && { transform: [{ scale: 1.04 }] },
        ]}
      >
        <View style={styles.bubbleCol}>
          <Pressable
            onLongPress={() => {
              haptics.thud();
              setReactingMessageId(item.id);
            }}
            delayLongPress={300}
          >
            {isImage ? (
              item.image_deleted || !item.image_path ? (
                <View style={[styles.bubble, styles.bubbleDeleted]}>
                  <Text style={styles.deletedText}>Photo deleted</Text>
                </View>
              ) : (
                <ObscuredPhotoBubble
                  storagePath={item.image_path}
                  isMine={isMine}
                  onOpenLightbox={setLightboxUri}
                />
              )
            ) : (
              <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleTheirs]}>
                <Text style={styles.bubbleText}>{item.content}</Text>
              </View>
            )}
          </Pressable>

          {item.reaction_emoji && (
            <Animated.View entering={ZoomIn.springify().damping(12).stiffness(320)}>
              <Pressable
                onPress={() => {
                  haptics.tick();
                  reactToMessage(item.id, null);
                }}
                style={[styles.reactionChip, isMine && styles.reactionChipMine]}
              >
                <Text style={styles.reactionEmoji}>{item.reaction_emoji}</Text>
              </Pressable>
            </Animated.View>
          )}
        </View>
      </Animated.View>
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  if (error || !chat) {
    return (
      <View style={[styles.container, styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>{error ?? 'Chat not found.'}</Text>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      ref={containerRef}
      onLayout={onContainerLayout}
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          paddingBottom: keyboardPaddingBottom,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={26} color={colors.textPrimary} />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={styles.headerName} numberOfLines={1}>
            {otherUserName}
          </Text>
          {isEnded && <Text style={styles.endedLabel}>Ended</Text>}
        </View>

        <Pressable
          onPress={() => {
            haptics.pop();
            toggleFavorite();
          }}
          hitSlop={10}
          accessibilityLabel="Toggle favorite"
        >
          <Ionicons
            name={isFavorited ? 'star' : 'star-outline'}
            size={21}
            color={isFavorited ? colors.accent : colors.textSecondary}
          />
        </Pressable>

        <Pressable onPress={handleHeaderMenu} hitSlop={10} accessibilityLabel="Chat menu">
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.textPrimary} />
        </Pressable>
      </View>

      {/* Context strip: originating confession + partner vibe pills (shown ONLY in chat!) */}
      <View style={styles.contextStrip}>
        {originPost && (
          <Pressable
            style={styles.originRow}
            onPress={() => router.push(`/post/${originPost.root_post_id ?? originPost.id}`)}
          >
            <View style={[styles.originSwatch, { backgroundColor: originSwatch }]} />
            <Text style={styles.originText} numberOfLines={2}>
              &ldquo;{originPost.content}&rdquo;
            </Text>
            <Text style={styles.originTime}>{relativeTime(originPost.created_at)}</Text>
          </Pressable>
        )}

        {vibePills.length > 0 && (
          <View style={styles.vibeRow}>
            {vibePills.map((pill) => (
              <View key={pill} style={styles.vibePill}>
                <Text style={styles.vibePillText}>{pill}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Reaction quick bar */}
      {reactingMessageId && (
        <Animated.View entering={FadeInDown.duration(170)} style={styles.reactionBar}>
          {QUICK_REACTIONS.map((emoji) => (
            <Pressable
              key={emoji}
              style={styles.reactionOption}
              onPress={() => {
                haptics.pop();
                reactToMessage(reactingMessageId, emoji);
                setReactingMessageId(null);
              }}
            >
              <Text style={{ fontSize: 22 }}>{emoji}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => setReactingMessageId(null)} hitSlop={8}>
            <Ionicons name="close" size={18} color={colors.textSecondary} />
          </Pressable>
        </Animated.View>
      )}

      {/* Timeline */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.messagesList}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyChat}>
            <Text style={styles.emptyChatText}>
              Say hi to {otherUserName}. Keep it kind & anonymous.
            </Text>
          </View>
        }
      />

      {/* Footer: Composer OR Read-only Ended Bar */}
      {isEnded ? (
        <View style={[styles.endedFooter, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Text style={styles.endedFooterText}>This chat has ended.</Text>
          <Pressable
            style={styles.removeBtn}
            onPress={async () => {
              try {
                await hideEndedChat();
                router.back();
              } catch (err) {
                Alert.alert('Error', err instanceof Error ? err.message : 'Could not remove chat.');
              }
            }}
          >
            <Text style={styles.removeBtnText}>Remove from my chats</Text>
          </Pressable>
        </View>
      ) : (
        <View
          style={[
            styles.composer,
            { paddingBottom: keyboardVisible ? 8 : Math.max(insets.bottom, 10) },
          ]}
        >
          <Animated.View style={attachAnimStyle}>
            <Pressable
              style={[
                styles.attachBtn,
                theirReceiveEnabled && styles.attachBtnEnabled,
                hasPendingOutgoingRequest && styles.attachBtnPending,
              ]}
              onPress={handleAttachPress}
              disabled={uploadingImage || hasPendingOutgoingRequest}
              accessibilityLabel={
                theirReceiveEnabled
                  ? 'Send a photo'
                  : hasPendingOutgoingRequest
                    ? 'Photo request pending'
                    : 'Request permission to send photos'
              }
            >
              {uploadingImage ? (
                <ActivityIndicator size="small" color={colors.accent} />
              ) : (
                <Ionicons
                  name={theirReceiveEnabled ? 'image-outline' : 'attach'}
                  size={21}
                  color={
                    theirReceiveEnabled
                      ? colors.accent
                      : hasPendingOutgoingRequest
                        ? colors.textTertiary
                        : colors.textSecondary
                  }
                />
              )}
            </Pressable>
          </Animated.View>

          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={setDraft}
            placeholder="Message…"
            placeholderTextColor={colors.textSecondary}
            multiline
            maxLength={2000}
          />

          <Pressable
            style={[styles.sendBtn, (!draft.trim() || sending) && styles.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!draft.trim() || sending}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
            )}
          </Pressable>
        </View>
      )}

      {/* Centered Media Settings Modal */}
      <MediaSettingsModal
        visible={showMediaModal}
        onClose={() => setShowMediaModal(false)}
        otherName={otherUserName}
        myReceiveEnabled={myReceiveEnabled}
        theirReceiveEnabled={theirReceiveEnabled}
        onToggleMine={() => setMyReceiveEnabled(!myReceiveEnabled)}
      />

      {/* Fit-to-screen Photo Lightbox */}
      <ImageLightboxModal uri={lightboxUri} onClose={() => setLightboxUri(null)} />

      {/* Report Modal */}
      {profile && otherUserId && (
        <ReportModal
          visible={showReportModal}
          onClose={() => setShowReportModal(false)}
          reporterId={profile.id}
          targetType="chat"
          targetChatId={chat.id}
          targetUserId={otherUserId}
          targetName={otherUserName}
          onSubmitted={(didBlock) => {
            if (didBlock) router.back();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  errorText: {
    fontFamily: typography.body.fontFamily,
    fontSize: 14,
    color: colors.textSecondary,
  },
  backBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  backBtnText: {
    fontFamily: typography.bodyMed.fontFamily,
    color: colors.textPrimary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
    gap: spacing.md,
  },
  headerCenter: {
    flex: 1,
  },
  headerName: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 16,
    color: colors.textPrimary,
  },
  endedLabel: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
  },
  contextStrip: {
    backgroundColor: colors.surfaceAlt,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    gap: spacing.sm,
  },
  originRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  originSwatch: {
    width: 10,
    height: 28,
    borderRadius: 5,
  },
  originText: {
    flex: 1,
    fontFamily: typography.body.fontFamily,
    fontSize: 12,
    color: 'rgba(255,255,255,0.82)',
  },
  originTime: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textTertiary,
    ...tabularNums,
  },
  vibeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  vibePill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  vibePillText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
  },
  reactionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  reactionOption: {
    padding: 4,
  },
  messagesList: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.sm,
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  emptyChat: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyChatText: {
    fontFamily: typography.body.fontFamily,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  systemLine: {
    alignItems: 'center',
    paddingVertical: spacing.xs + 2,
  },
  systemText: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  statusEventText: {
    fontFamily: typography.captionMed.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
    textDecorationLine: 'underline',
  },
  requestCard: {
    alignSelf: 'center',
    width: '88%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    gap: spacing.sm,
    marginVertical: spacing.xs,
  },
  requestHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  requestTitle: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 13,
    color: colors.textPrimary,
    flex: 1,
  },
  requestSub: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
  },
  requestActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
  },
  declineBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  declineText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 13,
    color: colors.textSecondary,
  },
  allowBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  allowText: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 13,
    color: '#FFFFFF',
  },
  bubbleRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  bubbleRowMine: {
    justifyContent: 'flex-end',
  },
  bubbleCol: {
    maxWidth: '78%',
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleMine: {
    backgroundColor: colors.accent,
    borderBottomRightRadius: 4,
  },
  bubbleTheirs: {
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 4,
  },
  bubbleDeleted: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  bubbleText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: '#FFFFFF',
  },
  deletedText: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
  photoCard: {
    width: 180,
    height: 140,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  photoCardMine: {
    borderColor: colors.accent,
  },
  photoCardTitle: {
    fontFamily: typography.subhead.fontFamily,
    fontSize: 13,
    color: colors.textPrimary,
  },
  photoCardSub: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 11,
    color: colors.textSecondary,
  },
  reactionChip: {
    alignSelf: 'flex-start',
    marginTop: -6,
    marginLeft: 8,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.background,
  },
  reactionChipMine: {
    alignSelf: 'flex-end',
    marginLeft: 0,
    marginRight: 8,
  },
  reactionEmoji: {
    fontSize: 13,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderSubtle,
    backgroundColor: colors.background,
  },
  attachBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachBtnEnabled: {
    backgroundColor: colors.accentSoft,
  },
  attachBtnPending: {
    opacity: 0.5,
  },
  input: {
    flex: 1,
    minHeight: 38,
    maxHeight: 110,
    backgroundColor: colors.surface,
    borderRadius: 19,
    paddingHorizontal: 14,
    paddingVertical: 9,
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
  endedFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    alignItems: 'center',
    gap: spacing.sm,
  },
  endedFooterText: {
    fontFamily: typography.caption.fontFamily,
    fontSize: 12,
    color: colors.textSecondary,
  },
  removeBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  removeBtnText: {
    fontFamily: typography.bodyMed.fontFamily,
    fontSize: 13,
    color: colors.textPrimary,
  },
});
