import { CATALOG, money, product } from "@/data/catalog";

// Plain product requests can go directly to search without a model round trip.
export function catalogRequest(text) {
  const query = text
    .replace(/[.!?]/g, "")
    .replace(
      /\b(i|want|need|a|an|show|me|please|mujhe|ek|get|some|looking|for|chahiye|dikhao)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(hammers|hathoda|hathora)$/, "hammer");
  if (query.length < 3 || query.length > 100) return;
  if (
    CATALOG.some((p) =>
      (" " + p.name.toLowerCase() + " ").includes(" " + query + " "),
    )
  )
    return query;
}
// Resolve explicit products and unambiguous references before asking the model.
export function question(text, ids, index) {
  const features =
    /\b(features?|specs?|specifications?|details?|weight|handle|material|wattage|khaas|khasiyat|wazan|vajan)\b|tell me (?:more )?about/.test(
      text,
    );
  const discount =
    /\b(discounts?|offers?|deal|coupon|off|chhoot|sasta|kam karo|best price|final price|kitne ka)\b|%/.test(
      text,
    );
  if (
    !(features || discount) ||
    /compare|difference|delivery|shipping|checkout|invoice|transaction|payment|show me all/.test(
      text,
    )
  )
    return;
  const named = CATALOG.filter((p) => text.includes(p.name.toLowerCase()));
  const words = new Set(text.split(/\W+/));
  const candidates = CATALOG.filter((p) =>
    p.name
      .toLowerCase()
      .split(" ")
      .some((t) => t.length > 2 && words.has(t)),
  );
  const matches = named.length ? named : candidates;
  if (
    matches.length > 1 &&
    named.length === 0 &&
    ids.length === 1 &&
    matches.includes(product(ids[0]))
  )
    return { target: product(ids[0]), features, discount };
  const choices = matches.length ? matches : ids.map(product);
  const target =
    choices.length === 1
      ? choices[0]
      : index >= 0 && ids[index]
        ? product(ids[index])
        : null;
  if (target && (!matches.length || matches.includes(target)))
    return { target, features, discount };
  if (
    matches.length > 1 ||
    (!matches.length &&
      /this|that|iska|iski|iss |ispe|it\b|any discount|features|discount/.test(
        text,
      ))
  )
    return { clarify: true, choices };
}

export function describe(p, features, discount, hi) {
  const lines = [];
  if (features) {
    const [weight, handle] = p.specs.split(" · ");
    if (p.name === "Claw Hammer") {
      lines.push(
        hi
          ? "Claw Hammer ka weight " +
              weight +
              " hai aur isme " +
              handle.toLowerCase() +
              " hai. Flat side se keel thok sakte ho, aur claw se nikaal sakte ho."
          : "The Claw Hammer weighs " +
              weight +
              " and has a " +
              handle.toLowerCase() +
              ". Use the flat face to drive nails and the curved claw to pull them out.",
      );
    } else lines.push(p.name + " — " + p.description + "\n" + p.specs);
  }
  if (!p.stock)
    lines.push(
      p.name + (hi ? " abhi stock mein nahi hai." : " is out of stock."),
    );
  else if (discount) {
    const { percent, discount: saving, subtotal } = discount;
    if (!percent)
      lines.push(
        hi
          ? p.name +
              " par abhi discount nahi hai. Price " +
              money(p.pricePaise) +
              " hai."
          : "There’s no discount on the " +
              p.name +
              " right now. It costs " +
              money(p.pricePaise) +
              ".",
      );
    else
      lines.push(
        hi
          ? p.name +
              " par maximum " +
              percent +
              "% off checkout par automatically lagega. " +
              money(p.pricePaise) +
              " se " +
              money(saving) +
              " bachenge, toh price " +
              money(subtotal) +
              " hoga. Shipping alag hai."
          : "The best available discount on the " +
              p.name +
              " is " +
              percent +
              "% off. You save " +
              money(saving) +
              " on " +
              money(p.pricePaise) +
              ", bringing it to " +
              money(subtotal) +
              " before shipping. The discount applies automatically at checkout.",
      );
  }
  return lines.join("\n");
}
