import { useState, useEffect, useCallback, useRef } from 'react';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import { decode } from 'base64-arraybuffer';
import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import type { Tables } from '@/types/database';
import type { Post } from '@/lib/postUtils';

export type ChatRow = Tables<'chats'>;
export type ChatMessage = Tables<'chat_messages'>;
export type ChatPartnerProfile = Tables<'profiles'>;

let chatRoomSeq = 0;

export function useChat(chatId: string | null, currentUserId: string | null) {
  const [chat, setChat] = useState<ChatRow | null>(null);
  const [originPost, setOriginPost] = useState<Post | null>(null);
  const [partnerProfile, setPartnerProfile] = useState<ChatPartnerProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isFavorited, setIsFavorited] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const roomSubIdRef = useRef(++chatRoomSeq);

  const load = useCallback(async () => {
    if (!chatId || !currentUserId) return;
    setLoading(true);
    setError(null);

    try {
      const { data: chatData, error: chatErr } = await supabase
        .from('chats')
        .select('*')
        .eq('id', chatId)
        .single();

      if (chatErr || !chatData) throw chatErr ?? new Error('Chat not found.');
      setChat(chatData);

      const otherUserId =
        chatData.initiator_id === currentUserId ? chatData.recipient_id : chatData.initiator_id;

      const [postRes, partnerRes, msgsRes, favRes] = await Promise.all([
        supabase.from('posts').select('*').eq('id', chatData.post_id).maybeSingle(),
        supabase.from('profiles').select('*').eq('id', otherUserId).maybeSingle(),
        supabase
          .from('chat_messages')
          .select('*')
          .eq('chat_id', chatId)
          .order('created_at', { ascending: true }),
        supabase
          .from('chat_favorites')
          .select('chat_id')
          .eq('chat_id', chatId)
          .eq('user_id', currentUserId)
          .maybeSingle(),
      ]);

      if (postRes.data) setOriginPost(postRes.data);
      if (partnerRes.data) setPartnerProfile(partnerRes.data);
      if (msgsRes.error) throw msgsRes.error;
      setMessages(msgsRes.data ?? []);
      setIsFavorited(Boolean(favRes.data));

      // Mark read on open
      supabase.rpc('mark_chat_read', { p_chat_id: chatId }).then(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load chat.');
    } finally {
      setLoading(false);
    }
  }, [chatId, currentUserId]);

  useEffect(() => {
    load();
  }, [load]);

  // Realtime updates for messages and chat flags/status
  useEffect(() => {
    if (!chatId || !currentUserId) return;

    const channel = supabase
      .channel(`chat-room:${chatId}:${roomSubIdRef.current}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `chat_id=eq.${chatId}` },
        (payload) => {
          const incoming = payload.new as ChatMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });
          if (incoming.sender_id !== currentUserId) {
            supabase.rpc('mark_chat_read', { p_chat_id: chatId }).then(() => {});
          }
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'chat_messages', filter: `chat_id=eq.${chatId}` },
        (payload) => {
          const updated = payload.new as ChatMessage;
          setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        },
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'chats', filter: `id=eq.${chatId}` },
        (payload) => {
          setChat((prev) => (prev ? { ...prev, ...(payload.new as Partial<ChatRow>) } : prev));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [chatId, currentUserId]);

  const isInitiator = chat ? chat.initiator_id === currentUserId : false;
  const myReceiveEnabled = chat
    ? isInitiator
      ? chat.initiator_allows_media
      : chat.recipient_allows_media
    : false;
  const theirReceiveEnabled = chat
    ? isInitiator
      ? chat.recipient_allows_media
      : chat.initiator_allows_media
    : false;
  const otherUserId = chat
    ? isInitiator
      ? chat.recipient_id
      : chat.initiator_id
    : null;
  const otherUserName = chat
    ? isInitiator
      ? chat.recipient_display_name
      : chat.initiator_display_name
    : '';
  const hasPendingOutgoingRequest = messages.some(
    (m) => m.type === 'media_request' && m.sender_id === currentUserId && m.request_status === 'pending',
  );

  const sendMessage = useCallback(
    async (text: string) => {
      if (!chat || !currentUserId || chat.status !== 'active' || sending) return;
      const trimmed = text.trim();
      if (!trimmed) return;
      setSending(true);

      try {
        const { data, error: sendErr } = await supabase
          .from('chat_messages')
          .insert({
            chat_id: chat.id,
            sender_id: currentUserId,
            type: 'text',
            content: trimmed,
          })
          .select()
          .single();

        if (sendErr) throw sendErr;
        if (data) {
          setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]));
        }
      } finally {
        setSending(false);
      }
    },
    [chat, currentUserId, sending],
  );

  /** Directional media consent: request permission from the other participant */
  const requestMedia = useCallback(async () => {
    if (!chat || !currentUserId || chat.status !== 'active' || hasPendingOutgoingRequest) return;
    const { data, error: reqErr } = await supabase
      .from('chat_messages')
      .insert({
        chat_id: chat.id,
        sender_id: currentUserId,
        type: 'media_request',
        request_status: 'pending',
        content: '',
      })
      .select()
      .single();

    if (reqErr) throw reqErr;
    if (data) {
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]));
    }
  }, [chat, currentUserId, hasPendingOutgoingRequest]);

  /** Toggle MY own receive flag + post a status event in the timeline */
  const setMyReceiveEnabled = useCallback(
    async (nextVal: boolean) => {
      if (!chat || !currentUserId || chat.status !== 'active') return;
      const patch = isInitiator
        ? { initiator_allows_media: nextVal }
        : { recipient_allows_media: nextVal };
      const revertPatch = isInitiator
        ? { initiator_allows_media: !nextVal }
        : { recipient_allows_media: !nextVal };

      setChat((prev) => (prev ? { ...prev, ...patch } : prev));
      const { error: updErr } = await supabase
        .from('chats')
        .update(patch)
        .eq('id', chat.id);

      if (updErr) {
        setChat((prev) => (prev ? { ...prev, ...revertPatch } : prev));
        throw updErr;
      }

      await supabase.from('chat_messages').insert({
        chat_id: chat.id,
        sender_id: currentUserId,
        type: 'media_status',
        event_kind: nextVal ? 'media_enabled' : 'media_disabled',
        content: '',
      });
    },
    [chat, currentUserId, isInitiator],
  );

  const respondToMediaRequest = useCallback(
    async (messageId: string, allow: boolean) => {
      if (!chat || !currentUserId) return;
      const status = allow ? 'allowed' : 'declined';

      const { error: updErr } = await supabase
        .from('chat_messages')
        .update({ request_status: status })
        .eq('id', messageId);

      if (updErr) throw updErr;
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, request_status: status } : m)),
      );

      if (allow && !myReceiveEnabled) {
        await setMyReceiveEnabled(true);
      }
    },
    [chat, currentUserId, myReceiveEnabled, setMyReceiveEnabled],
  );

  /** Pick and upload a photo using Android-safe base64 -> ArrayBuffer upload */
  const pickAndSendImage = useCallback(async () => {
    if (!chat || !currentUserId || chat.status !== 'active' || !theirReceiveEnabled || uploadingImage) {
      return;
    }

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      throw new Error('Photo library permission is needed to share images.');
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.78,
      base64: true,
    });

    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];
    setUploadingImage(true);

    try {
      let base64 = asset.base64;
      if (!base64 && Platform.OS !== 'web') {
        base64 = await FileSystem.readAsStringAsync(asset.uri, {
          encoding: 'base64',
        });
      }
      if (!base64) throw new Error('Could not read selected image.');

      const mime = asset.mimeType ?? 'image/jpeg';
      const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
      const storagePath = `${chat.id}/${currentUserId}/${Date.now()}.${ext}`;

      const { error: upErr } = await supabase.storage
        .from('chat-images')
        .upload(storagePath, decode(base64), {
          contentType: mime,
          upsert: false,
        });

      if (upErr) throw upErr;

      const { data: msg, error: msgErr } = await supabase
        .from('chat_messages')
        .insert({
          chat_id: chat.id,
          sender_id: currentUserId,
          type: 'image',
          content: '',
          image_path: storagePath,
        })
        .select()
        .single();

      if (msgErr) throw msgErr;
      if (msg) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    } finally {
      setUploadingImage(false);
    }
  }, [chat, currentUserId, theirReceiveEnabled, uploadingImage]);

  const reactToMessage = useCallback(async (messageId: string, emoji: string | null) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, reaction_emoji: emoji } : m)),
    );
    await supabase.from('chat_messages').update({ reaction_emoji: emoji }).eq('id', messageId);
  }, []);

  const toggleFavorite = useCallback(async () => {
    if (!chat || !currentUserId) return;
    const next = !isFavorited;
    setIsFavorited(next);

    try {
      if (next) {
        const { error: err } = await supabase
          .from('chat_favorites')
          .insert({ chat_id: chat.id, user_id: currentUserId });
        if (err) throw err;
      } else {
        const { error: err } = await supabase
          .from('chat_favorites')
          .delete()
          .eq('chat_id', chat.id)
          .eq('user_id', currentUserId);
        if (err) throw err;
      }
    } catch {
      setIsFavorited(!next);
    }
  }, [chat, currentUserId, isFavorited]);

  /** Calls server-side `end-chat` Edge Function to wipe BOTH sides' photos & freeze text */
  const endChat = useCallback(async () => {
    if (!chat) return;
    const { data, error: fnErr } = await supabase.functions.invoke('end-chat', {
      body: { chat_id: chat.id },
    });
    if (fnErr || data?.error) {
      throw new Error(data?.error ?? fnErr?.message ?? 'Could not end chat.');
    }
    await load();
  }, [chat, load]);

  const hideEndedChat = useCallback(async () => {
    if (!chat) return;
    const { error: rpcErr } = await supabase.rpc('hide_chat', { p_chat_id: chat.id });
    if (rpcErr) throw rpcErr;
  }, [chat]);

  return {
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
    refresh: load,
  };
}

/**
 * Helper to find or create a 1:1 chat for a given L0 post or L1 reply.
 */
export async function openOrCreateChat(
  post: Post,
  currentUserId: string,
  myDisplayName: string,
): Promise<string> {
  // Check existing chat in either direction
  const { data: existing, error: fetchErr } = await supabase
    .from('chats')
    .select('id')
    .eq('post_id', post.id)
    .or(
      `and(initiator_id.eq.${currentUserId},recipient_id.eq.${post.user_id}),and(initiator_id.eq.${post.user_id},recipient_id.eq.${currentUserId})`,
    )
    .maybeSingle();

  if (fetchErr) throw fetchErr;
  if (existing) return existing.id;

  const { data: created, error: createErr } = await supabase
    .from('chats')
    .insert({
      post_id: post.id,
      initiator_id: currentUserId,
      recipient_id: post.user_id,
      initiator_display_name: myDisplayName,
      recipient_display_name: post.display_name,
    })
    .select('id')
    .single();

  if (createErr || !created) {
    throw new Error(createErr?.message ?? 'Could not start chat.');
  }
  return created.id;
}
