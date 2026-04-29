import { NextRequest, NextResponse } from "next/server";
import { requireIntegrationUser } from "@/lib/supabase-server";

export async function POST(request: NextRequest) {
  const auth = await requireIntegrationUser(request.headers.get("authorization"));
  if ("error" in auth) return NextResponse.json({ ok: false, error: auth.error }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  await auth.client.from("integration_sync_logs").insert({
    integration_id: body.integrationId || null,
    organisation_id: auth.organisationId,
    sync_type: "test_connection",
    status: "failed",
    finished_at: new Date().toISOString(),
    error_message: "Provider adapter is scaffolded but credentials are not configured."
  });
  return NextResponse.json({ ok: false, error: "Coming soon - connection framework ready. No provider credentials configured." });
}
