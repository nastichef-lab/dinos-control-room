import { NextRequest, NextResponse } from "next/server";
import { requireIntegrationUser } from "@/lib/supabase-server";

export async function POST(request: NextRequest) {
  const auth = await requireIntegrationUser(request.headers.get("authorization"));
  if ("error" in auth) return NextResponse.json({ ok: false, error: auth.error }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  await auth.client.from("integration_sync_logs").insert({
    integration_id: body.integrationId || null,
    organisation_id: auth.organisationId,
    sync_type: body.syncType || "manual_sync",
    status: "failed",
    finished_at: new Date().toISOString(),
    records_failed: 1,
    error_message: "Real provider sync is not implemented yet. Use CSV import fallback and review-before-save."
  });
  return NextResponse.json({ ok: false, error: "Coming soon - sync framework ready. No data was imported." });
}
