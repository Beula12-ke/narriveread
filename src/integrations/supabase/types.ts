export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      account_suspensions: {
        Row: {
          created_at: string;
          reason: string;
          suspended_by: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          reason?: string;
          suspended_by: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          reason?: string;
          suspended_by?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      admin_audit_log: {
        Row: {
          action: string;
          actor_email: string;
          actor_id: string;
          created_at: string;
          id: string;
          target_email: string;
          target_id: string;
        };
        Insert: {
          action: string;
          actor_email?: string;
          actor_id: string;
          created_at?: string;
          id?: string;
          target_email?: string;
          target_id: string;
        };
        Update: {
          action?: string;
          actor_email?: string;
          actor_id?: string;
          created_at?: string;
          id?: string;
          target_email?: string;
          target_id?: string;
        };
        Relationships: [];
      };
      book_chapters: {
        Row: {
          book_id: string;
          created_at: string;
          duration_seconds: number;
          file_size: number;
          format: string;
          id: string;
          position: number;
          sha256: string;
          status: string;
          storage_path: string;
          title: string;
        };
        Insert: {
          book_id: string;
          created_at?: string;
          duration_seconds?: number;
          file_size: number;
          format: string;
          id?: string;
          position?: number;
          sha256: string;
          status?: string;
          storage_path: string;
          title: string;
        };
        Update: {
          book_id?: string;
          created_at?: string;
          duration_seconds?: number;
          file_size?: number;
          format?: string;
          id?: string;
          position?: number;
          sha256?: string;
          status?: string;
          storage_path?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "book_chapters_book_id_fkey";
            columns: ["book_id"];
            isOneToOne: false;
            referencedRelation: "books";
            referencedColumns: ["id"];
          },
        ];
      };
      books: {
        Row: {
          author: string;
          category: string;
          cover_url: string;
          created_at: string;
          description: string;
          featured_rank: number | null;
          file_size: number;
          format: string;
          id: string;
          isbn: string;
          kind: string;
          language: string;
          original_filename: string;
          review_note: string;
          review_status: string;
          rating_count: number;
          rating_sum: number;
          read_count: number;
          rights_confirmed_at: string | null;
          sha256: string;
          status: string;
          storage_path: string;
          submitted_at: string | null;
          tags: string[];
          title: string;
          updated_at: string;
          uploaded_by: string;
        };
        Insert: {
          author?: string;
          category?: string;
          cover_url?: string;
          created_at?: string;
          description?: string;
          featured_rank?: number | null;
          file_size: number;
          format: string;
          id?: string;
          isbn?: string;
          kind?: string;
          language?: string;
          original_filename?: string;
          review_note?: string;
          review_status?: string;
          rights_confirmed_at?: string | null;
          sha256: string;
          status?: string;
          storage_path: string;
          submitted_at?: string | null;
          tags?: string[];
          title: string;
          updated_at?: string;
          uploaded_by: string;
        };
        Update: {
          author?: string;
          category?: string;
          cover_url?: string;
          created_at?: string;
          description?: string;
          featured_rank?: number | null;
          file_size?: number;
          format?: string;
          id?: string;
          isbn?: string;
          kind?: string;
          language?: string;
          original_filename?: string;
          review_note?: string;
          review_status?: string;
          rights_confirmed_at?: string | null;
          sha256?: string;
          status?: string;
          storage_path?: string;
          submitted_at?: string | null;
          tags?: string[];
          title?: string;
          updated_at?: string;
          uploaded_by?: string;
        };
        Relationships: [];
      };
      book_ratings: {
        Row: {
          book_id: string;
          created_at: string;
          rating: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          book_id: string;
          created_at?: string;
          rating: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          book_id?: string;
          created_at?: string;
          rating?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      contact_messages: {
        Row: {
          created_at: string;
          email: string;
          id: string;
          message: string;
          name: string;
        };
        Insert: {
          created_at?: string;
          email: string;
          id?: string;
          message: string;
          name: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          id?: string;
          message?: string;
          name?: string;
        };
        Relationships: [];
      };
      contributor_applications: {
        Row: {
          created_at: string;
          message: string;
          reviewed_at: string | null;
          status: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          message?: string;
          reviewed_at?: string | null;
          status?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          message?: string;
          reviewed_at?: string | null;
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      listening_progress: {
        Row: {
          book_id: string;
          chapter_id: string | null;
          playback_rate: number;
          position_seconds: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          book_id: string;
          chapter_id?: string | null;
          playback_rate?: number;
          position_seconds?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          book_id?: string;
          chapter_id?: string | null;
          playback_rate?: number;
          position_seconds?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listening_progress_book_id_fkey";
            columns: ["book_id"];
            isOneToOne: false;
            referencedRelation: "books";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listening_progress_chapter_id_fkey";
            columns: ["chapter_id"];
            isOneToOne: false;
            referencedRelation: "book_chapters";
            referencedColumns: ["id"];
          },
        ];
      };
      memberships: {
        Row: {
          expires_at: string | null;
          notes: string;
          plan_id: string | null;
          source: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          expires_at?: string | null;
          notes?: string;
          plan_id?: string | null;
          source?: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          expires_at?: string | null;
          notes?: string;
          plan_id?: string | null;
          source?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memberships_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "subscription_plans";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string;
          display_name: string;
          id: string;
          preferences: Json;
          updated_at: string;
        };
        Insert: {
          avatar_url?: string;
          display_name?: string;
          id: string;
          preferences?: Json;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string;
          display_name?: string;
          id?: string;
          preferences?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      reading_list_items: {
        Row: {
          added_at: string;
          book_id: string;
          list_id: string;
        };
        Insert: {
          added_at?: string;
          book_id: string;
          list_id: string;
        };
        Update: {
          added_at?: string;
          book_id?: string;
          list_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reading_list_items_book_id_fkey";
            columns: ["book_id"];
            isOneToOne: false;
            referencedRelation: "books";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reading_list_items_list_id_fkey";
            columns: ["list_id"];
            isOneToOne: false;
            referencedRelation: "reading_lists";
            referencedColumns: ["id"];
          },
        ];
      };
      reading_lists: {
        Row: {
          created_at: string;
          id: string;
          is_public: boolean;
          name: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_public?: boolean;
          name?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_public?: boolean;
          name?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      reading_progress: {
        Row: {
          book_id: string;
          page: number;
          percent: number;
          total_pages: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          book_id: string;
          page?: number;
          percent?: number;
          total_pages?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          book_id?: string;
          page?: number;
          percent?: number;
          total_pages?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reading_progress_book_id_fkey";
            columns: ["book_id"];
            isOneToOne: false;
            referencedRelation: "books";
            referencedColumns: ["id"];
          },
        ];
      };
      purchases: {
        Row: {
          amount: number;
          book_id: string | null;
          created_at: string;
          currency: string;
          id: string;
          paid_at: string | null;
          plan_id: string | null;
          provider: string;
          status: string;
          user_id: string;
        };
        Insert: {
          amount?: number;
          book_id?: string | null;
          created_at?: string;
          currency?: string;
          id?: string;
          paid_at?: string | null;
          plan_id?: string | null;
          provider?: string;
          status?: string;
          user_id: string;
        };
        Update: {
          amount?: number;
          book_id?: string | null;
          created_at?: string;
          currency?: string;
          id?: string;
          paid_at?: string | null;
          plan_id?: string | null;
          provider?: string;
          status?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      subscription_plans: {
        Row: {
          billing_interval: string;
          created_at: string;
          currency: string;
          description: string;
          features: string[];
          id: string;
          is_active: boolean;
          name: string;
          price_amount: number;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          billing_interval: string;
          created_at?: string;
          currency?: string;
          description?: string;
          features?: string[];
          id?: string;
          is_active?: boolean;
          name: string;
          price_amount?: number;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          billing_interval?: string;
          created_at?: string;
          currency?: string;
          description?: string;
          features?: string[];
          id?: string;
          is_active?: boolean;
          name?: string;
          price_amount?: number;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_activity: {
        Args: { _limit?: number };
        Returns: {
          action: string;
          actor_email: string;
          created_at: string;
          target_id: string;
          target_type: string;
        }[];
      };
      continue_listening: {
        Args: { _limit?: number };
        Returns: {
          author: string;
          book_id: string;
          chapter_id: string | null;
          cover_url: string;
          created_at: string;
          duration_seconds: number | null;
          featured_rank: number | null;
          position_seconds: number;
          progress_pct: number;
          title: string;
          updated_at: string;
        }[];
      };
      continue_reading: {
        Args: { _limit?: number };
        Returns: {
          author: string;
          book_id: string;
          cover_url: string;
          created_at: string;
          featured_rank: number | null;
          page: number;
          percent: number;
          title: string;
          total_pages: number;
          updated_at: string;
        }[];
      };
      featured_books: {
        Args: never;
        Returns: {
          author: string;
          category: string;
          cover_url: string;
          id: string;
          kind: string;
          language: string;
          title: string;
        }[];
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      is_active_member: { Args: { _user_id: string }; Returns: boolean };
      is_featured_cover: { Args: { _path: string }; Returns: boolean };
      increment_read_count: { Args: { _book_id: string }; Returns: never };
      record_reading_activity: { Args: never; Returns: never };
      recommended_books: {
        Args: { _limit?: number };
        Returns: {
          id: string;
          title: string;
          author: string;
          cover_url: string | null;
          kind: string | null;
        }[];
      };
      notifications: {
        Args: never;
        Returns: {
          body: string | null;
          id: string;
          read: boolean;
          title: string;
        }[];
      };
      user_stats: {
        Args: never;
        Returns: Record<string, number | string | boolean | null>;
      };
    };
    Enums: {
      app_role: "admin" | "user" | "contributor";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user", "contributor"],
    },
  },
} as const;
