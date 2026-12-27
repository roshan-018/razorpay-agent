import {
  CATALOG,
  categories,
  product,
  search,
  quote,
  offer,
  serviceable,
} from "@/data/catalog";
export function execute(name, a) {
  switch (name) {
    case "explore_catalog":
      return { categories };
    case "explore_products_each_catalog":
      return { items: CATALOG.filter((p) => p.category === a.catalog) };
    case "search_catalog": {
      const term = a.query.trim().toLowerCase();
      const category = categories.find((c) => c.toLowerCase() === term);
      const tools = term === "tools" || term === "tool";
      const matches = tools
        ? CATALOG.filter(
            (p) =>
              p.category.endsWith(" Tools") ||
              p.category === "Measuring Instruments",
          )
        : category
          ? CATALOG.filter((p) => p.category === category)
          : search(term);
      if (a.maxBudgetInr === undefined) return { items: matches.slice(0, 5) };
      const max = Math.round(a.maxBudgetInr * 100) - (a.exclusive ? 1 : 0);
      const available = matches.filter((p) => p.stock && p.pricePaise <= max);
      return { items: available.slice(0, 5) };
    }
    case "compare_products":
      return { items: [...new Set(a.ids)].map(product) };
    case "product_features": {
      const p = product(a.productId);
      return { items: [p], features: { specs: p.specs, use: p.description } };
    }
    case "check_discount": {
      const p = product(a.productId);
      return { items: [p], offer: p.stock ? offer(p) : null };
    }
    case "check_delivery_pincode":
      return { deliverable: serviceable(a.pincode) };
    case "check_shipping_cost":
    case "review_purchase":
      return {
        items: [product(a.productId)],
        review: name === "review_purchase",
        estimate: quote(a.productId, a.pincode, !!a.isExpress),
      };
    default:
      return { openHistory: true };
  }
}
