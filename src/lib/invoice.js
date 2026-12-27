import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
export async function invoice(o) {
  const doc = await PDFDocument.create(),
    page = doc.addPage([595, 842]);
  const regular = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(0.08, 0.14, 0.21),
    orange = rgb(1, 0.49, 0.12);
  const line = (text, x, y, size = 12, strong = false, color = navy) =>
    page.drawText(text, { x, y, size, font: strong ? bold : regular, color });
  const inr = (v) => "INR " + (v / 100).toFixed(2);
  page.drawRectangle({ x: 0, y: 724, width: 595, height: 118, color: navy });
  line("HARDWARE ASSISTANT", 44, 774, 23, true, rgb(1, 1, 1));
  line("TEST MODE", 450, 776, 15, true, orange);
  line("Invoice   #INV-" + o.orderId.slice(6), 44, 667, 20, true);
  const customer =
    String(o.customer)
      .replace(/[^ -~]/g, "")
      .trim()
      .slice(0, 46) || "Store customer";
  [
    ["Customer", customer],
    [
      "Transaction date",
      new Date(o.paidAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) +
        " IST",
    ],
    ["Order ID", o.orderId],
    ["Payment ID", o.paymentId],
    ["Payment status", "PAID / CAPTURED"],
  ].forEach(([k, v], i) => {
    line(k, 44, 615 - i * 28, 12, true);
    line(v, 195, 615 - i * 28);
  });
  page.drawRectangle({
    x: 44,
    y: 403,
    width: 507,
    height: 38,
    color: rgb(0.94, 0.95, 0.96),
  });
  line("Product", 54, 418, 12, true);
  line("Qty", 340, 418, 12, true);
  line("Unit price", 415, 418, 12, true);
  line(o.name, 54, 372);
  line("1", 345, 372);
  line(inr(o.unit), 415, 372);
  [
    ["Discount", "- " + inr(o.discount)],
    ["Shipping", inr(o.shipping)],
    ["Total paid", inr(o.total)],
  ].forEach(([k, v], i) => {
    line(k, 295, 315 - i * 34, 13, true);
    line(v, 415, 315 - i * 34, 13, i === 2);
  });
  line("Test transaction only. No goods will be dispatched.", 44, 65);
  return doc.save();
}
