import { NextRequest, NextResponse } from "next/server";
import { generateSupplierOrderEmail } from "@/lib/integrations/core/email";
import { requireIntegrationUser } from "@/lib/supabase-server";

export async function POST(request: NextRequest) {
  const auth = await requireIntegrationUser(request.headers.get("authorization"));
  if ("error" in auth) return NextResponse.json({ ok: false, error: auth.error }, { status: 401 });
  const body = await request.json();
  const [venueResult, orderResult, linesResult] = await Promise.all([
    auth.client.from("venues").select("*").eq("id", auth.organisationId).single(),
    auth.client.from("supplier_orders").select("*, suppliers(*)").eq("id", body.supplierOrderId).single(),
    auth.client.from("supplier_order_line_items").select("*, supplier_products(product_name)").eq("order_id", body.supplierOrderId)
  ]);
  if (venueResult.error || orderResult.error) return NextResponse.json({ ok: false, error: "Could not load order or venue." }, { status: 400 });
  const supplier = orderResult.data.suppliers;
  if (!supplier) return NextResponse.json({ ok: false, error: "Order has no supplier profile." }, { status: 400 });
  const email = generateSupplierOrderEmail(
    { id: venueResult.data.id, name: venueResult.data.name, timezone: venueResult.data.timezone, labourTargetPct: 0, foodCostTargetPct: 0, weeklyRevenueTarget: 0, warningThresholdPct: 0, blockThresholdPct: 0 },
    { id: supplier.id, venueId: supplier.venue_id, supplierName: supplier.supplier_name, contactName: supplier.contact_name, phone: supplier.phone, email: supplier.email, address: supplier.address, abn: supplier.abn, paymentTerms: supplier.payment_terms, deliveryDays: supplier.delivery_days, accountNumber: supplier.account_number, notes: supplier.notes, active: supplier.active, createdAt: supplier.created_at, updatedAt: supplier.updated_at },
    { ...orderResult.data, venueId: orderResult.data.venue_id, supplierId: orderResult.data.supplier_id, orderDate: orderResult.data.order_date, expectedDeliveryDate: orderResult.data.expected_delivery_date, invoiceDate: orderResult.data.invoice_date, supplierName: supplier.supplier_name, category: "", amount: Number(orderResult.data.estimated_total), invoiceNumber: orderResult.data.invoice_number, invoiceReceived: orderResult.data.invoice_received, estimatedTotal: Number(orderResult.data.estimated_total), finalInvoiceTotal: Number(orderResult.data.final_invoice_total), varianceAmount: Number(orderResult.data.variance_amount), variancePercentage: Number(orderResult.data.variance_percentage), status: orderResult.data.status, voidReason: orderResult.data.void_reason ?? "", editReason: orderResult.data.edit_reason ?? "", editedAt: orderResult.data.edited_at, editedBy: orderResult.data.edited_by, voidedAt: orderResult.data.voided_at, voidedBy: orderResult.data.voided_by, notes: orderResult.data.notes, approvalStatus: orderResult.data.approval_status, approvalMessage: orderResult.data.approval_message },
    (linesResult.data ?? []).map((line) => ({ id: line.id, orderId: line.order_id, supplierProductId: line.supplier_product_id, productName: line.supplier_products?.product_name ?? line.scanned_product_name, scannedProductName: line.scanned_product_name, quantity: Number(line.quantity), estimatedUnitPrice: Number(line.estimated_unit_price), estimatedLineTotal: Number(line.estimated_line_total), finalUnitPrice: Number(line.final_unit_price), finalLineTotal: Number(line.final_line_total), receivedQuantity: Number(line.received_quantity), status: line.status ?? "active", voidReason: line.void_reason ?? "", notes: line.notes }))
  );
  const { data, error } = await auth.client.from("email_order_logs").insert({
    organisation_id: auth.organisationId,
    supplier_order_id: body.supplierOrderId,
    supplier_id: supplier.id,
    recipient_email: email.recipientEmail,
    subject: email.subject,
    body: email.body,
    status: "draft"
  }).select().single();
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, email, log: data });
}
