// GENERATED FILE — do not edit by hand.
// Source: supabase/migrations via `npm run db:types` (scripts/db-types.mjs).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      admin_actions: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string
          id: string
          metadata: NonNullable<Json>
          reason: string | null
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          reason?: string | null
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          reason?: string | null
          target_id?: string | null
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_actions_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_users: {
        Row: {
          created_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_users_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contributions: {
        Row: {
          amount: number
          created_at: string
          expires_at: string
          guest_email: string
          guest_name: string
          id: string
          is_anonymous: boolean
          is_test: boolean
          message: string | null
          paid_at: string | null
          refunded_amount: number
          status: string
          updated_at: string
          wedding_id: string
          wishlist_item_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          expires_at?: string
          guest_email: string
          guest_name: string
          id?: string
          is_anonymous?: boolean
          is_test?: boolean
          message?: string | null
          paid_at?: string | null
          refunded_amount?: number
          status?: string
          updated_at?: string
          wedding_id: string
          wishlist_item_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          expires_at?: string
          guest_email?: string
          guest_name?: string
          id?: string
          is_anonymous?: boolean
          is_test?: boolean
          message?: string | null
          paid_at?: string | null
          refunded_amount?: number
          status?: string
          updated_at?: string
          wedding_id?: string
          wishlist_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contributions_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contributions_wishlist_item_id_fkey"
            columns: ["wishlist_item_id"]
            isOneToOne: false
            referencedRelation: "wishlist_items"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_reservations: {
        Row: {
          cancelled_at: string | null
          created_at: string
          expires_at: string
          guest_email: string
          guest_name: string
          id: string
          purchased_at: string | null
          reservation_token_hash: string
          status: string
          updated_at: string
          wedding_id: string
          wishlist_item_id: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          created_at?: string
          expires_at?: string
          guest_email: string
          guest_name: string
          id?: string
          purchased_at?: string | null
          reservation_token_hash: string
          status?: string
          updated_at?: string
          wedding_id: string
          wishlist_item_id: string
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string
          expires_at?: string
          guest_email?: string
          guest_name?: string
          id?: string
          purchased_at?: string | null
          reservation_token_hash?: string
          status?: string
          updated_at?: string
          wedding_id?: string
          wishlist_item_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_reservations_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_reservations_wishlist_item_id_fkey"
            columns: ["wishlist_item_id"]
            isOneToOne: false
            referencedRelation: "wishlist_items"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          is_read: boolean
          recipient_id: string
          title: string
          type: string
          wedding_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          recipient_id: string
          title: string
          type: string
          wedding_id?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          recipient_id?: string
          title?: string
          type?: string
          wedding_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_events: {
        Row: {
          created_at: string
          error: string | null
          event_type: string
          id: string
          payload: NonNullable<Json>
          processed_at: string | null
          provider: string
          provider_event_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          event_type: string
          id?: string
          payload: NonNullable<Json>
          processed_at?: string | null
          provider: string
          provider_event_id: string
          status?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          event_type?: string
          id?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          provider?: string
          provider_event_id?: string
          status?: string
        }
        Relationships: []
      }
      payment_status_history: {
        Row: {
          created_at: string
          from_status: string | null
          id: string
          payment_id: string
          provider_event_id: string | null
          source: string
          to_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_status?: string | null
          id?: string
          payment_id: string
          provider_event_id?: string | null
          source: string
          to_status: string
        }
        Update: {
          created_at?: string
          from_status?: string | null
          id?: string
          payment_id?: string
          provider_event_id?: string | null
          source?: string
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_status_history_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          captured_at: string | null
          contribution_id: string
          created_at: string
          currency: string
          failure_reason: string | null
          id: string
          is_test: boolean
          method: string | null
          provider: string
          provider_order_id: string
          provider_payment_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          captured_at?: string | null
          contribution_id: string
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          is_test?: boolean
          method?: string | null
          provider: string
          provider_order_id: string
          provider_payment_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          captured_at?: string | null
          contribution_id?: string
          created_at?: string
          currency?: string
          failure_reason?: string | null
          id?: string
          is_test?: boolean
          method?: string | null
          provider?: string
          provider_order_id?: string
          provider_payment_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_contribution_id_fkey"
            columns: ["contribution_id"]
            isOneToOne: false
            referencedRelation: "contributions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          status: string
          suspended_at: string | null
          suspension_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          status?: string
          suspended_at?: string | null
          suspension_reason?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          status?: string
          suspended_at?: string | null
          suspension_reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          count: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          key: string
          window_start: string
        }
        Update: {
          count?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      refunds: {
        Row: {
          amount: number
          created_at: string
          id: string
          initiated_by: string | null
          is_test: boolean
          payment_id: string
          processed_at: string | null
          provider_refund_id: string | null
          reason: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          initiated_by?: string | null
          is_test?: boolean
          payment_id: string
          processed_at?: string | null
          provider_refund_id?: string | null
          reason?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          initiated_by?: string | null
          is_test?: boolean
          payment_id?: string
          processed_at?: string | null
          provider_refund_id?: string | null
          reason?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_initiated_by_fkey"
            columns: ["initiated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          description: string | null
          id: string
          reason: string
          reporter_email: string | null
          resolution_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          wedding_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          reason: string
          reporter_email?: string | null
          resolution_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          wedding_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          reason?: string
          reporter_email?: string | null
          resolution_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          wedding_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reports_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      wedding_members: {
        Row: {
          created_at: string
          id: string
          role: string
          user_id: string
          wedding_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: string
          user_id: string
          wedding_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wedding_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wedding_members_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
      weddings: {
        Row: {
          allow_anonymous: boolean
          allow_search_indexing: boolean
          city: string | null
          cover_image: string | null
          created_at: string
          currency: string
          id: string
          is_public: boolean
          max_contribution: number
          min_contribution: number
          onboarding_step: number
          owner_id: string
          partner_one_name: string
          partner_two_name: string
          profile_image: string | null
          published_at: string | null
          show_city: boolean
          show_contribution_amounts: boolean
          show_contributor_names: boolean
          show_date: boolean
          show_guest_messages: boolean
          show_venue: boolean
          slug: string
          status: string
          story: string | null
          suspended_at: string | null
          suspension_reason: string | null
          title: string | null
          updated_at: string
          venue: string | null
          wedding_date: string | null
          welcome_message: string | null
        }
        ComputedFields: never
        Insert: {
          allow_anonymous?: boolean
          allow_search_indexing?: boolean
          city?: string | null
          cover_image?: string | null
          created_at?: string
          currency?: string
          id?: string
          is_public?: boolean
          max_contribution?: number
          min_contribution?: number
          onboarding_step?: number
          owner_id: string
          partner_one_name: string
          partner_two_name: string
          profile_image?: string | null
          published_at?: string | null
          show_city?: boolean
          show_contribution_amounts?: boolean
          show_contributor_names?: boolean
          show_date?: boolean
          show_guest_messages?: boolean
          show_venue?: boolean
          slug: string
          status?: string
          story?: string | null
          suspended_at?: string | null
          suspension_reason?: string | null
          title?: string | null
          updated_at?: string
          venue?: string | null
          wedding_date?: string | null
          welcome_message?: string | null
        }
        Update: {
          allow_anonymous?: boolean
          allow_search_indexing?: boolean
          city?: string | null
          cover_image?: string | null
          created_at?: string
          currency?: string
          id?: string
          is_public?: boolean
          max_contribution?: number
          min_contribution?: number
          onboarding_step?: number
          owner_id?: string
          partner_one_name?: string
          partner_two_name?: string
          profile_image?: string | null
          published_at?: string | null
          show_city?: boolean
          show_contribution_amounts?: boolean
          show_contributor_names?: boolean
          show_date?: boolean
          show_guest_messages?: boolean
          show_venue?: boolean
          slug?: string
          status?: string
          story?: string | null
          suspended_at?: string | null
          suspension_reason?: string | null
          title?: string | null
          updated_at?: string
          venue?: string | null
          wedding_date?: string | null
          welcome_message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "weddings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlist_categories: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      wishlist_items: {
        Row: {
          allow_contributions: boolean
          allow_overfunding: boolean
          allow_reservation: boolean
          category_id: string | null
          created_at: string
          description: string | null
          external_url: string | null
          id: string
          image_url: string | null
          is_public: boolean
          item_type: string
          product_price: number | null
          sort_order: number
          status: string
          suggested_amounts: number[]
          target_amount: number | null
          title: string
          updated_at: string
          wedding_id: string
        }
        ComputedFields: never
        Insert: {
          allow_contributions?: boolean
          allow_overfunding?: boolean
          allow_reservation?: boolean
          category_id?: string | null
          created_at?: string
          description?: string | null
          external_url?: string | null
          id?: string
          image_url?: string | null
          is_public?: boolean
          item_type: string
          product_price?: number | null
          sort_order?: number
          status?: string
          suggested_amounts?: number[]
          target_amount?: number | null
          title: string
          updated_at?: string
          wedding_id: string
        }
        Update: {
          allow_contributions?: boolean
          allow_overfunding?: boolean
          allow_reservation?: boolean
          category_id?: string | null
          created_at?: string
          description?: string | null
          external_url?: string | null
          id?: string
          image_url?: string | null
          is_public?: boolean
          item_type?: string
          product_price?: number | null
          sort_order?: number
          status?: string
          suggested_amounts?: number[]
          target_amount?: number | null
          title?: string
          updated_at?: string
          wedding_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "wishlist_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_items_wedding_id_fkey"
            columns: ["wedding_id"]
            isOneToOne: false
            referencedRelation: "weddings"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number }
        Returns: boolean
      }
      first_available_slug: { Args: { p_candidates: string[] }; Returns: string }
      get_dashboard_wishlist: {
        Args: { p_wedding_id: string }
        Returns: {
          allow_contributions: boolean
          allow_overfunding: boolean
          allow_reservation: boolean
          availability: string
          category_id: string
          category_name: string
          contributor_count: number
          created_at: string
          description: string
          external_url: string
          has_history: boolean
          id: string
          image_url: string
          is_public: boolean
          item_type: string
          product_price: number
          raised_amount: number
          sort_order: number
          status: string
          suggested_amounts: number[]
          target_amount: number
          title: string
          updated_at: string
        }[]
      }
      get_public_wedding: {
        Args: { p_slug: string }
        Returns: {
          allow_anonymous: boolean
          allow_search_indexing: boolean
          city: string
          cover_image: string
          id: string
          max_contribution: number
          min_contribution: number
          partner_one_name: string
          partner_two_name: string
          profile_image: string
          published_at: string
          show_contribution_amounts: boolean
          show_contributor_names: boolean
          show_guest_messages: boolean
          slug: string
          story: string
          title: string
          updated_at: string
          venue: string
          wedding_date: string
          welcome_message: string
        }[]
      }
      get_public_wishlist: {
        Args: { p_wedding_id: string }
        Returns: {
          allow_contributions: boolean
          allow_overfunding: boolean
          allow_reservation: boolean
          availability: string
          category_name: string
          category_slug: string
          contributor_count: number
          description: string
          external_url: string
          funded_percent: number
          id: string
          image_url: string
          item_type: string
          product_price: number
          raised_amount: number
          sort_order: number
          status: string
          suggested_amounts: number[]
          target_amount: number
          title: string
        }[]
      }
      get_wedding_activity: {
        Args: { p_limit?: number; p_wedding_id: string }
        Returns: {
          amount: number
          guest_name: string
          is_anonymous: boolean
          is_test: boolean
          item_id: string
          item_title: string
          kind: string
          message: string
          occurred_at: string
        }[]
      }
      get_wedding_preview: {
        Args: { p_wedding_id: string }
        Returns: {
          allow_anonymous: boolean
          allow_search_indexing: boolean
          city: string
          cover_image: string
          id: string
          max_contribution: number
          min_contribution: number
          partner_one_name: string
          partner_two_name: string
          profile_image: string
          published_at: string
          show_contribution_amounts: boolean
          show_contributor_names: boolean
          show_guest_messages: boolean
          slug: string
          story: string
          title: string
          updated_at: string
          venue: string
          wedding_date: string
          welcome_message: string
        }[]
      }
      get_wedding_stats: {
        Args: { p_wedding_id: string }
        Returns: {
          contribution_count: number
          contributor_count: number
          dream_count: number
          dreams_funded: number
          gift_count: number
          gifts_purchased: number
          gifts_reserved: number
          includes_test_data: boolean
          item_count: number
          remaining_funding: number
          total_raised: number
        }[]
      }
      get_wishlist_preview: {
        Args: { p_wedding_id: string }
        Returns: {
          allow_contributions: boolean
          allow_overfunding: boolean
          allow_reservation: boolean
          availability: string
          category_name: string
          category_slug: string
          contributor_count: number
          description: string
          external_url: string
          funded_percent: number
          id: string
          image_url: string
          item_type: string
          product_price: number
          raised_amount: number
          sort_order: number
          status: string
          suggested_amounts: number[]
          target_amount: number
          title: string
        }[]
      }
      is_slug_available: { Args: { p_slug: string }; Returns: boolean }
      reorder_wishlist_items: {
        Args: { p_item_ids: string[]; p_wedding_id: string }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
