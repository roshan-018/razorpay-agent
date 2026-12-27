const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const baseURL = "http://localhost:3000";
async function test(browser) {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  page.setDefaultTimeout(18000);
  await page.goto("/");
  await page.getByText("Sign in", { exact: true }).waitFor();
  async function send(text) {
    const response = page.waitForResponse((r) => r.url().endsWith("/api/chat"));
    await page.getByLabel("Ask Hardware Assistant").fill(text);
    await page.getByRole("button", { name: "Send", exact: true }).click();
    const stream = await response;
    assert.match(stream.headers()["content-type"], /application\/x-ndjson/);
    const events = (await stream.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    const answer = events.at(-1).answer;
    assert.equal(events[0].type, "start");
    assert.deepEqual(
      events.filter((e) => e.type === "finish").map((e) => e.log),
      answer.audit,
    );
    await page
      .locator(".assistant")
      .last()
      .locator(".trace code")
      .first()
      .waitFor();
    console.log(
      answer.source,
      answer.content,
      answer.audit.map((a) => a.tool),
    );
    await page
      .locator(".assistant")
      .last()
      .getByText(answer.content, { exact: true })
      .waitFor();
    return answer;
  }
  const first = await send("i want a hammer");
  assert.deepEqual([...first.ids].sort(), ["prod_005", "prod_008"]);
  const features = await send("any tell me features of claw hammer");
  assert.deepEqual(features.ids, ["prod_008"]);
  assert.match(features.content, /450 g.*fibreglass/i);
  const deal = await send("any discount on this product");
  assert.deepEqual(deal.ids, features.ids);
  assert.match(deal.content, /5%.*₹19\.95.*₹399.*₹379\.05/);
  assert.equal(await page.locator("article").count(), 2);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.getByText("Review Claw Hammer").last().click();
  await page.getByPlaceholder("360003").fill("360003");
  await page.getByText("₹419.05", { exact: true }).waitFor();
  async function ask(content, ids = []) {
    const response = await page.request.post("/api/chat", {
      data: { messages: [{ role: "user", content }], ids },
    });
    assert.equal(response.status(), 200);
    return response.json();
  }
  assert.match(
    (await ask("any discount on this product", first.ids)).content,
    /Which product/,
  );
  assert.match(
    (await ask("Ispe 90% discount milega?", deal.ids)).content,
    /5%.*₹379\.05/,
  );
  assert.match(
    (await ask("any discount on this product", ["prod_009"])).content,
    /no discount/,
  );
  assert.match(
    (await ask("any discount on this product", ["prod_003"])).content,
    /out of stock/,
  );
  assert.deepEqual((await ask("features of the second one", first.ids)).ids, [
    first.ids[1],
  ]);
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByText("New chat", { exact: true }).click();
  const broad = await send("any tools under 1 k u have");
  assert.ok(broad.ids.length >= 3);
  assert.equal(broad.audit[0].input.maxBudgetInr, 1000);
  assert.equal(broad.direct, true);
  assert.ok(broad.content.includes("₹1,000"));
  const { product } = await import("../src/data/catalog.js");
  for (const id of broad.ids) {
    const p = product(id);
    assert.ok(p.stock && p.pricePaise < 100000);
  }
  for (const text of [
    "tools under 1k",
    "any tools below ₹1,000",
    "koi tools 1 hazaar se kam hai",
    "1 K ke andar koi tools hain?",
  ]) {
    const r = await ask(text);
    assert.deepEqual([...r.ids].sort(), [...broad.ids].sort(), text);
  }
  assert.deepEqual((await ask("power tools under 1k")).ids, ["prod_001"]);
  assert.deepEqual((await ask("power tools under 1.5 k")).ids.sort(), [
    "prod_001",
    "prod_004",
  ]);
  assert.deepEqual((await ask("hammer under ₹399")).ids, []);
  assert.deepEqual((await ask("399 tak hammer dikhao")).ids, ["prod_008"]);
  assert.deepEqual((await ask("any tools under 1")).ids, []);
  const wall = await ask(
    "Mujhe concrete wall mein drilling karni hai. Budget 3000 hai.",
  );
  console.log("concrete", wall.ids, wall.local ? "fallback" : "model");
  assert.deepEqual(wall.ids.slice().sort(), ["prod_001", "prod_005"]);
  console.log("Chat checks passed");
}
chromium.launch({ channel: "chrome" }).then(async (browser) => {
  try {
    await test(browser);
  } finally {
    await browser.close();
  }
});
