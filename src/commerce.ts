import { price, shipping } from "./domain";
export type Coupon = {
  code: string;
  kind: "percent" | "fixed" | "shipping";
  value: number;
  until: number;
  group: "all" | "plus" | "first";
};
export function quote(
  lines: any[],
  method: string,
  code: string,
  coupons: Coupon[],
  plus: boolean,
  first: boolean,
  now: number,
) {
  const base = lines.reduce((n, x) => n + x.price * x.qty, 0);
  const fee = shipping(lines, method);
  const automatic = lines.reduce((n, x) => n + (x.price - price(x)) * x.qty, 0);
  const coupon = code
    ? coupons.find(
        (c) =>
          c.code === code.trim().toUpperCase() &&
          c.until > now &&
          (c.group === "all" || (c.group === "plus" ? plus : first)),
      )
    : null;
  const amount = coupon
    ? coupon.kind === "shipping"
      ? fee
      : Math.min(
          base,
          coupon.kind === "fixed"
            ? coupon.value
            : Math.floor((base * coupon.value) / 100),
        )
    : 0;
  const discount = Math.max(amount, automatic);
  return {
    base,
    fee,
    discount,
    total: base + fee - discount,
    invalid: !!code && !coupon,
    applied: amount > automatic ? coupon?.code : "",
  };
}
export function splitTotals(lines: any[], method: string, total: number) {
  let remaining = total;
  const groups = [...new Set(lines.map((l) => l.shop))].map((shop) => {
    const items = lines.filter((x) => x.shop === shop);
    return {
      shop,
      lines: items,
      gross: items.reduce((n, x) => n + x.price * x.qty, 0),
      auto: items.reduce((n, x) => n + x.unit * x.qty, 0),
      fee: shipping(items, method),
    };
  });
  const autoTotal = groups.reduce((n, x) => n + x.auto + x.fee, 0),
    grossTotal = groups.reduce((n, x) => n + x.gross, 0);
  return groups.map((x, i) => {
    const amount =
      i === groups.length - 1
        ? remaining
        : autoTotal === total
          ? x.auto + x.fee
          : Math.floor((total * x.gross) / grossTotal);
    remaining -= amount;
    return { ...x, total: amount };
  });
}
export function shopMetrics(s: any, sh: any, now: number) {
  const orders = s.orders.filter((o) => o.shop === sh.id && o.stage === 4);
  const reviews = s.reviews.filter((r) =>
    s.items.some((i) => i.id === r.item && i.shop === sh.id),
  );
  const avg = (a: number[]) =>
    a.length ? a.reduce((n, r) => n + r, 0) / a.length : 0;
  const packing = reviews.map((r) => r.ratings?.[2]).filter(Boolean);
  const shipped = s.orders
    .filter((o) => o.shop === sh.id && o.stage >= 3 && o.shipped)
    .sort((a, b) => b.shipped - a.shipped)
    .slice(0, 30);
  const threads = new Map<string, any>();
  for (const m of s.messages.filter((m) => m.shop === sh.id && m.at)) {
    let t = threads.get(m.user);
    if (m.user === m.sender && !t) threads.set(m.user, { start: m.at });
    if (m.user !== m.sender && t && !t.delay) t.delay = m.at - t.start;
  }
  const delays = [...threads.values()]
    .sort((a, b) => b.start - a.start)
    .slice(0, 20)
    .map((t) => t.delay ?? now - t.start)
    .sort((a, b) => a - b);
  const rating = avg(reviews.map((r) => r.score));
  const timely = shipped.filter(
    (o) =>
      o.shipped <= o.at + 86400000 * Math.max(...o.lines.map((p) => p.days)),
  ).length;
  const custom = orders.filter((o) => o.custom).length;
  const month = new Intl.DateTimeFormat("fa-IR", {
    month: "numeric",
    year: "numeric",
  }).format(now);
  return {
    month,
    rating,
    sold: orders.length,
    followers: Object.values<any>(s.users).filter((x) =>
      x.follow.includes(sh.id),
    ).length,
    progress: [
      sh.started ? Math.floor((now - sh.started) / 86400000) : null,
      timely,
      delays.length,
      reviews.length,
      packing.length,
      null,
      orders.length,
      custom,
      null,
    ],
    badges: [
      now - sh.started < 2592000000,
      shipped.length === 30 && timely >= 29,
      delays.length === 20 && (delays[9] + delays[10]) / 2 < 1800000,
      reviews.length >= 30 && rating >= 4.8,
      packing.length >= 20 && avg(packing) >= 4.8,
      !!sh.verified,
      orders.length >= 100 && rating >= 4.7,
      custom >= 10,
      month === sh.featured,
    ],
  };
}

export function ledger(orders: any[]) {
  const total = orders
    .filter((o) => o.stage === 4)
    .reduce((sum, o) => sum + o.total, 0);
  const commission = Math.round(total * 0.05);
  return { total, commission, net: total - commission };
}
