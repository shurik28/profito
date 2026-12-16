import { supabase } from "@/shared/supabase/client";

/** A personal API token as the user sees it. The secret itself is never stored in plain text. */
export type ApiToken = {
  id: string;
  name: string;
  tokenPrefix: string;
  lastUsedAt: string | null;
  createdAt: string;
};

type ApiTokenRow = {
  id: string;
  name: string;
  token_prefix: string;
  last_used_at: string | null;
  created_at: string;
};

// `api_tokens` and its functions are newer than the generated Database types.
const db = supabase as unknown as {
  from: (table: "api_tokens") => {
    select: (cols: string) => {
      is: (
        col: string,
        v: null,
      ) => {
        order: (
          col: string,
          o: { ascending: boolean },
        ) => Promise<{ data: ApiTokenRow[] | null; error: Error | null }>;
      };
    };
  };
  rpc: <T>(fn: string, args: Record<string, unknown>) => Promise<{ data: T | null; error: Error | null }>;
};

/** Active (not revoked) tokens, newest first. */
export async function listApiTokens(): Promise<ApiToken[]> {
  const { data, error } = await db
    .from("api_tokens")
    .select("id,name,token_prefix,last_used_at,created_at")
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    tokenPrefix: r.token_prefix,
    lastUsedAt: r.last_used_at,
    createdAt: r.created_at,
  }));
}

/** Creates a token and returns its secret. It is shown once and cannot be read again. */
export async function createApiToken(name: string): Promise<string> {
  const { data, error } = await db.rpc<string>("create_api_token", { _name: name });
  if (error) throw error;
  if (!data) throw new Error("Token was not created");
  return data;
}

export async function revokeApiToken(id: string): Promise<void> {
  const { error } = await db.rpc<null>("revoke_api_token", { _id: id });
  if (error) throw error;
}

/** Address of the investments API, for pasting into an assistant. */
export function investmentsApiUrl(): string {
  const base = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? "";
  return `${base.replace(/\/$/, "")}/functions/v1/investments-api`;
}
