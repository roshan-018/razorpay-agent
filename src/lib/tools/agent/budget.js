// Extract the limit separately so "under 1 k" never becomes a ₹1 filter.
export function parseBudget(text) {
  const normalized = text.toLowerCase().replace(/,(?=\d{3}\b)/g, "");
  const match = normalized.matchAll(
    /(?:\b(under|below|less than|up to|upto|max(?:imum)?|budget)\b\s*(?:(?:hai|of|is|ka|:)\s*)?)?(₹|rs\.?|inr\b)?\s*\b(\d{1,6}(?:\.\d{1,2})?)(?:\s*(k|thousand|hazar|hazaar))?\b(?:\s*(?:rupees?|rs|inr|rupaye))?(?:\s*(tak|ke andar|se kam|ke neeche)\b)?/g,
  );
  for (const [part, , , amount, unit] of match) {
    const thousand = Boolean(unit);
    if (
      !thousand &&
      !/under|below|less than|up ?to|max|budget|₹|rs|inr|rupees?|rupaye|tak|ke andar|se kam|ke neeche/.test(
        part,
      )
    )
      continue;
    const limit = Math.round(Number(amount) * (thousand ? 100000 : 100)) / 100;
    if (limit > 1000000) continue;
    const strict = /under|below|less than|se kam|ke neeche/.test(part);
    const query = normalized
      .replace(part, " ")
      .replace(/[?!.,]/g, " ")
      .replace(
        /\b(any|anything|can|could|you|u|have|got|do|are|there|available|please|show|me|some|which|what|i|want|need|looking|for|a|an|the|my|is|of|suggest|recommend|find|get|mujhe|mere|mera|paas|koi|kuch|bhi|hai|hain|ho|kya|dikhao|batao|chahiye|ka|ki|ke|mein|milenge|milega|budget|options?|products?|items?)\b/g,
        " ",
      )
      .replace(/\s+/g, " ")
      .trim();
    return {
      limit,
      strict,
      query: !query || /^tools?$/.test(query) ? "tools" : query,
    };
  }
}
