export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type GenderChoice = "boy" | "girl";
export type EventStatus = "waiting" | "revealed";
export type WhatsappDeliveryStatus = "pending" | "sent" | "failed";

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      admins: {
        Row: {
          created_at: string;
          display_name: string | null;
          email: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          email: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          email?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      event_audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          id: string;
          metadata: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          id?: string;
          metadata?: NonNullable<Json>;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          id?: string;
          metadata?: NonNullable<Json>;
        };
        Relationships: [];
      };
      event_secrets: {
        Row: {
          actual_gender: string | null;
          baby_name_ar: string | null;
          id: boolean;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          actual_gender?: string | null;
          baby_name_ar?: string | null;
          id?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          actual_gender?: string | null;
          baby_name_ar?: string | null;
          id?: boolean;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      event_state: {
        Row: {
          id: boolean;
          is_voting_open: boolean;
          revealed_at: string | null;
          revealed_gender: string | null;
          revealed_name_ar: string | null;
          scheduled_reveal_at: string;
          status: string;
          timezone: string;
          title_ar: string;
          updated_at: string;
          whatsapp_last_sent_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          id?: boolean;
          is_voting_open?: boolean;
          revealed_at?: string | null;
          revealed_gender?: string | null;
          revealed_name_ar?: string | null;
          scheduled_reveal_at?: string;
          status?: string;
          timezone?: string;
          title_ar?: string;
          updated_at?: string;
          whatsapp_last_sent_at?: string | null;
        };
        Update: {
          id?: boolean;
          is_voting_open?: boolean;
          revealed_at?: string | null;
          revealed_gender?: string | null;
          revealed_name_ar?: string | null;
          scheduled_reveal_at?: string;
          status?: string;
          timezone?: string;
          title_ar?: string;
          updated_at?: string;
          whatsapp_last_sent_at?: string | null;
        };
        Relationships: [];
      };
      live_stats: {
        Row: {
          boy_votes: number;
          girl_votes: number;
          id: boolean;
          total_votes: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          boy_votes?: number;
          girl_votes?: number;
          id?: boolean;
          total_votes?: number;
          updated_at?: string;
        };
        Update: {
          boy_votes?: number;
          girl_votes?: number;
          id?: boolean;
          total_votes?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      votes: {
        Row: {
          created_at: string;
          id: string;
          prediction: string;
          updated_at: string;
          voter_name: string;
          whatsapp_error: string | null;
          whatsapp_message_id: string | null;
          whatsapp_normalized: string;
          whatsapp_raw: string;
          whatsapp_sent_at: string | null;
          whatsapp_status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          prediction: string;
          updated_at?: string;
          voter_name: string;
          whatsapp_error?: string | null;
          whatsapp_message_id?: string | null;
          whatsapp_normalized: string;
          whatsapp_raw: string;
          whatsapp_sent_at?: string | null;
          whatsapp_status?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          prediction?: string;
          updated_at?: string;
          voter_name?: string;
          whatsapp_error?: string | null;
          whatsapp_message_id?: string | null;
          whatsapp_normalized?: string;
          whatsapp_raw?: string;
          whatsapp_sent_at?: string | null;
          whatsapp_status?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_server_time: { Args: Record<PropertyKey, never>; Returns: string };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      refresh_live_stats: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      reset_event_to_waiting: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Tables"]["event_state"]["Row"];
        SetofOptions: {
          from: "*";
          to: "event_state";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      reveal_event: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Tables"]["event_state"]["Row"];
        SetofOptions: {
          from: "*";
          to: "event_state";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      submit_family_vote: {
        Args: {
          p_prediction: string;
          p_voter_name: string;
          p_whatsapp_normalized: string;
          p_whatsapp_raw: string;
        };
        Returns: {
          boy_votes: number;
          girl_votes: number;
          prediction: string;
          total_votes: number;
          vote_id: string;
          voter_name: string;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type EventStateRow = Omit<
  Database["public"]["Tables"]["event_state"]["Row"],
  "status" | "revealed_gender"
> & {
  status: EventStatus;
  revealed_gender: GenderChoice | null;
};

export type EventSecretRow = Omit<
  Database["public"]["Tables"]["event_secrets"]["Row"],
  "actual_gender"
> & {
  actual_gender: GenderChoice | null;
};

export type LiveStatsRow = Database["public"]["Tables"]["live_stats"]["Row"];

export type VoteRow = Omit<
  Database["public"]["Tables"]["votes"]["Row"],
  "prediction" | "whatsapp_status"
> & {
  prediction: GenderChoice;
  whatsapp_status: WhatsappDeliveryStatus;
};
