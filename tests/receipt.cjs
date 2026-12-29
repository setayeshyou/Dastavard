const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = "http://127.0.0.1:3200/";
async function send(p, op, details = {}, expected = 200) {
  const result = await p.evaluate(
    async (data) => {
      const r = await fetch("/api/market", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      return [r.status, await r.json()];
    },
    { op, ...details },
  );
  assert.equal(result[0], expected, op + " " + result[1].error);
  return result[1];
}
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const customer = await b.newPage(),
      admin = await b.newPage();
    const login = async (p) => {
      p.setDefaultTimeout(12000);
      await p.goto(base);
      await p.getByRole("button", { name: "ورود", exact: true }).click();
    };
    await login(customer);
    const phone = "090" + String(Date.now()).slice(-8);
    const dialog = customer.getByRole("dialog");
    await dialog.getByLabel("شماره موبایل").fill("۱۲۳");
    await dialog.getByText("دریافت کد آزمایشی").click();
    await dialog.getByRole("alert").waitFor();
    await dialog.getByLabel(/شماره موبایل/).fill(phone);
    await dialog.getByText("دریافت کد آزمایشی").click();
    const note = await dialog.getByText(/کد نمایشی/).innerText();
    const code = note
      .replace(/[^۰-۹0-9]/g, "")
      .replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)));
    assert.equal(code.length, 6);
    await send(customer, "otp", { phone }, 422);
    await dialog.getByLabel("کد تأیید").fill(code);
    await dialog.getByText("تأیید و ورود").click();
    await dialog.waitFor({ state: "detached" });
    console.log("phone validation, resend delay and demo sign-in passed");
    await login(admin);
    await admin.getByRole("button", { name: "مدیر", exact: true }).click();
    await admin.getByRole("dialog").waitFor({ state: "detached" });
    const fileStatus = (page) =>
      page.evaluate(async () => (await fetch("/api/download/17")).status);
    assert.equal(await fileStatus(customer), 403);
    const cart = await send(customer, "cart", { id: 17, delta: 1 });
    const p = cart.items.find((x) => x.id === 17);
    assert.ok(p.digital);
    const total = Math.round((p.price * (100 - p.off)) / 100);
    const { hold } = await send(customer, "reserve", { method: "پستی", total });
    const { key } = hold;
    await send(customer, "pay", { key });
    const receipt = await send(customer, "pay", { key });
    assert.equal(receipt.orders.filter((o) => o.key === key).length, 1);
    const order = receipt.orders.find((o) => o.key === key);
    assert.equal(order.stage, 4);
    assert.equal(await fileStatus(customer), 200);
    assert.equal(await fileStatus(admin), 403);
    await send(customer, "review", {
      key: order.id,
      id: 17,
      score: 5,
      body: "تجربه آزمایشی",
    });
    await send(
      customer,
      "review",
      { key: order.id, id: 17, score: 4, body: "تکراری" },
      422,
    );
    await send(
      admin,
      "editReview",
      { key: order.id, id: 17, body: "ویرایش غیرمجاز" },
      422,
    );
    await send(customer, "editReview", {
      key: order.id,
      id: 17,
      body: "نسخه دوم",
    });
    const voted = await send(admin, "vote", { key: order.id, id: 17 });
    assert.equal(voted.reviews.find((r) => r.key === order.id).helpful, 1);
    await send(customer, "ticket", {
      orderId: order.id,
      body: "درخواست بازگشت وجه آزمایشی",
    });
    await send(admin, "refund", { key: order.id, body: "تأیید آزمایش" });
    await send(admin, "refund", { key: order.id, body: "تکرار" }, 422);
    assert.equal(await fileStatus(customer), 403);
    console.log(
      "digital payment, private download, review, refund and access revocation passed",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
