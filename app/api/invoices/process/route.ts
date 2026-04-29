import { NextRequest, NextResponse } from "next/server";
import { requireIntegrationUser } from "@/lib/supabase-server";

export async function POST(request: NextRequest) {
  const auth = await requireIntegrationUser(request.headers.get("authorization"));
  if ("error" in auth) return NextResponse.json({ ok: false, error: auth.error }, { status: 401 });
  const body = await request.json();
  const { data, error } = await auth.client.from("invoice_imports").insert({
    organisation_id: auth.organisationId,
    source: body.source ?? "upload",
    supplier_id: body.supplierId ?? null,
    filename: body.filename,
    file_url: body.fileUrl,
    status: "needs_review",
    raw_ocr_text: body.rawOcrText ?? "",
    extracted_json: body.extractedJson ?? {}
  }).select().single();
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, invoiceImport: data, message: "Invoice import created. Review required before saving." });
}
