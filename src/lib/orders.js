import Razorpay from "razorpay";
import { validatePaymentVerification } from "razorpay/dist/utils/razorpay-utils";
import { db } from "./db";
import { quote } from "@/data/catalog";
import { z } from "zod";
const key_id = process.env.RAZORPAY_KEY_ID,
  key_secret = process.env.RAZORPAY_KEY_SECRET;
function gateway() {
  if (!key_id?.startsWith("rzp_test_") || !key_secret)
    throw Error("Test keys required");
  return new Razorpay({ key_id, key_secret });
}
const create = z
  .object({
    action: z.literal("create"),
    productId: z.string(),
    pin: z.string(),
    express: z.boolean(),
    attempt: z.uuid(),
  })
  .strict();
const update = z
  .object({
    action: z.enum(["verify", "refresh", "cancel", "failed", "resume"]),
    id: z.uuid(),
    payment: z
      .string()
      .regex(/^pay_[a-zA-Z0-9]+$/)
      .optional(),
    signature: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
  })
  .strict();
const invalid = { error: "Invalid order request." };
export async function processOrder(user, input) {
  const parsed = z.union([create, update]).safeParse(input);
  if (!parsed.success) return invalid;
  const b = parsed.data,
    owner = user.id;
  const orders = (await db()).collection("orders");
  const api = gateway();
  if (b.action === "create") {
    const q = quote(b.productId, b.pin, b.express);
    if (!q) return invalid;
    const active = [owner, b.productId, b.pin, b.express].join("/");
    const row = {
      ...q,
      _id: b.attempt,
      active,
      owner,
      customer: user.name,
      created: new Date(),
      status: "creating",
    };
    try {
      await orders.insertOne(row);
    } catch (e) {
      if (e.code !== 11000) throw e;
      const existing = await orders.findOne({
        owner,
        $or: [{ active }, { _id: b.attempt }],
      });
      if (!existing || !existing.orderId)
        return { error: "Order in progress. Refresh transactions shortly." };
      if (existing.status === "paid") return { order: existing };
      if (existing.total !== q.total || existing.active !== active)
        return invalid;
      return processOrder(user, { action: "resume", id: existing._id });
    }
    let order;
    try {
      order = await api.orders.create({
        amount: q.total,
        currency: "INR",
        receipt: row._id,
      });
    } catch (e) {
      await orders.deleteOne({ _id: row._id, owner, status: "creating" });
      throw e;
    }
    const saved = await orders.findOneAndUpdate(
      { _id: row._id, owner },
      { $set: { orderId: order.id, status: "pending" } },
      { returnDocument: "after" },
    );
    return { order: saved, key: key_id };
  }
  const filter = { _id: b.id, owner };
  const row = await orders.findOne(filter);
  if (!row?.orderId) return invalid;
  if (
    b.action === "verify" &&
    (!b.payment ||
      !b.signature ||
      !validatePaymentVerification(
        { order_id: row.orderId, payment_id: b.payment },
        b.signature,
        key_secret,
      ))
  )
    return { error: "Signature verification failed. Refresh the order." };
  if (row.status === "paid") return { order: row };
  const payments =
    b.action === "verify"
      ? [await api.payments.fetch(b.payment)]
      : (await api.orders.fetchPayments(row.orderId)).items;
  const valid = payments.filter(
    (p) =>
      p.order_id === row.orderId &&
      p.currency === "INR" &&
      Number(p.amount) === row.total,
  );
  if (
    valid.length !== payments.length ||
    (b.action === "verify" && valid[0]?.id !== b.payment)
  )
    return invalid;
  const captured = valid.find(
    (p) => p.status === "captured" && p.captured === true,
  );
  const waiting = valid.some((p) =>
    ["authorized", "created"].includes(p.status),
  );
  const changes = captured
    ? {
        $set: {
          paymentId: captured.id,
          status: "paid",
          paidAt: new Date(captured.created_at * 1000),
        },
        $unset: { active: "" },
      }
    : {
        $set: {
          status: waiting
            ? "pending"
            : valid.some((p) => p.status === "failed")
              ? "failed"
              : b.action === "cancel"
                ? "cancelled"
                : b.action === "resume"
                  ? "pending"
                  : row.status,
        },
      };
  await orders.updateOne({ ...filter, status: { $ne: "paid" } }, changes);
  const order = await orders.findOne(filter);
  return {
    order,
    ...(b.action === "resume" && !waiting && order.status !== "paid"
      ? { key: key_id }
      : {}),
  };
}
