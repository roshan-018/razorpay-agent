// src/lib/tools/handlers.js
import Razorpay from "razorpay";
import { CATALOG } from "@/data/catalog";

// Initialize the Razorpay client using Next.js environment variables
const rzp = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID || "",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "",
});

// Helper: Safely parses input arguments whether delivered as an object or JSON string
function parseArgs(args) {
  if (!args) return {};
  if (typeof args === "object") return args;
  try {
    return JSON.parse(args);
  } catch {
    return {};
  }
}

// Tool 1: Safe Catalog Search
export function handleSearchCatalog(rawArgs = {}) {
  const args = parseArgs(rawArgs);
  const query = (args.query || "").toString().toLowerCase().trim();
  const maxBudgetInr = args.maxBudgetInr ? Number(args.maxBudgetInr) : null;

  const matches = CATALOG.filter((item) => {
    const nameMatch = item.name?.toLowerCase().includes(query) ?? false;
    const catMatch = item.category?.toLowerCase().includes(query) ?? false;
    const descMatch = item.description?.toLowerCase().includes(query) ?? false;

    if (query && !nameMatch && !catMatch && !descMatch) {
      return false;
    }

    const priceInr = (item.pricePaise || 0) / 100;
    if (maxBudgetInr !== null && !isNaN(maxBudgetInr) && priceInr > maxBudgetInr) {
      return false;
    }

    return true;
  });

  return {
    success: true,
    totalFound: matches.length,
    products: matches.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      priceInr: (p.pricePaise || 0) / 100,
      inStock: (p.stock || 0) > 0,
      stockCount: p.stock || 0,
      description: p.description
    }))
  };
}

// Tool 2: Guarded Payment Link Creator
export async function handleCreatePaymentLink(rawArgs = {}) {
  const args = parseArgs(rawArgs);
  const targetId = String(args.productId || args.product_id || args.id || "").trim();
  const offeredDiscountPercent = Number(args.offeredDiscountPercent || args.discount || 0);

  // Normalize customer contact
  let contact = String(
    args.customerContact || args.contact || args.customer_contact || args.phoneNumber || "9876543210"
  ).replace(/[^\d+]/g, "");

  if (contact.length < 10) {
    contact = "9876543210";
  }

  // Flexible catalog matching (exact ID, numeric suffix, or name match)
  const product = CATALOG.find((p) => {
    if (!p) return false;
    if (p.id === targetId) return true;
    const pNumeric = String(p.id).replace(/\D/g, "");
    const targetNumeric = targetId.replace(/\D/g, "");
    if (targetNumeric && pNumeric === targetNumeric) return true;
    if (targetId && p.name && p.name.toLowerCase().includes(targetId.toLowerCase())) return true;
    return false;
  });

  if (!product) {
    return {
      success: false,
      error: `PRODUCT_NOT_FOUND: Product identifier "${targetId || 'unknown'}" is invalid.`
    };
  }

  if ((product.stock || 0) <= 0) {
    return {
      success: false,
      error: `OUT_OF_STOCK: "${product.name}" is currently out of stock.`
    };
  }

  // Enforce merchant discount cap guardrail
  let finalDiscount = offeredDiscountPercent;
  let guardrailTriggered = false;
  const maxAllowed = Number(product.maxDiscountPercent ?? 10);

  if (finalDiscount > maxAllowed) {
    finalDiscount = maxAllowed;
    guardrailTriggered = true;
  } else if (finalDiscount < 0) {
    finalDiscount = 0;
  }

  const basePricePaise = Number(product.pricePaise || 0);
  const discountPaise = Math.round(basePricePaise * (finalDiscount / 100));
  const finalPricePaise = Math.max(100, basePricePaise - discountPaise); // Minimum 1 INR for Razorpay
  const finalPriceInr = finalPricePaise / 100;

  try {
    const paymentLink = await rzp.paymentLink.create({
      amount: finalPricePaise,
      currency: "INR",
      accept_partial: false,
      description: `Order for ${product.name}`,
      customer: {
        contact: contact.startsWith("+91") ? contact : `+91${contact.slice(-10)}`,
        name: "Valued Customer"
      },
      notify: { sms: false, email: false },
      reminder_enable: false,
      notes: {
        productId: product.id,
        productName: product.name,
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
        guardrailNote: guardrailTriggered
          ? `Discount capped at merchant maximum of ${maxAllowed}%.`
          : "Standard price validation passed."
      }
    };
  } catch (err) {
    console.error("Razorpay generation failure:", err);
    return {
      success: false,
      error: `RAZORPAY_API_ERROR: ${err?.message || "Failed to generate live payment link."}`
    };
  }
}

// Tool 3: Serviceable Pincode Verification
export function handleCheckPincode(rawArgs = {}) {
  const args = parseArgs(rawArgs);
  const rawPincode = args.pincode ?? rawArgs;
  const pin = String(rawPincode).replace(/\D/g, "").trim();

  const serviceablePincodes = ["360001", "360002", "360003", "360004", "360005"];

  if (serviceablePincodes.includes(pin)) {
    return {
      deliverable: true,
      pincode: pin,
      message: `Pincode ${pin} is serviceable with same-day express delivery.`
    };
  }

  return {
    deliverable: false,
    pincode: pin,
    message: `Pincode ${pin} is outside our current direct delivery perimeter.`
  };
}

// Tool 4: Dynamic Shipping Calculation
export function handleCheckShippingCost(rawArgs = {}) {
  const args = parseArgs(rawArgs);
  const pin = String(args.pincode || "").replace(/\D/g, "").trim();
  const weight = Math.max(1, Number(args.weightInKg || 1));
  const isExpress = Boolean(args.isExpress === true || args.isExpress === "true");

  const localPincodes = ["360001", "360002", "360003", "360004", "360005"];
  const isLocal = localPincodes.includes(pin);

  let totalCost = weight * 40; // Base: 40 INR per kg

  if (!isLocal) {
    totalCost += 150; // Out-of-zone surcharge
  }

  if (isExpress) {
    totalCost += 100; // Priority rush surcharge
  }

  return {
    success: true,
    totalShippingCostInr: totalCost,
    isLocalArea: isLocal,
    deliveryEstimate: isExpress ? "Same-day express delivery" : isLocal ? "1-2 business days" : "3-5 business days"
  };
}

// Tool 5: List Available Departments / Catalogs
export function handleExploreCatalog() {
  const allCategories = CATALOG.map((item) => item.category).filter(Boolean);
  const uniqueCategories = Array.from(new Set(allCategories));

  return {
    success: true,
    available_catalogs: uniqueCategories
  };
}

// Tool 6: Category-Specific Product Discovery
export function handleExploreProductsEachCatalog(rawArgs = {}) {
  const args = parseArgs(rawArgs);
  const categoryQuery = String(args.catalog || args.category || "").toLowerCase().trim();

  if (!categoryQuery) {
    return {
      success: true,
      products: CATALOG.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        priceInr: (p.pricePaise || 0) / 100,
        inStock: (p.stock || 0) > 0,
        description: p.description
      }))
    };
  }

  const matched = CATALOG.filter((item) => {
    const itemCat = (item.category || "").toLowerCase();
    const itemName = (item.name || "").toLowerCase();
    return itemCat.includes(categoryQuery) || itemName.includes(categoryQuery);
  });

  const productList = matched.length > 0 ? matched : CATALOG;

  return {
    success: true,
    filterApplied: categoryQuery,
    totalReturned: productList.length,
    products: productList.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      priceInr: (p.pricePaise || 0) / 100,
      inStock: (p.stock || 0) > 0,
      description: p.description
    }))
  };
}