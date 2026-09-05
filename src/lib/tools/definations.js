export const AGENT_TOOLS = [
  {
    type: "function",
    function: {
      name: "search_catalog",
      description: "Search merchant inventory for specific products, keyword searches, or item specifications like drills, hammers, etc.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "Keyword or product name to search for (e.g. 'drill', 'safety gloves')"
          },
          maxBudgetInr: {
            type: "number",
            description: "Optional maximum budget specified by the customer in INR"
          }
        },
        required: ["query"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "create_payment_link",
      description: "Creates a secure Razorpay payment link. Returns the official payment URL for checkout.",
      parameters: {
        type: "object",
        properties: {
          productId: { type: "string", description: "The exact product ID from catalog" },
          offeredDiscountPercent: { type: "number", description: "Agreed discount percentage" },
          customerContact: { type: "string", description: "Customer phone number" }
        },
        required: ["productId", "customerContact"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "check_delivery_pincode",
      description: "Check if we can deliver hardware items to a specific customer delivery pin code.",
      parameters: {
        type: "object",
        properties: {
          pincode: {
            type: "string",
            description: "The 6-digit delivery pin code"
          }
        },
        required: ["pincode"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "check_shipping_cost",
      description: "Calculate the total delivery and shipping cost based on package weight and location.",
      parameters: {
        type: "object",
        properties: {
          pincode: {
            type: "string",
            description: "The 6-digit delivery pin code"
          },
          weightinkg: {
            type: "number",
            description: "The raw weight in kilograms as a number (e.g., 2 or 0.5)"
          },
          isExpress: {
            type: "boolean",
            description: "Set to true if the customer wants express/fast delivery"
          }
        },
        required: ["pincode", "weightinkg", "isExpress"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "explore_catalog",
      description: "Retrieve a complete list of all available product categories or departments in the hardware store.",
      parameters: {
        type: "object",
        properties: {}
      }
    }
  },
  {
    type: "function",
    function: {
      name: "explore_products_each_catalog",
      description: "Fetch all individual products belonging to a specific store category or catalog name.",
      parameters: {
        type: "object",
        properties: {
          catalog: {
            type: "string",
            description: "The exact name of the category/catalog to list products for (e.g. 'power_tools')"
          }
        },
        required: ["catalog"]
      }
    }
  }
];