import { categories } from "../../../domain";
import { readFile } from "node:fs/promises";
import { movieDuration } from "../../../media";
import { quote, splitTotals, shopMetrics } from "../../../commerce";
import { auth } from "../../../auth";
import { db } from "../../../db";
import { profile, seed, price, shipping } from "../../../domain";
import { z } from "zod";
import { randomInt, randomUUID } from "node:crypto";
const err = (error: string, status = 422) =>
  Response.json({ error }, { status });
const requireIt = (b: any, s = "اطلاعات را بررسی کن.") => {
  if (!b) throw Error(s);
};
const txt = (x: any) => z.string().trim().min(1).max(1700).parse(x);
const pos = (x: any) =>
  z.coerce.number().int().positive().max(1000000000).parse(x);
export async function GET(req: Request) {
  return run(req);
}
export async function POST(req: Request) {
  if (
    req.headers.get("content-type") !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return err("درخواست مجاز نیست.", 403);
  return run(req);
}
async function run(req: Request) {
  try {
    let u = (await auth())?.user?.name || "",
      admin = u === "admin",
      demo = process.env.DEMO_MODE === "true",
      now = Date.now();
    const a = req.method === "POST" ? await req.json() : {},
      op = a.op,
      id = Number(a.id);
    if (op === "otp" && demo) {
      let phone = txt(a.phone);
      requireIt(/^09\d{9}$/.test(phone), "شماره موبایل را کامل وارد کن.");
      let old = await db.challenge.findUnique({ where: { phone } });
      requireIt(
        !old || now - old.made >= 60000,
        "برای ارسال مجدد یک دقیقه صبر کن.",
      );
      let code = String(randomInt(100000, 1000000)),
        data = { phone, code, made: now, attempts: 0 };
      await db.challenge.upsert({
        where: { phone },
        create: data,
        update: data,
      });
      return Response.json({ code });
    }
    if (op && !u) return err("برای ادامه وارد حساب شو.", 401);
    const row =
      (await db.market.findUnique({ where: { id: 1 } })) ??
      (await db.market.upsert({
        where: { id: 1 },
        create: { id: 1, data: JSON.stringify(seed()) },
        update: {},
      }));
    let s = JSON.parse(row.data),
      me = (s.users[u] ??= profile()),
      mine = s.shops.find((x) => x.owner === u),
      item = s.items.find((x) => x.id === id),
      publicItem = (x) =>
        x?.status === "live" &&
        s.shops[x.shop]?.status === "live" &&
        !s.suspended?.includes(s.shops[x.shop].owner);
    let shop = s.shops[id],
      order = s.orders.find((x) => x.id === a.key),
      answer: any = {};
    s.holds = s.holds.filter((x) => x.until > now);
    const available = (x, index?: number) =>
      (index == null ? x.stock : (x.models?.[index]?.stock ?? 0)) -
      s.holds
        .filter((h) => h.user !== u)
        .flatMap((h) => h.lines)
        .filter((l) => l.id === x.id && (index == null || l.index === index))
        .reduce((n, l) => n + l.qty, 0);
    const cartHas = (id, cart) =>
      Object.keys(cart).some((k) => +k.split(":")[0] === id);
    s.coupons ??= [
      {
        code: "SALAM",
        kind: "fixed",
        value: 30000,
        group: "all",
        until: s.expires,
      },
      {
        code: "PLUS",
        kind: "shipping",
        value: 0,
        group: "plus",
        until: s.expires,
      },
    ];
    s.hidden ??= [];
    s.sequence ??= [0, 1, 2, 5, 3, 4];
    s.tree ??= categories;
    s.audit ??= [];

    s.blocked ??= [];
    s.suspended ??= [];
    if (op && s.suspended.includes(u))
      return err("دسترسی این حساب محدود شده است.", 403);
    me.bookmarks ??= [];
    me.authors ??= [];

    const first = !s.orders.some((o) => o.user === u && o.stage >= 0);
    const calc = (lines, method, code) =>
      quote(lines, method, code, s.coupons, me.plan, first, now);
    let active = s.campaign && s.expires > now;
    function toggle(field: string) {
      let list = me[field];
      me[field] = list.includes(id)
        ? list.filter((v) => v !== id)
        : [...list, id];
    }
    if (op) {
      switch (op) {
        case "saved":
        case "follow":
        case "likes":
          toggle(op);
          break;
        case "pro":
          requireIt(mine);
          me.pro = !me.pro;
          break;
        case "plan":
          me.plan = !me.plan;
          break;
        case "address":
          me.addresses = [...new Set([txt(a.body), ...me.addresses])];
          break;
        case "removeAddress":
          me.addresses.splice(id, 1);
          break;
        case "cart": {
          requireIt(item);
          const index = item.models?.length
            ? z
                .number()
                .int()
                .min(0)
                .max(item.models.length - 1)
                .parse(a.index)
            : undefined;
          const key = index == null ? String(id) : id + ":" + index;
          let qty = (me.cart[key] || 0) + a.delta;
          requireIt([1, -1].includes(a.delta));
          if (qty > 0) {
            requireIt(
              publicItem(item) && available(item, index) >= qty,
              "موجودی کافی نیست.",
            );
            me.cart[key] = qty;
          } else delete me.cart[key];
          s.holds = s.holds.filter((h) => h.user !== u);
          break;
        }
        case "reserve": {
          let lines = Object.entries(me.cart).map(([k, q]) => {
            const [sku, m] = k.split(":");
            const index = m == null ? undefined : +m;
            let x = s.items.find((t) => t.id === +sku);
            requireIt(
              x && (!x.models?.length || x.models[index!]),
              "مدل کالا تغییر کرده است.",
            );
            let qty = Number(q);
            requireIt(
              publicItem(x) && available(x, index) >= qty,
              "موجودی یا وضعیت محصول تغییر کرده.",
            );
            return {
              ...x,
              index,
              model: x.models?.[index!]?.name,
              qty,
              off: active ? x.off : 0,
              unit: active ? price(x) : x.price,
            };
          });
          requireIt(lines.length);
          let method = a.method === "حضوری" ? "حضوری" : "پستی",
            fee = shipping(lines, method),
            address = fee ? txt(a.address) : method;
          for (const l of lines.filter((l) => !l.digital)) {
            const sh = s.shops[l.shop];
            requireIt(
              method === "حضوری"
                ? sh.pickup !== false
                : sh.delivery !== "فقط حضوری" &&
                    (sh.delivery !== "فقط شهر غرفه" ||
                      a.destination === sh.city),
              "روش یا مقصد ارسال با غرفهٔ " + sh.name + " سازگار نیست.",
            );
          }
          if (fee && a.destination)
            address = txt(a.destination) + " · " + address;
          let { total, invalid, applied } = calc(lines, method, a.code || "");
          requireIt(!invalid, "این تخفیف برای این سبد معتبر نیست.");
          requireIt(total === a.total, "قیمت تغییر کرده. سبد را بازبینی کن.");
          let h = {
            key: randomUUID(),
            lines,
            user: u,
            method,
            address,
            total,
            until: now + 900000,
            code: applied,
          };
          s.holds = s.holds.filter((x) => x.user !== u);
          s.holds.push(h);
          answer.hold = h;
          break;
        }
        case "cancelPay":
          s.holds = s.holds.filter((h) => h.user !== u);
          break;
        case "pay": {
          if (s.orders.some((o) => o.user === u && o.key === a.key)) break;
          let h = s.holds.find((h) => h.user === u && h.key === a.key);
          requireIt(h, "مهلت پرداخت تمام شد. دوباره سبد را بررسی کن.");
          let checked = calc(h.lines, h.method, h.code || "");
          requireIt(
            !checked.invalid && h.total === checked.total,
            "تخفیف تغییر کرده. دوباره سبد را بررسی کن.",
          );
          for (let x of h.lines) {
            let t = s.items.find((z) => z.id === x.id);
            requireIt(
              publicItem(t) &&
                t.stock >= x.qty &&
                (active ? price(t) : t.price) === x.unit,
              "قیمت یا موجودی تغییر کرده.",
            );
            if (x.index != null) {
              const v = t.models[x.index];
              requireIt(v.name === x.model && v.stock >= x.qty);
              v.stock -= x.qty;
            }
            t.stock -= x.qty;
            t.sales += x.qty;
            if (t.digital) me.downloads.push(t.id);
          }
          for (let { shop: sid, lines, total } of splitTotals(
            h.lines,
            h.method,
            h.total,
          )) {
            s.orders.unshift({
              ...h,
              lines,
              shop: sid,
              total,
              id: randomUUID(),
              at: now,
              stage: lines.every((x) => x.digital) ? 4 : 0,
            });
          }
          s.holds = s.holds.filter((x) => x.user !== u);
          me.cart = {};
          break;
        }
        case "refund":
        case "rejectOrder": {
          requireIt(
            op === "refund"
              ? admin &&
                  order?.stage >= 0 &&
                  s.tickets.some((t) => t.orderId === order.id && !t.reply)
              : order &&
                  order.stage === 0 &&
                  (mine?.id === order.shop || admin),
          );
          order.stage = -1;
          order.reason = txt(a.body);
          if (op === "refund") {
            order.issue = "بازپرداخت آزمایشی انجام شد";
            order.refundedAt = now;
            for (const ticket of s.tickets.filter(
              (t) => t.orderId === order.id && !t.reply,
            ))
              ticket.reply = order.issue + " · " + order.reason;
          }

          if (!order.custom)
            for (let l of order.lines) {
              let p = s.items.find((x) => x.id === l.id);
              if (l.index != null) {
                const v = p.models?.find((x) => x.name === l.model);
                requireIt(
                  v,
                  "مدل فروخته‌شده را پیش از بازگشت موجودی بازگردان.",
                );
                v.stock += l.qty;
              }
              p.stock += l.qty;
              p.sales -= l.qty;
              if (
                l.digital &&
                !s.orders.some(
                  (o) =>
                    o.user === order.user &&
                    o.stage >= 0 &&
                    o.lines.some((y) => y.id === l.id),
                )
              )
                s.users[order.user].downloads = s.users[
                  order.user
                ].downloads.filter((id) => id !== l.id);
            }
          s.users[order.user].notes.unshift(
            (order.issue || "سفارش رد شد") + " · " + order.reason,
          );
          break;
        }
        case "stage":
          if (a.stage === 2 && order?.method === "پستی") txt(a.tracking);
          requireIt(
            order &&
              (admin || mine?.id === order.shop) &&
              order.stage >= 0 &&
              order.stage === a.stage &&
              a.stage >= 0 &&
              a.stage < 4,
          );
          order.stage++;
          if (order.stage === 3) order.shipped = now;
          if (a.tracking) order.tracking = txt(a.tracking);
          s.users[order.user].notes.unshift(
            "وضعیت سفارش " + order.id.slice(0, 6) + " تغییر کرد.",
          );
          break;
        case "vote":
        case "replyReview":
        case "editReview": {
          const rev = s.reviews.find(
            (x) => x.item === id && (x.key || "seed") === a.key,
          );
          requireIt(rev);
          if (op === "vote") {
            rev.votes ??= [];
            rev.votes = rev.votes.includes(u)
              ? rev.votes.filter((v) => v !== u)
              : [...rev.votes, u];
          }
          if (op === "replyReview") {
            requireIt(mine && item.shop === mine.id);
            rev.reply = txt(a.body);
          }
          if (op === "editReview") {
            requireIt(order?.user === u && order.stage === 4);
            rev.body = txt(a.body);
          }
          break;
        }
        case "review":
          requireIt(
            order?.user === u &&
              order.stage === 4 &&
              order.lines.some((x) => x.id === id) &&
              !s.reviews.some((x) => x.key === a.key && x.item === id),
            "برای این کالا امکان ثبت نظر وجود ندارد.",
          );
          s.reviews.unshift({
            user: "خریدار تأییدشده",
            ratings: z
              .array(z.coerce.number().int().min(1).max(5))
              .length(3)
              .optional()
              .parse(a.ratings),
            photo: a.photo
              ? z
                  .string()
                  .regex(/^\/api\/file\/[a-f0-9-]+\.(png|webp|jpg)$/)
                  .parse(a.photo)
              : undefined,
            key: a.key,
            item: id,
            body: txt(a.body),
            score: z.coerce.number().int().min(1).max(5).parse(a.score),
          });
          if (item) {
            const all = s.reviews.filter((r) => r.item === id);
            item.rate = all.reduce((n, r) => n + r.score, 0) / all.length;
          }
          break;
        case "shop":
          requireIt(
            (!mine || mine.status === "rejected") &&
              !s.shops.some(
                (x) =>
                  x.owner !== u &&
                  (x.name === txt(a.name) || x.handle === a.handle),
              ),
            "نام یا حساب غرفه تکراری است.",
          );
          s.shops[mine?.id ?? s.shops.length] = {
            ...mine,
            id: mine?.id ?? s.shops.length,
            handle: z
              .string()
              .regex(/^[a-z0-9-]{3,30}$/)
              .parse(a.handle),
            role: z.enum(["تولیدکننده", "فروشنده"]).parse(a.role),
            delivery: z
              .enum(["همه شهرها", "فقط شهر غرفه", "فقط حضوری"])
              .parse(a.delivery),
            pickup: a.delivery === "فقط حضوری" || !!a.pickup,
            reason: "",
            name: txt(a.name),
            city: txt(a.city),
            story: txt(a.story),
            owner: u,
            started: now,
            status: "pending",
          };
          break;
        case "draft":
          me.draft = a.data;
          break;
        case "publish": {
          if (a.edit)
            requireIt(
              item &&
                mine &&
                item.shop === mine.id &&
                !s.holds.some((h) => h.lines.some((l) => l.id === id)),
              "کالا در حال رزرو است یا در دسترس نیست.",
            );
          requireIt(mine);
          let v = a.data;
          let pics = z
            .array(
              z.string().regex(/^\/api\/file\/[a-f0-9-]+\.(jpg|webp|png)$/),
            )
            .min(1)
            .max(10)
            .parse(v.pics || []);
          const models = z
            .array(
              z.object({
                name: z.string().trim().min(1).max(64),
                stock: z.coerce.number().int().min(0).max(100000),
              }),
            )
            .max(24)
            .parse(v.models || []);
          requireIt(
            new Set(models.map((m) => m.name)).size === models.length &&
              (!models.length || (v.kind !== "تک‌نسخه" && +v.cat !== 11)),
            "مدل‌های تکراری یا نامعتبر را اصلاح کن.",
          );
          if (
            a.edit &&
            JSON.stringify(models.map((m) => m.name)) !==
              JSON.stringify((item.models || []).map((m) => m.name))
          )
            requireIt(
              !Object.values<any>(s.users).some((user) =>
                cartHas(id, user.cart),
              ) &&
                !s.orders.some(
                  (o) =>
                    o.stage >= 0 &&
                    o.stage < 4 &&
                    o.lines.some((l) => l.id === id),
                ),
              "تا پایان سفارش یا سبد فعال، نام مدل‌ها باید ثابت بماند.",
            );
          if (v.art) requireIt(s.tree[v.cat]?.[1].split("، ").includes(v.art));
          let prod = {
            customFields: z
              .array(z.enum(["color", "dimensions", "engraving"]))
              .max(3)
              .parse(v.customFields ?? ["color", "dimensions", "engraving"]),
            attributes: z
              .record(z.string().max(40), z.string().max(80))
              .parse(v.attributes || {}),
            art: v.art || "",
            models,
            id: a.edit ? id : s.items.length + 1,
            shop: mine.id,
            title: txt(v.title),
            price: pos(v.price),
            stock: models.length
              ? pos(models.reduce((n, m) => n + m.stock, 0))
              : v.kind === "تک‌نسخه"
                ? 1
                : pos(v.stock),
            cat: z.coerce.number().int().min(0).max(11).parse(v.cat),
            desc: txt(v.desc),
            days: pos(v.days),
            details: txt(v.details),
            kind: v.kind,
            digital: +v.cat === 11,
            off: 0,
            rate: 0,
            sales: 0,
            status: "pending",
            pics,
            img: [4, 0, 2, 8, 9, 10, 11, 12, 13, 1, 15, 16][v.cat],
          };
          if (prod.digital) {
            s.assets ??= {};
            s.assets[prod.id] = z.string().uuid().parse(v.asset);
          }
          if (a.edit)
            Object.assign(item, prod, {
              sales: item.sales,
              rate: item.rate,
              reason: "",
            });
          else s.items.unshift(prod);
          me.draft = {};
          break;
        }
        case "visit":
          requireIt(mine);
          mine.visit = !mine.visit;
          break;
        case "capacity":
          requireIt(mine);
          mine.capacity = pos(a.value);
          break;
        case "stock": {
          const previous = item.stock,
            previousDiscount = item.off;
          if (item.models?.length) {
            requireIt(mine && item.shop === mine.id);
            requireIt(a.counts?.length === item.models.length);
            item.models.forEach((v, i) => {
              const count = z.coerce
                .number()
                .int()
                .min(0)
                .max(100000)
                .parse(a.counts[i]);
              requireIt(
                count >=
                  s.holds
                    .flatMap((h) => h.lines)
                    .filter((l) => l.id === id && l.index === i)
                    .reduce((n, l) => n + l.qty, 0),
                "این مدل رزرو شده است.",
              );
              v.stock = count;
            });
            a.stock = item.models.reduce((n, m) => n + m.stock, 0);
          }
          if (item.kind === "تک‌نسخه") requireIt(+a.stock <= 1);

          requireIt(mine && item.shop === mine.id);
          requireIt(
            +a.stock >=
              s.holds.reduce(
                (n, h) => n + (h.lines.find((y) => y.id === id)?.qty || 0),
                0,
              ),
            "تعدادی از این کالا رزرو شده است.",
          );
          item.stock = z.coerce
            .number()
            .int()
            .min(0)
            .max(item.kind === "تک‌نسخه" ? 1 : 100000)
            .parse(a.stock);
          let old = item.off;
          item.off = z.coerce.number().int().min(0).max(95).parse(a.off);
          for (let user of Object.values<any>(s.users))
            if (
              user.watch?.includes(id) &&
              ((previous === 0 && item.stock > 0) ||
                item.off > previousDiscount) &&
              item.stock > 0
            ) {
              user.notes.unshift(item.title + " · موجودی یا قیمت تازه شد");
              user.lastStock ??= {};
              user.lastStock[id] = item.stock;
            }
          break;
        }
        case "moderate": {
          requireIt(admin);
          let obj = a.kind === "shop" ? shop : item;
          requireIt(obj?.status === "pending", "این مورد قبلاً بررسی شده است.");
          obj.status = a.accept ? "live" : "rejected";
          obj.reason = a.accept ? "" : txt(a.reason);
          break;
        }
        case "hide":
          requireIt(
            mine &&
              item.shop === mine.id &&
              ["live", "hidden"].includes(item.status),
          );
          item.status = item.status === "live" ? "hidden" : "live";
          break;
        case "readNotes":
          me.readCount = me.notes.length;
          break;
        case "watch":
          requireIt(publicItem(item));
          me.watch ??= [];
          toggle("watch");
          break;
        case "pin":
          requireIt(mine && item.shop === mine.id && publicItem(item));
          mine.pins ??= [];
          if (mine.pins.includes(id))
            mine.pins = mine.pins.filter((x) => x !== id);
          else {
            requireIt(mine.pins.length < 4, "حداکثر ۴ محصول");
            mine.pins.push(id);
          }
          break;
        case "collection": {
          requireIt(me.saved.includes(id));
          me.folders ??= {};
          me.folders[id] = txt(a.body);
          break;
        }
        case "pauseShop":
          requireIt(admin && shop && ["live", "paused"].includes(shop.status));
          shop.status = shop.status === "live" ? "paused" : "live";
          break;
        case "banner": {
          requireIt(admin);
          s.banner = a.reset
            ? null
            : z
                .object({
                  caption: z.string().trim().min(1).max(46),
                  first: z.string().trim().min(1).max(21),
                  second: z.string().trim().min(1).max(21),
                  cta: z.string().trim().min(1).max(20),
                  target: z.enum(["list", "shops", "cities", "deals", "gift"]),
                  image: z.coerce.number().int().min(0).max(4),
                })
                .parse(a.data);
          break;
        }
        case "moveSection": {
          requireIt(admin && [-1, 1].includes(a.delta));
          const pos = s.sequence.indexOf(id),
            next = pos + a.delta;
          requireIt(pos >= 0 && next >= 0 && next < s.sequence.length);
          s.sequence.splice(pos, 1);
          s.sequence.splice(next, 0, id);
          break;
        }
        case "tree": {
          requireIt(admin && s.tree[id]);
          const name = txt(a.name),
            children = [
              ...new Set(
                txt(a.children)
                  .split("،")
                  .map((x) => x.trim())
                  .filter(Boolean),
              ),
            ];
          requireIt(
            name.length <= 35 &&
              children.length &&
              !children.includes(name) &&
              !s.tree.some(([n], i) => n === name && i !== id),
            "نام تکراری یا ارتباط نامعتبر است.",
          );
          for (const p of s.items.filter(
            (p) => p.cat === id && p.art && !children.includes(p.art),
          )) {
            requireIt(
              children.includes(a.replace),
              "برای هنر استفاده‌شده، یک جایگزین از فهرست جدید وارد کن.",
            );
            p.art = a.replace;
          }
          s.tree[id] = [name, children.join("، ")];
          break;
        }
        case "featured":
          requireIt(admin && shop);
          s.audit.unshift({ by: u, at: now, shop: id, action: "برگزیده ماه" });
          shop.featured = shopMetrics(s, shop, now).month;
          break;
        case "section":
          requireIt(admin);
          s.hidden = s.hidden.includes(id)
            ? s.hidden.filter((x) => x !== id)
            : [...s.hidden, id];
          break;
        case "coupon": {
          requireIt(admin);
          let coupon = z
            .object({
              code: z.string().regex(/^[A-Z0-9]{2,20}$/),
              value: z.coerce.number().int().min(0).max(100000000),
              kind: z.enum(["shipping", "fixed", "percent"]),
              group: z.enum(["first", "all", "plus"]),
              until: z.number().gt(now),
            })
            .parse(a.data);
          requireIt(coupon.kind !== "percent" || coupon.value <= 100);
          s.coupons = [
            coupon,
            ...s.coupons.filter((c) => c.code !== coupon.code),
          ];
          break;
        }
        case "disableCoupon":
          requireIt(admin);
          s.coupons = s.coupons.filter((c) => c.code !== a.code);
          break;
        case "adminShop":
          requireIt(admin && shop);
          shop.verified = !shop.verified;
          s.audit.unshift({
            by: u,
            at: now,
            shop: id,
            action: shop.verified ? "اعطای تأیید" : "لغو تأیید",
          });
          break;
        case "addressEdit":
          requireIt(me.addresses[id]);
          me.addresses[id] = txt(a.body);
          break;
        case "report":
          requireIt(publicItem(item));
          s.tickets.unshift({
            user: u,
            body: "گزارش " + item.title + " · " + txt(a.body),
            id: s.tickets.length + 1,
          });
          break;
        case "campaign":
          requireIt(admin);
          s.campaign = !active;
          if (s.campaign) s.expires = now + 604800000;
          break;
        case "seen":
          requireIt(shop);
          for (let m of s.messages)
            if (
              m.shop === id &&
              m.user === (shop.owner === u ? a.to : u) &&
              m.sender !== u
            )
              m.seen = true;
          break;
        case "block": {
          requireIt(shop);
          const customer = shop.owner === u ? txt(a.to) : u;
          requireIt(
            s.messages.some((m) => m.shop === id && m.user === customer),
          );
          const key = JSON.stringify([id, customer, u]);
          s.blocked = s.blocked.includes(key)
            ? s.blocked.filter((k) => k !== key)
            : [...s.blocked, key];
          break;
        }
        case "clearChat": {
          requireIt(shop);
          for (const m of s.messages)
            if (m.shop === id && m.user === (shop.owner === u ? a.to : u)) {
              m.deleted ??= [];
              if (!m.deleted.includes(u)) m.deleted.push(u);
            }
          break;
        }
        case "message":
          requireIt(shop);
          for (const actor of [shop.owner, shop.owner === u ? a.to : u])
            requireIt(
              !s.blocked.includes(
                JSON.stringify([id, shop.owner === u ? a.to : u, actor]),
              ),
              "ارسال پیام در این گفت‌وگو مسدود است.",
            );
          if (
            a.nonce &&
            s.messages.some((m) => m.sender === u && m.nonce === a.nonce)
          )
            break;

          requireIt(shop?.status === "live");
          if (shop.owner === u)
            requireIt(s.messages.some((x) => x.shop === id && x.user === a.to));
          if (a.photo)
            requireIt(
              /^\/api\/file\/[a-f0-9-]+\.(png|webp|jpg)$/.test(a.photo),
            );

          s.messages.push({
            user: shop.owner === u ? txt(a.to) : u,
            sender: u,
            nonce: a.nonce ? txt(a.nonce) : undefined,
            photo: a.photo,
            shop: id,
            body: txt(a.body),
            at: now,
          });
          break;
        case "cancelRequest": {
          let r = s.requests.find((x) => x.key === a.key && x.user === u);
          requireIt(r && !r.paid);
          r.cancelled = true;
          break;
        }
        case "customPay": {
          let r = s.requests.find((x) => x.key === a.key && x.user === u);
          requireIt(
            r &&
              r.selected &&
              r.type === "ساخت" &&
              !r.cancelled &&
              (!r.deadline || r.deadline > now),
          );
          if (r.paid) break;
          const sh = s.shops[r.selected.shop];
          requireIt(sh.status === "live" && !s.suspended.includes(sh.owner));
          const n = s.orders.filter(
            (o) => o.custom && o.shop === sh.id && o.stage >= 0 && o.stage < 4,
          ).length;
          requireIt(n < (sh.capacity || 5), "ظرفیت این غرفه تکمیل شده است.");
          requireIt(r.selected.amount === a.amount, "قیمت تغییر کرده است.");
          r.paid = true;
          s.orders.unshift({
            custom: true,
            key: r.key,
            id: randomUUID(),
            user: u,
            shop: sh.id,
            total: pos(r.selected.amount),
            at: now,
            stage: 0,
            method: "توافقی",
            address: txt(a.address),
            lines: [
              {
                id: r.item || -r.created,
                title: r.title || r.body,
                img: 4,
                qty: r.qty || 1,
                days: r.selected.days,
                details: r.body,
                specs: r.specs,
              },
            ],
          });
          break;
        }
        case "request": {
          if (
            a.nonce &&
            s.requests.some((r) => r.user === u && r.nonce === a.nonce)
          )
            break;
          const target = s.items.find((t) => t.id === a.item);
          if (a.item != null)
            requireIt(publicItem(target) && target.shop === id);
          if (a.type === "بازدید")
            requireIt(target && !target.digital && shop?.visit);
          if (a.photo) requireIt(/^\/api\/file\/[a-zA-Z0-9.-]+$/.test(a.photo));
          if (a.cat != null)
            z.coerce.number().int().min(0).max(11).parse(a.cat);
          if (a.deadline) z.number().gt(now).parse(a.deadline);
          z.enum(["ساخت", "بازدید"]).parse(a.type);
          if (a.title) txt(a.title);
          if (a.city) txt(a.city);
          if (a.low) pos(a.low);
          if (a.high) pos(a.high);

          requireIt(id < 0 || shop?.status === "live");
          requireIt(!a.deadline || a.deadline > now, "موعد گذشته است.");
          requireIt(
            !a.high || Number(a.low || 0) <= Number(a.high),
            "بازه بودجه را اصلاح کن.",
          );
          const specs = Object.fromEntries(
            ["color", "dimensions", "engraving"]
              .filter((k) => a[k])
              .map((k) => {
                requireIt(
                  !target?.customFields || target.customFields.includes(k),
                  "این انتخاب برای محصول فعال نیست.",
                );
                return [k, txt(a[k])];
              }),
          );
          s.requests.unshift({
            specs,
            nonce: a.nonce ? txt(a.nonce) : undefined,
            key: randomUUID(),
            user: u,
            body: txt(a.body),
            shop: id >= 0 ? id : null,
            created: now,
            item: a.item,
            deadline: a.deadline,
            qty: pos(a.qty ?? 1),
            low: a.low,
            high: a.high,
            city: a.city,
            title: a.title,
            cat: a.cat,
            photo: a.photo,
            offers: [],
            type: a.type || "ساخت",
          });
          break;
        }
        case "offer": {
          let r = s.requests.find((x) => x.key === a.key);
          requireIt(
            mine?.status === "live" &&
              r &&
              r.user !== u &&
              !r.cancelled &&
              (!r.deadline || r.deadline > now) &&
              (r.shop === null || r.shop === mine.id) &&
              !r.selected,
          );
          requireIt(!r.offers.some((o) => o.shop === mine.id));
          r.offers.push({
            shop: mine.id,
            amount: r.type === "ساخت" ? pos(a.amount) : 0,
            days: r.type === "ساخت" ? pos(a.days) : 0,
            body: txt(a.body),
          });
          break;
        }
        case "declineOffer":
        case "select": {
          let r = s.requests.find((x) => x.key === a.key);
          requireIt(
            r?.user === u &&
              !r.cancelled &&
              (!r.deadline || r.deadline > now) &&
              !r.selected &&
              r.offers[id],
          );
          requireIt(!r.offers[id].declined);
          if (op === "declineOffer") r.offers[id].declined = true;
          else r.selected = r.offers[id];
          break;
        }
        case "ticket":
          if (
            a.nonce &&
            s.tickets.some((t) => t.user === u && t.nonce === a.nonce)
          )
            break;
          if (a.orderId) {
            let o = s.orders.find((x) => x.id === a.orderId && x.user === u);
            requireIt(o);
            if (s.tickets.some((t) => t.orderId === o.id && !t.reply))
              return err("برای این سفارش درخواست باز داری.");
            o.issue = "در بررسی";
          }
          s.tickets.unshift({
            orderId: a.orderId,
            nonce: a.nonce ? txt(a.nonce) : undefined,
            user: u,
            body: txt(a.body),
            id: s.tickets.length + 1,
          });
          break;
        case "suspend":
          requireIt(
            admin && a.key !== "admin" && Object.hasOwn(s.users, a.key),
          );
          s.suspended = s.suspended.includes(a.key)
            ? s.suspended.filter((k) => k !== a.key)
            : [...s.suspended, a.key];
          break;
        case "reply":
          requireIt(admin);
          const ticket = s.tickets.find((t) => t.id === id);
          requireIt(ticket);
          ticket.reply = txt(a.body);
          if (ticket.orderId) {
            const o = s.orders.find((o) => o.id === ticket.orderId);
            if (o) o.issue = "پاسخ داده شد";
          }

          break;
        case "comment":
          s.comments ??= [];
          s.comments.push({ id, body: txt(a.body) });
          break;
        case "clipDelete":
          requireIt(admin || s.clips.some((x) => x.id === id && x.owner === u));
          s.clips = s.clips.filter((x) => x.id !== id);
          break;
        case "profile": {
          me.author ??= randomUUID();
          me.penName = txt(a.name);
          me.bio = txt(a.bio);
          break;
        }
        case "bookmark":
          toggle("bookmarks");
          break;
        case "author": {
          const key = txt(a.key);
          me.authors = me.authors.includes(key)
            ? me.authors.filter((x) => x !== key)
            : [...me.authors, key];
          break;
        }
        case "pinClip": {
          const clip = s.clips.find(
            (x) => x.id === id && x.owner === u && !x.story,
          );
          requireIt(clip);
          requireIt(
            clip.pinned ||
              s.clips.filter((x) => x.owner === u && x.pinned).length < 3,
            "حداکثر سه ویدیو را می‌توان سنجاق کرد.",
          );
          clip.pinned = !clip.pinned;
          break;
        }
        case "primaryClip": {
          requireIt(mine && item.shop === mine.id);
          requireIt(
            !a.clip ||
              s.clips.some(
                (c) =>
                  c.id === a.clip &&
                  !c.story &&
                  (c.items || [c.item]).includes(id),
              ) ||
              (a.clip === id && id <= 4),
          );
          item.primary = a.clip || 0;
          break;
        }
        case "clip": {
          requireIt(
            publicItem(item) && /^\/api\/file\/[a-f0-9-]+\.mp4$/.test(a.url),
          );
          const linked = [
            ...new Set<number>([
              id,
              ...z
                .array(z.number())
                .max(4)
                .parse(a.links || []),
            ]),
          ];
          requireIt(
            linked.every((n) => publicItem(s.items.find((p) => p.id === n))),
          );
          const length = movieDuration(
            await readFile(".local/uploads/" + a.url.slice(10)),
          );
          requireIt(
            length <= (a.story ? 30 : 90),
            "زمان ویدیو بیش از حد مجاز است.",
          );
          me.author ??= randomUUID();
          s.clips.unshift({
            items: linked,
            length,
            id: now,
            item: id,
            creator: mine?.name || "راوی دست‌آورد",
            owner: u,
            url: a.url,
            title: txt(a.body),
            story: !!a.story,
          });
          break;
        }
        default:
          return err("درخواست معتبر نیست.");
      }
      let res = await db.market.updateMany({
        where: { id: 1, rev: row.rev },
        data: { data: JSON.stringify(s), rev: { increment: 1 } },
      });
      if (!res.count) return err("اطلاعات تغییر کرد. دوباره تلاش کن.", 409);
    }
    return Response.json({
      demo,
      first,
      coupons: s.coupons,
      hidden: s.hidden,
      sequence: s.sequence,
      tree: s.tree,
      banner: s.banner,
      audit: admin ? s.audit : [],
      u,
      me,
      admin,
      ...answer,
      mine,
      active,
      expires: s.expires,
      items: s.items
        .filter(
          (x) =>
            admin ||
            publicItem(x) ||
            mine?.id === x.shop ||
            cartHas(x.id, me.cart),
        )
        .map((x) => ({
          ...x,
          off: active ? x.off : 0,
          weekly: s.orders
            .filter(
              (o) => !o.custom && o.stage >= 0 && o.at >= now - 7 * 86400000,
            )
            .reduce(
              (n, o) =>
                n +
                o.lines
                  .filter((l) => l.id === x.id)
                  .reduce((k, l) => k + l.qty, 0),
              0,
            ),
          available: available(x),
          models: x.models?.map((v, i) => ({
            ...v,
            available: available(x, i),
          })),
          visible: publicItem(x),
        })),
      shops: s.shops
        .filter((x) => admin || x.status === "live" || x.owner === u)
        .map(({ owner, ...sh }) => {
          return { ...sh, ...shopMetrics(s, sh, now) };
        }),
      orders: s.orders.filter(
        (o) => admin || o.user === u || mine?.id === o.shop,
      ),
      reviews: s.reviews.map(({ votes = [] as string[], ...r }) => ({
        ...r,
        helpful: votes.length,
        voted: votes.includes(u),
        own: s.orders.some((o) => o.id === r.key && o.user === u),
      })),
      requests: s.requests
        .filter(
          (x) =>
            x.user === u || (mine && (x.shop === null || x.shop === mine.id)),
        )
        .map((x) =>
          x.user === u
            ? x
            : {
                ...x,
                thread:
                  x.shop === mine?.id &&
                  s.messages.some(
                    (m) => m.shop === mine.id && m.user === x.user,
                  )
                    ? x.user
                    : undefined,
                user: "مشتری",
                selected:
                  x.selected && x.selected.shop !== mine.id
                    ? { body: "پیشنهاد غرفه دیگری پذیرفته شد" }
                    : x.selected,
                offers: x.offers.filter((o) => o.shop === mine.id),
              },
        ),
      accounts: admin
        ? Object.keys(s.users)
            .filter(Boolean)
            .map((key) => ({ key, blocked: s.suspended.includes(key) }))
        : [],
      tickets: s.tickets.filter((t) => admin || t.user === u),
      messages: s.messages
        .filter(
          (x) =>
            u &&
            (x.user === u || x.shop === mine?.id) &&
            !x.deleted?.includes(u),
        )
        .map(({ deleted, ...x }) => ({
          ...x,
          blocked: s.blocked.includes(JSON.stringify([x.shop, x.user, u])),
        })),
      clips: [
        ...s.clips,
        ...["نرگس", "رها", "سحر", "مینا", "مهتاب"].map((creator, i) => ({
          creator,
          id: i + 1,
          item: i === 4 ? 1 : i + 1,
          url: "/media/clip" + i + ".webm",
          title: [
            "لعاب فیروزه‌ای",
            "عسل گون",
            "بافت حصیر",
            "شال پنبه‌ای",
            "از دستِ سازنده",
          ][i],
          story: false,
        })),
      ]
        .filter(
          (c) =>
            (!c.story || now - c.id < 86400000) &&
            publicItem(s.items.find((x) => x.id === c.item)),
        )
        .map(({ owner, ...clip }) => ({
          ...clip,
          creator: s.users[owner]?.penName || clip.creator,
          bio: s.users[owner]?.bio,
          author: s.users[owner]?.author || "seed-" + clip.id,
          own: !!owner && owner === u,
          canDelete: !!owner && (admin || u === owner),
          comments: (s.comments || []).filter((y) => y.id === clip.id),
        })),
    });
  } catch (e) {
    return err(
      e instanceof z.ZodError
        ? "اطلاعات فرم را کامل کن."
        : e instanceof Error && /[آ-ی]/.test(e.message)
          ? e.message
          : "درخواست انجام نشد. دوباره تلاش کن.",
    );
  }
}
