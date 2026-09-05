// src/data/catalog.js

export const CATALOG = [
  {
    id: "prod_001",
    name: "13mm Impact Drill Machine",
    category: "power_tools",
    pricePaise: 89900, // ₹899.00
    stock: 5,
    maxDiscountPercent: 10, // AI cannot exceed 10% discount
    description: "Heavy duty 650W impact drill machine for home and DIY concrete/brick drilling."
  },
  {
    id: "prod_002",
    name: "HSS Drill Bit Set (10 Pcs)",
    category: "accessories",
    pricePaise: 19900, // ₹199.00
    stock: 12,
    maxDiscountPercent: 15,
    description: "High-speed steel drill bit set for metal, wood, and masonry work."
  },
  {
    id: "prod_003",
    name: "Safety Goggles & Gloves Combo",
    category: "safety",
    pricePaise: 14900, // ₹149.00
    stock: 0, // OUT OF STOCK test case
    maxDiscountPercent: 0,
    description: "Industrial safety glasses and anti-slip protective work gloves."
  },
  {
    id: "prod_004",
    name: "Cordless Screwdriver 3.6V",
    category: "power_tools",
    pricePaise: 129900, // ₹1,299.00
    stock: 3,
    maxDiscountPercent: 5,
    description: "Rechargeable compact cordless screwdriver with LED light and magnetic bits."
  }
];