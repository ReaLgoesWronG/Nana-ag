import { supabase } from './supabase';
import type { Post } from './postUtils';
import type { BackgroundType, CardFinish, CardShade } from '@/constants/backgrounds';
import type { CardFontId } from '@/constants/cardFonts';

export type SubmitPostInput = {
  display_name: string;
  content: string;
  parent_post_id?: string | null;
  background_type: BackgroundType;
  background_value: string;
  card_finish: CardFinish;
  card_shade?: CardShade;
  card_font?: CardFontId;
  location_label?: string | null;
  allow_dms: boolean;
  is_sensitive: boolean;
};

export type SubmitPostResult = {
  post: Post;
  autoSensitive: boolean;
};

/**
 * Submits a confession or reply through the server-side `moderate-post`
 * Edge Function (anti-spam links/handles filter + optional OpenAI moderation).
 */
export async function submitModeratedPost(input: SubmitPostInput): Promise<SubmitPostResult> {
  const { data, error } = await supabase.functions.invoke('moderate-post', {
    body: input,
  });

  if (error) {
    // Attempt to surface structured error from Edge Function body
    const contextBody = (error as { context?: Response }).context;
    if (contextBody) {
      try {
        const parsed = await contextBody.json();
        if (parsed?.error) throw new Error(parsed.error);
      } catch (inner) {
        if (inner instanceof Error && inner.message !== error.message) throw inner;
      }
    }
    throw new Error(error.message || 'Could not publish right now. Please try again.');
  }

  if (!data?.post) {
    throw new Error((data as { error?: string } | null)?.error ?? 'Could not publish right now.');
  }

  return {
    post: data.post as Post,
    autoSensitive: Boolean(data.auto_sensitive),
  };
}
