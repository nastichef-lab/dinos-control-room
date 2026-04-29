import type { Supplier, SupplierOrder, SupplierOrderLineItem, Venue } from "@/lib/types";
import { money } from "@/lib/calculations";

export function generateSupplierOrderEmail(venue: Venue, supplier: Supplier, order: SupplierOrder, lines: SupplierOrderLineItem[]) {
  const subject = `${venue.name} order for ${supplier.supplierName} - ${order.orderDate}`;
  const lineText = lines.length
    ? lines.map((line) => `- ${line.productName || line.scannedProductName}: ${line.quantity} @ ${money(line.estimatedUnitPrice)} (${money(line.estimatedLineTotal)})`).join("\n")
    : `- Estimated order total: ${money(order.estimatedTotal)}`;
  const body = [
    `Hi ${supplier.contactName || supplier.supplierName},`,
    "",
    `Please prepare the following order for ${venue.name}.`,
    `Order date: ${order.orderDate}`,
    `Expected delivery: ${order.expectedDeliveryDate || "To confirm"}`,
    "",
    lineText,
    "",
    order.notes ? `Notes: ${order.notes}` : "Notes: none",
    "",
    "Please confirm availability and delivery timing.",
    "",
    venue.name
  ].join("\n");
  return { recipientEmail: supplier.email, subject, body };
}
