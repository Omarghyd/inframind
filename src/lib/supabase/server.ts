import { cookies } from "next/headers";
import { createServerClient, type SetAllCookies } from "@supabase/ssr";
import { env } from "@/lib/env";

// Server-side client that respects the signed-in user's session and RLS.
// Use this for all reads/writes triggered by an authenticated request.
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient(env.supabaseUrl(), env.supabaseAnonKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // setAll called from a Server Component without a mutable response;
          // safe to ignore because middleware refreshes the session cookie.
        }
      },
    },
  });
}
