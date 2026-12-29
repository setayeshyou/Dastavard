import { describe, it, expect } from "vitest";
import {
  seed,
  shipping,
  price,
  norm,
  categories,
  fa,
  digits,
} from "../src/domain";
describe("بازار", () => {
  it("یکسان سازی", () => {
    expect(norm("كاسه ی دست‌ساز ۱۲")).toBe(norm("کاسه ي دست ساز 12"));
    expect(digits(fa(1234))).toBe("1234");
  });
  it("داده", () => {
    let { items, shops } = seed();
    expect(shops).toHaveLength(12);
    expect(new Set(items.map((x) => x.id)).size).toBe(60);
    expect(new Set(items.map((x) => x.cat)).size).toBe(categories.length);
  });
  it("کرایه فقط یک بار در هر غرفه", () => {
    let { items: x } = seed();
    expect(shipping([x[0], x[4], x[1]], "پستی")).toBe(70000);
    expect(shipping(x, "حضوری")).toBe(0);
  });
  it("دیجیتال", () => expect(shipping([{ digital: true }], "پستی")).toBe(0));
  it("تخفیف", () => expect(price({ price: 560000, off: 20 })).toBe(448000));
});

import { quote, splitTotals } from "../src/commerce";
const lines = seed()
  .items.slice(0, 2)
  .map((p) => ({ ...p, unit: price(p), qty: 1 }));
const coupon = {
  code: "TEST",
  group: "first" as const,
  kind: "fixed" as const,
  value: 200000,
  until: 20,
};
it("فقط بهترین تخفیف و تطابق جمع غرفه‌ها", () => {
  const q = quote(lines, "پستی", "TEST", [coupon], false, true, 10);
  expect(q.discount).toBe(200000);
  expect(q.total).toBe(910000);
  expect(
    splitTotals(lines, "پستی", q.total).reduce((a, b) => a + b.total, 0),
  ).toEqual(q.total);
  expect(
    quote(lines, "پستی", "TEST", [{ ...coupon, value: 5 }], false, true, 10)
      .discount,
  ).toBe(160000);
});
it("انقضا و شرط خرید اول", () => {
  expect(quote(lines, "پستی", "TEST", [coupon], false, true, 20).invalid).toBe(
    true,
  );
  expect(quote(lines, "پستی", "TEST", [coupon], false, false, 10).invalid).toBe(
    true,
  );
});

import { ledger, shopMetrics } from "../src/commerce";
import { movieDuration } from "../src/media";
it("مرز مدت فیلم و دادهٔ ناقص", () => {
  for (const seconds of [30, 31, 90, 91]) {
    const file = Buffer.alloc(36);
    file.writeUInt32BE(36);
    file.write("moov", 4);
    file.writeUInt32BE(28, 8);
    file.write("mvhd", 12);
    file.writeUInt32BE(1000, 28);
    file.writeUInt32BE(seconds * 1000, 32);
    expect(movieDuration(file)).toEqual(seconds);
    expect(() => movieDuration(file.subarray(0, 30))).toThrow();
  }
});
it("فروش تحویل شده و بازگشت وجه", () => {
  expect(
    ledger([
      { stage: 4, total: 200000 },
      { stage: -1, total: 350000 },
      { stage: 0, total: 100000 },
    ]),
  ).toEqual({ total: 200000, commission: 10000, net: 190000 });
});
it("نشان مستقل از عضویت و بازپس گیری", () => {
  const s: any = seed(),
    now = Date.now();
  const sh = { ...s.shops[0], verified: true, started: now - 86400000 };
  s.orders = Array.from({ length: 30 }, (_, i) => ({
    shop: 0,
    at: now - 5000,
    stage: 4,
    lines: [{ days: 1 }],
    shipped: now,
    custom: i < 10,
  }));
  expect(shopMetrics(s, sh, now).badges).toEqual([
    true,
    true,
    false,
    false,
    false,
    true,
    false,
    true,
    false,
  ]);
  s.orders[0].stage = -1;
  expect(shopMetrics(s, sh, now + 31 * 86400000).badges).toEqual([
    false,
    false,
    false,
    false,
    false,
    true,
    false,
    false,
    false,
  ]);
});
