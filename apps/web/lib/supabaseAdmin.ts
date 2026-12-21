import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Server-only client that bypasses row-level security. Use it ONLY in API routes, and always
 * check the caller's own access token first (see lib/auth.ts). Never import this from a client component.
 */
export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase is not configured on the server");
  return createClient(url, key, { auth: { persistSession: false } });
}
