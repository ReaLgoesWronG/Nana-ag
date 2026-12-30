export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_favorites: {
        Row: {
          chat_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          chat_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_favorites_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          chat_id: string
          content: string
          created_at: string
          event_kind: Database["public"]["Enums"]["media_event_kind"] | null
          id: string
          image_deleted: boolean
          image_path: string | null
          reaction_emoji: string | null
          request_status:
            | Database["public"]["Enums"]["media_request_status"]
            | null
          sender_id: string
          type: Database["public"]["Enums"]["chat_message_type"]
        }
        ComputedFields: never
        Insert: {
          chat_id: string
          content?: string
          created_at?: string
          event_kind?: Database["public"]["Enums"]["media_event_kind"] | null
          id?: string
          image_deleted?: boolean
          image_path?: string | null
          reaction_emoji?: string | null
          request_status?:
            | Database["public"]["Enums"]["media_request_status"]
            | null
          sender_id: string
          type?: Database["public"]["Enums"]["chat_message_type"]
        }
        Update: {
          chat_id?: string
          content?: string
          created_at?: string
          event_kind?: Database["public"]["Enums"]["media_event_kind"] | null
          id?: string
          image_deleted?: boolean
          image_path?: string | null
          reaction_emoji?: string | null
          request_status?:
            | Database["public"]["Enums"]["media_request_status"]
            | null
          sender_id?: string
          type?: Database["public"]["Enums"]["chat_message_type"]
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chats: {
        Row: {
          created_at: string
          ended_at: string | null
          ended_by: string | null
          id: string
          initiator_allows_media: boolean
          initiator_display_name: string
          initiator_hidden_at: string | null
          initiator_id: string
          initiator_last_read_at: string
          last_message_at: string
          last_message_preview: string | null
          message_count: number
          post_id: string
          recipient_allows_media: boolean
          recipient_display_name: string
          recipient_hidden_at: string | null
          recipient_id: string
          recipient_last_read_at: string
          status: Database["public"]["Enums"]["chat_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          initiator_allows_media?: boolean
          initiator_display_name: string
          initiator_hidden_at?: string | null
          initiator_id: string
          initiator_last_read_at?: string
          last_message_at?: string
          last_message_preview?: string | null
          message_count?: number
          post_id: string
          recipient_allows_media?: boolean
          recipient_display_name: string
          recipient_hidden_at?: string | null
          recipient_id: string
          recipient_last_read_at?: string
          status?: Database["public"]["Enums"]["chat_status"]
        }
        Update: {
          created_at?: string
          ended_at?: string | null
          ended_by?: string | null
          id?: string
          initiator_allows_media?: boolean
          initiator_display_name?: string
          initiator_hidden_at?: string | null
          initiator_id?: string
          initiator_last_read_at?: string
          last_message_at?: string
          last_message_preview?: string | null
          message_count?: number
          post_id?: string
          recipient_allows_media?: boolean
          recipient_display_name?: string
          recipient_hidden_at?: string | null
          recipient_id?: string
          recipient_last_read_at?: string
          status?: Database["public"]["Enums"]["chat_status"]
        }
        Relationships: [
          {
            foreignKeyName: "chats_ended_by_fkey"
            columns: ["ended_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_initiator_id_fkey"
            columns: ["initiator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chats_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_display_name: string | null
          actor_id: string | null
          chat_id: string | null
          created_at: string
          id: string
          is_read: boolean
          post_id: string | null
          preview_text: string | null
          recipient_id: string
          type: Database["public"]["Enums"]["notification_type"]
        }
        ComputedFields: never
        Insert: {
          actor_display_name?: string | null
          actor_id?: string | null
          chat_id?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          post_id?: string | null
          preview_text?: string | null
          recipient_id: string
          type: Database["public"]["Enums"]["notification_type"]
        }
        Update: {
          actor_display_name?: string | null
          actor_id?: string | null
          chat_id?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          post_id?: string | null
          preview_text?: string | null
          recipient_id?: string
          type?: Database["public"]["Enums"]["notification_type"]
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          allow_dms: boolean
          background_type: Database["public"]["Enums"]["background_type"]
          background_value: string
          card_finish: Database["public"]["Enums"]["card_finish_type"]
          card_font: string
          card_shade: Database["public"]["Enums"]["card_shade_type"]
          chat_count: number
          content: string
          created_at: string
          depth: number
          display_name: string
          id: string
          is_removed: boolean
          is_sensitive: boolean
          like_count: number
          location_label: string | null
          parent_post_id: string | null
          reply_count: number
          root_post_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allow_dms?: boolean
          background_type?: Database["public"]["Enums"]["background_type"]
          background_value: string
          card_finish?: Database["public"]["Enums"]["card_finish_type"]
          card_font?: string
          card_shade?: Database["public"]["Enums"]["card_shade_type"]
          chat_count?: number
          content: string
          created_at?: string
          depth?: number
          display_name: string
          id?: string
          is_removed?: boolean
          is_sensitive?: boolean
          like_count?: number
          location_label?: string | null
          parent_post_id?: string | null
          reply_count?: number
          root_post_id?: string | null
          user_id: string
        }
        Update: {
          allow_dms?: boolean
          background_type?: Database["public"]["Enums"]["background_type"]
          background_value?: string
          card_finish?: Database["public"]["Enums"]["card_finish_type"]
          card_font?: string
          card_shade?: Database["public"]["Enums"]["card_shade_type"]
          chat_count?: number
          content?: string
          created_at?: string
          depth?: number
          display_name?: string
          id?: string
          is_removed?: boolean
          is_sensitive?: boolean
          like_count?: number
          location_label?: string | null
          parent_post_id?: string | null
          reply_count?: number
          root_post_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_parent_post_id_fkey"
            columns: ["parent_post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_root_post_id_fkey"
            columns: ["root_post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          age_range: Database["public"]["Enums"]["age_range_type"] | null
          age_range_updated_at: string | null
          created_at: string
          display_name: string
          gender: Database["public"]["Enums"]["gender_type"] | null
          gender_updated_at: string | null
          id: string
          is_founder: boolean
          myers_briggs: Database["public"]["Enums"]["mbti_type"] | null
          updated_at: string
          zodiac: Database["public"]["Enums"]["zodiac_type"] | null
          zodiac_updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          age_range?: Database["public"]["Enums"]["age_range_type"] | null
          age_range_updated_at?: string | null
          created_at?: string
          display_name: string
          gender?: Database["public"]["Enums"]["gender_type"] | null
          gender_updated_at?: string | null
          id: string
          is_founder?: boolean
          myers_briggs?: Database["public"]["Enums"]["mbti_type"] | null
          updated_at?: string
          zodiac?: Database["public"]["Enums"]["zodiac_type"] | null
          zodiac_updated_at?: string | null
        }
        Update: {
          age_range?: Database["public"]["Enums"]["age_range_type"] | null
          age_range_updated_at?: string | null
          created_at?: string
          display_name?: string
          gender?: Database["public"]["Enums"]["gender_type"] | null
          gender_updated_at?: string | null
          id?: string
          is_founder?: boolean
          myers_briggs?: Database["public"]["Enums"]["mbti_type"] | null
          updated_at?: string
          zodiac?: Database["public"]["Enums"]["zodiac_type"] | null
          zodiac_updated_at?: string | null
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id: string
          status: Database["public"]["Enums"]["report_status"]
          target_chat_id: string | null
          target_post_id: string | null
          target_type: Database["public"]["Enums"]["report_target_type"]
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id: string
          status?: Database["public"]["Enums"]["report_status"]
          target_chat_id?: string | null
          target_post_id?: string | null
          target_type: Database["public"]["Enums"]["report_target_type"]
          target_user_id?: string | null
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: Database["public"]["Enums"]["report_reason"]
          reporter_id?: string
          status?: Database["public"]["Enums"]["report_status"]
          target_chat_id?: string | null
          target_post_id?: string | null
          target_type?: Database["public"]["Enums"]["report_target_type"]
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_target_chat_id_fkey"
            columns: ["target_chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_target_post_id_fkey"
            columns: ["target_post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          created_at: string
          default_allow_dms: boolean
          is_shadow_banned: boolean
          push_token: string | null
          sensitive_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_allow_dms?: boolean
          is_shadow_banned?: boolean
          push_token?: string | null
          sensitive_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          default_allow_dms?: boolean
          is_shadow_banned?: boolean
          push_token?: string | null
          sensitive_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_hot_posts: {
        Args: {
          p_include_sensitive?: boolean
          p_limit?: number
          p_offset?: number
        }
        Returns: {
          allow_dms: boolean
          background_type: Database["public"]["Enums"]["background_type"]
          background_value: string
          card_finish: Database["public"]["Enums"]["card_finish_type"]
          card_font: string
          card_shade: Database["public"]["Enums"]["card_shade_type"]
          chat_count: number
          content: string
          created_at: string
          depth: number
          display_name: string
          id: string
          is_removed: boolean
          is_sensitive: boolean
          like_count: number
          location_label: string | null
          parent_post_id: string | null
          reply_count: number
          root_post_id: string | null
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "posts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      hide_chat: { Args: { p_chat_id: string }; Returns: undefined }
      mark_chat_read: { Args: { p_chat_id: string }; Returns: undefined }
      service_get_recovery_by_lookup: {
        Args: { p_lookup: string }
        Returns: {
          code_hash: string
          code_salt: string
          failed_attempts: number
          locked_until: string
          user_id: string
        }[]
      }
      service_record_recovery_failure: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      service_upsert_recovery: {
        Args: {
          p_hash: string
          p_lookup: string
          p_salt: string
          p_user_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      age_range_type: "18-20" | "21-25" | "26-29" | "30-35" | "36-44" | "45+"
      background_type: "solid" | "gradient"
      card_finish_type: "matte" | "shimmer" | "aurora" | "prism_foil"
      card_shade_type: "vivid" | "deep" | "noir"
      chat_message_type:
        | "text"
        | "image"
        | "media_request"
        | "media_status"
        | "system"
      chat_status: "active" | "ended" | "blocked"
      gender_type: "male" | "female" | "other"
      mbti_type:
        | "INTJ"
        | "INTP"
        | "ENTJ"
        | "ENTP"
        | "INFJ"
        | "INFP"
        | "ENFJ"
        | "ENFP"
        | "ISTJ"
        | "ISFJ"
        | "ESTJ"
        | "ESFJ"
        | "ISTP"
        | "ISFP"
        | "ESTP"
        | "ESFP"
      media_event_kind: "media_enabled" | "media_disabled" | "chat_ended"
      media_request_status: "pending" | "allowed" | "declined"
      notification_type: "like" | "reply" | "dm"
      report_reason:
        | "spam"
        | "harassment"
        | "hate_speech"
        | "explicit_content"
        | "self_harm"
        | "other"
      report_status: "pending" | "reviewed" | "resolved"
      report_target_type: "post" | "chat" | "user"
      zodiac_type:
        | "aries"
        | "taurus"
        | "gemini"
        | "cancer"
        | "leo"
        | "virgo"
        | "libra"
        | "scorpio"
        | "sagittarius"
        | "capricorn"
        | "aquarius"
        | "pisces"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      age_range_type: ["18-20", "21-25", "26-29", "30-35", "36-44", "45+"],
      background_type: ["solid", "gradient"],
      card_finish_type: ["matte", "shimmer", "aurora", "prism_foil"],
      card_shade_type: ["vivid", "deep", "noir"],
      chat_message_type: [
        "text",
        "image",
        "media_request",
        "media_status",
        "system",
      ],
      chat_status: ["active", "ended", "blocked"],
      gender_type: ["male", "female", "other"],
      mbti_type: [
        "INTJ",
        "INTP",
        "ENTJ",
        "ENTP",
        "INFJ",
        "INFP",
        "ENFJ",
        "ENFP",
        "ISTJ",
        "ISFJ",
        "ESTJ",
        "ESFJ",
        "ISTP",
        "ISFP",
        "ESTP",
        "ESFP",
      ],
      media_event_kind: ["media_enabled", "media_disabled", "chat_ended"],
      media_request_status: ["pending", "allowed", "declined"],
      notification_type: ["like", "reply", "dm"],
      report_reason: [
        "spam",
        "harassment",
        "hate_speech",
        "explicit_content",
        "self_harm",
        "other",
      ],
      report_status: ["pending", "reviewed", "resolved"],
      report_target_type: ["post", "chat", "user"],
      zodiac_type: [
        "aries",
        "taurus",
        "gemini",
        "cancer",
        "leo",
        "virgo",
        "libra",
        "scorpio",
        "sagittarius",
        "capricorn",
        "aquarius",
        "pisces",
      ],
    },
  },
} as const
