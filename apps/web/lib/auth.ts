import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Returns the signed-in user for a request carrying "Authorization: Bearer <access token>", else null. */
export async function userFromRequest(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !anon) return null;
  const { data, error } = await createClient(url, anon).auth.getUser(token);
  return error ? null : data.user;
}
