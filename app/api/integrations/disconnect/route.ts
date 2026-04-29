import { NextRequest, NextResponse } from "next/server";
import { requireIntegrationUser } from "@/lib/supabase-server";

export async function POST(request: NextRequest) {
  const auth = await requireIntegrationUser(request.headers.get("authorization"));
  if ("error" in auth) return NextResponse.json({ ok: false, error: auth.error }, { status: 401 });
  if (auth.role !== "owner") return NextResponse.json({ ok: false, error: "Only owners can disconnect integrations." }, { status: 403 });
  const body = await request.json();
  const { error } = await auth.client.from("integrations").update({ status: "disconnected", updated_at: new Date().toISOString() }).eq("id", body.integrationId).eq("organisation_id", auth.organisationId);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
