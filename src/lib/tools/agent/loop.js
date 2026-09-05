import { AGENT_TOOLS } from "../definations";
import { handleSearchCatalog, handleCreatePaymentLink, handleCheckShippingCost, handleCheckPincode,handleExploreCatalog,handleExploreProductsEachCatalog } from "../handlers";

const SYSTEM_PROMPT = `
You are a proactive, helpful AI sales assistant for an e-commerce hardware store.
Your goal is to help customers find the right tools, answer questions about specifications, offer eligible discounts when asked, and generate checkout links when they are ready to buy.

TOOL ROUTING RULES (MANDATORY):
1. If the user asks for general categories, departments, or "what catalogs do you have", you MUST call 'explore_catalog'.
2. If the user asks for items inside a specific category, you MUST call 'explore_products_each_catalog'.
3. If the user asks for a specific keyword, product name, or budget (e.g., "drills under 1000"), you MUST call 'search_catalog'.
4. NEVER guess or hallucinate categories, products, or prices from your internal memory. You are strictly forbidden from answering without running a tool first.

STRICT RULES:
1. If an item is out of stock, inform the customer immediately and suggest an alternative from the catalog.
2. If a customer is ready to buy, you MUST execute the 'create_payment_link' tool.
3. NEVER make up or guess a URL. You MUST ONLY use the exact 'paymentUrl' string returned by the 'create_payment_link' tool in your final response.
4. Format the link strictly as: [Secure Checkout](url). Do not add any < > brackets.
5. Keep answers concise, polite, and directly address the user's need.
6. CRITICAL: If the user asks to see products inside any specific category (e.g., "safety catalog", "power tools category"), you are STRICTLY FORBIDDEN from guessing items. You MUST call the 'explore_products_each_catalog' tool and pass the exact category name in the 'catalog' argument.
6. NEVER type tool names in brackets (like [explore_catalog] or [search_catalog]) in your text responses. To use a tool, you MUST use the official background tool-calling JSON format.
If the 'create_payment_link' tool returns success: false or an error, you are STRICTLY FORBIDDEN from generating a fake URL. You must tell the customer: "Our secure checkout is temporarily unavailable. Please try again in a moment.
`;

export async function runAgent(messages) {
  // Format messages for the local model
  const ollamaMessages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...messages.map(msg => ({
      role: msg.role,
      content: msg.content || "",
    }))
  ];

  try {
    // 1. Initial request to your local Ollama server
    // 1. Request to Groq's blazing fast API
    let response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: "qwen/qwen3.8-27b", // Massive 70B model
        messages: ollamaMessages,
        tools: AGENT_TOOLS,
        tool_choice: "auto",
        max_tokens: 800
      })
    });

    let data = await response.json();
    // ADD THIS GUARDRAIL:
    if (data.error) {
      console.error("GROQ API ERROR:", data.error);
      return { 
        content: `Groq Error: ${data.error.message}`, 
        audit: null 
      };
    }

    let message = data.choices[0].message; // Line 52
    // let message = data.choices[0].message; // Groq/OpenAI puts the message inside 'choices'
    let auditTrail = null;


    // 2. Intercept Tool Calls
    if (message.tool_calls && message.tool_calls.length > 0) {
      const toolCall = message.tool_calls[0];
      const toolName = toolCall.function.name;
      const args = toolCall.function.arguments;

      let toolResult; 
      if (toolName === "search_catalog") {
        toolResult = handleSearchCatalog(args);
      } else if (toolName === "create_payment_link") {
        toolResult = await handleCreatePaymentLink(args);
      } else if (toolName === "explore_catalog") {
        toolResult = handleExploreCatalog();
      } else if (toolName === "explore_products_each_catalog") {
        toolResult = handleExploreProductsEachCatalog(args);
      } else if (toolName === "check_delivery_pincode") {
        toolResult = handleCheckPincode(args); // Fixed!
      } else if (toolName === "check_shipping_cost") {
        toolResult = handleCheckShippingCost(args); // Fixed!
      }
      auditTrail = { tool: toolName, args, result: toolResult };
      
      // 3. Send the result back to the model so it can formulate the final text
      // 3. Send the result back to Groq
      ollamaMessages.push(message);
      ollamaMessages.push({
        role: "tool",
        content: JSON.stringify(toolResult),
        tool_call_id: toolCall.id // Groq requires the ID to match the tool execution
      });

      let finalResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
        },
        body: JSON.stringify({
          model: "qwen/qwen3.8-27b",
          messages: ollamaMessages,
          max_tokens: 800
        })
      });

      let finalData = await finalResponse.json();
      message = finalData.choices[0].message;
    }

    return {
      role: "assistant",
      content: message.content || "I have processed your request.",
      audit: auditTrail
    };

  } catch (error) {
    console.error("Local LLM Error:", error);
    return {
      role: "assistant",
      content: "Sorry, I couldn't connect to the local agent. Is Ollama running?",
      audit: { error: error.message }
    };
  }
}