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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          badge: string | null
          body: string
          created_at: string
          id: number
          image_url: string | null
          kind: string
          link_label: string | null
          link_url: string | null
          pinned: boolean
          published: boolean
          sort_order: number
          student_name: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          badge?: string | null
          body?: string
          created_at?: string
          id?: number
          image_url?: string | null
          kind?: string
          link_label?: string | null
          link_url?: string | null
          pinned?: boolean
          published?: boolean
          sort_order?: number
          student_name?: string | null
          title: string
        }
        Update: {
          badge?: string | null
          body?: string
          created_at?: string
          id?: number
          image_url?: string | null
          kind?: string
          link_label?: string | null
          link_url?: string | null
          pinned?: boolean
          published?: boolean
          sort_order?: number
          student_name?: string | null
          title?: string
        }
        Relationships: []
      }
      attempts: {
        Row: {
          answers: NonNullable<Json>
          correct: number
          deadline_at: string | null
          exam_id: number | null
          flags: NonNullable<Json>
          id: number
          instant_feedback: boolean
          legacy_user_id: number | null
          mode: string
          pass_percent: number | null
          questions: NonNullable<Json>
          score_percent: number
          started_at: string
          status: string
          submitted_at: string | null
          time_spent_seconds: number
          title: string
          total: number
          track_id: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          correct?: number
          deadline_at?: string | null
          exam_id?: number | null
          flags?: NonNullable<Json>
          id?: number
          instant_feedback?: boolean
          legacy_user_id?: number | null
          mode?: string
          pass_percent?: number | null
          questions: NonNullable<Json>
          score_percent?: number
          started_at?: string
          status?: string
          submitted_at?: string | null
          time_spent_seconds?: number
          title: string
          total?: number
          track_id?: number | null
          user_id?: string | null
        }
        Update: {
          answers?: NonNullable<Json>
          correct?: number
          deadline_at?: string | null
          exam_id?: number | null
          flags?: NonNullable<Json>
          id?: number
          instant_feedback?: boolean
          legacy_user_id?: number | null
          mode?: string
          pass_percent?: number | null
          questions?: NonNullable<Json>
          score_percent?: number
          started_at?: string
          status?: string
          submitted_at?: string | null
          time_spent_seconds?: number
          title?: string
          total?: number
          track_id?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attempts_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attempts_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "tracks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_questions: {
        Row: {
          exam_id: number
          position: number
          question_id: number
        }
        ComputedFields: never
        Insert: {
          exam_id: number
          position?: number
          question_id: number
        }
        Update: {
          exam_id?: number
          position?: number
          question_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_questions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_questions_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          created_at: string
          description: string
          duration_minutes: number
          id: number
          pass_percent: number
          published: boolean
          shuffle_options: boolean
          shuffle_questions: boolean
          supervisor_id: string | null
          title: string
          track_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          duration_minutes?: number
          id?: number
          pass_percent?: number
          published?: boolean
          shuffle_options?: boolean
          shuffle_questions?: boolean
          supervisor_id?: string | null
          title: string
          track_id: number
        }
        Update: {
          created_at?: string
          description?: string
          duration_minutes?: number
          id?: number
          pass_percent?: number
          published?: boolean
          shuffle_options?: boolean
          shuffle_questions?: boolean
          supervisor_id?: string | null
          title?: string
          track_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "exams_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      imported_users: {
        Row: {
          active: boolean
          claimed_at: string | null
          claimed_by_user_id: string | null
          created_at: string
          email: string
          grade: string | null
          legacy_user_id: number
          name: string
          phone: string | null
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          claimed_at?: string | null
          claimed_by_user_id?: string | null
          created_at?: string
          email: string
          grade?: string | null
          legacy_user_id: number
          name: string
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          active?: boolean
          claimed_at?: string | null
          claimed_by_user_id?: string | null
          created_at?: string
          email?: string
          grade?: string | null
          legacy_user_id?: number
          name?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      notifications: {
        Row: {
          available_at: string
          body: string
          created_at: string
          id: string
          meeting_id: string
          read_at: string | null
          title: string
          url: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          available_at: string
          body?: string
          created_at?: string
          id?: string
          meeting_id: string
          read_at?: string | null
          title: string
          url: string
          user_id: string
        }
        Update: {
          available_at?: string
          body?: string
          created_at?: string
          id?: string
          meeting_id?: string
          read_at?: string | null
          title?: string
          url?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "zoom_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          banned: boolean
          created_at: string
          email: string
          grade: string | null
          id: string
          legacy_user_id: number | null
          name: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          banned?: boolean
          created_at?: string
          email: string
          grade?: string | null
          id: string
          legacy_user_id?: number | null
          name: string
          phone?: string | null
        }
        Update: {
          active?: boolean
          banned?: boolean
          created_at?: string
          email?: string
          grade?: string | null
          id?: string
          legacy_user_id?: number | null
          name?: string
          phone?: string | null
        }
        Relationships: []
      }
      questions: {
        Row: {
          active: boolean
          correct_index: number
          created_at: string
          difficulty: string
          explanation: string | null
          id: number
          keep_order: boolean
          options: NonNullable<Json>
          passage: string | null
          section_id: number
          text: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          correct_index: number
          created_at?: string
          difficulty?: string
          explanation?: string | null
          id?: number
          keep_order?: boolean
          options: NonNullable<Json>
          passage?: string | null
          section_id: number
          text: string
        }
        Update: {
          active?: boolean
          correct_index?: number
          created_at?: string
          difficulty?: string
          explanation?: string | null
          id?: number
          keep_order?: boolean
          options?: NonNullable<Json>
          passage?: string | null
          section_id?: number
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "questions_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
        ]
      }
      sections: {
        Row: {
          description: string
          id: number
          name: string
          slug: string
          sort_order: number
          track_id: number
        }
        ComputedFields: never
        Insert: {
          description?: string
          id?: number
          name: string
          slug: string
          sort_order?: number
          track_id: number
        }
        Update: {
          description?: string
          id?: number
          name?: string
          slug?: string
          sort_order?: number
          track_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "sections_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "tracks"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value?: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      supervisor_students: {
        Row: {
          created_at: string
          id: string
          student_id: string
          supervisor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          student_id: string
          supervisor_id: string
        }
        Update: {
          created_at?: string
          id?: string
          student_id?: string
          supervisor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supervisor_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_students_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tracks: {
        Row: {
          description: string
          icon: string
          id: number
          name: string
          score_scale: string
          short_name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          description?: string
          icon?: string
          id?: number
          name: string
          score_scale?: string
          short_name: string
          slug: string
          sort_order?: number
        }
        Update: {
          description?: string
          icon?: string
          id?: number
          name?: string
          score_scale?: string
          short_name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      zoom_meeting_recipients: {
        Row: {
          meeting_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          meeting_id: string
          student_id: string
        }
        Update: {
          meeting_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "zoom_meeting_recipients_meeting_id_fkey"
            columns: ["meeting_id"]
            isOneToOne: false
            referencedRelation: "zoom_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zoom_meeting_recipients_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      zoom_meetings: {
        Row: {
          created_at: string
          description: string
          id: string
          notify_at: string
          starts_at: string
          supervisor_id: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          notify_at?: string
          starts_at: string
          supervisor_id: string
          title: string
          url: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          notify_at?: string
          starts_at?: string
          supervisor_id?: string
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "zoom_meetings_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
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
      get_public_catalog_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_supervisor_student: {
        Args: { _student_id: string; _supervisor_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "student" | "admin" | "supervisor"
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
      app_role: ["student", "admin", "supervisor"],
    },
  },
} as const
