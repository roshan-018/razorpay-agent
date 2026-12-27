import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { ReceiptText, Download, RefreshCw } from "lucide-react";
import { money, product, quote, serviceable } from "@/data/catalog";
import Art from "./Art";
import { LoginOptions } from "./LoginButton";
async function request(body) {
  const r = await fetch(
    "/api/orders",
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const data = await r.json();
  if (!r.ok) throw Error(data.error);
  return data;
}
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = resolve;
    s.onerror = () => reject(Error("Razorpay could not load. Please retry."));
    document.head.appendChild(s);
  });
}
export function useCheckout(showOrders) {
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [revision, setRevision] = useState(0);
  async function pay(body) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    function finish(message) {
      setBusy(false);
      setNotice(message);
      setRevision((v) => v + 1);
      showOrders();
    }
    async function record(action, id, result = {}) {
      try {
        const { order } = await request({ action, id, ...result });
        finish(
          order.status === "paid"
            ? "Payment successful. Your test invoice is ready."
            : "Order " + order.status + ". Check status before retrying.",
        );
      } catch {
        finish("Could not verify payment. Refresh status in My Transactions.");
      }
    }
    try {
      const { key, order } = await request(body);
      if (!key)
        return finish(
          order.status === "paid"
            ? "Payment verified. Invoice ready."
            : "Payment pending. Refresh status shortly.",
        );
      showOrders();
      await loadCheckout();
      let handled = false,
        failed = false;
      const checkout = new window.Razorpay({
        key,
        amount: order.total,
        currency: "INR",
        order_id: order.orderId,
        name: "Hardware Assistant",
        description: order.name,
        theme: { color: "#f4772c" },
        handler: (r) => {
          handled = true;
          record("verify", order._id, {
            payment: r.razorpay_payment_id,
            signature: r.razorpay_signature,
          });
        },
        modal: {
          ondismiss: () => {
            if (!handled) record(failed ? "failed" : "cancel", order._id);
          },
        },
      });
      checkout.on("payment.failed", () => {
        failed = true;
      });
      checkout.open();
    } catch (e) {
      finish(e.message || "Please try again.");
    }
  }
  return { pay, busy, notice, revision };
}
export function Review({ state, change, checkout }) {
  const { data } = useSession();
  const { selected, pin, express, attempt } = state;
  const p = product(selected),
    q = quote(selected, pin, express);
  return (
    <>
      <small>RAZORPAY · TEST MODE</small>
      <h2>Review purchase</h2>
      <div className="row">
        <Art p={p} />
        <b>{p.name} × 1</b>
      </div>
      <label>
        Delivery PIN
        <input
          inputMode="numeric"
          placeholder="360003"
          maxLength={6}
          value={pin}
          onChange={(e) =>
            change({
              pin: e.target.value.replace(/\D/g, ""),
              attempt: crypto.randomUUID(),
            })
          }
        />
      </label>
      {!serviceable(pin) && <p>We deliver to 360001–360005.</p>}
      <label className="row">
        <input
          type="checkbox"
          checked={express}
          onChange={() =>
            change({ express: !express, attempt: crypto.randomUUID() })
          }
        />
        Same-day express (+₹100)
      </label>
      {q && (
        <>
          {[
            ["Unit price", q.unit],
            ["Store discount", -q.discount],
            ["Shipping", q.shipping],
            ["Total", q.total],
          ].map(([label, n]) => (
            <div className="split" key={label}>
              {label}
              <b>{money(n)}</b>
            </div>
          ))}
        </>
      )}
      {data ? (
        <button
          className="orange"
          disabled={!q || checkout.busy}
          onClick={() =>
            checkout.pay({
              action: "create",
              productId: selected,
              pin,
              express,
              attempt,
            })
          }
        >
          {checkout.busy
            ? "Please wait…"
            : "Confirm & pay " + (q ? money(q.total) : "")}
        </button>
      ) : (
        <LoginOptions />
      )}
    </>
  );
}
export function History({ checkout }) {
  const { data, status } = useSession();
  const [rows, setRows] = useState(null),
    [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    if (data) {
      setError(false);
      request()
        .then((r) => {
          if (active) setRows({ owner: data.user.id, items: r.orders });
        })
        .catch(() => {
          if (active) setError(true);
        });
    }
    return () => {
      active = false;
    };
  }, [data?.user.id, checkout.revision]);
  if (status === "loading") return <p>Loading…</p>;
  if (!data)
    return (
      <div className="box login">
        <LoginOptions />
      </div>
    );
  return (
    <section className="wrap">
      <h2>My Transactions</h2>
      <p>Razorpay test orders · INR</p>
      {checkout.notice && (
        <p role="status" className="notice">
          {checkout.notice}
        </p>
      )}
      {error ? (
        <p>Orders unavailable. Please reload.</p>
      ) : rows?.owner !== data.user.id ? (
        <p>Loading orders…</p>
      ) : !rows.items.length ? (
        <div className="empty">
          <ReceiptText />
          <h3>No orders yet</h3>
          <p>Your test purchases will appear here.</p>
        </div>
      ) : (
        rows.items.map((o) => (
          <div className="box order" key={o._id}>
            <Art p={product(o.productId)} />
            <div>
              <h3>{o.name}</h3>
              <p>{new Date(o.paidAt || o.created).toLocaleString("en-IN")}</p>
              <small>
                Order {o.orderId}
                <br />
                Payment {o.paymentId || "—"}
              </small>
            </div>
            <div className="actions">
              <b>
                {o.status === "paid" ? "Paid " : "Order total "}
                {money(o.total)} · {o.status}
              </b>
              {o.status === "paid" ? (
                <a className="dark" href={"/api/orders?invoice=" + o._id}>
                  <Download /> Invoice
                </a>
              ) : (
                <>
                  <button
                    disabled={checkout.busy}
                    onClick={() =>
                      checkout.pay({ action: "refresh", id: o._id })
                    }
                  >
                    <RefreshCw />
                    Check status
                  </button>
                  <button
                    className="bordered"
                    disabled={checkout.busy}
                    onClick={() =>
                      checkout.pay({ action: "resume", id: o._id })
                    }
                  >
                    Resume checkout
                  </button>
                </>
              )}
            </div>
          </div>
        ))
      )}
    </section>
  );
}
