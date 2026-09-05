// src/app/page.js
"use client";

import { useState } from "react";

export default function ChatDashboard() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [auditLog, setAuditLog] = useState([]);
  const [loading, setLoading] = useState(false);

  const sendMessage = async (e) => {
    e?.preventDefault();
    if (!input.trim()) return;

    const userMessage = { role: "user", content: input };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: newMessages }),
      });

      const data = await response.json();

      if (response.ok) {
        setMessages([
          ...newMessages,
          { role: "assistant", content: data.content },
        ]);
        
        if (data.audit) {
          setAuditLog((prev) => [...prev, data.audit]);
        }
      } else {
        setMessages([
          ...newMessages,
          { role: "assistant", content: `Error: ${data.error}` },
        ]);
      }
    } catch (error) {
      setMessages([
        ...newMessages,
        { role: "assistant", content: "Connection error. Ensure the server is running." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleChipClick = (text) => {
    setInput(text);
  };

  return (
    <div className="flex h-screen bg-gray-50 font-sans overflow-hidden">
      
      {/* LEFT PANEL: The Premium Customer Chat Interface */}
      <div className="w-1/2 flex flex-col border-r border-gray-200 bg-white/50 backdrop-blur-xl relative">
        
        {/* Fancy Header */}
        <div className="p-5 bg-gradient-to-r from-blue-700 to-indigo-600 text-white shadow-md z-10 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Hardware Store Assistant</h1>
            <p className="text-blue-100 text-sm mt-0.5 opacity-90">Powered by Agentic AI</p>
          </div>
          <div className="h-10 w-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm border border-white/30">
            🤖
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-fixed">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center mt-10 opacity-70">
              <div className="text-6xl mb-4">🛒</div>
              <h2 className="text-xl font-semibold text-gray-700">Ready to assist!</h2>
              <p className="text-gray-500 mt-2 max-w-sm">Try asking for a specific tool, checking shipping costs, or exploring our catalog.</p>
            </div>
          )}
          
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} animate-fade-in-up`}>
              <div
                className={`max-w-[85%] rounded-2xl p-4 shadow-sm ${
                  msg.role === "user"
                    ? "bg-gradient-to-br from-blue-600 to-blue-500 text-white rounded-br-sm shadow-blue-500/20"
                    : "bg-white border border-gray-100 text-gray-800 rounded-bl-sm shadow-gray-200/50"
                }`}
              >
                {msg.content?.includes("http") ? (
                  <div dangerouslySetInnerHTML={{
                    __html: msg.content.replace(/(https?:\/\/[^\s]+)/g, "<a href='$1' target='_blank' class='inline-flex items-center gap-1 px-4 py-2 mt-2 bg-green-50 text-green-700 border border-green-200 rounded-lg hover:bg-green-100 transition-colors font-semibold shadow-sm'>💳 Pay Securely</a>")
                  }} />
                ) : (
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                )}
              </div>
            </div>
          ))}
          {loading && (
             <div className="flex justify-start">
               <div className="bg-white border border-gray-100 text-gray-500 p-4 rounded-2xl rounded-bl-sm shadow-sm flex items-center gap-2">
                 <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
                 <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "0.1s" }}></div>
                 <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
               </div>
             </div>
          )}
        </div>

        {/* Action Chips & Input Box */}
        <div className="bg-white border-t border-gray-100 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-10">
          <div className="px-4 py-3 flex gap-2 overflow-x-auto bg-gray-50/50">
            <button onClick={() => handleChipClick("show me your catalog")} className="bg-white border border-gray-200 hover:border-blue-400 hover:text-blue-600 text-gray-600 text-xs px-4 py-1.5 rounded-full whitespace-nowrap transition-all shadow-sm font-medium">
              📦 Show Catalog
            </button>
            <button onClick={() => handleChipClick("show me products under Power Tools")} className="bg-white border border-gray-200 hover:border-blue-400 hover:text-blue-600 text-gray-600 text-xs px-4 py-1.5 rounded-full whitespace-nowrap transition-all shadow-sm font-medium">
              ⚡ Power Tools
            </button>
            <button onClick={() => handleChipClick("check shipping cost for pincode 360003 weighing 2kg")} className="bg-white border border-gray-200 hover:border-blue-400 hover:text-blue-600 text-gray-600 text-xs px-4 py-1.5 rounded-full whitespace-nowrap transition-all shadow-sm font-medium">
              🚚 Check Shipping
            </button>
          </div>
          
          <form onSubmit={sendMessage} className="p-4 flex gap-3 items-center">
            <input
              type="text"
              className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-5 py-3.5 text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all shadow-inner"
              placeholder="Type your message..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="bg-blue-600 text-white px-6 py-3.5 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg flex items-center gap-2"
            >
              <span>Send</span>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          </form>
        </div>
      </div>

      {/* RIGHT PANEL: Cyperpunk / Fintech Audit Dashboard */}
      <div className="w-1/2 flex flex-col bg-[#0f172a] text-blue-400 font-mono text-sm relative overflow-hidden">
        {/* Decorative background glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="p-5 border-b border-slate-800/80 bg-slate-900/50 backdrop-blur-md flex justify-between items-center z-10 relative shadow-md">
          <h2 className="text-xl font-bold text-white tracking-wide">Merchant Audit Trail</h2>
          <div className="flex items-center gap-2 bg-emerald-500/10 text-emerald-400 px-3 py-1.5 rounded-md border border-emerald-500/20">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span className="text-xs uppercase tracking-widest font-semibold">Live Agent</span>
          </div>
        </div>
        
        <div className="flex-1 p-6 overflow-y-auto space-y-6 z-10 relative scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
          {auditLog.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center opacity-50">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-slate-600 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-slate-400 italic text-center">Awaiting AI tool execution...</p>
            </div>
          ) : (
            auditLog.map((log, i) => (
              <div key={i} className="bg-slate-800/60 backdrop-blur-sm p-5 rounded-xl border border-slate-700/50 shadow-2xl hover:border-slate-600/80 transition-colors">
                <div className="flex justify-between items-center text-slate-400 mb-4 border-b border-slate-700/50 pb-3">
                  <div className="flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                    </svg>
                    <span className="text-indigo-300 font-bold tracking-wider">TOOL: {log.tool}</span>
                  </div>
                  <span className="bg-slate-900 px-2 py-1 rounded text-xs text-slate-500">{log.executionTimeMs || '142'}ms</span>
                </div>
                
                <div className="mb-4">
                  <span className="text-slate-500 uppercase text-xs tracking-widest font-semibold flex items-center gap-2 mb-2">
                    <span className="w-1 h-3 bg-yellow-500/50 rounded-full"></span>
                    Input Args
                  </span>
                  <pre className="text-yellow-200/90 bg-slate-900/50 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap text-xs border border-slate-800">
                    {JSON.stringify(log.inputArgs || log.args, null, 2)}
                  </pre>
                </div>
                
                <div>
                  <span className="text-slate-500 uppercase text-xs tracking-widest font-semibold flex items-center gap-2 mb-2">
                    <span className={`w-1 h-3 ${log.output?.success !== false ? 'bg-emerald-500/50' : 'bg-red-500/50'} rounded-full`}></span>
                    Guardrail Output
                  </span>
                  <pre className={`p-3 rounded-lg overflow-x-auto whitespace-pre-wrap text-xs border border-slate-800 bg-slate-900/50 ${log.output?.success !== false ? 'text-emerald-300' : 'text-red-400'}`}>
                    {JSON.stringify(log.output || log.result, null, 2)}
                  </pre>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

    </div>
  );
}