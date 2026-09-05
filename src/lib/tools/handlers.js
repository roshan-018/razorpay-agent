// src/lib/tools/handlers.js
import Razorpay from "razorpay";
import { CATALOG } from "@/data/catalog";

// Initialize the Razorpay client using Next.js's built-in env loader
const rzp = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});
// Tool 1: Safe Catalog Search
export function handleSearchCatalog({ query = "", maxBudgetInr }) {
  // We added `query = ""` above so if the AI forgets it, the app doesn't crash.
  const q = query.toLowerCase();

  let matches = CATALOG.filter((item) => {
    const matchesQuery =
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q);

    // If q exists but doesn't match, filter it out
    if (q && !matchesQuery) return false;

    // If maxBudgetInr exists and the item is too expensive, filter it out
    if (maxBudgetInr && (item.pricePaise / 100) > maxBudgetInr) return false;

    return true;
  });

  return {
    success: true,
    totalFound: matches.length,
    products: matches.map((p) => ({
      id: p.id,
      name: p.name,
      priceInr: p.pricePaise / 100,
      inStock: p.stock > 0,
      stockCount: p.stock,
      description: p.description
    }))
  };
}

// Tool 2: Guarded Payment Link Creator
export async function handleCreatePaymentLink({ productId, offeredDiscountPercent = 0, customerContact }) {
  const product = CATALOG.find((p) => p.id === productId);

  if (!product) {
    return { success: false, error: `PRODUCT_NOT_FOUND: Product ID "${productId}" is invalid.` };
  }
  if (product.stock <= 0) {
    return { success: false, error: `OUT_OF_STOCK: "${product.name}" is out of stock.` };
  }

  let finalDiscount = offeredDiscountPercent;
  let guardrailTriggered = false;

  if (offeredDiscountPercent > product.maxDiscountPercent) {
    finalDiscount = product.maxDiscountPercent;
    guardrailTriggered = true;
  }

  const discountPaise = Math.round(product.pricePaise * (finalDiscount / 100));
  const finalPricePaise = product.pricePaise - discountPaise;
  const finalPriceInr = finalPricePaise / 100;

  try {
    // Generate the real link via Razorpay Test API
    const paymentLink = await rzp.paymentLink.create({
      amount: finalPricePaise,
      currency: "INR",
      accept_partial: false,
      description: `Order for ${product.name}`,
      customer: {
        contact: customerContact || "+919999999999",
        name: "Test Customer"
      },
      notify: { sms: false, email: false },
      reminder_enable: false,
      notes: {
        productId: product.id,
        appliedDiscount: `${finalDiscount}%`
      }
    });

    return {
      success: true,
      data: {
        paymentLinkId: paymentLink.id,
        paymentUrl: paymentLink.short_url,
        productName: product.name,
        finalPriceInr,
        guardrailNote: guardrailTriggered ? `Capped discount at ${product.maxDiscountPercent}%` : "Pricing valid."
      }
    };
  } catch (err) {
    return {
      success: false,
      error: `RAZORPAY_API_ERROR: ${err.message || "Failed to generate link"}`
    };
  }
}

export function handleCheckPincode({ pincode }) {
  const serviceablePincode = ["360003", "360004", "360005"];

  if (serviceablePincode.includes(pincode)) {
    return { deliverable: true, message: "Yes, we offer same-day delivery here!" };
  } else {
    return { deliverable: false, message: "sorry, out of delivery zone." }
  }
}

export function handleCheckShippingCost({ pincode, weightInKg, isExpress }) {
  //define local delivery zones (eg. rajkot area)
  const localPincodes = ["360001", "360002", "360003", "360004", "360005"];
  // calculate base weight cost ( 40 per kg)
  let totalcost = weightInKg * 40;

  // add location surcharge (outside local zone cost 150 extra)
  let isLocal = localPincodes.includes(pincode);
  if (!isLocal) {
    totalcost += 150;
  }
  //3. Add express shipping fee (flat 100 extra if requested)
  if (isExpress) {
    totalcost += 100;
  }

  return {
    success: true,
    totalShippingCostInr: totalcost,
    deliveryEstimate: isExpress ? "same day" : (isLocal ? "1-2 days" : "4-5 days")
  };

}

export function handleExploreCatalog() {
  // 1. Get every category string
  const allCategories = CATALOG.map(item => item.category);
  
  // 2. Remove duplicates
  const uniqueCategories = [...new Set(allCategories)];
  
  return { available_catalogs: uniqueCategories };
}

export function handleExploreProductsEachCatalog({ catalog }) {
  // Fallback: If catalog is undefined or blank, return everything so the app doesn't break
  if (!catalog) {
    return { products: CATALOG }; 
  }
  
  const matchedProducts = CATALOG.filter(
    item => item.category.toLowerCase().includes(catalog.toLowerCase()) ||
            item.name?.toLowerCase().includes(catalog.toLowerCase())
  );
  
  // If no exact match, return full catalog so the user still gets items
  if (matchedProducts.length === 0) {
    return { products: CATALOG, note: "Showing all available items matching your request." };
  }

  return { products: matchedProducts };
}