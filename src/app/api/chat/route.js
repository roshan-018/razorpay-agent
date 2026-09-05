// src/app/api/chat/route.js
import { NextResponse } from "next/server";
import { runAgent } from "../../../lib/tools/agent/loop";

export async function POST(req) {
  try {
    const { messages } = await req.json();

    if (!messages || !Array.isArray(messages)) {
      return NextResponse.json(
        { error: "Invalid payload: 'messages' array required." },
        { status: 400 }
      );
    }

    // Run the agent loop
    const result = await runAgent(messages);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("Agent Loop Error:", error);
    return NextResponse.json(
      {
        error: error.message || "Internal Agent Error",
        details: "Ensure Ollama is running locally (ollama serve) and the model is pulled."
      },
      { status: 500 }
    );
  }
}