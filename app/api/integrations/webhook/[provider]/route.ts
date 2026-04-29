import { NextRequest, NextResponse } from "next/server";

export async function POST(_request: NextRequest, { params }: { params: { provider: string } }) {
  // TODO: Verify provider signatures before accepting webhook payloads.
  return NextResponse.json({ ok: true, provider: params.provider, message: "Webhook endpoint reserved. No data processed yet." });
}
