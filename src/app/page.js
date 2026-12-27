"use client";
import { useState, useEffect, useRef } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  Search,
  Plus,
  ChevronRight,
  Terminal,
  MessageSquareText,
  LayoutGrid,
  ReceiptText,
  X,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import { readChat, ToolTrace } from "@/components/ToolTrace";
import LoginButton, { LoginOptions } from "@/components/LoginButton";
import Art from "@/components/Art";
import { useCheckout, History, Review } from "@/components/Orders";
import { CATALOG, product, categories, money, search } from "@/data/catalog";
const initial = {
  messages: [],
  ids: [],
  pin: "",
  express: false,
  selected: null,
  page: 0,
};
const prompts = [
  ["Drill into concrete", "Find a drill for a concrete wall under ₹3000", 0],
  ["Compare hammers", "Compare claw hammer and rotary hammer", 7],
  ["Shop safety gear", "Show me Safety Equipment", 14],
];
function Card({ p, select }) {
  return (
    <article className="box card">
      <div className="photo">
        <Art p={p} />
      </div>
      <small>{p.category}</small>
      <h3>{p.name}</h3>
      <p>{p.description}</p>
      <small>{p.specs}</small>
      {!!p.maxDiscountPercent && (
        <small className="offer">{p.maxDiscountPercent}% off at checkout</small>
      )}
      <div className="split">
        <b>{money(p.pricePaise)}</b>
        <small>{p.stock ? p.stock + " in stock" : "Out of stock"}</small>
      </div>
      <button
        className="bordered"
        disabled={!p.stock}
        onClick={() => select(p.id)}
      >
        Review purchase <ArrowRight />
      </button>
    </article>
  );
}
function Activity({ logs, close, focus }) {
  const current = useRef(null);
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest" });
  }, [focus]);

  return (
    <aside>
      <div className="split">
        <h3>Agent Activity</h3>
        <button onClick={close} aria-label="Close activity">
          <X />
        </button>
      </div>
      <small>MERCHANT AUDIT TRAIL</small>
      {!logs.length && (
        <p>
          Ask the assistant a question to see tool calls, validated inputs and
          results here.
        </p>
      )}
      {logs.map((log, i) => (
        <details key={i} open ref={i === focus ? current : null}>
          <summary>
            {i + 1}. {log.tool}
          </summary>
          <small>
            {log.origin ||
              (log.direct ? "Catalog" : log.local ? "Local search" : "AI")}{" "}
            ·{" "}
            {log.pending
              ? "Running"
              : (log.ok ? "Success" : "Rejected") + " · " + log.ms + " ms"}
          </small>
          <pre>
            Input {JSON.stringify(log.input, null, 2)}
            {"\n"}Output {JSON.stringify(log.output, null, 2)}
          </pre>
        </details>
      ))}
    </aside>
  );
}
export default function ChatDashboard() {
  const [state, setState] = useState(initial),
    [ready, setReady] = useState(false),
    [login, setLogin] = useState(false),
    [panel, setPanel] = useState(false),
    [focus, setFocus] = useState(null),
    [loading, setLoading] = useState(false),
    [live, setLive] = useState([]),
    [phase, setPhase] = useState(""),
    [input, setInput] = useState(""),
    [filter, setFilter] = useState(""),
    [query, setQuery] = useState("");
  const end = useRef(null);
  const { messages, ids, page, selected, pin, express } = state;
  const logs = messages
    .flatMap((m) => m.audit || [])
    .concat(loading ? live : []);
  function inspect(entry) {
    setFocus(logs.indexOf(entry));
    setPanel(true);
  }
  function change(values) {
    setState((old) => ({ ...old, ...values }));
  }
  function go(page) {
    change({ page, selected: null });
    setLogin(false);
  }
  const checkout = useCheckout(() => go(2));
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("forge"));
      if (saved) setState(saved);
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) sessionStorage.setItem("forge", JSON.stringify(state));
  }, [state, ready]);
  useEffect(() => {
    if (loading) end.current?.scrollIntoView({ block: "end" });
    else
      end.current?.previousElementSibling?.scrollIntoView({ block: "start" });
  }, [messages, loading, page, live, phase]);
  function select(id) {
    change({
      selected: id,
      ids: [id, ...ids.filter((v) => v !== id)].slice(0, 6),
      attempt: crypto.randomUUID(),
    });
  }
  async function send(value) {
    if (!value.trim() || loading) return;
    const next = [...messages, { role: "user", content: value.trim() }].slice(
      -39,
    );
    setLive([]);
    setPhase("Checking your request…");
    setLoading(true);
    setInput("");
    change({ messages: next });
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/x-ndjson",
        },
        body: JSON.stringify({
          messages: next
            .slice(-16)
            .map(({ role, content }) => ({ role, content })),
          ids,
          pin,
          express,
        }),
      });
      if (!response.ok) throw Error();
      const answer = await readChat(response, (event) => {
        if (event.type === "phase") setPhase(event.label);
        if (event.type === "start" || event.type === "finish") {
          setPhase("");
          setLive((prev) => {
            const updated = [...prev];
            updated[event.sequence] = event.log;
            return updated;
          });
        }
      });
      change({
        messages: [...next, answer],
        ids: answer.ids.length ? answer.ids : ids,
        pin: answer.pin,
        express: answer.express,
      });
    } catch {
      change({
        messages: [
          ...next,
          {
            role: "assistant",
            content: "Couldn’t connect. Please retry or browse Products.",
          },
        ],
      });
    } finally {
      setLoading(false);
    }
  }
  const items = search(query).filter((p) => !filter || p.category === filter);
  const composer = (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        send(input);
      }}
    >
      <textarea
        aria-label="Ask Hardware Assistant"
        maxLength={800}
        placeholder="Ask about tools, prices or delivery…"
        rows={2}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send(input);
          }
        }}
      />
      <div className="split">
        <small>English or Hinglish</small>
        <button
          className="orange"
          aria-label="Send"
          disabled={loading || !input.trim()}
        >
          <ArrowUp />
        </button>
      </div>
    </form>
  );
  return (
    <>
      <header>
        <div className="bar">
          <button className="logo" onClick={() => go(0)}>
            <img src="/hardware-assistant.svg" alt="" />
            Hardware Assistant
          </button>
          <nav>
            {[MessageSquareText, LayoutGrid, ReceiptText].map((Icon, i) => (
              <button
                key={i}
                className={page === i ? "active" : ""}
                onClick={() => go(i)}
              >
                <Icon />
                {["AI Assistant", "Products", "My Transactions"][i]}
              </button>
            ))}
          </nav>
          <LoginButton login={() => setLogin(true)} />
        </div>
      </header>
      <main>
        {page === 0 ? (
          <div className="chat">
            <div className="toolbar">
              {!!messages.length && (
                <button
                  disabled={loading}
                  onClick={() => {
                    setState(initial);
                    setInput("");
                  }}
                >
                  <Plus />
                  New chat
                </button>
              )}
              <button
                className="bordered"
                onClick={() => {
                  setFocus(null);
                  setPanel(!panel);
                }}
              >
                <Terminal />
                Agent Activity {logs.length || ""}
                <ChevronRight />
              </button>
            </div>
            {!messages.length ? (
              <section className="welcome">
                <div className="mark">
                  <img src="/hardware-assistant.svg" alt="" />
                </div>
                <h1>
                  What are you building<span>?</span>
                </h1>
                <p>
                  Tell me your project and budget. I’ll help you find the right
                  tools.
                </p>
                {composer}
                <div className="ideas">
                  {prompts.map(([label, message, index]) => (
                    <button key={label} onClick={() => send(message)}>
                      <Art p={CATALOG[index]} />
                      {label}
                      <ArrowUpRight />
                    </button>
                  ))}
                </div>
              </section>
            ) : (
              <>
                <div className="scroll">
                  <div className="thread">
                    {messages.map((m, i) => (
                      <div key={i} className={m.role}>
                        {m.role === "assistant" && (
                          <b className="row">
                            <img src="/hardware-assistant.svg" alt="" />
                            {m.local
                              ? "Local catalog search · AI unavailable"
                              : m.source
                                ? "Hardware Assistant · " + m.source
                                : "Hardware Assistant"}
                          </b>
                        )}
                        {m.role === "assistant" && (
                          <ToolTrace logs={m.audit} open={inspect} />
                        )}
                        <div className="copy">{m.content}</div>
                        {m.compact &&
                          m.ids?.length === 1 &&
                          product(m.ids[0])?.stock > 0 && (
                            <button
                              className="bordered"
                              onClick={() => select(m.ids[0])}
                            >
                              Review {product(m.ids[0]).name} <ArrowRight />
                            </button>
                          )}
                        {!m.compact && !!m.ids?.length && (
                          <div className="grid">
                            {m.ids.map((id) => (
                              <Card key={id} p={product(id)} select={select} />
                            ))}
                          </div>
                        )}
                        {m.history && (
                          <button className="dark" onClick={() => go(2)}>
                            My Transactions
                          </button>
                        )}
                      </div>
                    ))}
                    {loading && (
                      <ToolTrace logs={live} phase={phase} open={inspect} />
                    )}
                    <div ref={end} />
                  </div>
                </div>
                <div className="dock">{composer}</div>
              </>
            )}
            <footer>
              <ShieldCheck /> Razorpay test mode · No real charges
            </footer>
          </div>
        ) : page === 1 ? (
          <section className="wrap">
            <h2>Products</h2>
            <div className="filters">
              <label className="row">
                <Search />
                <input
                  placeholder="Search tools and accessories"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <select
                aria-label="Category"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <p>
              {items.length
                ? items.length + " products"
                : "No matches. Try another search or category."}
            </p>
            <div className="grid">
              {items.map((p) => (
                <Card p={p} key={p.id} select={select} />
              ))}
            </div>
          </section>
        ) : (
          <History checkout={checkout} />
        )}
      </main>
      {panel && (
        <div className="overlay" onClick={() => setPanel(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <Activity focus={focus} logs={logs} close={() => setPanel(false)} />
          </div>
        </div>
      )}
      {(login || selected) && !checkout.busy && (
        <div className="overlay center">
          <section role="dialog" aria-modal="true" className="box login">
            <button
              className="close"
              aria-label="Close"
              onClick={() => {
                change({ selected: null });
                setLogin(false);
              }}
            >
              <X />
            </button>
            {selected ? (
              <Review state={state} change={change} checkout={checkout} />
            ) : (
              <LoginOptions />
            )}
          </section>
        </div>
      )}
    </>
  );
}
