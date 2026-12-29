const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const errors = [];
  const base = "http://127.0.0.1:3200/";
  async function role(i) {
    const p = await b.newPage({
      viewport: { width: 1280, height: 840 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(11000);
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url());
    });
    if (i === 0) p.on("framenavigated", (f) => console.log("nav", f.url()));
    await p.goto(base);
    await p
      .locator("header")
      .getByRole("button", { name: "ورود", exact: true })
      .click();
    await p.locator("[role=dialog] .grid2 button").nth(i).click();
    await p
      .locator("header")
      .getByRole("button", { name: "حساب من" })
      .waitFor();
    return p;
  }
  async function nav(p, path) {
    await p.goto(base + "#" + path);
    await p.waitForTimeout(430);
  }
  const field = (p, n, text) =>
    p
      .locator("[name=" + n + "]")
      .first()
      .fill(text);
  const click = (p, n) =>
    p.getByRole("button", { name: n, exact: true }).first().click();
  try {
    const customer = await role(0),
      title = "سفارش آبی " + Date.now();
    await nav(customer, "request");
    await field(customer, "title", title);
    await field(customer, "city", "تهران");
    await field(customer, "body", "طرح گل و ماهی");
    await field(
      customer,
      "deadline",
      new Date(Date.now() + 864000000).toISOString().slice(0, 16),
    );
    await click(customer, "ارسال درخواست");
    await customer.waitForURL(/#requests/);
    const seller = await role(1);
    await require("./fulfill.cjs")(seller);
    await nav(seller, "requests");
    const order = (p) => p.locator("article").filter({ hasText: title });
    await field(order(seller), "amount", "450000");
    await field(order(seller), "days", "4");
    await field(order(seller), "body", "با لعاب آبی");
    await click(order(seller), "ارسال پیشنهاد");
    await order(seller).getByText(/۴۵۰/).waitFor();
    await customer.bringToFront();
    await order(customer)
      .getByRole("button", { name: "پذیرش پیشنهاد" })
      .waitFor({ timeout: 18000 });
    await click(order(customer), "پذیرش پیشنهاد");
    await field(order(customer), "address", "نشانی نمونه تهران");
    await click(order(customer), "پرداخت آزمایشی و ثبت سفارش");
    await order(customer).getByText("پرداخت شد").waitFor();
    console.log("custom form journey passed");
    const admin = await role(3),
      creator = await role(2);
    await nav(seller, "seller");
    await seller
      .getByText("تنظیم بازدید و ظرفیت سفارش ساخت", { exact: true })
      .click();
    await seller.getByRole("button", { name: /ظرفیت ساخت/ }).click();
    await seller.getByRole("dialog").waitFor();
    await seller.keyboard.press("Escape");
    await seller.getByRole("dialog").waitFor({ state: "detached" });
    assert.ok(
      await seller.evaluate(() =>
        document.activeElement?.textContent?.includes("ظرفیت"),
      ),
    );
    console.log("dialog focus ok");
    for (const [p, paths] of [
      [
        customer,
        [
          "home",
          "cart",
          "list",
          "cat/1",
          "item/1",
          "shop/0",
          "chat/0",
          "orders",
          "requests",
          "account",
          "videos",
          "author/seed-1",
        ],
      ],
      [seller, ["seller", "manage", "sales", "income", "publish"]],
      [admin, ["admin"]],
      [creator, ["creator", "bookmarks"]],
    ]) {
      for (const width of [390, 1280]) {
        await p.setViewportSize({ width, height: 840 });
        for (const path of paths) {
          await nav(p, path);
          assert.ok(p.url().endsWith("#" + path), path);
          const diff = await p.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          );
          if (diff > 1) errors.push([width, path, diff]);
          if (["home", "item/1", "admin", "seller", "creator"].includes(path))
            await p.screenshot({
              path: ".local/proof-" + width + path.replace("/", "") + ".png",
            });
        }
      }
    }
    console.log("errors", errors);
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
