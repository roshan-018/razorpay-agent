import { AGENT_TOOLS, schemas } from "../definations";
import { execute } from "../handlers";
import { CATALOG, categories, product, money } from "@/data/catalog";

import { question, describe, catalogRequest } from "./questions";
import { parseBudget } from "./budget";
import { prepareReply, renderReply } from "./reply";
const prompt =
  `You route hardware shopping requests in English or Hinglish. Use tools for facts. Search with simple English keywords, translating use cases into tool types. Concrete wall drilling means impact drill or rotary hammer, not bits. Respect the rupee budget. Use product_features for specifications, check_discount for savings, and compare_products for comparisons or ordinal selection from displayed IDs. For a plain hammer query use search_catalog with query hammer. Use check_delivery_pincode then check_shipping_cost for delivery if product known. review_purchase is only a quote. Use account tools for orders, payments and invoices. Never assume a pincode. When done respond DONE. Inventory IDs in order: ` +
  CATALOG.map((p) => p.id + " " + p.name).join(", ");
async function complete(messages, signal, writing = false) {
  const groq = !process.env.GEMINI_API_KEY && !!process.env.GROQ_API_KEY;
  const key = groq ? process.env.GROQ_API_KEY : process.env.GEMINI_API_KEY;
  if (!key) throw Error();
  const endpoint = groq
    ? "https://api.groq.com/openai/v1"
    : "https://generativelanguage.googleapis.com/v1beta/openai";
  const response = await fetch(endpoint + "/chat/completions", {
    method: "POST",
    signal,
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages,
      model: groq
        ? process.env.GROQ_MODEL || "llama-3.3-70b-versatile"
        : process.env.GEMINI_MODEL || "gemini-3.1-flash-lite",
      ...(writing ? {} : { tools: AGENT_TOOLS }),
      max_tokens: 700,
      temperature: writing ? 0.35 : 0,
    }),
  });
  if (!response.ok) {
    console.warn(
      "Tool service unavailable",
      groq ? "Groq" : "Gemini",
      response.status,
    );
    throw Error();
  }
  return (await response.json()).choices[0].message;
}
export async function runAgent(
  { messages, ids, pin, express },
  emit = () => {},
  abortSignal,
) {
  const provider = process.env.GEMINI_API_KEY
    ? "Gemini"
    : process.env.GROQ_API_KEY
      ? "Groq"
      : null;
  const deadline = (ms) =>
    AbortSignal.any([
      AbortSignal.timeout(ms),
      ...(abortSignal ? [abortSignal] : []),
    ]);
  const text = messages.at(-1).content.toLowerCase();
  const hi =
    /\b(hai|hain|tak|andar|koi|mujhe|dikhao|wala|iski|iska|ispe|kitna|batao|milega|hathoda|karna|karni|chahiye|pehla|kaunsa|aur|mein|kya)\b/.test(
      text,
    );
  const parsed = parseBudget(text);
  const budget = parsed?.limit;
  pin = text.match(/\b[1-9]\d{5}\b/)?.[0] || pin;
  if (/express|same.day/.test(text)) express = true;
  if (/standard|normal delivery/.test(text)) express = false;
  const index = [
    /pehl|pahl|first|1st/,
    /doosr|dusr|second|2nd/,
    /teesr|third|3rd/,
  ].findIndex((r) => r.test(text));
  const selected = ids[index < 0 ? 0 : index];
  const concrete =
    /concrete|masonry|brick|deewar/.test(text) &&
    !/(bits?|accessories)\b/.test(text);
  const intent = question(text, ids, index);
  const category = categories.find((c) => c.toLowerCase() === parsed?.query);
  const query = parsed
    ? parsed.query === "tools"
      ? "tools"
      : category || catalogRequest(parsed.query.replace(/drills\b/g, "drill"))
    : catalogRequest(text);
  const audit = [],
    results = [];
  const conversation = [
    {
      role: "system",
      content:
        prompt +
        " Displayed IDs: " +
        ids.join(",") +
        " PIN: " +
        (pin || "unknown"),
    },
    ...messages,
  ];
  function call(name, args, automatic = false) {
    const sequence = audit.length;
    const known = Object.hasOwn(schemas, name);
    const origin = automatic
      ? "Store"
      : local
        ? "Local search"
        : direct
          ? "Catalog"
          : provider || "Store";
    const tool = known ? name : "rejected";
    emit({ type: "start", sequence, log: { tool, origin, pending: true } });
    const start = performance.now();
    let result = { error: "Invalid tool arguments" },
      input = {};
    try {
      const a = schemas[known ? name : ""].parse(
        typeof args === "string" ? JSON.parse(args) : args,
      );
      if (a.pincode && a.pincode !== pin) throw Error();
      if (
        a.productId &&
        !["product_features", "check_discount"].includes(name) &&
        !ids.includes(a.productId) &&
        !results.some((r) => r.items?.some((p) => p.id === a.productId))
      )
        throw Error();
      if (a.productId && selected && index >= 0) a.productId = selected;
      if (name === "search_catalog") {
        if (parsed) {
          a.maxBudgetInr = budget;
          a.exclusive = parsed.strict;
        }
        if (concrete) a.query = "concrete wall drill";
      }
      if (name === "review_purchase" || name === "check_shipping_cost") {
        a.pincode = pin;
        a.isExpress = express;
      }
      if (name === "compare_products" && index >= 0 && selected)
        a.ids = [selected];
      input = {
        ...a,
        ...(a.query !== undefined && {
          query:
            a.query
              .toLowerCase()
              .split(/\s+/)
              .filter(
                (w) =>
                  /^[a-z]{3,}$/.test(w) &&
                  CATALOG.some((p) =>
                    (p.name + " " + p.description + " " + p.category)
                      .toLowerCase()
                      .includes(w),
                  ),
              )
              .join(" ") || "[filtered]",
        }),
        ...(a.pincode && { pincode: "******" }),
      };
      result = execute(name, a);
      if (result.items && parsed)
        result.items = result.items.filter(
          (p) =>
            p.stock &&
            (parsed.strict
              ? p.pricePaise < Math.round(budget * 100)
              : p.pricePaise <= Math.round(budget * 100)),
        );
      if (concrete && result.items && name === "search_catalog")
        result.items = result.items.filter(
          (p) =>
            p.category === "Power Tools" && p.description.includes("concrete"),
        );
      results.push(result);
    } catch {}
    const { items, estimate, ...other } = result;
    audit.push({
      tool,
      origin,
      input,
      output: {
        ...other,
        ...(items && {
          products: items.map((p) => ({
            id: p.id,
            stock: p.stock,
            price: money(p.pricePaise),
          })),
        }),
        ...(estimate && {
          shipping: money(estimate.shipping),
          total: money(estimate.total),
        }),
      },
      ok: !result.error,
      ms: +(performance.now() - start).toFixed(3),
    });
    emit({ type: "finish", sequence, log: audit[sequence] });
    return result;
  }
  let local = false;
  const direct = !!intent || !!query;
  if (intent?.clarify) {
    const names = intent.choices.map((p) => p.name);
    return {
      role: "assistant",
      content:
        (hi ? "Kis product ke liye?" : "Which product do you mean?") +
        (names.length ? " " + names.join(" / ") : ""),
      ids: [],
      pin,
      express,
      audit,
      local: false,
      direct: true,
    };
  }
  if (intent?.target) {
    const args = { productId: intent.target.id };
    if (intent.features) call("product_features", args);
    if (intent.discount) call("check_discount", args);
  } else if (query) call("search_catalog", { query });
  try {
    const signal = deadline(9500);
    for (let i = 0; !direct && i < 3 && audit.length < 6; i++) {
      if (provider)
        emit({ type: "phase", label: provider + " is choosing tools…" });
      const reply = await complete(conversation, signal);
      if (!reply.tool_calls?.length) break;
      conversation.push(reply);
      for (const c of reply.tool_calls.slice(0, 6 - audit.length)) {
        const r = call(c.function.name, c.function.arguments);
        conversation.push({
          role: "tool",
          tool_call_id: c.id,
          content: JSON.stringify(r),
        });
      }
      if (
        results.some(
          (r) =>
            r.openHistory ||
            r.review ||
            r.estimate !== undefined ||
            r.categories,
        ) ||
        (results.some((r) => r.items) && !pin)
      )
        break;
    }
  } catch {
    local = !results.length;
  }
  if (!results.length && audit.length < 6) {
    local = true;
    const category = categories.find((c) => text.includes(c.toLowerCase()));
    if (/invoice|payment|transaction|my order/.test(text))
      call("my_transactions", {});
    else if (index >= 0 && selected)
      call("compare_products", { ids: [selected] });
    else if (/buy|purchase|checkout|kharid|order kar/.test(text) && selected)
      call("review_purchase", {
        productId: selected,
        pincode: pin || undefined,
      });
    else if (pin && /deliver|ship|pin|\d{6}/.test(text)) {
      call("check_delivery_pincode", { pincode: pin });
      if (selected)
        call("check_shipping_cost", { pincode: pin, productId: selected });
    } else if (/compare|difference/.test(text) && ids.length)
      call("compare_products", { ids: ids.slice(0, 3) });
    else if (category && !budget)
      call("explore_products_each_catalog", { catalog: category });
    else if (/catalog|categories|department/.test(text))
      call("explore_catalog", {});
    else
      call("search_catalog", {
        query: (parsed?.query || text).slice(0, 100),
        maxBudgetInr: budget,
      });
  }
  // A confirmed local zone and a selected product are enough to calculate delivery.
  if (
    selected &&
    results.some((r) => r.deliverable) &&
    !results.some((r) => r.estimate !== undefined) &&
    audit.length < 6
  )
    call(
      "check_shipping_cost",
      {
        productId: selected,
        pincode: pin,
        isExpress: express,
      },
      true,
    );
  const history = results.some((r) => r.openHistory);
  const delivery = results.find((r) => r.deliverable !== undefined);
  const pricing = results.findLast((r) => r.estimate !== undefined);
  const list =
    pricing?.items ||
    [...new Set(results.flatMap((r) => r.items || []))].slice(0, 6);
  const dept = results.find((r) => r.categories);
  const lines = [];
  if (history)
    lines.push(
      "Open My Transactions to check payment status or download a paid invoice. Sign in to see your own orders.",
    );
  if (dept) lines.push(categories.join("  •  "));
  if (delivery || (pricing && pin))
    lines.push(
      (delivery?.deliverable ?? !!pricing.estimate)
        ? hi
          ? "Yahan delivery available hai."
          : "Delivery is available."
        : "Delivery area is 360001–360005. Check stock and PIN.",
    );
  if (pricing?.estimate)
    lines.push(
      (express ? "Express" : "Standard") +
        " shipping " +
        money(pricing.estimate.shipping) +
        " · Total " +
        money(pricing.estimate.total) +
        " after discount.",
    );
  if (pricing?.review)
    lines.push(
      hi
        ? "Order details check karein. Payment ke liye confirmation zaroori hai."
        : "Review your order below. Only you can confirm payment.",
    );
  const detail = results.find((r) => r.features || Object.hasOwn(r, "offer"));
  const compact = !!detail && !pricing && list.length === 1;
  if (
    parsed &&
    !pricing &&
    !detail &&
    !history &&
    !dept &&
    !delivery &&
    !concrete
  ) {
    const range = hi
      ? money(budget * 100) + (parsed.strict ? " se kam" : " tak")
      : (parsed.strict ? "under " : "up to ") + money(budget * 100);
    if (list.length) {
      lines.push(
        hi
          ? range + " ke ye options stock mein hain."
          : "These are in stock at prices " + range + ".",
      );
      lines.push(
        list.map((p) => p.name + " — " + money(p.pricePaise)).join("\n"),
      );
      if (query === "tools")
        lines.push(
          hi ? "Kis kaam ke liye tool chahiye?" : "What are you working on?",
        );
    } else
      lines.push(
        hi
          ? range + " ka koi matching item abhi stock mein nahi hai."
          : "No matching items are in stock at prices " + range + ".",
      );
  } else if (compact) {
    const offer = results.find((r) => r.offer)?.offer;
    lines.push(
      describe(
        list[0],
        results.some((r) => r.features),
        offer,
        hi,
      ),
    );
  } else if (
    query === "hammer" &&
    list[0]?.name === "Claw Hammer" &&
    list[0].stock &&
    list[1]?.name === "SDS Plus Rotary Hammer"
  ) {
    lines.push(
      hi
        ? "Keel thokne ya nikaalne ke liye Claw Hammer (" +
            money(list[0].pricePaise) +
            ") sahi hai. Concrete mein drill karne ke liye SDS Plus Rotary Hammer hai. Aapko kaunsa kaam karna hai?"
        : "For driving or pulling nails, I’d pick the Claw Hammer (" +
            money(list[0].pricePaise) +
            "). The SDS Plus Rotary Hammer is for drilling concrete. What are you working on?",
    );
  } else if (list.length && !pricing) {
    if (list.length === 1) {
      const p = list[0];
      lines.push(
        p.name +
          " · " +
          money(p.pricePaise) +
          " — " +
          (p.stock
            ? hi
              ? "stock mein hai."
              : "in stock."
            : hi
              ? "abhi available nahi hai."
              : "out of stock."),
      );
    } else if (
      concrete &&
      list.some((p) => p.name.includes("Rotary")) &&
      list.some((p) => p.name.includes("Impact"))
    ) {
      lines.push(
        hi
          ? "Kabhi-kabhi wall mein holes ke liye impact drill kaafi hai. Hard concrete mein baar-baar drilling ke liye rotary hammer better rahega."
          : "For occasional wall holes, choose the impact drill. For repeated drilling in hard concrete, choose the rotary hammer.",
      );
    } else lines.push(hi ? "Ye options mile." : "Here’s what I found.");
    if (list.length > 1 && !concrete)
      lines.push(
        ...list.slice(0, 3).map((p) => p.name + " — " + p.description),
      );
    if (list.length > 1 && list.some((p) => !p.stock))
      lines.push("Unavailable items are marked out of stock.");
  }
  if (pricing?.estimate && pricing.review)
    lines.push(
      pricing.estimate.name +
        " · " +
        money(pricing.estimate.unit) +
        " − " +
        money(pricing.estimate.discount) +
        " discount + " +
        money(pricing.estimate.shipping) +
        " shipping",
    );
  if (!lines.length)
    lines.push(
      hi
        ? "Match nahi mila. Tool ka naam ya budget batayein."
        : "No matching items. Try a tool name or a budget, like “drills under ₹3000”.",
    );
  // Reserve a separate, bounded call for prose. Financial and account flows
  // always retain the deterministic responses above.
  let content = lines.join("\n");
  let display = list;
  let source = local ? "Local catalog" : "Store";
  const deal = results.find((r) => r.offer)?.offer;
  if (
    !local &&
    !history &&
    !dept &&
    !delivery &&
    !pricing &&
    list.length &&
    list.every((p) => p.stock) &&
    (!deal || deal.percent > 0)
  ) {
    const writer = prepareReply({
      messages,
      list,
      features: !!compact && results.some((r) => r.features),
      deal: compact ? deal : null,
      parsed,
      hi,
    });
    try {
      if (provider)
        emit({ type: "phase", label: provider + " is writing a reply…" });
      const response = await complete(writer.messages, deadline(8500), true);
      const natural = renderReply(response?.content, writer);
      if (natural) {
        content = natural.content;
        // Keep ordinal follow-ups consistent with the order in the reply.
        display = [
          ...natural.order.map((i) => list[i]),
          ...list.filter((_, i) => !natural.order.includes(i)),
        ];
        source = process.env.GEMINI_API_KEY ? "Gemini" : "Groq";
      } else source = "Catalog fallback";
    } catch {
      source = "Catalog fallback";
    }
  }
  return {
    role: "assistant",
    source,
    content,
    ids: display.map((p) => p.id),
    history,
    pin,
    express,
    audit,
    local,
    direct,
    compact,
    review: !!pricing?.review,
  };
}
