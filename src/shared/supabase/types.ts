export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      country_inflation: {
        Row: {
          country_code: string;
          country_name: string;
          id: string;
          inflation_rate: number;
          is_manual_override: boolean;
          month: number;
          source: string;
          updated_at: string;
          year: number;
        };
        Insert: {
          country_code: string;
          country_name: string;
          id?: string;
          inflation_rate: number;
          is_manual_override?: boolean;
          month: number;
          source: string;
          updated_at?: string;
          year: number;
        };
        Update: {
          country_code?: string;
          country_name?: string;
          id?: string;
          inflation_rate?: number;
          is_manual_override?: boolean;
          month?: number;
          source?: string;
          updated_at?: string;
          year?: number;
        };
        Relationships: [];
      };
      leases: {
        Row: {
          id: string;
          property_id: string;
          tenant_id: string;
          user_id: string;
          start_date: string;
          end_date: string | null;
          rent_amount: number;
          currency: string;
          status: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          property_id: string;
          tenant_id: string;
          user_id: string;
          start_date: string;
          end_date?: string | null;
          rent_amount: number;
          currency?: string;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          property_id?: string;
          tenant_id?: string;
          user_id?: string;
          start_date?: string;
          end_date?: string | null;
          rent_amount?: number;
          currency?: string;
          status?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      expenses: {
        Row: {
          amount: number;
          category: Database["public"]["Enums"]["expense_category"];
          created_at: string;
          expense_type: string;
          frequency: Database["public"]["Enums"]["expense_frequency"] | null;
          id: string;
          metadata: Json;
          notes: string | null;
          property_id: string | null;
          recurring: boolean;
          spent_on: string;
          tax_category_id: string | null;
          user_id: string;
        };
        Insert: {
          amount: number;
          category?: Database["public"]["Enums"]["expense_category"];
          created_at?: string;
          expense_type?: string;
          frequency?: Database["public"]["Enums"]["expense_frequency"] | null;
          id?: string;
          metadata?: Json;
          notes?: string | null;
          property_id?: string | null;
          recurring?: boolean;
          spent_on?: string;
          tax_category_id?: string | null;
          user_id: string;
        };
        Update: {
          amount?: number;
          category?: Database["public"]["Enums"]["expense_category"];
          created_at?: string;
          expense_type?: string;
          frequency?: Database["public"]["Enums"]["expense_frequency"] | null;
          id?: string;
          metadata?: Json;
          notes?: string | null;
          property_id?: string | null;
          recurring?: boolean;
          spent_on?: string;
          tax_category_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "expenses_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "expenses_tax_category_id_fkey";
            columns: ["tax_category_id"];
            isOneToOne: false;
            referencedRelation: "tax_categories";
            referencedColumns: ["id"];
          },
        ];
      };
      income: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          notes: string | null;
          property_id: string;
          received_on: string;
          source: Database["public"]["Enums"]["income_source"];
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          notes?: string | null;
          property_id: string;
          received_on?: string;
          source?: Database["public"]["Enums"]["income_source"];
          user_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          notes?: string | null;
          property_id?: string;
          received_on?: string;
          source?: Database["public"]["Enums"]["income_source"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "income_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
        ];
      };
      investment_events: {
        Row: {
          amount: number | null;
          created_at: string;
          description: string | null;
          event_type: string;
          id: string;
          metadata: Json;
          occurred_at: string;
          old_amount: number | null;
          property_id: string | null;
          title: string;
          user_id: string;
        };
        Insert: {
          amount?: number | null;
          created_at?: string;
          description?: string | null;
          event_type: string;
          id?: string;
          metadata?: Json;
          occurred_at?: string;
          old_amount?: number | null;
          property_id?: string | null;
          title: string;
          user_id: string;
        };
        Update: {
          amount?: number | null;
          created_at?: string;
          description?: string | null;
          event_type?: string;
          id?: string;
          metadata?: Json;
          occurred_at?: string;
          old_amount?: number | null;
          property_id?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "investment_events_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
        ];
      };
      mortgages: {
        Row: {
          created_at: string;
          id: string;
          interest_rate: number;
          monthly_payment: number;
          principal: number;
          property_id: string;
          start_date: string | null;
          term_months: number;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          interest_rate?: number;
          monthly_payment?: number;
          principal?: number;
          property_id: string;
          start_date?: string | null;
          term_months?: number;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          interest_rate?: number;
          monthly_payment?: number;
          principal?: number;
          property_id?: string;
          start_date?: string | null;
          term_months?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mortgages_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          currency: string;
          full_name: string | null;
          id: string;
          locale: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          currency?: string;
          full_name?: string | null;
          id: string;
          locale?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          currency?: string;
          full_name?: string | null;
          id?: string;
          locale?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      properties: {
        Row: {
          address: string | null;
          area: number | null;
          area_sqm: number | null;
          bedrooms: number | null;
          build_year: number | null;
          city: string | null;
          country: string | null;
          created_at: string;
          currency: string;
          current_value: number | null;
          documents: Json;
          epc_rating: string | null;
          estimated_monthly_rent: number | null;
          estimated_value: number | null;
          furnished: boolean | null;
          id: string;
          metadata: Json;
          name: string;
          notes: string | null;
          photo_url: string | null;
          photos: string[];
          property_type: string | null;
          purchase_date: string | null;
          purchase_price: number;
          renovation_cost: number;
          renovation_level: string | null;
          rooms: number | null;
          updated_at: string;
          usage_status: string | null;
          user_id: string;
        };
        Insert: {
          address?: string | null;
          area?: number | null;
          area_sqm?: number | null;
          bedrooms?: number | null;
          build_year?: number | null;
          city?: string | null;
          country?: string | null;
          created_at?: string;
          currency?: string;
          current_value?: number | null;
          documents?: Json;
          epc_rating?: string | null;
          estimated_monthly_rent?: number | null;
          estimated_value?: number | null;
          furnished?: boolean | null;
          id?: string;
          metadata?: Json;
          name: string;
          notes?: string | null;
          photo_url?: string | null;
          photos?: string[];
          property_type?: string | null;
          purchase_date?: string | null;
          purchase_price?: number;
          renovation_cost?: number;
          renovation_level?: string | null;
          rooms?: number | null;
          updated_at?: string;
          usage_status?: string | null;
          user_id: string;
        };
        Update: {
          address?: string | null;
          area?: number | null;
          area_sqm?: number | null;
          bedrooms?: number | null;
          build_year?: number | null;
          city?: string | null;
          country?: string | null;
          created_at?: string;
          currency?: string;
          current_value?: number | null;
          documents?: Json;
          epc_rating?: string | null;
          estimated_monthly_rent?: number | null;
          estimated_value?: number | null;
          furnished?: boolean | null;
          id?: string;
          metadata?: Json;
          name?: string;
          notes?: string | null;
          photo_url?: string | null;
          photos?: string[];
          property_type?: string | null;
          purchase_date?: string | null;
          purchase_price?: number;
          renovation_cost?: number;
          renovation_level?: string | null;
          rooms?: number | null;
          updated_at?: string;
          usage_status?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      recurring_expenses: {
        Row: {
          amount: number;
          category: Database["public"]["Enums"]["expense_category"];
          created_at: string | null;
          expense_type: string;
          frequency: string;
          id: string;
          last_generated_date: string;
          notes: string | null;
          property_id: string | null;
          start_date: string;
          status: string;
          tax_category_id: string | null;
          updated_at: string | null;
          user_id: string;
        };
        Insert: {
          amount: number;
          category: Database["public"]["Enums"]["expense_category"];
          created_at?: string | null;
          expense_type?: string;
          frequency: string;
          id?: string;
          last_generated_date: string;
          notes?: string | null;
          property_id?: string | null;
          start_date: string;
          status?: string;
          tax_category_id?: string | null;
          updated_at?: string | null;
          user_id: string;
        };
        Update: {
          amount?: number;
          category?: Database["public"]["Enums"]["expense_category"];
          created_at?: string | null;
          expense_type?: string;
          frequency?: string;
          id?: string;
          last_generated_date?: string;
          notes?: string | null;
          property_id?: string | null;
          start_date?: string;
          status?: string;
          tax_category_id?: string | null;
          updated_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "recurring_expenses_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "recurring_expenses_tax_category_id_fkey";
            columns: ["tax_category_id"];
            isOneToOne: false;
            referencedRelation: "tax_categories";
            referencedColumns: ["id"];
          },
        ];
      };
      tax_categories: {
        Row: {
          created_at: string;
          default_name: string;
          description: string | null;
          id: string;
          is_deductible: boolean;
          name_key: string;
        };
        Insert: {
          created_at?: string;
          default_name: string;
          description?: string | null;
          id?: string;
          is_deductible?: boolean;
          name_key: string;
        };
        Update: {
          created_at?: string;
          default_name?: string;
          description?: string | null;
          id?: string;
          is_deductible?: boolean;
          name_key?: string;
        };
        Relationships: [];
      };
      tenants: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          email: string | null;
          phone: string | null;
          property_id: string | null;
          status: string;
          lease_start: string | null;
          lease_end: string | null;
          rent_amount?: number | null;
          other_payments: string | null;
          payment_date: number | null;
          payment_method: string | null;
          security_deposit: number | null;
          documents: Json;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          email?: string | null;
          phone?: string | null;
          property_id?: string | null;
          status?: string;
          lease_start?: string | null;
          lease_end?: string | null;
          rent_amount?: number | null;
          other_payments?: string | null;
          payment_date?: number | null;
          payment_method?: string | null;
          security_deposit?: number | null;
          documents?: Json;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          email?: string | null;
          phone?: string | null;
          property_id?: string | null;
          status?: string;
          lease_start?: string | null;
          lease_end?: string | null;
          rent_amount?: number | null;
          other_payments?: string | null;
          payment_date?: number | null;
          payment_method?: string | null;
          security_deposit?: number | null;
          documents?: Json;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tenants_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      process_recurring_expenses: {
        Args: { p_user_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      expense_category:
        | "utilities"
        | "repairs"
        | "insurance"
        | "taxes"
        | "mortgage"
        | "furniture"
        | "maintenance"
        | "other";
      expense_frequency: "monthly" | "yearly" | "quarterly";
      income_source: "rent" | "other";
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      expense_category: [
        "utilities",
        "repairs",
        "insurance",
        "taxes",
        "mortgage",
        "furniture",
        "maintenance",
        "other",
      ],
      expense_frequency: ["monthly", "yearly", "quarterly"],
      income_source: ["rent", "other"],
    },
  },
} as const;
