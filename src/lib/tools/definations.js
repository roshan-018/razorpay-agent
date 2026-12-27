import { z } from "zod";
import { categories, CATALOG } from "@/data/catalog";
const productId = z.enum(CATALOG.map((p) => p.id)),
  pincode = z.string().regex(/^[1-9]\d{5}$/);
export const schemas = {
  search_catalog: z.strictObject({
    query: z.string().max(100),
    exclusive: z.boolean().optional(),
    maxBudgetInr: z.number().nonnegative().max(1000000).optional(),
  }),
  explore_catalog: z.strictObject({}),
  explore_products_each_catalog: z.strictObject({
    catalog: z.enum(categories),
  }),
  compare_products: z.strictObject({ ids: z.array(productId).min(1).max(4) }),
  product_features: z.strictObject({ productId }),
  check_discount: z.strictObject({ productId }),
  check_delivery_pincode: z.strictObject({ pincode }),
  check_shipping_cost: z.strictObject({
    productId,
    pincode,
    isExpress: z.boolean().optional(),
  }),
  review_purchase: z.strictObject({
    productId,
    pincode: pincode.optional(),
    isExpress: z.boolean().optional(),
  }),
  my_transactions: z.strictObject({}),
  payment_status: z.strictObject({}),
  previous_invoices: z.strictObject({}),
};
export const AGENT_TOOLS = Object.entries(schemas).map(([name, schema]) => {
  const { $schema, ...parameters } = z.toJSONSchema(schema);
  return {
    type: "function",
    function: { name, description: name.replaceAll("_", " "), parameters },
  };
});
