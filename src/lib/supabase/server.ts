import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicSupabaseEnv } from "@/lib/env";
import type { Database } from "./types";

/**
 * Creates a request-scoped Supabase server client for Server Components,
 * Server Actions, and Route Handlers.
 * Never uses the service role key; respects Postgres RLS strictly.
 */
export async function createSupabaseServerClient() {
  const env = getPublicSupabaseEnv();
  if (!env) {
    return null;
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(env.url, env.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component; cookie writes are handled by proxy/middleware.
        }
      },
    },
  });
}
