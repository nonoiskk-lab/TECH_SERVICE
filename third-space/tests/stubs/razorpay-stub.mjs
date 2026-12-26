// A stand-in for the Razorpay REST API, for tests only. It checks the things Razorpay checks (Basic auth, paise amounts, INR, the refund
// idempotency header) and records every request, so tests can see exactly what the app sent. It is NOT Razorpay: field names follow the
// public API documentation and still have to be verified once in test mode with real keys (docs/RAZORPAY_TEST_MODE_CHECKLIST.md).
import { createServer } from "node:http";

export const STUB_KEY_ID = "rzp_test_stubkey";
export const STUB_KEY_SECRET = "stub-secret-for-tests";

export function startRazorpayStub(port = 0) {
  const state = { orders: new Map(), payments: new Map(), refunds: new Map(), calls: [], seq: 0 };
  const next = (p) => `${p}_stub${(++state.seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const send = (res, code, body) => {
    res.writeHead(code, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const expectedAuth = "Basic " + Buffer.from(`${STUB_KEY_ID}:${STUB_KEY_SECRET}`).toString("base64");

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://stub");
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString();
    let body = {};
    try { body = raw ? JSON.parse(raw) : {}; } catch { /* leave empty */ }
    const path = url.pathname;

    // ---- test controls (not part of Razorpay)
    if (path === "/__test/reset") { state.orders.clear(); state.payments.clear(); state.refunds.clear(); state.calls.length = 0; return send(res, 200, { ok: true }); }
    if (path === "/__test/calls") return send(res, 200, state.calls);
    if (path === "/__test/payment" && req.method === "POST") {
      // { orderId, status: "authorized" | "captured" | "failed", amount?, currency? } -> creates the payment a guest would have made
      const o = state.orders.get(body.orderId);
      if (!o) return send(res, 404, { error: { description: "order not found" } });
      const p = { id: next("pay"), order_id: o.id, status: body.status ?? "captured", amount: body.amount ?? o.amount, currency: body.currency ?? "INR" };
      state.payments.set(p.id, p);
      return send(res, 200, p);
    }

    state.calls.push({ method: req.method, path, auth: req.headers.authorization === expectedAuth ? "ok" : (req.headers.authorization ? "wrong" : "missing"), idempotency: req.headers["x-refund-idempotency"], body });
    if (req.headers.authorization !== expectedAuth) return send(res, 401, { error: { code: "BAD_REQUEST_ERROR", description: "Authentication failed" } });

    // ---- the Razorpay endpoints the app uses
    if (path === "/v1/orders" && req.method === "POST") {
      if (!Number.isInteger(body.amount) || body.amount < 100) return send(res, 400, { error: { description: "amount must be an integer number of paise, at least 100" } });
      if (body.currency !== "INR") return send(res, 400, { error: { description: "only INR is supported here" } });
      const o = { id: next("order"), entity: "order", amount: body.amount, currency: "INR", receipt: body.receipt ?? null, status: "created" };
      state.orders.set(o.id, o);
      return send(res, 200, o);
    }
    let m = path.match(/^\/v1\/orders\/([^/]+)\/payments$/);
    if (m && req.method === "GET") return send(res, 200, { entity: "collection", items: [...state.payments.values()].filter((p) => p.order_id === m[1]) });
    m = path.match(/^\/v1\/payments\/([^/]+)$/);
    if (m && req.method === "GET") {
      const p = state.payments.get(m[1]);
      return p ? send(res, 200, p) : send(res, 404, { error: { description: "payment not found" } });
    }
    m = path.match(/^\/v1\/payments\/([^/]+)\/capture$/);
    if (m && req.method === "POST") {
      const p = state.payments.get(m[1]);
      if (!p) return send(res, 404, { error: { description: "payment not found" } });
      if (p.status !== "authorized") return send(res, 400, { error: { description: "payment is not authorized" } });
      if (body.amount !== p.amount || body.currency !== p.currency) return send(res, 400, { error: { description: "capture amount must equal the authorized amount" } });
      p.status = "captured";
      return send(res, 200, p);
    }
    m = path.match(/^\/v1\/payments\/([^/]+)\/refund$/);
    if (m && req.method === "POST") {
      const p = state.payments.get(m[1]);
      if (!p || p.status !== "captured") return send(res, 400, { error: { description: "only a captured payment can be refunded" } });
      const key = req.headers["x-refund-idempotency"];
      if (key && state.refunds.has(key)) return send(res, 200, state.refunds.get(key)); // same key => the same refund, never a second one
      const refunded = [...state.refunds.values()].filter((r) => r.payment_id === p.id).reduce((n, r) => n + r.amount, 0);
      if (!Number.isInteger(body.amount) || body.amount < 100 || refunded + body.amount > p.amount) return send(res, 400, { error: { description: "refund amount is invalid or above the captured amount" } });
      const r = { id: next("rfnd"), entity: "refund", payment_id: p.id, amount: body.amount, currency: "INR", status: "processed", receipt: body.receipt ?? null };
      state.refunds.set(key ?? r.id, r);
      return send(res, 200, r);
    }
    return send(res, 404, { error: { description: "no such route" } });
  });

  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ server, state, port: server.address().port, url: `http://localhost:${server.address().port}`, close: () => new Promise((r) => server.close(r)) })));
}

// `node tests/stubs/razorpay-stub.mjs 3199` starts it on its own (used by the Playwright config).
if (process.argv[1] && process.argv[1].endsWith("razorpay-stub.mjs")) {
  const port = Number(process.argv[2] ?? 3199);
  startRazorpayStub(port).then((s) => console.log(`razorpay stub on ${s.url}`));
}
