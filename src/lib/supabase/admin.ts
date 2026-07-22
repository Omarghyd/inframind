import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

// Service-role client. Bypasses RLS entirely — never import this into any
// file that could end up in a client bundle, and never call it in response
// to unauthenticated input without checking authorisation yourself first.
// Used only by: AI service routes (interview/extraction/embeddings),
// the seed script, and system-generated writes (contribution events, audit log).
export function createSupabaseAdminClient() {
  return createClient(env.supabaseUrl(), env.supabaseServiceRoleKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
