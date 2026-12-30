import { supabase } from '@/lib/supabase';
import type { Enums } from '@/types/database';

export type ReportReason = Enums<'report_reason'>;
export type ReportTargetType = Enums<'report_target_type'>;

export const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'spam', label: 'Spam or external solicitation' },
  { value: 'explicit_content', label: 'Unwanted explicit content' },
  { value: 'hate_speech', label: 'Hate speech or slurs' },
  { value: 'self_harm', label: 'Self-harm or danger' },
  { value: 'other', label: 'Something else' },
];

export async function blockUser(blockerId: string, blockedId: string): Promise<void> {
  const { error } = await supabase
    .from('blocks')
    .upsert({ blocker_id: blockerId, blocked_id: blockedId }, { onConflict: 'blocker_id,blocked_id' });
  if (error) throw error;
}

export async function unblockUser(blockerId: string, blockedId: string): Promise<void> {
  const { error } = await supabase
    .from('blocks')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedId);
  if (error) throw error;
}

export async function submitReport(params: {
  reporterId: string;
  targetType: ReportTargetType;
  targetPostId?: string;
  targetChatId?: string;
  targetUserId?: string;
  reason: ReportReason;
  details?: string;
}): Promise<void> {
  const { error } = await supabase.from('reports').insert({
    reporter_id: params.reporterId,
    target_type: params.targetType,
    target_post_id: params.targetPostId ?? null,
    target_chat_id: params.targetChatId ?? null,
    target_user_id: params.targetUserId ?? null,
    reason: params.reason,
    details: params.details?.trim() || null,
  });
  if (error) throw error;
}
