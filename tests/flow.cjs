const { chromium } = require("playwright");
(async () => {
  let browser = await chromium.launch({ channel: "chrome", headless: true });
  let failures = [];
  async function login(role) {
    let p = await browser.newPage({ viewport: { width: 1366, height: 900 } });
    p.setDefaultTimeout(18000);
    p.on("pageerror", (e) => failures.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 100));
    });
    await p.goto("http://127.0.0.1:3200/");
    await p.getByText("ورود", { exact: true }).click();
    await p.getByRole("button", { name: role, exact: true }).click();
    await p.getByText("حساب من", { exact: true }).first().waitFor();
    console.log("login", role);
    return p;
  }
  let p = await login("خریدار");
  const click = (x) =>
    p.getByRole("button", { name: x, exact: true }).first().click();
  const nav = async (p, x) => {
    await p.evaluate((x) => (location.hash = x), x);
    await p.waitForTimeout(500);
  };
  for (let i of [1, 2]) {
    await nav(p, "item/" + i);
    await click("افزودن به سبد خرید");
    await p.waitForTimeout(800);
  }
  await nav(p, "cart");
  await click("ادامه خرید");
  await p.locator("main .field input").first().fill("نشانی نمایشی، پلاک ۵");
  await click("بازبینی و پرداخت");
  await click("پرداخت موفق آزمایشی");
  await click("پیگیری سفارش");
  await p.locator("main .steps").first().waitFor();
  console.log("orders", await p.locator("main .steps").count());
  let seller = await login("غرفه‌دار");
  await require("./fulfill.cjs")(seller);
  await nav(seller, "sales");
  await seller.getByRole("button", { name: "تأیید غرفه" }).first().waitFor();
  console.log("seller order ok");
  let title = "کاسه سفالی لعاب آبی " + Date.now().toString().slice(-4);
  await nav(seller, "publish");
  await seller.getByLabel("عنوان محصول").fill(title);
  await seller.locator("textarea").fill("اثر نمایشی کارگاه خاک و رنگ");
  let proceed = () =>
    seller.getByRole("button", { name: "ادامه", exact: true }).click();
  await proceed();
  await seller
    .locator("main .field input:visible")
    .first()
    .fill("قطر ۲۲ سانتیمتر");
  await proceed();
  await seller
    .locator("input[type=file]")
    .first()
    .setInputFiles("public/media/0.webp");
  await seller.locator("main .row img").first().waitFor();
  await seller.getByLabel("قیمت (تومان)").fill("495000");
  await proceed();
  await seller.getByRole("button", { name: "ارسال برای بررسی" }).click();
  await seller.waitForURL(/#manage/);
  let admin = await login("مدیر");
  await nav(admin, "admin");
  await admin
    .locator(".box.stack")
    .filter({ hasText: title })
    .last()
    .getByRole("button", { name: "تأیید انتشار" })
    .click();
  await admin.waitForTimeout(1000);
  await p.reload();
  await nav(p, "list/" + title);
  await p.getByText(title, { exact: true }).first().waitFor();
  console.log("listing confirmed", title);
  async function transact(page, op, params = {}) {
    return page.evaluate(
      async ({ op, params }) => {
        let res = await fetch("/api/market", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ op, ...params }),
        });
        let result = await res.json();
        if (!res.ok) throw Error(op + JSON.stringify(result));
        return result;
      },
      { op, params },
    );
  }
  const assert = require("node:assert/strict");
  const nonce = String(Date.now());
  for (const op of ["message", "ticket"]) {
    const payload = { id: 0, body: "پیگیری آزمایشی " + nonce, nonce };
    await transact(p, op, payload);
    const result = await transact(p, op, payload);
    assert.equal(
      result[op === "message" ? "messages" : "tickets"].filter(
        (x) => x.nonce === nonce,
      ).length,
      1,
    );
  }
  await transact(p, "block", { id: 0 });
  try {
    await assert.rejects(
      transact(seller, "message", { to: "buyer", id: 0, body: "آزمون" }),
      /مسدود/,
    );
  } finally {
    await transact(p, "block", { id: 0 });
  }
  await assert.rejects(transact(p, "moveSection", { id: 0, delta: 1 }));
  const moved = await transact(admin, "moveSection", { id: 0, delta: 1 });
  await transact(admin, "moveSection", { id: 0, delta: -1 });
  assert.equal(moved.sequence[1], 0);
  console.log("chat, ticket, moderation and section controls ok");
  const listing = moved.items.find((x) => x.title === title);
  const models = [
    { name: "آبی", stock: 1 },
    { name: "سبز", stock: 2 },
  ];
  await transact(seller, "publish", {
    id: listing.id,
    edit: true,
    data: { ...listing, models },
  });
  await transact(admin, "moderate", {
    id: listing.id,
    kind: "item",
    accept: true,
  });
  const product = { id: listing.id };
  await transact(p, "cart", { ...product, index: 0, delta: 1 });
  await assert.rejects(transact(p, "cart", { ...product, index: 0, delta: 1 }));
  await transact(p, "cart", { ...product, index: 1, delta: 1 });
  const reserved = await transact(p, "reserve", {
    method: "حضوری",
    total: listing.price * 2,
  });
  const receipt = await transact(p, "pay", { key: reserved.hold.key });
  const order = receipt.orders.find((o) => o.key === reserved.hold.key);
  assert.equal(order.lines.length, 2);
  assert.deepEqual(
    receipt.items.find((x) => x.id === listing.id).models.map((m) => m.stock),
    [0, 1],
  );
  const restored = await transact(seller, "rejectOrder", {
    key: order.id,
    body: "آزمون بازگشت",
  });
  assert.deepEqual(
    restored.items.find((x) => x.id === listing.id).models.map((m) => m.stock),
    [1, 2],
  );
  console.log("variant inventory, reservation and cancellation ok");
  const request = await transact(p, "request", {
    id: 0,
    item: 1,
    title: "کاسه سفارشی",
    body: "آبی",
    qty: 2,
    type: "ساخت",
    deadline: Date.now() + 604800000,
  });
  const key = request.requests[0].key;
  await transact(seller, "offer", {
    key,
    body: "لعاب آبی",
    amount: 650000,
    days: 2,
  });
  await transact(p, "select", { key, id: 0 });
  for (let i = 0; i < 2; i++) {
    const result = await transact(p, "customPay", {
      key,
      amount: 650000,
      address: "نشانی آزمایشی",
    });
    if (result.orders.filter((x) => x.key === key).length !== 1)
      throw Error("custom order");
  }
  console.log("custom order and retry ok");
  await nav(p, "videos");
  await p
    .locator("main video")
    .first()
    .evaluate((v) => {
      v.muted = true;
      return v.play();
    });
  console.log("video ok");
  for (let width of [360, 390, 768, 1024, 1280, 1440]) {
    await p.setViewportSize({ width, height: 880 });
    for (let x of ["home", "item/1", "list", "orders"]) {
      await nav(p, x);
      let diff = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (diff > 1) failures.push([width, x, diff]);
      if (width === 390 || width === 1280)
        await p.screenshot({
          path: ".local/" + width + x.replace("/", "") + ".png",
        });
    }
  }
  console.log("failures", failures);
  await browser.close();
  if (failures.length) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
