"use client";
import { ask, Question } from "./ui";
import React, { useEffect, useRef, useState } from "react";
import { signIn, signOut } from "next-auth/react";
import { useForm } from "react-hook-form";
import useEmblaCarousel from "embla-carousel-react";
import { motion, MotionConfig } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Search,
  SlidersHorizontal,
  MapPin,
  UserRound,
  MessageCircle,
  ShoppingBag,
  Menu,
  Plus,
  Heart,
  Star,
  Play,
  X,
  Store,
  Gift,
  Package,
  Minus,
  Trash2,
  Check,
  Home,
  Camera,
  ShoppingBasket,
  BadgePercent,
  Compass,
  Clock3,
  ShieldCheck,
  Truck,
  HandHeart,
  Bookmark,
  Share2,
  Filter,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Send,
  Video,
  LayoutGrid,
  Bell,
  Sun,
  Scissors,
  PenTool,
  Flower2,
  Sparkles,
} from "lucide-react";
import {
  cat,
  categories,
  cities,
  norm,
  price,
  fa,
  money,
  date,
  digits,
  shipping,
  roles,
  stages,
} from "./domain";
import { B, Photo, Sheet, Price, Logo, Field, useStore, Countdown } from "./ui";
import { Studio } from "./studio";
let timer: any;
export function notify(msg: string) {
  clearTimeout(timer);
  useStore.setState({ msg });
  timer = setTimeout(() => useStore.setState({ msg: "" }), 3400);
}
export function go(path: string) {
  useStore.setState({ modal: "" });
  location.hash = path;
  window.scrollTo(0, 0);
}
export function openDialog(modal: string, extra = {}) {
  useStore.setState({ modal, ...extra });
}
export function need(fn) {
  return useStore.getState().data.u ? fn() : openDialog("ورود به دست‌آورد");
}
let running = false;
export async function act(op = "", payload: any = {}) {
  if (op && running) return;
  let store = useStore.getState();
  if (op && op !== "otp" && !store.data?.u) {
    openDialog("ورود به دست‌آورد");
    return;
  }
  if (op) {
    running = true;
    store.set({ busy: true });
  }
  try {
    if (["message", "ticket", "request"].includes(op)) {
      const key = op + ":" + store.data.u + ":" + payload.id + ":" + payload.to;
      const pending = JSON.parse(sessionStorage.getItem(key) || "null");
      const nonce =
        pending?.body === payload.body ? pending.nonce : crypto.randomUUID();
      sessionStorage.setItem(
        key,
        JSON.stringify({ nonce, body: payload.body }),
      );
      payload = { ...payload, nonce };
    }
    let r = await fetch(
      "/api/market",
      op
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...payload, op }),
          }
        : { cache: "no-store" },
    );
    let d = await r.json();
    if (!r.ok) {
      notify(d.error);
      if (r.status === 409) await act();
      return;
    }
    if (["message", "ticket", "request"].includes(op))
      sessionStorage.removeItem(
        op + ":" + store.data.u + ":" + payload.id + ":" + payload.to,
      );
    if (op !== "otp") store.set({ data: d });
    return d;
  } catch {
    notify("اتصال برقرار نشد. دوباره تلاش کن.");
  } finally {
    if (op) {
      running = false;
      store.set({ busy: false });
    }
  }
}
export function shopOf(s, id) {
  return s.shops.find((x) => x.id === id) || { name: "غرفه", city: "" };
}
function Login() {
  let [phone, p] = useState(""),
    [issue, issueSet] = useState(""),
    [code, c] = useState(""),
    [sent, t] = useState(""),
    [left, l] = useState(0),
    [busy, b] = useState(false);
  useEffect(() => {
    if (left) {
      let i = setTimeout(() => l(left - 1), 1000);
      return () => clearTimeout(i);
    }
  }, [left]);
  async function login(role = "") {
    b(true);
    try {
      let r = await signIn("credentials", {
        redirect: false,
        phone: digits(phone),
        code: digits(code),
        role,
      });
      if (r?.error) notify("کد اشتباه یا منقضی است.");
      else {
        await act();
        openDialog("");
        notify("خوش آمدی");
      }
    } finally {
      b(false);
    }
  }
  async function send() {
    if (!/^09[0-9]{9}$/.test(digits(phone))) {
      issueSet("شماره باید ۱۱ رقم باشد و با ۰۹ شروع شود.");
      return;
    }
    let r = await act("otp", { phone: digits(phone) });
    if (r) {
      t(r.code);
      l(60);
    }
  }
  return (
    <div className="stack">
      <p>برای ادامه شماره موبایلت را وارد کن.</p>
      <Field
        label="شماره موبایل"
        autoComplete="tel"
        error={issue}
        dir="ltr"
        inputMode="tel"
        value={phone}
        placeholder="۰۹۱۲۱۲۳۴۵۶۷"
        onChange={(e) => {
          p(e.target.value);
          issueSet("");
          c("");
          t("");
        }}
      />
      {sent && (
        <>
          <b>کد نمایشی {fa(sent)}</b>
          <Field
            label="کد تأیید"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => c(e.target.value)}
          />
          <B v="link" disabled={left > 0} onClick={send}>
            ارسال مجدد {left ? fa(left) : ""}
          </B>
        </>
      )}
      <B busy={busy} onClick={() => (sent ? login() : send())}>
        {sent ? "تأیید و ورود" : "دریافت کد آزمایشی"}
      </B>
      <hr />
      <b>ورود سریع برای ارائه</b>
      <div className="grid2">
        {roles.map((x, i) => (
          <B
            disabled={busy}
            v="secondary"
            key={x}
            onClick={() => login(["buyer", "seller", "creator", "admin"][i])}
          >
            {x}
          </B>
        ))}
      </div>
    </div>
  );
}
function correction(input: string, items: any[]) {
  const word = norm(input)
    .trim()
    .replace(/(.)\1{2,}/g, "$1");
  if (word.length < 3 || word.length > 22) return "";
  const tokens = Array.from(
    new Set<string>(
      items.filter((x) => x.visible).flatMap((x) => norm(x.title).split(" ")),
    ),
  );
  const close = (candidate: string) => {
    if (Math.abs(candidate.length - word.length) > 1) return false;
    let i = 0,
      j = 0,
      errors = 0;
    while (i < word.length && j < candidate.length) {
      if (word[i] === candidate[j]) {
        i++;
        j++;
        continue;
      }
      if (++errors > 1) return false;
      if (word.length >= candidate.length) i++;
      if (word.length <= candidate.length) j++;
    }
    return errors + word.length - i + candidate.length - j <= 1;
  };
  return (
    tokens.find((x) => x === word) ||
    tokens.find((x) => x.length >= 3 && close(x)) ||
    ""
  );
}
function SearchBox() {
  let [q, setQ] = useState(""),
    [show, t] = useState(false),
    [hist, h] = useState<string[]>([]);
  let { data: s } = useStore(),
    ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    h(JSON.parse(localStorage.getItem("recent" + s.u) || "[]"));
    function outside(e) {
      if (!ref.current?.contains(e.target)) t(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [s.u]);
  function save(a) {
    h(a);
    localStorage.setItem("recent" + s.u, JSON.stringify(a));
  }
  function jump(path) {
    t(false);
    go(path);
  }
  function submit(x) {
    if (x) save([x, ...hist.filter((y) => y !== x)].slice(0, 4));
    jump("list/" + encodeURIComponent(x));
  }
  let found = s.items
      .filter((p) => p.visible && norm(p.title).includes(norm(q)))
      .slice(0, 3),
    shops = s.shops.filter((p) => norm(p.name).includes(norm(q))).slice(0, 2);
  return (
    <div ref={ref} className={"search " + (show ? "on" : "")}>
      <div className="searchbox row">
        <button aria-label="جست‌وجو" onClick={() => submit(q)}>
          <Search />
        </button>
        <input
          value={q}
          aria-label="جست‌وجوی بازار"
          placeholder="جست‌وجوی محصول، هنرمند یا غرفه"
          onFocus={() => t(true)}
          onChange={(e) => {
            setQ(e.target.value);
            t(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") t(false);
            if (e.key === "Enter") submit(q);
          }}
        />
        {(q || show) && (
          <button
            aria-label="بستن"
            onClick={() => {
              setQ("");
              t(false);
            }}
          >
            <X />
          </button>
        )}
        <button
          aria-label="فیلتر"
          onClick={() => {
            submit(q);
            openDialog("فیلترها");
          }}
        >
          <SlidersHorizontal />
        </button>
      </div>
      {show && (
        <div className="dropdown stack">
          {!q ? (
            <>
              {hist.length > 0 && (
                <div className="row between">
                  <b>جست‌وجوهای اخیر</b>
                  <button onClick={() => save([])}>پاک کردن همه</button>
                </div>
              )}
              {hist.map((x) => (
                <div className="row between" key={x}>
                  <button onClick={() => submit(x)}>{x}</button>
                  <button
                    aria-label={"حذف جست‌وجوی " + x}
                    onClick={() => save(hist.filter((y) => y !== x))}
                  >
                    <X />
                  </button>
                </div>
              ))}
              <b>پرطرفدارها</b>
              <div className="row wrap">
                {["سفال", "عسل", "کیف", "گلیم", "شال"].map((x) => (
                  <button key={x} className="chip" onClick={() => submit(x)}>
                    {x}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              {found.map((p) => (
                <button
                  className="row"
                  key={p.id}
                  onClick={() => jump("item/" + p.id)}
                >
                  <Photo p={p} />
                  {p.title}
                  <Price p={p} />
                </button>
              ))}
              {shops.map((x) => (
                <button key={x.id} onClick={() => jump("shop/" + x.id)}>
                  غرفهٔ {x.name}
                </button>
              ))}
              {!found.length && !shops.length && (
                <>
                  <span>نتیجه‌ای پیدا نشد.</span>
                  {correction(q, s.items) && (
                    <button onClick={() => submit(correction(q, s.items))}>
                      منظورت «{correction(q, s.items)}» بود؟
                    </button>
                  )}
                  <B onClick={() => jump("request")}>درخواست ساخت ثبت کن</B>
                </>
              )}
              <B v="link" onClick={() => submit(q)}>
                مشاهدهٔ همهٔ نتایج
              </B>
            </>
          )}
          <div className="row wrap">
            {s.tree
              .map((row) => row[0])
              .map(
                (x, i) =>
                  (!q ? i < 4 : norm(x).includes(norm(q))) && (
                    <button
                      key={x}
                      className="chip"
                      onClick={() => jump("cat/" + i)}
                    >
                      {x}
                    </button>
                  ),
              )}
          </div>
        </div>
      )}
    </div>
  );
}
const media = [4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
export function Categories() {
  const s = useStore((x) => x.data);
  let [i, a] = useState(0);
  return (
    <div className="mega">
      <div>
        {s.tree
          .map((row) => row[0])
          .map((x, j) => (
            <button
              key={x}
              onMouseEnter={() => a(j)}
              onFocus={() => a(j)}
              onClick={() => a(j)}
              className={j === i ? "selected" : ""}
            >
              {x}
              <ChevronLeft />
            </button>
          ))}
      </div>
      <div>
        <h3>{s.tree[i][0]}</h3>
        <div className="row wrap">
          {s.tree[i][1].split("، ").map((x) => (
            <button
              className="chip"
              key={x}
              onClick={() => go("list/" + encodeURIComponent(x))}
            >
              {x}
            </button>
          ))}
        </div>
        <B onClick={() => go("cat/" + i)}>همهٔ محصولات این دسته</B>
      </div>
      <div
        className="art"
        style={{
          backgroundPosition:
            ((i % 4) * 100) / 3 + "% " + Math.floor(i / 4) * 50 + "%",
        }}
      />
    </div>
  );
}
function Header({ route }) {
  let { data: s, city } = useStore(),
    total = Object.values(s.me.cart).reduce((a: number, b: any) => a + b, 0),
    [mini, set] = useState(false),
    [promo, pr] = useState(true);
  useEffect(() => {
    let anchor = window.scrollY,
      compact = false;
    function scroll() {
      const y = Math.max(
        0,
        Math.min(
          window.scrollY,
          document.documentElement.scrollHeight - innerHeight,
        ),
      );
      anchor = compact ? Math.max(anchor, y) : Math.min(anchor, y);
      const next = compact
        ? y > 120 && anchor - y < 24
        : y > 190 && y - anchor >= 16;
      if (next !== compact) {
        compact = next;
        anchor = y;
        set(next);
      }
    }
    addEventListener("scroll", scroll, { passive: true });
    pr(!sessionStorage.hide);
    return () => removeEventListener("scroll", scroll);
  }, []);
  return (
    <>
      {s.active && promo && (
        <div className="announcement">
          جشنوارهٔ دست‌سازه‌ها <span>✦</span> تا ۲۰٪ تخفیف روی منتخب بازار{" "}
          <a href="#deals">دیدن پیشنهادها ←</a>
          <button
            aria-label="بستن اطلاعیه"
            onClick={() => {
              sessionStorage.hide = "1";
              pr(false);
            }}
          >
            <X />
          </button>
        </div>
      )}
      <header className={mini ? "mini" : ""}>
        <div className="shell top">
          <Logo />
          <SearchBox />
          <button className="row city" onClick={() => openDialog("انتخاب شهر")}>
            <MapPin />
            {city || "انتخاب شهر"}
            <ChevronDown size={14} />
          </button>
          <a
            className="desk bag"
            href="#chat"
            title="گفت‌وگوها"
            aria-label="گفت‌وگوها"
          >
            <MessageCircle />
            {s.messages.some((m) => m.sender !== s.u && !m.seen) && (
              <i>
                {fa(
                  s.messages.filter((m) => m.sender !== s.u && !m.seen).length,
                )}
              </i>
            )}
          </a>
          <button
            className="row bag"
            aria-label={s.u ? "حساب من" : "ورود"}
            onClick={() => need(() => go("account"))}
          >
            <UserRound />
            {s.me.notes.length > (s.me.readCount || 0) && (
              <i>{fa(s.me.notes.length - (s.me.readCount || 0))}</i>
            )}
            <span className="desk">{s.u ? "حساب من" : "ورود"}</span>
          </button>
          <a
            className="bag"
            href="#cart"
            aria-label={"سبد خرید · " + fa(total) + " کالا"}
          >
            <ShoppingBag />
            {!!total && <i>{fa(total)}</i>}
          </a>
          <B
            className="desk"
            onClick={() => need(() => go(s.mine ? "publish" : "newshop"))}
          >
            <Plus />
            ثبت آگهی
          </B>
        </div>
        <nav inert={mini} aria-label="دسترسی سریع بازار" className="shell row">
          <button className="row" onClick={() => openDialog("دسته‌بندی‌ها")}>
            <Menu />
            دسته‌بندی‌ها
          </button>
          <a href="#deals" className="row">
            <BadgePercent />
            تخفیف‌ها
          </a>
          <a href="#cities">بازارچه شهرها</a>
          <a href="#shops">غرفه‌ها</a>
          <a href="#videos">ویدیوها</a>
          <a href="#request">سفارش اختصاصی</a>
          <button className="row" onClick={() => openDialog("بیشتر")}>
            بیشتر <ChevronDown size={14} />
          </button>
          <a className="row push" href="#gift">
            <Gift />
            هدیه پیدا کن
          </a>
        </nav>
      </header>
      {route !== "item" && (
        <div className="bottom">
          {[
            ["خانه", Home, "home"],
            ["دسته‌ها", LayoutGrid, "categories"],
            ["ثبت آگهی", Plus, s.mine ? "publish" : "newshop"],
            ["گفت‌وگو", MessageCircle, "chat"],
            ["حساب من", UserRound, "account"],
          ].map(([x, I, y]: any) => (
            <button
              key={x}
              onClick={() =>
                y === "categories" ? openDialog("دسته‌بندی‌ها") : go(y)
              }
            >
              <I />
              {x}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
export function HeartButton({ p }) {
  let { data: s } = useStore(),
    on = s.me.saved.includes(p.id);
  return (
    <button
      className="heart"
      aria-label="ذخیره محصول"
      aria-pressed={on}
      onClick={() => act("saved", { id: p.id })}
    >
      <Heart fill={on ? "#00665f" : "none"} />
    </button>
  );
}
export function Cards({ list }) {
  return (
    <div className="cards">
      {list.map((p) => (
        <Card key={p.id} p={p} />
      ))}
    </div>
  );
}
export function Card({ p }) {
  let s = useStore((x) => x.data),
    shop = shopOf(s, p.shop);
  return (
    <motion.article
      layout
      transition={{ layout: { duration: 0.3 } }}
      viewport={{ once: true, amount: 0.2 }}
      onViewportEnter={(entry) => entry?.target.classList.add("entered")}
      className={"card " + (p.off ? "shine" : "")}
    >
      <div className="cardpic">
        <a href={"#item/" + p.id}>
          <Photo p={p} />
          {p.pics?.length > 1 && <Photo p={p} idx={1} className="second" />}
        </a>
        <HeartButton p={p} />
        {s.clips.some(
          (x) => x.id === (p.primary ?? (p.id <= 4 ? p.id : 0)) && !x.story,
        ) && (
          <a
            className="vid"
            href={
              "#videos/" +
              s.clips.find(
                (x) =>
                  x.id === (p.primary ?? (p.id <= 4 ? p.id : 0)) && !x.story,
              ).id
            }
          >
            <Play />
          </a>
        )}
        {(!p.available || p.off > 0 || p.digital) && (
          <b className="tag">
            {!p.available ? "ناموجود" : p.off ? fa(p.off) + "٪" : "دیجیتال"}
          </b>
        )}
        <button
          className="quick"
          onClick={() => openDialog("مشاهدهٔ سریع", { pick: p.id })}
        >
          مشاهدهٔ سریع
        </button>
      </div>
      {s.me.saved.includes(p.id) && (
        <button
          className="chip"
          onClick={async () => {
            let body = await ask("نام مجموعهٔ خصوصی", s.me.folders?.[p.id]);
            if (body) act("collection", { body, id: p.id });
          }}
        >
          {s.me.folders?.[p.id] || "+ انتخاب مجموعه"}
        </button>
      )}
      <a className="info" href={"#item/" + p.id}>
        <h3>{p.title}</h3>
        {p.kind === "ساخت پس از سفارش" && (
          <small>ساخت در {fa(p.days)} روز</small>
        )}
        <div className="row between">
          <small>
            {shop.city} · {shop.name}
          </small>
          <small className="row">
            <Star size={14} fill="#e7a458" color="#e7a458" />
            {p.rate
              ? fa(p.rate.toFixed(1)) +
                " (" +
                fa(s.reviews.filter((r) => r.item === p.id).length) +
                ")"
              : "جدید"}
          </small>
        </div>
        <Price p={p} />
      </a>
    </motion.article>
  );
}
export function Section({ title, to = "", children, sub = "" }: any) {
  return (
    <section>
      <div className="row between head">
        <h2>{title}</h2>
        {sub && <small>{sub}</small>}
        {to && (
          <a href={"#" + to} className="row push">
            مشاهده همه <ArrowLeft size={17} />
          </a>
        )}
      </div>
      {children}
    </section>
  );
}
function Hero() {
  const banner = useStore((x) => x.data.banner);
  let [ref, api] = useEmblaCarousel({ direction: "rtl", loop: true }),
    [idx, i] = useState(0);
  useEffect(() => {
    api?.on("select", () => i(api.selectedScrollSnap()));
  }, [api]);
  return (
    <div className="hero" ref={ref}>
      <div className="slides">
        {[
          [
            banner?.caption || "بازار دست‌سازه‌ها و خوراکی‌های محلی",
            banner?.first || "از دستِ سازنده،",
            banner?.second || "به خانه‌ی تو.",
            banner?.cta || "کشف محصولات",
            banner?.target || "list",
          ],
          [
            "پیشنهادهای ویژهٔ این هفته",
            "فرصت‌های",
            "دست‌آورد",
            "دیدن تخفیف‌ها",
            "deals",
          ],
          [
            "سفر به بازارهای ایران",
            "هر شهر،",
            "یک داستان.",
            "کشف شهرها",
            "cities",
          ],
        ].map(([cap, x, y, b, path], k) => (
          <div className="slide" key={x}>
            <div
              className="heroimg"
              style={{
                backgroundImage:
                  "url(/media/" + [banner?.image ?? 4, 1, 2][k] + ".webp)",
              }}
            />
            <div className="intro">
              <span className="row">
                <i />
                {cap}
              </span>
              <h1>
                {x}
                <br />
                {y}
              </h1>
              <div className="row">
                <B size="l" v="accent" onClick={() => go(path)}>
                  {b}
                  <ArrowLeft />
                </B>
                <a className="row" href="#newshop">
                  غرفه‌دار شو
                  <ChevronLeft size={17} />
                </a>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="heroctrl row">
        <button aria-label="قبلی" onClick={() => api?.scrollPrev()}>
          <ChevronRight />
        </button>
        <button aria-label="بعدی" onClick={() => api?.scrollNext()}>
          <ChevronLeft />
        </button>
      </div>
      <div className="dots row">
        {[0, 1, 2].map((n) => (
          <button
            key={n}
            className={n === idx ? "current" : ""}
            aria-label={"اسلاید " + n}
            onClick={() => api?.scrollTo(n)}
          />
        ))}
      </div>
    </div>
  );
}
function Front({ items }) {
  let s = useStore((x) => x.data),
    sale = items.filter((p) => p.off && p.available),
    top = [...items].sort((a, b) => b.weekly - a.weekly || b.sales - a.sales),
    stories = s.clips.filter((x) => x.story);
  return (
    <>
      {!!stories.length && (
        <div className="scroll stories">
          {stories.map((c) => (
            <a href={"#videos/" + c.id} key={c.id}>
              <video muted src={c.url} />
              {c.creator}
            </a>
          ))}
        </div>
      )}
      <Hero />
      <Section title="دسته‌ها را بگرد" to="categories">
        <div className="cats">
          {s.tree
            .map((row) => row[0])
            .map((x, i) => (
              <a href={"#cat/" + i} key={x}>
                <div
                  className="art"
                  style={{
                    backgroundPosition:
                      ((i % 4) * 100) / 3 + "% " + Math.floor(i / 4) * 50 + "%",
                  }}
                />
                <b>{x}</b>
              </a>
            ))}
        </div>
      </Section>
      <div className="scroll shortcuts">
        {[
          ["تخفیف‌ها", BadgePercent, "deals"],
          ["دست‌آورد پرو", Sparkles, "pro"],
          ["سفارش ساخت", Scissors, "request"],
          ["هدیه پیدا کن", Gift, "gift"],
          ["بازارچه شهرها", Compass, "cities"],
          ["تک‌نسخه‌ها", Flower2, "unique"],
          ["همه", LayoutGrid, "categories"],
        ].map(([x, I, y]: any) => (
          <a className="row" key={x} href={"#" + y}>
            <I />
            {x}
          </a>
        ))}
      </div>
      {s.sequence.map((n) => (
        <div key={n} style={{ display: "contents" }}>
          {
            {
              0: !s.hidden.includes(0) && !!sale.length && (
                <div className="deal">
                  <Section
                    title="فرصت‌های دست‌آورد"
                    sub={<Countdown end={s.expires} />}
                    to="deals"
                  >
                    <Cards list={sale.slice(0, 8)} />
                  </Section>
                </div>
              ),
              1: !s.hidden.includes(1) && top.some((x) => x.available) && (
                <Section title="پرطرفدارهای هفته" to="popular">
                  <Cards list={top.filter((x) => x.available).slice(0, 8)} />
                </Section>
              ),
              2: !s.hidden.includes(2) && s.clips.some((x) => !x.story) && (
                <Section title="از کارگاه تا خانه" to="videos">
                  <div className="scroll reels">
                    {s.clips
                      .filter((c) => !c.story)
                      .slice(0, 8)
                      .map((c) => (
                        <a key={c.id} href={"#videos/" + c.id}>
                          <video
                            muted
                            preload="metadata"
                            poster={
                              c.id < 6
                                ? "/media/" + (c.id - 1) + ".webp"
                                : undefined
                            }
                            src={c.url}
                          />
                          <Play />
                          {c.title}
                        </a>
                      ))}
                  </div>
                </Section>
              ),
              5: !s.hidden.includes(5) && (
                <a className="banner row between" href="#gift">
                  <Gift size={42} />
                  <h2>برای عزیزانت هدیه‌ای از جنس هنر پیدا کن</h2>
                  <ArrowLeft />
                </a>
              ),
              3: !s.hidden.includes(3) && items.length > 0 && (
                <Section title="تازه‌های بازار" to="list">
                  <Cards list={items.slice(0, 8)} />
                </Section>
              ),
              4: !s.hidden.includes(4) && s.shops.length > 0 && (
                <Section title="آدم‌های پشت دست‌سازه‌ها" to="shops">
                  <Shops count={4} />
                </Section>
              ),
            }[n]
          }
        </div>
      ))}
      <Section title="از گوشه‌وکنار ایران" to="cities">
        <div className="scroll shortcuts">
          {cities.map((c) => (
            <a key={c} href={"#town/" + c}>
              {c}
            </a>
          ))}
        </div>
      </Section>
      <a href="#newshop" className="banner row between">
        <Store />
        <h2>هنرت را به بازار بیاور</h2>غرفه‌دار شو ←
      </a>
      <div className="shortcuts row wrap">
        <HandHeart /> ارتباط مستقیم <Scissors /> سفارش اختصاصی <Star />{" "}
        تجربه‌های خرید <Truck /> پیگیری سفارش
      </div>
    </>
  );
}
function Shops({ count = 100 }) {
  let s = useStore((x) => x.data);
  return (
    <div className="cards">
      {s.shops
        .filter((x) => x.status === "live")
        .slice(0, count)
        .map((x) => (
          <a className="card info stack" key={x.id} href={"#shop/" + x.id}>
            <div className="row">
              {s.items
                .filter((p) => p.shop === x.id)
                .slice(0, 3)
                .map((p) => (
                  <Photo key={p.id} p={p} />
                ))}
            </div>
            <b>{x.name}</b>
            <small>{x.city} · مشاهده غرفه ←</small>
          </a>
        ))}
    </div>
  );
}
export async function addCart(p, delta = 1) {
  let r = await act("cart", { id: p.id, delta, index: p.index });
  if (r && delta > 0) {
    const from = document.querySelector<HTMLElement>(
        ".sheet .gallery .photo,main .gallery .photo",
      ),
      to = document.querySelector('a[href="#cart"]');
    if (from && to && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const a = from.getBoundingClientRect(),
        b = to.getBoundingClientRect(),
        el = from.cloneNode() as HTMLElement;
      Object.assign(el.style, {
        position: "fixed",
        width: "64px",
        height: "64px",
        zIndex: "120",
        pointerEvents: "none",
        left: a.left + a.width / 2 + "px",
        top:
          Math.max(100, Math.min(innerHeight - 100, a.top + a.height / 2)) +
          "px",
      });
      document.body.appendChild(el);
      const br = el.getBoundingClientRect();
      el.animate(
        [
          { opacity: 1, transform: "scale(1)" },
          {
            opacity: 0.3,
            transform:
              "translate(" +
              (b.left - br.left - 20) +
              "px," +
              (b.top - br.top - 20) +
              "px) scale(.25)",
          },
        ],
        { duration: 480, easing: "ease-in" },
      ).onfinish = () => {
        el.remove();
        to.animate(
          [{ transform: "scale(1.25)" }, { transform: "scale(1)" }],
          200,
        );
      };
    }
    notify("به سبد خرید اضافه شد.");
    openDialog("");
  }
}
function Product({ p, quick = false }) {
  let { data: s } = useStore(),
    [idx, setIdx] = useState(0);
  let clip = s.clips.find(
      (x) => x.id === (p.primary ?? (p.id <= 4 ? p.id : 0)) && !x.story,
    ),
    shop = shopOf(s, p.shop),
    reviews = s.reviews.filter((r) => r.item === p.id);
  const [variant, setVariant] = useState(
    Math.max(0, p.models?.findIndex((m) => m.available > 0) ?? 0),
  );
  const chosen = p.models?.[variant];
  let buy = (
    <div className="row buy">
      <Price p={p} />
      <B
        size="l"
        onClick={() =>
          p.available
            ? addCart({ ...p, index: chosen ? variant : undefined })
            : go("request/" + p.id)
        }
      >
        {p.available ? (
          <>
            <ShoppingBag />
            {p.digital ? "خرید و دانلود" : "افزودن به سبد خرید"}
          </>
        ) : (
          "درخواست ساخت مشابه"
        )}
      </B>
    </div>
  );
  return (
    <>
      <div className={"product " + (quick ? "compact" : "")}>
        <div>
          <div className="gallery">
            {clip && idx === 0 ? (
              <video
                controls
                playsInline
                src={clip.url}
                poster={
                  clip.id < 6 ? "/media/" + (clip.id - 1) + ".webp" : undefined
                }
              />
            ) : (
              <Photo p={p} idx={idx - (clip ? 1 : 0)} />
            )}
            <HeartButton p={p} />
            <button
              className="zoom"
              aria-label="بزرگ‌نمایی"
              onClick={() => openDialog("تصویر محصول", { pick: p.id })}
            >
              <Maximize />
            </button>
          </div>
          <div className="row thumbs">
            {clip && (
              <button onClick={() => setIdx(0)}>
                <Play />
              </button>
            )}
            {(p.pics?.length ? p.pics : [0]).map((_, i) => (
              <button key={i} onClick={() => setIdx(i + (clip ? 1 : 0))}>
                <Photo p={p} idx={i} />
              </button>
            ))}
          </div>
          {!quick && (
            <>
              <Section title="مشخصات محصول">
                {Object.entries(p.attributes || {}).map(([k, v]) => (
                  <p key={k}>
                    {k} · {String(v)}
                  </p>
                ))}
                <p>{p.desc}</p>
                <p>{p.details}</p>
                <p>
                  {s.tree[p.cat][0]} · {shop.city} · {p.kind || "تولید محلی"}
                </p>
              </Section>
              <Section title="تجربهٔ خریداران">
                {reviews.length
                  ? reviews.map((r, i) => (
                      <div className="box" key={i}>
                        <b>
                          {r.user} · {fa(r.score)} ★
                        </b>
                        <p>{r.body}</p>
                        {r.photo && (
                          <a href={r.photo} target="_blank" rel="noreferrer">
                            عکس خریدار
                          </a>
                        )}
                        {r.reply && (
                          <p className="box">پاسخ غرفه · {r.reply}</p>
                        )}
                        <div className="row wrap">
                          <B
                            size="s"
                            v={r.voted ? "secondary" : "ghost"}
                            onClick={() =>
                              act("vote", { id: p.id, key: r.key || "seed" })
                            }
                          >
                            مفید بود · {fa(r.helpful)}
                          </B>
                          {r.own && (
                            <B
                              v="link"
                              onClick={async () => {
                                let body = await ask("ویرایش تجربه", r.body);
                                if (body)
                                  act("editReview", {
                                    id: p.id,
                                    key: r.key,
                                    body,
                                  });
                              }}
                            >
                              ویرایش
                            </B>
                          )}
                          {s.mine?.id === p.shop && (
                            <B
                              v="link"
                              onClick={async () => {
                                let body = await ask(
                                  "پاسخ غرفه",
                                  r.reply || "",
                                );
                                if (body)
                                  act("replyReview", {
                                    id: p.id,
                                    key: r.key || "seed",
                                    body,
                                  });
                              }}
                            >
                              پاسخ
                            </B>
                          )}
                          <B
                            v="ghost"
                            size="s"
                            onClick={async () => {
                              let body = await ask("دلیل گزارش نظر");
                              if (body)
                                act("ticket", {
                                  body:
                                    "نظر محصول " +
                                    p.id +
                                    " · " +
                                    r.body +
                                    " · " +
                                    body,
                                });
                            }}
                          >
                            گزارش
                          </B>
                        </div>
                      </div>
                    ))
                  : "هنوز تجربه‌ای ثبت نشده است."}
              </Section>
            </>
          )}
        </div>
        <div className="box stack stickybox">
          <small className="row between">
            {s.tree[p.cat][0]}{" "}
            <button
              aria-label="اشتراک"
              onClick={() =>
                navigator.clipboard
                  .writeText(location.origin + "/#item/" + p.id)
                  .then(() => notify("پیوند کپی شد."))
              }
            >
              <Share2 />
            </button>
          </small>
          <h1>{p.title}</h1>
          <a href={"#shop/" + shop.id} className="row">
            <Store />
            {shop.name} · {shop.city}
            <ChevronLeft />
          </a>
          <small>
            ★ {p.rate ? fa(p.rate.toFixed(1)) : "جدید"} · {fa(reviews.length)}{" "}
            تجربه خرید
          </small>
          <p>{p.desc}</p>
          <b>
            {p.digital
              ? "تحویل دیجیتال پس از پرداخت"
              : "آماده‌سازی در " + fa(p.days) + " روز کاری"}
          </b>
          {!!p.models?.length && (
            <fieldset>
              <legend>رنگ و مدل</legend>
              <div className="row wrap">
                {p.models.map((v, i) => (
                  <button
                    type="button"
                    className="chip"
                    key={v.name}
                    disabled={!v.available}
                    aria-pressed={i === variant}
                    onClick={() => setVariant(i)}
                  >
                    {v.name} · {v.available ? fa(v.available) : "ناموجود"}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {buy}
          <B v="outline" onClick={() => go("chat/" + p.shop + "/" + p.id)}>
            <MessageCircle />
            گفت‌وگو با غرفه‌دار
          </B>
          {quick ? (
            <B v="link" onClick={() => go("item/" + p.id)}>
              دیدن جزئیات کامل
            </B>
          ) : (
            <>
              <B v="secondary" onClick={() => go("request/" + p.id)}>
                درخواست ساخت اختصاصی
              </B>
              {!p.digital && shopOf(s, p.shop).visit && (
                <B v="ghost" onClick={() => go("visit/" + p.id)}>
                  هماهنگی بازدید حضوری
                </B>
              )}
              <B v="ghost" onClick={() => act("watch", { id: p.id })}>
                {s.me.watch?.includes(p.id)
                  ? "لغو اعلان"
                  : "خبرم کن · موجودی و قیمت"}
              </B>
              <button
                onClick={() =>
                  need(async () => {
                    let body = await ask("دلیل گزارش");
                    if (body && (await act("report", { body, id: p.id })))
                      notify("گزارش ثبت شد");
                  })
                }
              >
                گزارش محصول
              </button>
            </>
          )}
        </div>
      </div>
      {!quick && (
        <Section title="محصولات مشابه">
          <Cards
            list={s.items
              .filter((x) => x.visible && x.cat === p.cat && x.id !== p.id)
              .slice(0, 4)}
          />
        </Section>
      )}
    </>
  );
}
function Browse({ route, id, items }) {
  let { data: s, modal } = useStore(),
    [sort, so] = useState(route === "popular" ? "پرفروش‌ترین" : "تازه‌ترین"),
    [max, m] = useState(""),
    [min, l] = useState(""),
    [city, c] = useState(""),
    [group, g] = useState(""),
    [feature, choose] = useState(""),
    [facets, applyFacets] = useState<Record<string, string>>({}),
    [fast, fastSet] = useState(false),
    [only, o] = useState(false),
    [n, more] = useState(12);
  let list = items.filter((p) => {
    let sh = shopOf(s, p.shop);
    return (
      Object.entries(facets).every(([k, v]) => !v || p.attributes?.[k] === v) &&
      (!fast || p.days <= 2) &&
      (!feature ||
        norm([p.title, p.art, p.details, p.desc].join(" ")).includes(
          norm(feature),
        )) &&
      (!only || p.available) &&
      (!group || p.cat === +group) &&
      (!city || sh.city === city) &&
      price(p) >= +digits(min) &&
      (!max || price(p) <= +digits(max)) &&
      (route === "cat"
        ? p.cat === +id
        : route === "town"
          ? sh.city === id
          : route === "unique"
            ? p.stock === 1 || p.kind === "تک‌نسخه"
            : route === "deals"
              ? p.off > 0
              : route === "saved"
                ? s.me.saved.includes(p.id)
                : norm(
                    [
                      p.title,
                      p.desc,
                      sh.name,
                      s.tree[p.cat][0],
                      p.art,
                      p.details,
                    ].join(" "),
                  ).includes(norm(id || "")))
    );
  });
  list.sort(
    (a, b) =>
      Number(!a.available) - Number(!b.available) ||
      {
        پرفروش‌ترین:
          route === "popular"
            ? b.weekly - a.weekly || b.sales - a.sales
            : b.sales - a.sales,
        ارزان‌ترین: price(a) - price(b),
        گران‌ترین: price(b) - price(a),
        "بیشترین تخفیف": b.off - a.off,
        "بالاترین امتیاز": b.rate - a.rate,
      }[sort] ||
      0,
  );
  let filters = (
    <div className="stack">
      <b>فیلترها</b>
      {(group !== "" || route === "cat") &&
        Array.from(
          new Set<string>(
            items
              .filter((x) => x.cat === +(group || id))
              .flatMap((x) => Object.keys(x.attributes || {})),
          ),
        ).map((k) => (
          <label key={k} className="field">
            {k}
            <select
              value={facets[k] || ""}
              onChange={(e) => applyFacets({ ...facets, [k]: e.target.value })}
            >
              <option value="">همه</option>
              {Array.from(
                new Set<string>(
                  items
                    .filter((x) => x.cat === +(group || id))
                    .map((x) => x.attributes?.[k])
                    .filter(Boolean),
                ),
              ).map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        ))}
      <select
        aria-label="دسته"
        value={group}
        onChange={(e) => {
          g(e.target.value);
          choose("");
          applyFacets({});
        }}
      >
        <option value="">همه دسته‌ها</option>
        {s.tree
          .map((row) => row[0])
          .map((x, i) => (
            <option value={i} key={x}>
              {x}
            </option>
          ))}
      </select>
      {(group !== "" || route === "cat") && (
        <select
          aria-label="هنر یا نوع محصول"
          value={feature}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">همه هنرها و محصولات</option>
          {s.tree[+(group || id)]?.[1].split("، ").map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      )}
      <label>
        <input
          type="checkbox"
          checked={fast}
          onChange={(e) => fastSet(e.target.checked)}
        />{" "}
        آماده‌سازی تا دو روز
      </label>
      <select
        aria-label="شهر غرفه"
        value={city}
        onChange={(e) => c(e.target.value)}
      >
        <option value="">همه شهرها</option>
        {cities.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <Field
        label="از (تومان)"
        value={min}
        onChange={(e) => l(e.target.value)}
      />
      <Field
        label="تا (تومان)"
        value={max}
        onChange={(e) => m(e.target.value)}
      />
      <input
        aria-label="حداکثر قیمت"
        type="range"
        min={0}
        max={5000000}
        value={+digits(max) || 5000000}
        onChange={(e) => m(e.target.value)}
      />
      <label>
        <input type="checkbox" checked={only} onChange={() => o(!only)} /> فقط
        کالاهای موجود
      </label>
      <B
        v="link"
        onClick={() => {
          c("");
          m("");
          l("");
          g("");
          choose("");
          applyFacets({});
          fastSet(false);
          o(false);
        }}
      >
        پاک کردن فیلترها
      </B>
    </div>
  );
  return (
    <>
      <div className="row between wrap">
        <h1>
          {route === "cat"
            ? s.tree[id]?.[0]
            : route === "saved"
              ? "علاقه‌مندی‌ها"
              : route === "deals"
                ? "تخفیف‌ها"
                : id || "همهٔ محصولات"}{" "}
          · {fa(list.length)}
        </h1>
        <button className="row mobile" onClick={() => openDialog("فیلترها")}>
          <Filter />
          فیلترها
        </button>
        <select value={sort} onChange={(e) => so(e.target.value)}>
          {[
            "تازه‌ترین",
            "پرفروش‌ترین",
            "ارزان‌ترین",
            "گران‌ترین",
            "بیشترین تخفیف",
            "بالاترین امتیاز",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {route === "town" && (
        <div className="scroll shortcuts">
          {s.shops
            .filter((sh) => sh.city === id && sh.status === "live")
            .map((sh) => (
              <a href={"#shop/" + sh.id} key={sh.id}>
                {sh.name} · مشاهده غرفه ←
              </a>
            ))}
          {Array.from(new Set<number>(list.map((p) => p.cat))).map((n) => (
            <button className="chip" key={"c" + n} onClick={() => g(String(n))}>
              {s.tree[n][0]}
            </button>
          ))}
        </div>
      )}
      <div className="row wrap">
        {[
          [
            group !== "" && s.tree[+group]?.[0],
            () => {
              g("");
              choose("");
              applyFacets({});
            },
          ],
          [feature, () => choose("")],
          [city, () => c("")],
          [min && "از " + min, () => l("")],
          [max && "تا " + max, () => m("")],
          [fast && "تا دو روز", () => fastSet(false)],
          [only && "فقط موجود", () => o(false)],
        ].map(([label, remove]: any, i) =>
          label ? (
            <button
              className="row chip"
              key={i}
              onClick={remove}
              aria-label={"حذف " + label}
            >
              {label}
              <X size={14} />
            </button>
          ) : null,
        )}
      </div>
      <div className="browse">
        <aside className="box desk">{filters}</aside>
        <div>
          {max && +digits(min) > +digits(max) ? (
            "حداقل قیمت از حداکثر بیشتر است."
          ) : list.length ? (
            <Cards list={list.slice(0, n)} />
          ) : (
            <div className="box">
              نتیجه‌ای پیدا نشد.{" "}
              {route === "list" && id && correction(id, items) && (
                <a className="chip" href={"#list/" + correction(id, items)}>
                  جست‌وجوی «{correction(id, items)}»
                </a>
              )}{" "}
              <a href="#request">درخواست ساخت ثبت کن ←</a>
            </div>
          )}
          {list.length > n && (
            <B onClick={() => more(n + 12)}>نمایش محصولات بیشتر</B>
          )}
        </div>
      </div>
      {modal === "فیلترها" && (
        <Sheet title="جست‌وجوی دقیق">
          {filters}
          <B onClick={() => openDialog("")}>نمایش نتایج</B>
        </Sheet>
      )}
    </>
  );
}
import { quote } from "./commerce";
function Checkout({ route }) {
  let { data: s, busy } = useStore(),
    [method, m] = useState("پستی"),
    [address, a] = useState(s.me.addresses[0] || ""),
    [hold, h] = useState<any>(() =>
      JSON.parse(sessionStorage.getItem("hold" + s.u) || "null"),
    );
  let lines = Object.keys(s.me.cart).flatMap((key) => {
      const [id, m] = key.split(":");
      const p = s.items.find((x) => x.id === +id);
      return p
        ? [
            {
              ...p,
              key,
              index: m == null ? undefined : +m,
              model: p.models?.[+m]?.name,
            },
          ]
        : [];
    }),
    [code, setCode] = useState(
      () => sessionStorage.getItem("coupon" + s.u) || "",
    ),
    { total, discount, fee, invalid, applied } = quote(
      lines.map((p) => ({ ...p, qty: s.me.cart[p.key] })),
      method,
      code,
      s.coupons,
      s.me.plan,
      s.first,
      Date.now(),
    );
  async function reserve() {
    let r = await act("reserve", {
      method,
      address,
      total,
      code,
      destination: useStore.getState().city,
    });
    if (r) {
      sessionStorage.setItem("hold" + s.u, JSON.stringify(r.hold));
      h(r.hold);
      go("payment");
    }
  }
  async function pay(ok) {
    let result = await act(ok ? "pay" : "cancelPay", { key: hold.key });
    if (!result && ok) {
      const current = await act();
      if (current?.orders.some((o) => o.user === s.u && o.key === hold.key))
        result = current;
    }
    if (result) {
      sessionStorage.removeItem("hold" + s.u);
      if (ok) {
        sessionStorage.removeItem("coupon" + s.u);
        sessionStorage.setItem("receipt" + s.u, hold.key);
      }
      go(ok ? "success" : "failed");
    }
  }
  if (route === "success" && !sessionStorage.getItem("receipt" + s.u))
    return <a href="#orders">سفارش‌های من</a>;
  if (route === "success" || route === "failed")
    return (
      <section className="box stack center">
        <h1>
          {route === "success" ? "پرداخت آزمایشی موفق بود" : "پرداخت انجام نشد"}
        </h1>
        <p>هیچ مبلغ واقعی منتقل نشده است.</p>
        <B onClick={() => go(route === "success" ? "orders" : "cart")}>
          {route === "success" ? "پیگیری سفارش" : "تلاش دوباره"}
        </B>
      </section>
    );
  if (!lines.length) return <Empty title="سبد خریدت خالی است." />;
  return (
    <>
      <h1>سبد خرید</h1>
      <div className="steps row">
        {["سبد خرید", "نشانی و ارسال", "بازبینی و پرداخت", "نتیجه"].map(
          (x, i) => (
            <b
              key={x}
              className={
                ["cart", "address", "payment"][i] === route ? "selected" : ""
              }
            >
              {fa(i + 1)}. {x}
            </b>
          ),
        )}
      </div>
      <div className="product">
        <div className="stack">
          {route === "address" && (
            <div className="box stack">
              <h2>روش دریافت</h2>
              {lines.every((x) => x.digital) ? (
                <p>فایل‌ها پس از پرداخت در بخش دانلودها در دسترس هستند.</p>
              ) : (
                <B v="outline" onClick={() => openDialog("انتخاب شهر")}>
                  {useStore.getState().city || "انتخاب مقصد"}
                </B>
              )}
              {!lines.every((x) => x.digital) &&
                ["پستی", "حضوری"].map((x) => (
                  <label key={x}>
                    <input
                      type="radio"
                      checked={method === x}
                      onChange={() => m(x)}
                    />{" "}
                    {x}
                  </label>
                ))}
              {fee > 0 && (
                <>
                  <Field
                    label={
                      "نشانی و کد پستی" +
                      (useStore.getState().city
                        ? " · مقصد " + useStore.getState().city
                        : "")
                    }
                    value={address}
                    onChange={(e) => a(e.target.value)}
                  />
                  {s.me.addresses.map((x) => (
                    <button key={x} onClick={() => a(x)}>
                      {x}
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
          {[...new Set<number>(lines.map((x) => x.shop))].map((sid) => (
            <div key={sid} className="box stack">
              <b>{shopOf(s, sid).name}</b>
              <small>
                {shopOf(s, sid).city} · {shopOf(s, sid).delivery || "همه شهرها"}
                {shopOf(s, sid).pickup === false ? " · بدون دریافت حضوری" : ""}
              </small>
              {lines
                .filter((x) => x.shop === sid)
                .map((p) => (
                  <div className="row wrap" key={p.key}>
                    <Photo p={p} />
                    <a href={"#item/" + p.id}>
                      {p.title} {p.model}
                    </a>
                    <Price p={p} />
                    <div className="row">
                      {route === "cart" && (
                        <button aria-label="افزایش" onClick={() => addCart(p)}>
                          <Plus />
                        </button>
                      )}
                      {fa(s.me.cart[p.key])}
                      {route === "cart" && (
                        <button
                          aria-label="کاهش"
                          onClick={() => addCart(p, -1)}
                        >
                          <Minus />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          ))}
        </div>
        <div className="box stack stickybox">
          {route === "payment" && hold ? (
            <>
              <h2>درگاه آزمایشی</h2>
              <p>{hold.address}</p>
              <strong>{money(hold.total)} تومان</strong>
              <Countdown end={hold.until} />
              <B busy={busy} onClick={() => pay(true)}>
                پرداخت موفق آزمایشی
              </B>
              <B v="outline" onClick={() => pay(false)}>
                شبیه‌سازی پرداخت ناموفق
              </B>
            </>
          ) : (
            <>
              <h2>خلاصه سفارش</h2>
              <p>هزینه ارسال · {money(fee)} تومان</p>
              {route === "cart" && (
                <Field
                  label="کد تخفیف"
                  value={code}
                  onChange={(e) => {
                    let v = e.target.value.trim().toUpperCase();
                    setCode(v);
                    sessionStorage.setItem("coupon" + s.u, v);
                  }}
                />
              )}
              <p aria-live="polite">
                {invalid
                  ? "کد نامعتبر یا منقضی است"
                  : applied
                    ? "کد " + applied + " اعمال شد"
                    : code
                      ? "تخفیف خودکار بهتر یا برابر است"
                      : ""}
              </p>
              <p>مجموع تخفیف · {money(discount)} تومان</p>
              <strong>مبلغ نهایی · {money(total)} تومان</strong>
              <B
                busy={busy}
                disabled={
                  invalid || (route === "address" && !!fee && !address.trim())
                }
                onClick={() => (route === "cart" ? go("address") : reserve())}
              >
                {route === "cart" ? "ادامه خرید" : "بازبینی و پرداخت"}
              </B>
            </>
          )}
        </div>
      </div>
    </>
  );
}
export function Empty({ title = "هنوز چیزی اینجا نیست." }: any) {
  return (
    <div className="box center stack">
      <Package />
      <h2>{title}</h2>
      <B onClick={() => go("list")}>کشف محصولات</B>
    </div>
  );
}
function Outlet({ path }) {
  let [r, id = "", extra] = path.split("/"),
    { data: s } = useStore(),
    items = s.items.filter((x) => x.visible),
    p = items.find((x) => x.id === +id);
  if (r === "home") return <Front items={items} />;
  if (r === "categories") return <Categories />;
  if (r === "shops")
    return (
      <Section title="غرفه‌ها">
        <Shops />
      </Section>
    );
  if (r === "cities")
    return (
      <Section title="از گوشه‌وکنار ایران">
        <div className="cards">
          {cities.map((x, i) => (
            <a key={x} className="box stack" href={"#town/" + x}>
              <Photo n={media[i]} />
              <b>{x}</b>
            </a>
          ))}
        </div>
      </Section>
    );
  if (r === "item")
    return p ? <Product p={p} /> : <Empty title="این کالا در دسترس نیست." />;
  if (
    ["list", "town", "cat", "unique", "saved", "popular", "deals"].includes(r)
  )
    return <Browse key={r + id} route={r} id={id} items={items} />;
  if (["cart", "address", "payment", "success", "failed"].includes(r))
    return <Checkout route={r} />;
  return <Studio route={r} id={id} extra={extra} />;
}
export default function Page() {
  let { data: s, msg, modal, pick, set } = useStore(),
    [path, update] = useState("home"),
    r = path.split("/")[0];
  useEffect(() => {
    function route() {
      let x = location.hash.slice(1) || "home";
      try {
        x = decodeURIComponent(x);
      } catch {
        x = "home";
      }
      update(x);
      set({ modal: "", city: localStorage.city || "" });
      scrollTo(0, 0);
    }
    route();
    act();
    addEventListener("hashchange", route);
    return () => removeEventListener("hashchange", route);
  }, []);
  useEffect(() => {
    if (!["chat", "requests"].includes(r)) return;
    const timer = setInterval(() => {
      if (!document.hidden && !running) act();
    }, 5000);
    return () => clearInterval(timer);
  }, [r]);
  if (!s)
    return (
      <div className="center stack">
        <Logo />
        {msg ? (
          <B onClick={() => act()}>تلاش دوباره</B>
        ) : (
          <span>در حال دریافت بازار…</span>
        )}
      </div>
    );
  let p = s.items.find((x) => x.id === pick);
  const sectionName =
    (
      {
        item: "محصول",
        shop: "غرفه",
        list: "جست‌وجو",
        deals: "تخفیف‌ها",
        admin: "مدیریت",
        seller: "پیشخوان",
        creator: "تولید محتوا",
        orders: "سفارش‌ها",
        chat: "گفت‌وگو",
        cart: "سبد خرید",
        requests: "درخواست‌ها",
        cat: "دسته‌بندی",
        videos: "ویدیوها",
        gift: "هدیه‌یاب",
        cities: "شهرها",
        account: "حساب من",
        manage: "مدیریت آگهی‌ها",
        publish: "ثبت آگهی",
      } as Record<string, string>
    )[r] || "بازار دست‌آورد";
  return (
    <MotionConfig reducedMotion="user">
      <Header route={r} />
      <main className="shell">
        {r !== "home" && (
          <a className="row crumb" href="#home">
            خانه <ChevronLeft size={14} /> {sectionName}
          </a>
        )}
        {!s.u &&
        ![
          "home",
          "list",
          "shops",
          "cities",
          "categories",
          "cat",
          "town",
          "unique",
          "popular",
          "deals",
          "item",
          "shop",
          "videos",
          "author",
          "gift",
          "rules",
          "support",
          "pro",
        ].includes(r) ? (
          <div className="center stack">
            <h2>برای ادامه وارد حساب شو.</h2>
            <B onClick={() => openDialog("ورود به دست‌آورد")}>ورود به حساب</B>
          </div>
        ) : (
          <Outlet key={path} path={path} />
        )}
      </main>
      <footer>
        <div className="shell row between wrap">
          <Logo />
          {[
            ["راهنمای خرید", "support"],
            ["قوانین بازار", "rules"],
            ["ایجاد غرفه", "newshop"],
            ["پیگیری سفارش", "orders"],
            ["پشتیبانی", "support"],
            ["اشتراک ویژه", "pro"],
          ].map(([x, y]) => (
            <a key={x} href={"#" + y}>
              {x}
            </a>
          ))}
          <small>محیط نمایشی دست‌آورد</small>
        </div>
      </footer>
      {modal && modal !== "فیلترها" && (
        <Sheet title={modal}>
          {modal === "ورود به دست‌آورد" ? (
            <Login />
          ) : modal === "انتخاب شهر" ? (
            <div className="grid2">
              <B
                v="ghost"
                onClick={() => {
                  localStorage.city = "";
                  set({ city: "", modal: "" });
                }}
              >
                همه شهرها
              </B>
              {cities.map((x) => (
                <B
                  key={x}
                  v="ghost"
                  onClick={() => {
                    localStorage.city = x;
                    set({ city: x, modal: "" });
                  }}
                >
                  {x}
                </B>
              ))}
            </div>
          ) : modal === "دسته‌بندی‌ها" ? (
            <Categories />
          ) : modal === "تصویر محصول" ? (
            <Photo p={p} />
          ) : modal === "مشاهدهٔ سریع" && p ? (
            <Product p={p} quick />
          ) : (
            <div className="grid2">
              {[
                ["هدیه پیدا کن", "gift"],
                ["دست‌آورد پرو", "pro"],
                ["جشنواره‌ها", "deals"],
                ["هنر دیجیتال", "cat/11"],
                ["علاقه‌مندی‌ها", "saved"],
                ["ویدیوها", "videos"],
                ["غرفه‌ها", "shops"],
                ["بازارچه شهرها", "cities"],
                ["سفارش ساخت", "request"],
                ["راهنمای خرید", "support"],
              ].map(([x, y]) => (
                <B key={x} v="secondary" onClick={() => go(y)}>
                  {x}
                </B>
              ))}
            </div>
          )}
        </Sheet>
      )}
      <Question />
      {msg && (
        <div role="status" className="toast">
          {msg}
        </div>
      )}
    </MotionConfig>
  );
}
