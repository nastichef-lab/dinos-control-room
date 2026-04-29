import { NextRequest, NextResponse } from "next/server";
import { requireIntegrationUser } from "@/lib/supabase-server";

export async function POST(request: NextRequest) {
  const auth = await requireIntegrationUser(request.headers.get("authorization"));
  if ("error" in auth) return NextResponse.json({ ok: false, error: auth.error }, { status: 401 });
  const body = await request.json();
  const { data, error } = await auth.client.from("csv_import_jobs").insert({
    organisation_id: auth.organisationId,
    import_type: body.importType,
    uploaded_by: auth.user.id,
    file_url: body.fileUrl ?? null,
    status: "uploaded",
    column_mapping: body.columnMapping ?? {},
    rows_total: body.rowsTotal ?? 0
  }).select().single();
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, job: data, message: "CSV job created. Mapping/review is required before import." });
}
