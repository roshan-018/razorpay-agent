const { chromium } = require("playwright");
const { MongoClient } = require("mongodb");
const assert = require("node:assert/strict");
const baseURL = "http://localhost:3000";
async function session(browser) {
  const page = await browser.newPage({ baseURL });
  await page.goto("/");
  await page.getByText("Sign in", { exact: true }).click();
  await page.getByText("Try private guest demo").click();
  await page.locator("summary").first().waitFor();
  const user = (await (await page.request.get("/api/auth/session")).json())
    .user;
  assert.match(user.id, /^guest:/);
  return { page, owner: user.id };
}
async function test(browser) {
  const db = new MongoClient("mongodb://127.0.0.1:27017");
  const orders = db.db("razorpay_agent").collection("orders");
  const { page, owner } = await session(browser);
  const second = await session(browser);
  assert.notEqual(owner, second.owner);
  const _id = crypto.randomUUID();
  const { quote } = await import("../src/data/catalog.js");
  const q = quote("prod_001", "360003");
  assert.equal(q.total, 88110);
  assert.equal(quote("prod_003", "360003"), null);
  assert.equal(quote("prod_001", "360010"), null);
  const row = {
    _id,
    owner,
    created: new Date(),
    customer: "Test Guest",
    orderId: "order_fixture",
    status: "pending",
    ...q,
  };
  try {
    await orders.insertOne(row);
    await page.getByText("My Transactions", { exact: true }).click();
    await page.getByText("Check status").waitFor({ timeout: 8000 });
    assert.equal(
      (await (await second.page.request.get("/api/orders")).json()).orders
        .length,
      0,
    );
    const post = (p, b) =>
      p.request.post("/api/orders", {
        headers: { origin: baseURL },
        data: { ...b, id: _id },
      });
    assert.equal(
      (await post(second.page, { action: "refresh" })).status(),
      400,
    );
    assert.equal(
      (
        await post(page, {
          action: "verify",
          payment: "pay_test",
          signature: "0".repeat(64),
        })
      ).status(),
      400,
    );
    for (const p of [page, second.page])
      assert.equal(
        (await p.request.get("/api/orders?invoice=" + _id)).status(),
        404,
      );
    console.log(
      "OK private history, invalid signature, pending invoice denied",
    );
    await page.locator("summary").first().click();
    await page.getByText("Sign out").click();
    await page.getByText("Sign in", { exact: true }).waitFor();
    assert.equal((await page.request.get("/api/orders")).status(), 401);
    console.log("OK logout");
    const { invoice } = await import("../src/lib/invoice.js");
    const pdf = await invoice({
      ...row,
      paymentId: "PDF_LAYOUT_SAMPLE",
      paidAt: new Date(),
    });
    const doc = await require("pdf-lib").PDFDocument.load(pdf);
    assert.equal(doc.getPageCount(), 1);
    console.log("OK PDF renderer, pricing, stock and zone");
  } finally {
    await orders.deleteOne({ _id, owner, orderId: "order_fixture" });
    await db.close();
  }
}
chromium.launch({ channel: "chrome" }).then(async (browser) => {
  try {
    await test(browser);
  } finally {
    await browser.close();
  }
});
