const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const baseURL = "http://localhost:3000";
async function guest(page) {
  await page.goto("/");
  await page.getByText("Sign in", { exact: true }).waitFor();
  await page.getByText("Sign in", { exact: true }).click();
  await page.getByText("Try private guest demo").click();
  await page.locator("summary").first().waitFor();
}
async function test(browser) {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1366, height: 850 },
  });
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => console.log("Runtime error", e.name));
  await page.goto("/");
  await page.getByText("Sign in", { exact: true }).waitFor();
  assert.equal((await page.request.get("/api/orders")).status(), 401);
  await page.screenshot({ path: ".next/desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: ".next/mobile.png" });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.getByText("Products", { exact: true }).click();
  assert.equal(await page.locator("article").count(), 28);
  await page.locator("select").selectOption({ label: "Power Tools" });
  await page.locator("input").fill("impact");
  await page.waitForTimeout(300);
  assert.equal(await page.locator("article").count(), 1);
  console.log("OK desktop, mobile, anonymous restriction, filtering");
  await page.getByText("Review purchase").click();
  await page.getByPlaceholder("360003").fill("360003");
  await page.getByText("Try private guest demo").click();
  await page.getByText(/Confirm & pay/).waitFor();
  console.log("OK guest session and selection");
  const body = {
    action: "create",
    productId: "prod_001",
    pin: "360003",
    express: false,
    attempt: crypto.randomUUID(),
  };
  const post = async (p, b) =>
    p.request.post("/api/orders", { headers: { origin: baseURL }, data: b });
  assert.equal((await post(page, { ...body, total: 1 })).status(), 400);
  if (!process.argv.includes("--test-order")) return;
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/api/orders") && r.request().method() === "POST",
  );
  await page.getByText(/Confirm & pay/).click();
  const r = await response;
  console.log("Razorpay order", r.status());
  assert.ok(r.ok(), "Razorpay test order creation failed");
  const { order } = await r.json();
  assert.equal(order.total, 88110);
  const again = await (await post(page, body)).json();
  assert.equal(again.order._id, order._id);
  console.log("OK deduplication");
  await page.waitForTimeout(4500);
  console.log(
    "Checkout",
    page.frames().map((f) => f.url().split("?")[0].slice(0, 65)),
  );
  await page.screenshot({ path: ".next/checkout.png" });
  const other = await browser.newPage({ baseURL });
  await guest(other);
  assert.equal(
    (await (await other.request.get("/api/orders")).json()).orders.length,
    0,
  );
  assert.equal(
    (await post(other, { action: "refresh", id: order._id })).status(),
    400,
  );
  assert.equal(
    (await other.request.get("/api/orders?invoice=" + order._id)).status(),
    404,
  );
  assert.equal(
    (
      await post(page, {
        action: "verify",
        id: order._id,
        payment: "pay_test",
        signature: "0".repeat(64),
      })
    ).status(),
    400,
  );
  console.log("OK isolated sessions, signature rejection");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(1000);
  const cancel = await post(page, { action: "cancel", id: order._id });
  console.log("Cancellation", (await cancel.json()).order?.status);
  await page.reload();
  await page.getByRole("button", {name:"My Transactions",exact:true}).click();
  await page.getByText("Check status").waitFor();
  await page.getByText("Check status").click();
  await page.waitForTimeout(1000);
  await page.locator("summary").first().click();
  await page.getByText("Sign out").click();
  await page.getByText("Sign in", { exact: true }).waitFor();
  assert.equal((await page.request.get("/api/orders")).status(), 401);
  console.log("OK history and logout");
}
chromium.launch({ channel: "chrome" }).then(async (b) => {
  try {
    await test(b);
  } finally {
    await b.close();
  }
});
