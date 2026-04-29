import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export function getServerSupabase(authHeader?: string | null) {
  if (!supabaseUrl || !anonKey) return null;
  return createClient(supabaseUrl, anonKey, {
    global: { headers: authHeader ? { Authorization: authHeader } : {} },
    auth: { persistSession: false }
  });
}

export function getServiceSupabase() {
  if (!supabaseUrl || !serviceRoleKey || serviceRoleKey.includes("paste-your")) return null;
  return createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
}

export async function requireIntegrationUser(authHeader?: string | null) {
  const client = getServerSupabase(authHeader);
  if (!client) return { error: "Supabase env vars are not configured." };
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) return { error: "Not authenticated." };
  const { data: profile, error: profileError } = await client.from("users").select("venue_id, role").eq("id", userData.user.id).maybeSingle();
  if (profileError || !profile?.venue_id) return { error: "User is not attached to a venue." };
  return { client, user: userData.user, organisationId: profile.venue_id as string, role: profile.role as string };
}
