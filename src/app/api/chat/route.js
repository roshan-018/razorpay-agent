import { z } from "zod";
import { runAgent } from "@/lib/tools/agent/loop";
import { CATALOG } from "@/data/catalog";
const schema = z.strictObject({
  messages: z
    .array(
      z.strictObject({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1200),
      }),
    )
    .min(1)
    .max(16),
  ids: z
    .array(z.enum(CATALOG.map((p) => p.id)))
    .max(6)
    .default([]),
  pin: z
    .string()
    .regex(/^(?:[1-9]\d{5})?$/)
    .default(""),
  express: z.boolean().default(false),
});
export async function POST(req) {
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success || body.data.messages.at(-1).role !== "user")
    return Response.json({ error: "Check your message." }, { status: 400 });
  if (!req.headers.get("accept")?.includes("application/x-ndjson"))
    return Response.json(await runAgent(body.data));
  const encoder = new TextEncoder();
  const cancellation = new AbortController();
  const signal = AbortSignal.any([req.signal, cancellation.signal]);
  const stream = new ReadableStream({
    async start(controller) {
      const emit = (event) => {
        if (!signal.aborted)
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      try {
        const answer = await runAgent(body.data, emit, signal);
        emit({ type: "answer", answer });
      } catch {
        emit({ type: "error" });
      } finally {
        if (!cancellation.signal.aborted) controller.close();
      }
    },
    cancel() {
      cancellation.abort();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
