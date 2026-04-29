import { NextRequest, NextResponse } from "next/server";
import { requireIntegrationUser } from "@/lib/supabase-server";

export async function POST(request: NextRequest) {
  const auth = await requireIntegrationUser(request.headers.get("authorization"));
  if ("error" in auth) return NextResponse.json({ ok: false, error: auth.error }, { status: 401 });
  if (auth.role !== "owner") return NextResponse.json({ ok: false, error: "Only owners can connect integrations." }, { status: 403 });
  const body = await request.json();
  const { data, error } = await auth.client.from("integrations").upsert({
    organisation_id: auth.organisationId,
    provider_name: body.providerName,
    provider_type: body.providerType,
    auth_type: body.authType,
    display_name: body.displayName,
    status: "disconnected",
    settings: body.settings ?? {},
    updated_at: new Date().toISOString()
  }).select().single();
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, integration: data, message: "Integration record created. Provider auth is coming soon." });
}
