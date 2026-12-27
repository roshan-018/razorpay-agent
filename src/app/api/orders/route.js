import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { processOrder } from "@/lib/orders";
import { invoice } from "@/lib/invoice";
import { z } from "zod";
const fail = (error, status) => Response.json({ error }, { status });
export async function GET(req) {
  try {
    const owner = (await getServerSession(authOptions))?.user?.id;
    if (!owner) return fail("Sign in first.", 401);
    const orders = (await db()).collection("orders");
    const id = new URL(req.url).searchParams.get("invoice");
    if (id !== null) {
      const order =
        z.uuid().safeParse(id).success &&
        (await orders.findOne({ _id: id, owner, status: "paid" }));
      if (!order) return fail("Invoice unavailable.", 404);
      return new Response(await invoice(order), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition":
            'attachment; filename="Hardware-' + order.orderId + '.pdf"',
          "Cache-Control": "private, no-store",
        },
      });
    }
    return Response.json(
      {
        orders: await orders
          .find({ owner, status: { $ne: "creating" } })
          .sort({ created: -1 })
          .toArray(),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return fail("Could not load orders. Try again.", 503);
  }
}
export async function POST(req) {
  if (
    req.headers.get("origin") !==
      new URL(process.env.NEXTAUTH_URL || req.url).origin ||
    req.headers.get("content-type") !== "application/json"
  )
    return fail("Invalid request.", 403);
  try {
    const user = (await getServerSession(authOptions))?.user;
    if (!user?.id) return fail("Sign in first.", 401);
    const result = await processOrder(user, await req.json());
    return Response.json(result, { status: result.error ? 400 : 200 });
  } catch {
    return fail(
      "Checkout unavailable. Check My Transactions before retrying.",
      503,
    );
  }
}
