import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Mismo proyecto Supabase que 642-Core: comparte auth.users, profiles y
 * client_memberships. Signage nunca debe crear su propio sistema de usuarios.
 *
 * Callers MUST null-check the return value.
 */
export function getSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRole) return null;

  return createSupabaseClient(url, serviceRole, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function createClient() {
  const client = getSupabaseAdminClient();
  if (!client) {
    throw new Error("Supabase admin client is not configured");
  }
  return client;
}
