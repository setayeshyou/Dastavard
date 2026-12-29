"use client";
import { ask } from "./ui";
import { ledger } from "./commerce";
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { signOut } from "next-auth/react";
import { LineChart, Line, XAxis, Tooltip, ResponsiveContainer } from "recharts";
import { B, Photo, Field, Price, useStore } from "./ui";
import {
  act,
  go,
  notify,
  need,
  openDialog,
  shopOf,
  Cards,
  Section,
  Empty,
} from "./market";
import {
  norm,
  price,
  cities,
  cat,
  categories,
  fa,
  money,
  date,
  stages,
  digits,
} from "./domain";
import {
  Store,
  BadgeCheck,
  Check,
  Plus,
  ChevronLeft,
  MessageCircle,
  Star,
  Camera,
} from "lucide-react";
const menus = {
  account: "حساب من",
  orders: "سفارش‌های من",
  saved: "علاقه‌مندی‌ها",
  addresses: "نشانی‌ها",
  chat: "گفت‌وگوها",
  requests: "درخواست‌های من",
  pro: "اشتراک ویژه",
  support: "پشتیبانی",
  seller: "پنل فروشنده",
  newshop: "ایجاد غرفه",
  publish: "ثبت آگهی",
  manage: "مدیریت آگهی‌ها",
  sales: "سفارش‌های غرفه",
  income: "درآمد و تسویه",
  admin: "پنل مدیریت",
  videos: "ویدیوها",
  request: "درخواست ساخت",
  visit: "بازدید حضوری",
  gift: "هدیه پیدا کن",
  rules: "قوانین بازار",
  creator: "تولید محتوا",
};
async function upload(file?: File) {
  if (!file) return;
  if (file.size > 32000000)
    return notify("حجم این فایل از ۳۲ مگابایت بیشتر است.");
  try {
    let r = await fetch("/api/file/upload", { method: "POST", body: file });
    if (r.ok) return (await r.json()).url;
  } catch {}
  notify("فایل بارگذاری نشد. نوع و حجم فایل را بررسی کن.");
}
function Form({
  send,
  label = "ارسال",
  children = null,
  hint = "متن پیام",
}: any) {
  let [done, confirmSent] = useState(false),
    [pending, wait] = useState(false),
    [body, v] = useState(""),
    s = useStore();
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!body.trim() || pending) return;
        wait(true);
        try {
          if (await send(body)) {
            v("");
            confirmSent(true);
            setTimeout(() => confirmSent(false), 1400);
          }
        } finally {
          wait(false);
        }
      }}
    >
      {children}
      <textarea
        rows={2}
        placeholder={hint}
        aria-label={hint}
        required
        value={body}
        onChange={(e) => v(e.target.value)}
      />
      <B busy={pending || s.busy} success={done} type="submit">
        {label}
      </B>
    </form>
  );
}
function ShopForm({ mine }: any) {
  let { register: r, handleSubmit } = useForm({ defaultValues: mine || {} }),
    [i, set] = useState(0);
  return (
    <form
      className="stack"
      onSubmit={handleSubmit(async (v) => {
        if (i < 3) {
          set(i + 1);
          return;
        }
        if (await act("shop", v)) go("seller");
      })}
    >
      <b>
        {fa(i + 1)} از ۴ · {["معرفی", "داستان", "ارسال", "تأیید"][i]}
      </b>
      <div hidden={i !== 0}>
        <label className="field">
          نام غرفه
          <input required {...r("name")} />
        </label>
        <label className="field">
          شناسه انگلیسی غرفه
          <input
            dir="ltr"
            pattern="[a-z0-9-]{3,30}"
            required
            {...r("handle")}
          />
          <small>۳ تا ۳۰ حرف کوچک انگلیسی، عدد یا خط تیره</small>
        </label>
        <label className="field">
          نقش
          <select {...r("role")}>
            <option>تولیدکننده</option>
            <option>فروشنده</option>
          </select>
        </label>
        <label className="field">
          شهر
          <select {...r("city")}>
            {cities.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <div hidden={i !== 1}>
        <textarea
          {...r("story")}
          placeholder="داستان هنرمند و کارگاه"
          required={i === 1}
        />
      </div>
      <div hidden={i !== 2}>
        <p>در نسخهٔ نمایشی هزینهٔ ارسال هر غرفه ۳۵ هزار تومان است.</p>
        <label>
          محدوده ارسال
          <select {...r("delivery")}>
            <option>همه شهرها</option>
            <option>فقط شهر غرفه</option>
            <option>فقط حضوری</option>
          </select>
        </label>
        <label>
          <input {...r("pickup")} type="checkbox" /> تحویل حضوری سفارش
        </label>
      </div>
      {i === 3 && (
        <label>
          <input required type="checkbox" /> قوانین بازار را می‌پذیرم و آماده
          بررسی هستم.
        </label>
      )}
      <B type="submit">{i < 3 ? "ادامه" : "ارسال برای بررسی"}</B>
      {i > 0 && (
        <B v="ghost" onClick={() => set(i - 1)}>
          بازگشت
        </B>
      )}
    </form>
  );
}
function Publish({ id, s, edit }) {
  let source = s.items.find((x) => x.id === +id && x.shop === s.mine.id),
    [v, set] = useState<any>({
      cat: 0,
      days: 2,
      stock: 1,
      kind: "آماده ارسال",
      ...(source || s.me.draft),
    }),
    [step, t] = useState(0),
    [uploading, b] = useState(false),
    [progress, advance] = useState(0),
    [status, mark] = useState("");
  useEffect(() => {
    if (!v.title) return;
    let timer = setTimeout(async () => {
      let r = await act("draft", { data: v });
      mark(r ? "پیش‌نویس ذخیره شد" : "ذخیره انجام نشد");
    }, 1600);
    return () => clearTimeout(timer);
  }, [v]);
  function change(k, x) {
    mark("تغییرات ذخیره نشده");
    set((o) => ({ ...o, [k]: x }));
  }
  function inp(k, label, num = false) {
    return (
      <Field
        label={label}
        value={k === "price" && v[k] ? money(+v[k]) : (v[k] ?? "")}
        onChange={(e) =>
          change(
            k,
            num ? digits(e.target.value).replace(/\D/g, "") : e.target.value,
          )
        }
      />
    );
  }
  const suggestion = s.tree.findIndex(([, terms]) =>
    terms.split("، ").some((word) => norm(v.title || "").includes(norm(word))),
  );
  const suggestedTitle = [
    v.art,
    ...Object.values(v.attributes || {})
      .filter(Boolean)
      .slice(0, 2),
  ]
    .filter(Boolean)
    .join(" · ");
  let detail = [
    "جنس و ابعاد",
    "ابعاد، جنس و لعاب",
    "ابعاد و نوع بافت",
    "سایز و جنس پارچه",
    "جنس و رنگ",
    "جنس، اندازه و سنگ",
    "تکنیک و ابعاد",
    "جنس و گروه سنی",
    "وزن، ترکیبات، حساسیت‌ها، تاریخ تولید و مصرف",
    "وزن، تاریخ برداشت و نگهداری",
    "ترکیبات و هشدار مصرف",
    "فرمت، ابعاد و مجوز",
  ][v.cat];
  return (
    <div className="stack">
      <div className="row wrap">
        {["مشخصات", "ویژگی‌ها", "تصویر و فروش", "پیش‌نمایش"].map((x, i) => (
          <b key={x} className={i === step ? "selected" : ""}>
            {fa(i + 1)} · {x}
          </b>
        ))}
      </div>
      <progress className="w-full" value={step + 1} max={4} />
      {step === 0 ? (
        <>
          {inp("title", "عنوان محصول")}
          {suggestion >= 0 && suggestion !== +v.cat && (
            <B
              v="secondary"
              onClick={() =>
                set({ ...v, cat: suggestion, art: "", attributes: {} })
              }
            >
              پیشنهاد دسته · {s.tree[suggestion][0]}
            </B>
          )}
          {suggestedTitle && v.title !== suggestedTitle && (
            <B v="outline" onClick={() => change("title", suggestedTitle)}>
              استفاده از عنوان «{suggestedTitle}»
            </B>
          )}
          <label>
            دسته‌بندی{" "}
            <select
              value={v.cat}
              onChange={(e) => {
                change("cat", +e.target.value);
                change("art", "");
                change("attributes", {});
              }}
            >
              {s.tree
                .map((row) => row[0])
                .map((x, i) => (
                  <option key={x} value={i}>
                    {x}
                  </option>
                ))}
            </select>
          </label>
          <textarea
            placeholder="داستان و توضیحات محصول"
            value={v.desc || ""}
            onChange={(e) => change("desc", e.target.value)}
          />
        </>
      ) : step === 1 ? (
        <>
          {inp("details", detail)}
          <details>
            <summary>ویژگی‌های قابل جست‌وجو و سفارش ساخت</summary>
            <div className="stack">
              {detail.split(/، | و /).map((key) => (
                <label className="field" key={key}>
                  {key}
                  <input
                    maxLength={80}
                    value={v.attributes?.[key] || ""}
                    onChange={(e) =>
                      change("attributes", {
                        ...v.attributes,
                        [key]: e.target.value,
                      })
                    }
                  />
                </label>
              ))}
              <fieldset>
                <legend>انتخاب‌های مجاز سفارش اختصاصی</legend>
                {Object.entries(specLabels).map(([key, title]) => {
                  const values = v.customFields ?? Object.keys(specLabels);
                  return (
                    <label key={key}>
                      <input
                        type="checkbox"
                        checked={values.includes(key)}
                        onChange={() =>
                          change(
                            "customFields",
                            values.includes(key)
                              ? values.filter((k) => k !== key)
                              : [...values, key],
                          )
                        }
                      />{" "}
                      {title}{" "}
                    </label>
                  );
                })}
              </fieldset>
            </div>
          </details>
          <label className="field">
            هنر یا نوع محصول
            <select
              value={v.art || ""}
              onChange={(e) => change("art", e.target.value)}
            >
              <option value="">سایر</option>
              {s.tree[v.cat][1].split("، ").map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {+v.cat !== 11 && v.kind !== "تک‌نسخه" && (
            <Variants
              value={v.models || []}
              change={(models) => change("models", models)}
            />
          )}
          <select
            value={v.kind}
            onChange={(e) => change("kind", e.target.value)}
          >
            {["آماده ارسال", "تک‌نسخه", "ساخت پس از سفارش", "دیجیتال"].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </select>
        </>
      ) : step === 2 ? (
        <>
          <label>
            تصاویر محصول · تا ۱۰ عکس
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={async (e) => {
                let files = Array.from(e.target.files || []);
                if (files.length > 10) return notify("حداکثر ۱۰ تصویر");
                b(true);
                advance(0);
                let a = [] as string[];
                for (let f of files) {
                  let url = await upload(f);
                  if (!url) {
                    b(false);
                    return;
                  }
                  a.push(url);
                  advance(Math.round((a.length / files.length) * 100));
                }
                if (a.length) change("pics", a);
                b(false);
              }}
            />
          </label>
          <div className="row wrap">
            {v.pics?.map((x, i) => (
              <button
                key={x}
                onClick={() =>
                  change("pics", [x, ...v.pics.filter((y) => y !== x)])
                }
              >
                <img width="74" src={x} alt={"عکس " + i} />
                {i ? "انتخاب جلد" : "جلد"}
              </button>
            ))}
          </div>
          {+v.cat === 11 && (
            <label>
              فایل اصلی دیجیتال (PNG)
              <input
                type="file"
                accept="image/png"
                onChange={async (e) => {
                  let file = e.target.files?.[0];
                  if (!file) return;
                  b(true);
                  try {
                    let r = await fetch("/api/download/new", {
                      method: "POST",
                      body: file,
                    });
                    if (r.ok) change("asset", (await r.json()).name);
                    else notify("فایل بارگذاری نشد.");
                  } finally {
                    b(false);
                  }
                }}
              />
              {v.asset ? "فایل ثبت شد" : ""}
            </label>
          )}
          {inp("price", "قیمت (تومان)", true)}
          {inp("stock", "موجودی", true)}
          {inp("days", "روز آماده‌سازی", true)}
        </>
      ) : (
        <>
          <div className="row">
            <Photo p={v} />
            <h2>{v.title}</h2>
          </div>
          <p>{v.desc}</p>
          <p>{v.details}</p>
          <b>
            {money(+v.price)} تومان · {fa(v.stock)} عدد
          </b>
        </>
      )}
      {uploading && (
        <label>
          تصاویر بارگذاری‌شده · {fa(progress)}٪
          <progress value={progress} max="100" />
        </label>
      )}
      <small aria-live="polite">{status}</small>
      <div className="row">
        {step > 0 && (
          <B v="ghost" onClick={() => t(step - 1)}>
            بازگشت
          </B>
        )}
        <B
          busy={uploading}
          onClick={async () => {
            if (
              [
                !v.title?.trim() || !v.desc?.trim(),
                !v.details?.trim(),
                !+v.price || !+v.days || !+v.stock || !v.pics?.length,
              ][step]
            )
              return notify("همه اطلاعات مرحله و تصویر محصول را کامل کن.");
            if (step < 3) t(step + 1);
            else if (await act("publish", { data: v, edit, id: +id })) {
              notify("آگهی در انتظار بررسی است.");
              go("manage");
            }
          }}
        >
          {step === 3 ? "ارسال برای بررسی" : "ادامه"}
        </B>
      </div>
    </div>
  );
}
function Manage({ p, s }) {
  let [counts, count] = useState<number[]>(p.models?.map((x) => x.stock) || []),
    [stock, t] = useState(p.stock),
    [off, o] = useState(p.off);
  return (
    <div className="box stack">
      <div className="row">
        <Photo p={p} />
        <b>{p.title}</b>
        {p.status === "live" ? "منتشرشده" : p.reason || "در انتظار بررسی"}
      </div>
      <div className="grid2">
        <Field
          type="number"
          label="موجودی"
          disabled={!!counts.length}
          value={counts.length ? counts.reduce((a, b) => a + b, 0) : stock}
          onChange={(e) => t(e.target.value)}
        />
        <Field
          type="number"
          label="درصد تخفیف"
          value={off}
          onChange={(e) => o(e.target.value)}
        />
      </div>
      {counts.map((n, i) => (
        <Field
          key={i}
          label={p.models[i].name}
          type="number"
          min={0}
          value={n}
          onChange={(e) =>
            count(counts.map((v, j) => (j === i ? +e.target.value : v)))
          }
        />
      ))}
      <B
        onClick={async () => {
          if (await act("stock", { id: p.id, stock, off, counts }))
            notify("تغییرات ذخیره شد");
        }}
      >
        ذخیره
      </B>
      {p.status === "live" && (
        <B v="secondary" onClick={() => act("pin", { id: p.id })}>
          سنجاق به ویترین / برداشتن
        </B>
      )}
      {["live", "hidden"].includes(p.status) && (
        <B v="ghost" onClick={() => act("hide", { id: p.id })}>
          {p.status === "live" ? "توقف نمایش" : "فعال‌سازی"}
        </B>
      )}
      <a href={"#publish/" + p.id + "/edit"}>
        ویرایش و ارسال دوباره برای تأیید ←
      </a>
      <label className="field">
        رسانهٔ اول کالا
        <select
          value={p.primary ?? (p.id <= 4 ? p.id : 0)}
          onChange={(e) =>
            act("primaryClip", { id: p.id, clip: +e.target.value })
          }
        >
          <option value={0}>عکس محصول</option>
          {s.clips
            .filter((c) => !c.story && (c.items || [c.item]).includes(p.id))
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
        </select>
      </label>
      <a href={"#publish/" + p.id}>ثبت محصول مشابه ←</a>
    </div>
  );
}
function Order({ o, s, selling }) {
  let [score, v] = useState(5);
  return (
    <div className="box stack">
      <div className="row between">
        <b>
          {shopOf(s, o.shop).name} · {o.id.slice(0, 6)}
        </b>
        {date(o.at)}
      </div>
      <p>
        {o.address} · {o.method} · {money(o.total)} تومان
      </p>
      <div className="steps">
        {stages.map((x, i) => (
          <small className={i === o.stage ? "selected" : ""} key={x}>
            {i <= o.stage ? "✓ " : ""}
            {x}
          </small>
        ))}
      </div>
      {o.lines.map((p) => (
        <div key={p.id + ":" + p.index}>
          <div className="row">
            <Photo p={p} />
            {p.title} {p.model} · {fa(p.qty)} عدد
          </div>
          {!selling &&
            o.stage === 4 &&
            !s.reviews.some((x) => x.item === p.id && x.key === o.id) && (
              <Entry
                label="ثبت تجربه خرید"
                send={async (v) => {
                  let photo = v.photo?.size ? await upload(v.photo) : undefined;
                  if (v.photo?.size && !photo) return act();
                  const ratings = [+v.n0, +v.n1, +v.n2];
                  return act("review", {
                    key: o.id,
                    id: p.id,
                    body: v.body,
                    photo,
                    ratings,
                    score: Math.round(ratings.reduce((a, b) => a + b) / 3),
                  });
                }}
              >
                {["کیفیت", "مطابقت با معرفی", "بسته‌بندی"].map((l, i) => (
                  <label key={l}>
                    {l}
                    <select name={"n" + i}>
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option value={n} key={n}>
                          {fa(n)} ستاره
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                <Field label="تجربهٔ تو" name="body" required />
                <label>
                  عکس خرید
                  <input
                    type="file"
                    name="photo"
                    accept="image/png,image/webp,image/jpeg"
                  />
                </label>
              </Entry>
            )}
        </div>
      ))}
      {o.stage < 0 && (
        <p>
          {o.issue || "رد شده"} · {o.reason}
        </p>
      )}
      {selling && o.stage === 0 && (
        <B
          v="destructive"
          onClick={async () => {
            let body = await ask("دلیل رد سفارش");
            if (body) act("rejectOrder", { key: o.id, body });
          }}
        >
          رد سفارش
        </B>
      )}
      {selling && o.stage >= 0 && o.stage < 4 && (
        <B
          onClick={async () => {
            let tracking = "";
            if (o.stage === 2 && o.method === "پستی") {
              const value = await ask("کد رهگیری");
              if (!value) return;
              tracking = value;
            }
            await act("stage", { key: o.id, stage: o.stage, tracking });
          }}
        >
          {stages[o.stage + 1]}
        </B>
      )}
      {o.tracking && <p>کد رهگیری {o.tracking}</p>}
      <B v="outline" onClick={() => window.print()}>
        چاپ فاکتور
      </B>
      {!selling && o.stage >= 0 && (
        <details>
          <summary>پیگیری مشکل یا درخواست لغو {o.issue}</summary>
          <Form
            label="ارسال به پشتیبانی"
            hint="درخواست لغو یا مرجوعی و دلیل"
            send={(body) =>
              act("ticket", {
                body: o.id.slice(0, 6) + " · " + body,
                orderId: o.id,
              })
            }
          />
        </details>
      )}
    </div>
  );
}
function Shop({ s, id }) {
  const x = shopOf(s, +id),
    [tab, t] = useState(0),
    [q, f] = useState("");
  const items = s.items
    .filter((p) => p.visible && p.shop === x.id)
    .sort(
      (a, b) =>
        Number(!!x.pins?.includes(b.id)) - Number(!!x.pins?.includes(a.id)),
    );
  return (
    <>
      <div className="banner stack">
        <h1>{x.name}</h1>
        <p>
          {x.city} · {x.role || "تولیدکننده"} · {fa(items.length)} اثر ·{" "}
          {fa(x.followers || 0)} دنبال‌کننده
        </p>
        <div className="row wrap">
          <B onClick={() => act("follow", { id: x.id })}>
            {s.me.follow.includes(x.id) ? "دنبال می‌کنی" : "دنبال کردن"}
          </B>
          <B v="outline" onClick={() => go("chat/" + x.id)}>
            گفت‌وگو
          </B>
          {s.mine?.id === x.id && (
            <B v="ghost" onClick={() => go("seller")}>
              مدیریت غرفه
            </B>
          )}
        </div>
        <Report target={"غرفه " + x.name} />
      </div>
      <div className="scroll">
        {[
          "محصولات",
          "ویدیوها",
          "داستان ما",
          "تجربه خریداران",
          "نشان‌ها",
          "اطلاعات غرفه",
        ].map((a, i) => (
          <button
            key={a}
            className={i === tab ? "selected" : "chip"}
            aria-pressed={i === tab}
            onClick={() => t(i)}
          >
            {a}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <div className="stack">
          <Field
            label="جست‌وجو در غرفه"
            value={q}
            onChange={(e) => f(e.target.value)}
          />
          <Cards list={items.filter((p) => p.title.includes(q))} />
        </div>
      ) : tab === 1 ? (
        <Videos
          s={{ ...s, clips: s.clips.filter((c) => c.creator === x.name) }}
          id=""
        />
      ) : tab === 2 ? (
        <p>{x.story}</p>
      ) : tab === 3 ? (
        <div>
          {s.reviews
            .filter((r) => items.some((p) => p.id === r.item))
            .map((r, i) => (
              <p className="box" key={i}>
                {r.body}
              </p>
            ))}
        </div>
      ) : tab === 4 ? (
        <Badges x={x} owner={s.mine?.id === x.id} />
      ) : (
        <p>ارسال از {x.city} · هماهنگی بازدید در گفت‌وگو با غرفه‌دار</p>
      )}
    </>
  );
}
function Videos({ s, id }) {
  let [idx, t] = useState(
      Math.max(
        0,
        s.clips.findIndex((x) => x.id === +id),
      ),
    ),
    c = s.clips[idx];
  return (
    <div className="stack">
      {c ? (
        <div className="center stack">
          <video
            style={{ maxHeight: "56vh", borderRadius: 18 }}
            key={c.id}
            controls
            playsInline
            src={c.url}
          />
          <b>
            {c.title} · <a href={"#author/" + c.author}>{c.creator} ←</a>
          </b>
          {c.canDelete && (
            <B v="outline" onClick={() => act("clipDelete", { id: c.id })}>
              حذف ویدیو
            </B>
          )}
          <details>
            <summary>دیدگاه‌ها ({fa(c.comments?.length || 0)})</summary>
            {c.comments?.map((q, i) => (
              <p key={i}>{q.body}</p>
            ))}
            <Form
              hint="دیدگاهت را بنویس"
              send={(body) => act("comment", { id: c.id, body })}
            />
          </details>
          <div className="row wrap">
            {(c.items || [c.item]).map((n) => {
              const p = s.items.find((x) => x.id === n && x.visible);
              return (
                p && (
                  <a className="chip" key={n} href={"#item/" + n}>
                    {p.title} ←
                  </a>
                )
              );
            })}
          </div>
          <div className="row wrap">
            <B v="secondary" onClick={() => act("bookmark", { id: c.id })}>
              {s.me.bookmarks.includes(c.id) ? "ذخیره شد" : "ذخیره ویدیو"}
            </B>
            {c.own && !c.story && (
              <B v="outline" onClick={() => act("pinClip", { id: c.id })}>
                {c.pinned ? "برداشتن سنجاق" : "سنجاق به پروفایل"}
              </B>
            )}
            <Report target={"ویدیو " + c.id} />
          </div>
          <div className="row">
            <B disabled={!idx} onClick={() => t(idx - 1)}>
              قبلی
            </B>
            <B v="outline" onClick={() => act("likes", { id: c.id })}>
              {s.me.likes.includes(c.id) ? "پسندیدم ♥" : "پسندیدن"}
            </B>
            <B disabled={idx === s.clips.length - 1} onClick={() => t(idx + 1)}>
              بعدی
            </B>
          </div>
        </div>
      ) : (
        <p>هنوز ویدیویی منتشر نشده است.</p>
      )}
      <B onClick={() => go("creator")}>انتشار ویدیو</B>
    </div>
  );
}
function Creator({ s }) {
  const [links, link] = useState<number[]>([]);
  let [id, t] = useState(1),
    [story, m] = useState(false),
    [file, f] = useState<File>(),
    [busy, b] = useState(false);
  return (
    <Form
      hint="عنوان ویدیو"
      label={busy ? "در حال ارسال…" : "انتشار"}
      send={async (body) => {
        if (!file || busy) return notify("ویدیو را انتخاب کن.");
        b(true);
        try {
          let video = document.createElement("video");
          video.src = URL.createObjectURL(file);
          await new Promise((ok, no) => {
            video.onloadedmetadata = ok;
            video.onerror = no;
          });
          URL.revokeObjectURL(video.src);
          if (video.duration > (story ? 30 : 90))
            return notify("زمان ویدیو بیشتر از حد مجاز است.");
          let url = await upload(file);
          if (
            url &&
            (await act("clip", {
              id,
              body,
              url,
              story,
              links: links.filter((n) => n !== id),
            }))
          ) {
            go("videos");
            return true;
          }
        } catch {
          notify("ویدیو خوانده نشد.");
        } finally {
          b(false);
        }
      }}
    >
      <label>
        محصول مرتبط{" "}
        <select onChange={(e) => t(+e.target.value)} value={id}>
          {s.items
            .filter((x) => x.visible)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
        </select>
      </label>
      <details className="box">
        <summary>محصولات دیگر این ویدیو · {fa(links.length)} از ۴</summary>
        <div className="stack" style={{ maxHeight: 230, overflow: "auto" }}>
          {s.items
            .filter((x) => x.visible && x.id !== id)
            .map((x) => (
              <label key={x.id}>
                <input
                  type="checkbox"
                  checked={links.includes(x.id)}
                  disabled={!links.includes(x.id) && links.length >= 4}
                  onChange={() =>
                    link(
                      links.includes(x.id)
                        ? links.filter((n) => n !== x.id)
                        : [...links, x.id],
                    )
                  }
                />{" "}
                {x.title}
              </label>
            ))}
        </div>
      </details>
      <label>
        <input type="checkbox" checked={story} onChange={() => m(!story)} />{" "}
        استوری ۲۴ ساعته
      </label>
      <p>MP4 · حداکثر {story ? "۳۰" : "۹۰"} ثانیه و ۳۲ مگابایت</p>
      <input
        type="file"
        accept="video/mp4"
        onChange={(e) => f(e.target.files?.[0])}
      />
    </Form>
  );
}
function Gift({ s }) {
  let [step, t] = useState(0),
    [a, m] = useState<string[]>([]),
    questions = [
      ["برای کی هدیه می‌خوای؟", "دوست", "خانواده", "همکار"],
      ["به چه مناسبتی؟", "تولد", "عروسی", "یادگاری"],
      ["چه چیزی دوست داره؟", ...s.tree.map((row) => row[0])],
      ["تا چه مبلغی؟", "500000", "1000000", "5000000"],
      ["تا چند روز دیگه؟", "3", "7", "14"],
    ];
  let list = s.items.filter(
    (p) =>
      p.visible &&
      p.available &&
      p.days <= +a[4] &&
      price(p) <= +a[3] &&
      s.tree[p.cat][0] === a[2],
  );
  const score = (p) =>
    [a[0], a[1]].filter(
      (x) =>
        x && norm([p.title, p.details, p.desc].join(" ")).includes(norm(x)),
    ).length;
  list.sort(
    (x, y) => score(y) - score(x) || x.days - y.days || price(x) - price(y),
  );
  return (
    <div className="stack">
      {step === 5 ? (
        list.length ? (
          <Cards list={list} />
        ) : (
          <p>با این بودجه و زمان محصولی پیدا نشد.</p>
        )
      ) : (
        <>
          <h2>{questions[step][0]}</h2>
          <div className="grid2">
            {questions[step].slice(1).map((x) => (
              <B
                key={x}
                v="secondary"
                onClick={() => {
                  m([...a.slice(0, step), x]);
                  t(step + 1);
                }}
              >
                {step === 3 ? money(+x) + " تومان" : fa(x)}
              </B>
            ))}
          </div>
        </>
      )}
      {step > 0 && (
        <B v="link" onClick={() => t(step - 1)}>
          مرحله قبلی
        </B>
      )}
    </div>
  );
}
function Panel({ s, route: r, id, extra }) {
  let mine = s.mine,
    items = s.items.filter((p) => p.shop === mine?.id),
    sales = s.orders.filter((o) => o.shop === mine?.id),
    orders = r === "sales" ? sales : s.orders.filter((o) => o.user === s.u),
    { total, commission, net } = ledger(sales);
  if (r === "newshop")
    return mine && mine.status !== "rejected" ? (
      <a href="#seller">ورود به غرفه</a>
    ) : (
      <ShopForm mine={mine} />
    );
  if (["seller", "income", "publish", "manage", "sales"].includes(r) && !mine)
    return <B onClick={() => go("newshop")}>ایجاد غرفه</B>;
  if (r === "publish") return <Publish s={s} id={id} edit={extra === "edit"} />;
  if (r === "manage")
    return items.length ? (
      items.map((p) => <Manage s={s} p={p} key={p.id} />)
    ) : (
      <B onClick={() => go("publish")}>ثبت اولین آگهی</B>
    );
  if (r === "orders" || r === "sales")
    return orders.length ? (
      orders.map((o) => (
        <Order key={o.id} o={o} s={s} selling={r === "sales"} />
      ))
    ) : (
      <Empty title="هنوز سفارشی نداری." />
    );
  if (r === "seller" || r === "income")
    return (
      <>
        <div className="row between wrap">
          <h2>{mine.name}</h2>
          <a className="chip" href={"#shop/" + mine.id}>
            دیدن ویترین ←
          </a>
        </div>
        <div className="row wrap">
          <B onClick={() => go("publish")}>ثبت محصول</B>
          <B v="outline" onClick={() => go("sales")}>
            سفارش‌های باز ·{" "}
            {fa(sales.filter((o) => o.stage >= 0 && o.stage < 4).length)}
          </B>
        </div>
        {s.me.pro && (
          <div className="box stack">
            <b>تحلیل فروش پرو · پرفروش‌ترین آثار تحویل‌شده</b>
            {Object.entries(
              sales
                .filter((o) => o.stage === 4)
                .flatMap((o) => o.lines)
                .reduce((a, p) => {
                  a[p.title] = (a[p.title] || 0) + p.qty;
                  return a;
                }, Object.create(null)),
            )
              .sort((a, b) => Number(b[1]) - Number(a[1]))
              .slice(0, 5)
              .map(([name, n]) => (
                <div key={name} className="row between">
                  {name}
                  <strong>{fa(Number(n))} عدد</strong>
                </div>
              ))}
            {!sales.some((o) => o.stage === 4) && (
              <small>
                پس از اولین تحویل، آمار فروش اینجا نمایش داده می‌شود.
              </small>
            )}
          </div>
        )}
        {mine.status === "rejected" && (
          <a href="#newshop">اصلاح اطلاعات و ارسال دوباره ←</a>
        )}
        <details>
          <summary>تنظیم بازدید و ظرفیت سفارش ساخت</summary>
          <div className="row wrap">
            <B v="outline" onClick={() => act("visit")}>
              {mine.visit ? "توقف" : "فعال‌سازی"} بازدید حضوری
            </B>
            <B
              v="secondary"
              onClick={async () => {
                let value = await ask(
                  "حداکثر سفارش ساخت هم‌زمان",
                  mine.capacity || 5,
                );
                if (value) act("capacity", { value: +digits(value) });
              }}
            >
              ظرفیت ساخت · {fa(mine.capacity || 5)}
            </B>
          </div>
        </details>
        <details>
          <summary>نشان‌های من و پیشرفت</summary>
          <Badges x={shopOf(s, mine.id)} owner />
        </details>
        <p>
          {mine.status === "live"
            ? "غرفه فعال است"
            : mine.status === "paused"
              ? "فروش غرفه معلق است"
              : mine.reason || "منتظر بررسی مدیر"}
        </p>
        <div className="metrics">
          {[
            ["سفارش", fa(sales.length)],
            ["فروش تحویل‌شده (تومان)", money(total)],
            ["کارمزد آزمایشی", money(commission)],
            ["خالص آزمایشی", money(net)],
          ].map(([x, y]) => (
            <div key={x} className="banner stack">
              <small>{x}</small>
              <h2>{y}</h2>
            </div>
          ))}
        </div>
        <b>روند فروش سفارش‌های تحویل‌شده</b>
        {sales.some((o) => o.stage === 4) ? (
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={sales.filter((o) => o.stage === 4).reverse()}>
              <XAxis dataKey="at" tickFormatter={date} />
              <Tooltip />
              <Line dataKey="total" stroke="#00665f" />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <p>برای این بازه داده‌ای نداریم.</p>
        )}
      </>
    );
  if (r === "admin" && s.admin)
    return (
      <>
        <B v="secondary" onClick={() => act("campaign")}>
          {s.active ? "توقف" : "فعال‌کردن"} جشنواره
        </B>
        <SalesReport s={s} />
        <Content s={s} />
        <Accounts s={s} />
        <Promotions s={s} />
        {["shop", "item"].map((kind) => (
          <div key={kind}>
            <h3>{kind === "shop" ? "غرفه‌ها" : "آگهی‌ها"} در انتظار بررسی</h3>
            {(kind === "shop" ? s.shops : s.items)
              .filter((x) => x.status === "pending")
              .map((x) => (
                <div className="box stack" key={x.id}>
                  {kind === "item" && <Photo p={x} />}
                  <b>{x.name || x.title}</b>
                  <p>{x.story || x.desc}</p>
                  <B
                    onClick={() =>
                      act("moderate", { id: x.id, kind, accept: true })
                    }
                  >
                    تأیید انتشار
                  </B>
                  <B
                    v="outline"
                    onClick={async () => {
                      let reason = await ask("دلیل رد");
                      if (reason) act("moderate", { id: x.id, kind, reason });
                    }}
                  >
                    رد با دلیل
                  </B>
                </div>
              ))}
          </div>
        ))}
        <details>
          <summary>مدیریت نشان هنرمند</summary>
          {s.shops.map((sh) => (
            <B
              key={sh.id}
              v="ghost"
              onClick={() => act("adminShop", { id: sh.id })}
            >
              {sh.name} · {sh.verified ? "لغو تأیید" : "تأیید"}
            </B>
          ))}
        </details>
        <a href="#support">تیکت‌ها</a>
        <p>
          {fa(s.orders.length)} سفارش · {fa(s.items.length)} محصول
        </p>
      </>
    );
  if (r === "addresses")
    return (
      <>
        {s.me.addresses.map((x, i) => (
          <div className="row" key={x}>
            {x}
            <B
              v="link"
              onClick={async () => {
                let body = await ask("نشانی تازه", x);
                if (body) act("addressEdit", { id: i, body });
              }}
            >
              ویرایش
            </B>
            <B v="ghost" onClick={() => act("removeAddress", { id: i })}>
              حذف
            </B>
          </div>
        ))}
        <Form
          hint="نشانی و کد پستی"
          label="افزودن"
          send={(body) => act("address", { body })}
        />
      </>
    );
  if (r === "support")
    return (
      <>
        <p>
          برای خرید، وارد حساب شو و پس از افزودن کالا به سبد، روش دریافت را
          انتخاب کن. برای پیگیری لغو، مرجوعی یا گزارش تخلف، شمارهٔ سفارش یا نام
          محصول را بنویس.
        </p>
        {s.u ? (
          <>
            <Form
              hint="موضوع و شرح درخواست"
              label="ثبت درخواست"
              send={(body) => act("ticket", { body })}
            />
            {s.tickets.map((x) => (
              <div className="box" key={x.id}>
                پیگیری {fa(x.id)} · {x.body}
                <p>{x.reply || "در حال بررسی"}</p>
                {s.admin && x.orderId && !x.reply && (
                  <B
                    v="outline"
                    onClick={async () => {
                      if (
                        await ask(
                          "درخواست لغو یا مرجوعی تأیید و موجودی بازگردانده شود؟",
                          "",
                          true,
                        )
                      )
                        act("refund", {
                          key: x.orderId,
                          body: "تأیید پشتیبانی",
                        });
                    }}
                  >
                    تأیید بازپرداخت آزمایشی
                  </B>
                )}
                {s.admin && (
                  <Form send={(body) => act("reply", { id: x.id, body })} />
                )}
              </div>
            ))}
          </>
        ) : (
          <B onClick={() => openDialog("ورود به دست‌آورد")}>ورود</B>
        )}
      </>
    );
  if (r === "rules")
    return (
      <p>
        این نسخه برای نمایش محلی است. از اطلاعات واقعی بانکی و هویتی استفاده
        نکن. هیچ پرداخت، ارسال پیامک، ارسال مرسوله یا تسویه بانکی واقعی انجام
        نمی‌شود. اطلاعات نمونه روی همین دستگاه نگهداری می‌شوند.
      </p>
    );
  if (r === "pro")
    return (
      <>
        <h2>پلاس برای خریدار</h2>
        <p>
          با کد PLUS در دورهٔ اعتبار آن از تخفیف ارسال استفاده کن. تخفیف بیشتر به
          صورت خودکار انتخاب می‌شود.
        </p>
        <B onClick={() => act("plan")}>
          {s.me.plan ? "پایان پلاس" : "فعال‌سازی پلاس آزمایشی"}
        </B>
        <h2>پرو برای غرفه‌دار</h2>
        <p>
          تحلیل پرفروش‌ترین آثار تحویل‌شده در پیشخوان · بدون هزینه و مستقل از
          نشان اعتبار
        </p>
        {mine ? (
          <B onClick={() => act("pro")}>
            {s.me.pro ? "پایان پرو" : "فعال‌سازی پرو آزمایشی"}
          </B>
        ) : (
          <a href="#newshop">ایجاد غرفه</a>
        )}
      </>
    );
  if (r === "creator")
    return (
      <>
        <details className="box">
          <summary>معرفی من به عنوان بلاگر</summary>
          <Entry label="ذخیره معرفی" send={(v) => act("profile", v)}>
            <Field
              name="name"
              label="نام نمایشی"
              required
              defaultValue={s.me.penName}
            />
            <Field
              name="bio"
              label="دربارهٔ من"
              required
              defaultValue={s.me.bio}
            />
          </Entry>
        </details>
        <Creator s={s} />
        <a href="#bookmarks">ویدیوهای ذخیره‌شده ←</a>
      </>
    );
  if (["request", "visit", "requests"].includes(r))
    return <Requests s={s} id={id} r={r} />;
  if (r === "chat") {
    let sid = id !== "" ? +id : null,
      own = sid === mine?.id,
      to = own ? extra : s.u,
      p = s.items.find((x) => x.id === +extra);
    return (
      <>
        <div className="scroll">
          {Array.from(
            new Set<string>(s.messages.map((x) => x.shop + "/" + x.user)),
          ).map((x) => (
            <a className="chip" key={x} href={"#chat/" + x}>
              {shopOf(s, +x.split("/")[0]).name} ·{" "}
              {x.split("/")[1] === "buyer" ? "خریدار" : "مشتری"}
            </a>
          ))}
        </div>
        {sid === null ? (
          <p>یک مکالمه را انتخاب کن یا از صفحهٔ محصول به غرفه‌دار پیام بده.</p>
        ) : (
          <>
            <b>{shopOf(s, sid).name}</b>
            {s.messages.some((x) => x.shop === sid && x.user === to) && (
              <details>
                <summary>تنظیمات مکالمه</summary>
                <B v="outline" onClick={() => act("block", { id: sid, to })}>
                  {s.messages.some(
                    (x) => x.shop === sid && x.user === to && x.blocked,
                  )
                    ? "رفع مسدودی"
                    : "مسدود کردن"}
                </B>
                <B
                  v="ghost"
                  onClick={async () => {
                    if (
                      await ask("پیام‌ها فقط از صندوق تو پاک شوند؟", "", true)
                    )
                      act("clearChat", { id: sid, to });
                  }}
                >
                  حذف برای من
                </B>
                <Report target={"مکالمه " + sid + " · " + to} />
              </details>
            )}
            {own &&
              s.requests
                .filter(
                  (x) =>
                    x.thread === to &&
                    x.type === "ساخت" &&
                    !x.selected &&
                    !x.cancelled &&
                    !x.offers.length &&
                    x.deadline > Date.now(),
                )
                .map((x) => (
                  <details key={x.key}>
                    <summary>ارسال پیشنهاد برای {x.title}</summary>
                    <p>{x.body}</p>
                    <Entry
                      label="ارسال پیشنهاد"
                      send={(v) => act("offer", { key: x.key, ...v })}
                    >
                      <Field
                        label="قیمت کل (تومان)"
                        type="number"
                        min={1}
                        required
                        name="amount"
                      />
                      <Field
                        label="زمان ساخت (روز)"
                        name="days"
                        type="number"
                        required
                        min={1}
                      />
                      <Field name="body" label="جزئیات پیشنهاد" required />
                    </Entry>
                  </details>
                ))}
            <ReadMessages
              sid={sid}
              to={to}
              unread={s.messages.some(
                (x) =>
                  x.shop === sid &&
                  x.user === to &&
                  x.sender !== s.u &&
                  !x.seen,
              )}
            />
            {p && (
              <a href={"#item/" + p.id}>
                {p.title} · {money(p.price)} تومان
              </a>
            )}
            {s.messages
              .filter((x) => x.shop === sid && x.user === to)
              .map((x, i) => (
                <div
                  className="chip"
                  style={{
                    alignSelf: x.sender === s.u ? "start" : "end",
                    background: x.sender === s.u ? "#dceee8" : "#faf2ec",
                  }}
                  key={i}
                >
                  {x.body}{" "}
                  {x.photo && (
                    <a href={x.photo} target="_blank" rel="noreferrer">
                      تصویر
                    </a>
                  )}{" "}
                  {x.sender === s.u && (
                    <small> · {x.seen ? "خوانده شد" : "ارسال شد"}</small>
                  )}
                </div>
              ))}
            {to && (
              <label>
                ارسال عکس
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    let photo = await upload(e.target.files?.[0]);
                    if (photo)
                      act("message", {
                        to,
                        id: sid,
                        body: p?.title || "عکس",
                        photo,
                      });
                  }}
                />
              </label>
            )}
            {to && (
              <>
                <B
                  v="outline"
                  onClick={() =>
                    act("message", {
                      to,
                      id: sid,
                      body: "امکان تغییر رنگ وجود داره؟",
                    })
                  }
                >
                  امکان تغییر رنگ وجود داره؟
                </B>
                <Form
                  send={(body) =>
                    act("message", {
                      id: sid,
                      to,
                      body: (p ? p.title + " · " : "") + body,
                    })
                  }
                />
              </>
            )}
            <B v="link" onClick={() => act()}>
              دریافت پیام‌های جدید
            </B>
          </>
        )}
      </>
    );
  }
  return (
    <>
      <h2>{s.admin ? "مدیر بازار" : mine?.name || "خوش آمدی"}</h2>
      <div className="grid2">
        {["orders", "saved", "requests", "chat"].map((x) => (
          <a key={x} className="box row between" href={"#" + x}>
            {menus[x]}
            <ChevronLeft />
          </a>
        ))}
      </div>
      <h3>دانلودهای من</h3>
      {[...new Set<number>(s.me.downloads)].map((i) => (
        <a key={i} href={"/api/download/" + i} download>
          دریافت {s.items.find((x) => x.id === i)?.title}
        </a>
      ))}
      <h3>اعلان‌ها</h3>
      {s.me.notes.length > (s.me.readCount || 0) && (
        <B v="secondary" onClick={() => act("readNotes")}>
          خواندم · {fa(s.me.notes.length - (s.me.readCount || 0))} پیام جدید
        </B>
      )}
      {s.me.notes.map((x, i) => (
        <p key={i}>{x}</p>
      ))}
      <h3>غرفه‌های دنبال‌شده</h3>
      {s.me.follow.map((i) => (
        <a key={i} href={"#shop/" + i}>
          {shopOf(s, i).name}
        </a>
      ))}
    </>
  );
}
export function Studio({ route: r, id, extra }) {
  let { data: s } = useStore();
  if (r === "shop")
    return s.shops.some((x) => x.id === +id && x.status === "live") ? (
      <Shop s={s} id={id} />
    ) : (
      <p>این غرفه در دسترس نیست.</p>
    );
  if (r === "gift")
    return (
      <Section title="هدیه پیدا کن">
        <Gift s={s} />
      </Section>
    );
  if (r === "author" || r === "bookmarks") {
    const clips = s.clips
      .filter((c) =>
        r === "author" ? c.author === id : s.me.bookmarks.includes(c.id),
      )
      .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
    const c = clips[0];
    if (!c) return <p>هنوز ویدیویی اینجا نیست.</p>;
    return (
      <Section title={r === "author" ? c.creator : "ویدیوهای ذخیره‌شده"}>
        {r === "author" && (
          <div className="row wrap">
            <p>{c.bio || "روایتگر هنر و دست‌سازه‌های ایران"}</p>
            {!c.own && (
              <B v="secondary" onClick={() => act("author", { key: id })}>
                {s.me.authors.includes(id) ? "دنبال می‌کنی" : "دنبال کردن"}
              </B>
            )}
          </div>
        )}
        <Videos key={id} s={{ ...s, clips }} id="" />
      </Section>
    );
  }
  if (r === "videos")
    return (
      <Section title="از کارگاه تا خانه">
        <Videos s={s} id={id} />
      </Section>
    );
  const links = [
    "account",
    "orders",
    "saved",
    "addresses",
    "requests",
    "chat",
    "creator",
    ...(s.mine
      ? ["seller", "publish", "manage", "sales", "income"]
      : ["newshop"]),
    ...(s.admin ? ["admin"] : []),
    "pro",
    "support",
    "rules",
  ];
  return (
    <div className="side">
      <div className="mobile panel-switch">
        <label>
          بخش حساب
          <select
            aria-label="بخش حساب کاربری"
            value={links.includes(r) ? r : ""}
            onChange={(e) => go(e.target.value)}
          >
            {!links.includes(r) && <option value="">{menus[r]}</option>}
            {links.map((key) => (
              <option key={key} value={key}>
                {menus[key]}
              </option>
            ))}
          </select>
        </label>
        {s.u && (
          <B size="s" v="ghost" onClick={() => signOut({ redirectTo: "/" })}>
            خروج
          </B>
        )}
      </div>
      <aside className="box stack">
        {links.map((key) => (
          <a
            aria-current={r === key ? "page" : undefined}
            href={"#" + key}
            className={r === key ? "selected" : ""}
            key={key}
          >
            {menus[key]}
          </a>
        ))}
        {s.u && (
          <B v="ghost" onClick={() => signOut({ redirectTo: "/" })}>
            خروج
          </B>
        )}
      </aside>
      <div className="box stack">
        <h1>{menus[r]}</h1>
        <Panel s={s} route={r} id={id} extra={extra} />
      </div>
    </div>
  );
}

function Entry({ children, send, label }) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="box stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        try {
          await send(Object.fromEntries(new FormData(e.currentTarget)));
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      <B type="submit" busy={busy}>
        {label}
      </B>
    </form>
  );
}
const specLabels = {
  color: "رنگ",
  dimensions: "ابعاد",
  engraving: "متن حکاکی",
};
function Requests({ s, r, id }) {
  const p = s.items.find((x) => x.id === +id),
    visit = r === "visit";
  if (r !== "requests")
    return (
      <Entry
        label="ارسال درخواست"
        send={async (v) => {
          let photo = v.photo?.size ? await upload(v.photo) : undefined;
          if (v.photo?.size && !photo) return;
          if (
            await act("request", {
              ...v,
              photo,
              item: p?.id,
              id: p?.shop ?? -1,
              qty: +v.qty || 1,
              deadline: v.deadline ? new Date(v.deadline).getTime() : undefined,
              type: visit ? "بازدید" : "ساخت",
            })
          )
            go("requests");
        }}
      >
        <strong>
          {visit
            ? "هماهنگی بازدید بدون پرداخت"
            : p?.title || "درخواست عمومی برای هنرمندان"}
        </strong>
        <Field label="عنوان" name="title" required defaultValue={p?.title} />
        {!visit &&
          Object.entries(specLabels)
            .filter(([k]) => !p?.customFields || p.customFields.includes(k))
            .map(([k, label]) => (
              <Field key={k} name={k} label={label + " (اختیاری)"} />
            ))}
        {!visit && (
          <>
            <select aria-label="دسته" name="cat" defaultValue={p?.cat}>
              {s.tree
                .map((row) => row[0])
                .map((c, i) => (
                  <option key={c} value={i}>
                    {c}
                  </option>
                ))}
            </select>
            <Field
              label="تعداد"
              name="qty"
              type="number"
              min={1}
              required
              defaultValue={1}
            />
            <div className="grid2">
              <Field
                label="حداقل بودجه (تومان)"
                name="low"
                type="number"
                min={1}
              />
              <Field
                label="حداکثر بودجه (تومان)"
                name="high"
                type="number"
                min={1}
              />
            </div>
            <label>
              تصویر نمونه
              <input
                type="file"
                name="photo"
                accept="image/jpeg,image/png,image/webp"
              />
            </label>
          </>
        )}
        <Field
          label="شهر"
          name="city"
          required
          defaultValue={p ? shopOf(s, p.shop).city : ""}
        />
        <Field
          label={visit ? "زمان بازدید" : "موعد تحویل"}
          name="deadline"
          type="datetime-local"
          required
        />
        <label className="field">
          {visit ? "توضیح برای هماهنگی" : "جنس، رنگ، ابعاد و جزئیات ساخت"}
          <textarea name="body" required maxLength={1700} />
        </label>
      </Entry>
    );
  return (
    <>
      <a href="#request">ثبت درخواست ساخت ←</a>
      {s.requests.map((x) => {
        const own = x.user === s.u,
          key = x.key,
          build = x.type === "ساخت",
          closed = x.cancelled || x.paid || x.deadline < Date.now();
        return (
          <article className="box stack" key={key}>
            <b>
              {x.type} · {x.title}
            </b>
            <p>{x.body}</p>
            {Object.entries(x.specs || {}).map(([k, v]) => (
              <small key={k}>
                {specLabels[k]} · {String(v)}
              </small>
            ))}
            <small>
              {s.tree[x.cat]?.[0]} · {x.city} · {fa(x.qty || 1)} عدد ·{" "}
              {x.deadline && new Date(x.deadline).toLocaleString("fa-IR")}
            </small>
            {(x.low || x.high) && (
              <p>
                بودجه از {money(x.low || 0)} تا{" "}
                {x.high ? money(x.high) + " تومان" : "بدون سقف"}
              </p>
            )}
            {x.photo && (
              <a href={x.photo} target="_blank" rel="noreferrer">
                تصویر نمونه
              </a>
            )}
            {closed ? (
              <b>
                {x.paid ? "پرداخت شد" : x.cancelled ? "لغو شد" : "موعد گذشته"}
              </b>
            ) : (
              <>
                {(x.selected ? [x.selected] : x.offers).map((o, i) => (
                  <div className="box stack" key={i}>
                    <strong>
                      {x.selected ? "توافق نهایی · " : ""}
                      {shopOf(s, o.shop).name}
                    </strong>
                    {o.body}
                    {o.amount > 0 && (
                      <p>
                        {money(o.amount)} تومان · {fa(o.days)} روز
                      </p>
                    )}
                    {o.declined && <small>پیشنهاد رد شده است</small>}
                    {own && !x.selected && !o.declined && (
                      <B
                        v="ghost"
                        onClick={() => act("declineOffer", { key, id: i })}
                      >
                        رد این پیشنهاد
                      </B>
                    )}
                    {own && !x.selected && !o.declined && (
                      <B onClick={() => act("select", { key, id: i })}>
                        پذیرش پیشنهاد
                      </B>
                    )}
                  </div>
                ))}
                {own && x.selected && build && (
                  <Entry
                    label="پرداخت آزمایشی و ثبت سفارش"
                    send={(v) =>
                      act("customPay", {
                        key,
                        amount: x.selected.amount,
                        address: v.address,
                      })
                    }
                  >
                    <Field label="نشانی تحویل" name="address" required />
                  </Entry>
                )}
                {!x.selected &&
                  !x.offers.length &&
                  (own ? (
                    <small>در انتظار پیشنهاد</small>
                  ) : (
                    <Entry
                      label="ارسال پیشنهاد"
                      send={(v) =>
                        act("offer", {
                          key,
                          ...v,
                          amount: +v.amount,
                          days: +v.days,
                        })
                      }
                    >
                      {build && (
                        <>
                          <Field
                            label="قیمت کل (تومان)"
                            name="amount"
                            type="number"
                            min={1}
                            required
                          />
                          <Field
                            label="زمان ساخت (روز)"
                            name="days"
                            type="number"
                            min={1}
                            required
                          />
                        </>
                      )}
                      <Field label="توضیحات پیشنهاد" name="body" required />
                    </Entry>
                  ))}
                {own && (
                  <B v="ghost" onClick={() => act("cancelRequest", { key })}>
                    لغو درخواست
                  </B>
                )}
              </>
            )}
          </article>
        );
      })}
    </>
  );
}
function Promotions({ s }) {
  return (
    <details className="box">
      <summary>مدیریت ویترین و کدهای تخفیف</summary>
      {["فرصت‌ها", "پرطرفدارها", "ویدیوها", "تازه‌ها", "غرفه‌ها"].map(
        (x, id) => (
          <B
            key={id}
            v={s.hidden.includes(id) ? "ghost" : "secondary"}
            onClick={() => act("section", { id })}
          >
            {s.hidden.includes(id) ? "نمایش" : "پنهان کردن"} {x}
          </B>
        ),
      )}
      <Entry
        label="انتخاب برگزیده ماه"
        send={(v) => act("featured", { id: +v.shop })}
      >
        <select name="shop" aria-label="غرفه">
          {s.shops
            .filter((x) => x.status === "live")
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
        </select>
      </Entry>
      <Entry
        label="ذخیره کد"
        send={(v) =>
          act("coupon", {
            data: {
              ...v,
              code: v.code.toUpperCase(),
              until: new Date(v.until).getTime(),
            },
          })
        }
      >
        <Field
          name="code"
          label="کد انگلیسی"
          pattern="[A-Za-z0-9]{2,20}"
          required
        />
        <select name="kind" aria-label="نوع کد">
          <option value="fixed">تومان</option>
          <option value="percent">درصد</option>
          <option value="shipping">ارسال رایگان</option>
        </select>
        <Field
          name="value"
          type="number"
          label="مقدار"
          min={0}
          defaultValue={0}
        />
        <select name="group" aria-label="مخاطبان">
          <option value="all">همه</option>
          <option value="first">خرید اول</option>
          <option value="plus">اعضا</option>
        </select>
        <Field
          name="until"
          label="پایان اعتبار"
          type="datetime-local"
          required
        />
      </Entry>
      {s.coupons.map((c) => (
        <p key={c.code}>
          {c.code} · {date(c.until)}{" "}
          <B v="ghost" onClick={() => act("disableCoupon", { code: c.code })}>
            غیرفعال‌سازی
          </B>
        </p>
      ))}
    </details>
  );
}

function ReadMessages({ sid, to, unread }) {
  useEffect(() => {
    if (unread) act("seen", { id: sid, to });
  }, [sid, to, unread]);
  return null;
}

function Accounts({ s }) {
  const [q, set] = useState("");
  return (
    <details className="box">
      <summary>حساب‌های بازار</summary>
      <Field
        label="جست‌وجوی کاربر"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {s.accounts
        .filter((x) => x.key !== "admin" && x.key.includes(q))
        .map((x) => (
          <div key={x.key} className="row between">
            <b>{x.key}</b>
            <B v="outline" onClick={() => act("suspend", { key: x.key })}>
              {x.blocked ? "رفع محدودیت" : "محدود کردن"}
            </B>
          </div>
        ))}
    </details>
  );
}
function Report({ target }) {
  return (
    <details>
      <summary>گزارش تخلف</summary>
      <Form
        hint="علت گزارش"
        send={(body) => act("ticket", { body: target + " · " + body })}
      />
    </details>
  );
}

function Variants({ value, change }) {
  const edit = (i, patch) =>
    change(value.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <div className="stack">
      {value.map((m, i) => (
        <div className="row" key={i}>
          <Field
            label="رنگ یا مدل"
            value={m.name}
            onChange={(e) => edit(i, { name: e.target.value })}
          />
          <Field
            type="number"
            min={0}
            label="موجودی مدل"
            value={m.stock}
            onChange={(e) => edit(i, { stock: +e.target.value })}
          />
          <B v="ghost" onClick={() => change(value.filter((_, j) => i !== j))}>
            حذف
          </B>
        </div>
      ))}
      <B
        v="outline"
        disabled={value.length >= 24}
        onClick={() => change([...value, { name: "", stock: 1 }])}
      >
        افزودن رنگ یا مدل
      </B>
    </div>
  );
}

function Content({ s }) {
  const [id, pick] = useState(0),
    b = s.banner || {};
  return (
    <>
      <details className="box">
        <summary>ترتیب صفحهٔ اصلی و بنر</summary>
        {s.sequence.map((n, i) => (
          <div className="row between" key={n}>
            <span>
              {
                [
                  "فرصت‌ها",
                  "پرطرفدارها",
                  "ویدیوها",
                  "تازه‌ها",
                  "غرفه‌ها",
                  "هدیه‌یاب",
                ][n]
              }
            </span>
            <div className="row">
              {n === 5 && (
                <B size="s" v="ghost" onClick={() => act("section", { id: n })}>
                  {s.hidden.includes(n) ? "نمایش" : "پنهان کردن"}
                </B>
              )}
              <B
                size="s"
                v="ghost"
                disabled={!i}
                onClick={() => act("moveSection", { id: n, delta: -1 })}
              >
                بالاتر
              </B>
              <B
                size="s"
                v="ghost"
                disabled={i === 5}
                onClick={() => act("moveSection", { id: n, delta: 1 })}
              >
                پایین‌تر
              </B>
            </div>
          </div>
        ))}
        <Entry
          key={JSON.stringify(b)}
          label="ذخیره بنر اول"
          send={(data) => act("banner", { data })}
        >
          {["caption", "first", "second", "cta"].map((k, i) => (
            <Field
              key={k}
              required
              label={["معرفی", "خط اول", "خط دوم", "دکمه"][i]}
              name={k}
              maxLength={[46, 21, 21, 20][i]}
              defaultValue={
                b[k] ||
                [
                  "بازار دست‌سازه‌ها و خوراکی‌های محلی",
                  "از دستِ سازنده،",
                  "به خانه‌ی تو.",
                  "کشف محصولات",
                ][i]
              }
            />
          ))}
          <label>
            مقصد
            <select name="target" defaultValue={b.target}>
              {["list", "shops", "cities", "deals", "gift"].map((t, i) => (
                <option value={t} key={t}>
                  {["بازار", "غرفه‌ها", "شهرها", "تخفیف‌ها", "هدیه"][i]}
                </option>
              ))}
            </select>
          </label>
          <label>
            عکس
            <select name="image" defaultValue={b.image ?? 4}>
              {["کاسه", "عسل", "حصیر", "شال", "کارگاه سفال"].map((t, i) => (
                <option key={i} value={i}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </Entry>
        <B v="outline" onClick={() => act("banner", { reset: true })}>
          بازگشت به بنر اصلی
        </B>
      </details>
      <details className="box">
        <summary>ویرایش دسته‌ها و هنرها</summary>
        <select
          aria-label="انتخاب دسته"
          value={id}
          onChange={(e) => pick(+e.target.value)}
        >
          {s.tree.map(([title], i) => (
            <option key={i} value={i}>
              {title}
            </option>
          ))}
        </select>
        <Entry
          key={id}
          send={(data) => act("tree", { ...data, id })}
          label="ذخیره دسته"
        >
          <Field
            required
            name="name"
            label="نام دسته"
            defaultValue={s.tree[id][0]}
          />
          <label className="field">
            هنرها را با «،» جدا کن
            <textarea
              name="children"
              rows={4}
              defaultValue={s.tree[id][1]}
              required
            />
          </label>
          <Field name="replace" label="هنر جایگزین در صورت حذف" />
        </Entry>
      </details>
      <details className="box">
        <summary>فعالیت غرفه‌ها و سابقهٔ نشان‌ها</summary>
        {s.shops
          .filter((x) => ["live", "paused"].includes(x.status))
          .map((x) => (
            <div key={x.id} className="row between">
              {x.name}
              <B v="ghost" onClick={() => act("pauseShop", { id: x.id })}>
                {x.status === "live" ? "تعلیق فروش" : "رفع تعلیق"}
              </B>
            </div>
          ))}
        {s.audit.map((x, i) => (
          <p key={i}>
            {date(x.at)} · {x.by} · {shopOf(s, x.shop).name} · {x.action}
          </p>
        ))}
      </details>
    </>
  );
}

function Badges({ x, owner }) {
  if (!owner && !x.badges?.some(Boolean))
    return <p>این غرفه هنوز نشانی دریافت نکرده است.</p>;
  return (
    <div className="cards">
      {[
        "تازه‌نفس",
        "خوش‌قول",
        "پاسخ‌گوی سریع",
        "محبوب مشتریان",
        "بسته‌بندی ممتاز",
        "هنرمند تأییدشده",
        "استادکار",
        "سفارش‌ساز",
        "غرفه برگزیده ماه",
      ].map(
        (name, i) =>
          (owner || x.badges?.[i]) && (
            <div className="box stack badge-detail" key={name}>
              <BadgeCheck color={x.badges?.[i] ? "#00665f" : "#aab5b4"} />
              <b>{name}</b>
              <small>
                {x.badges?.[i] ? "کسب شده" : "کسب نشده"}
                {owner && x.progress?.[i] != null && (
                  <>
                    {" "}
                    · {fa(x.progress[i])} از{" "}
                    {fa([30, 29, 20, 30, 20, 1, 100, 10, 1][i])}
                  </>
                )}
              </small>
              <small>
                {
                  [
                    "کمتر از ۳۰ روز فعالیت",
                    "۹۵٪ ارسال به موقع در ۳۰ سفارش",
                    "میانه پاسخ زیر ۳۰ دقیقه برای ۲۰ گفتگو",
                    "حداقل ۳۰ نظر با میانگین ۴٫۸",
                    "۲۰ ارزیابی با میانگین ۴٫۸",
                    "تأیید تولیدی توسط مدیر",
                    "۱۰۰ سفارش موفق با امتیاز ۴٫۷",
                    "۱۰ ساخت اختصاصی",
                    "انتخاب مدیر",
                  ][i]
                }
              </small>
            </div>
          ),
      )}
    </div>
  );
}

function SalesReport({ s }) {
  const [days, range] = useState(0),
    [shop, select] = useState(""),
    orders = s.orders.filter(
      (o) =>
        (shop === "" || o.shop === +shop) &&
        (!days || o.at >= Date.now() - days * 86400000),
    );
  const { total, net, commission } = ledger(orders);
  return (
    <details className="box">
      <summary>دفتر فروش و تسویه آزمایشی</summary>
      <div className="stack">
        <div className="row wrap">
          <select
            aria-label="بازه گزارش"
            value={days}
            onChange={(e) => range(+e.target.value)}
          >
            <option value="0">همه زمان‌ها</option>
            <option value="7">۷ روز اخیر</option>
            <option value="30">۳۰ روز اخیر</option>
          </select>
          <select
            aria-label="غرفه گزارش"
            value={shop}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">همه غرفه‌ها</option>
            {s.shops.map((sh) => (
              <option key={sh.id} value={sh.id}>
                {sh.name}
              </option>
            ))}
          </select>
        </div>
        <div className="metrics">
          {["تعداد سفارش", "فروش تحویل‌شده", "کارمزد", "خالص"].map((l, i) => (
            <div className="banner stack" key={i}>
              <small>{l}</small>
              <b>{money([orders.length, total, commission, net][i])}</b>
            </div>
          ))}
        </div>
        <small>
          همه مبالغ به تومان هستند. فقط سفارش‌های تحویل‌شده در تسویه محاسبه
          می‌شوند.
        </small>
        {orders.map((o) => (
          <div key={o.id} className="row wrap between">
            <b>{shopOf(s, o.shop).name}</b>
            <span>
              {date(o.at)} · {o.id.slice(0, 6)}
            </span>
            <span>{o.stage < 0 ? "لغو شده" : stages[o.stage]}</span>
            <b>{money(o.total)}</b>
          </div>
        ))}
        {!orders.length && <p>در این بازه سفارشی وجود ندارد.</p>}
      </div>
    </details>
  );
}
