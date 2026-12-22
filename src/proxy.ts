import type { NextRequest } from "next/server";
import { updateAdminSession } from "@/lib/supabase/middleware";

/**
 * Next.js 16 request proxy: refreshes Supabase Auth cookies and guards
 * private `/admin` routes while keeping public family routes lightweight.
 */
export async function proxy(request: NextRequest) {
  return updateAdminSession(request);
}

export const config = {
  matcher: ["/admin/:path*"],
};
