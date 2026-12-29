import React from "react";
import {
  B,
  Field,
  Logo,
  Photo,
  Price,
  Sheet,
  useStore,
  Countdown,
} from "../src/ui";
import { Card } from "../src/market";
import { Heart, Plus, ChevronLeft } from "lucide-react";
import { seed, profile } from "../src/domain";
import "../src/app/design.css";
export default { title: "دست‌آورد/اجزای مشترک" };
export function Buttons() {
  return (
    <div dir="rtl" className="stack">
      <Logo />
      {[
        "primary",
        "secondary",
        "outline",
        "ghost",
        "destructive",
        "link",
        "accent",
      ].map((v) => (
        <div key={v}>
          <h3>{v}</h3>
          {["s", "m", "l", "xl"].map((size) => (
            <div className="row wrap" key={size}>
              <B size={size} v={v}>
                ثبت آگهی
              </B>
              <B size={size} v={v} disabled>
                غیرفعال
              </B>
              <B size={size} v={v} busy />
              <B size={size} v={v} success />
              <B v={v} size={size} iconOnly aria-label="ذخیره">
                <Heart />
              </B>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
export function Forms() {
  return (
    <div dir="rtl" className="stack">
      {[36, 44, 52].map((height) => (
        <div key={height} className="grid2">
          <Field
            style={{ height }}
            label="نام محصول"
            placeholder="نام محصول را بنویس"
          />
          <Field
            style={{ height }}
            label="قیمت (تومان)"
            defaultValue="۱٬۵۰۰٬۰۰۰"
          />
          <Field disabled label="غیرفعال" />
          <Field readOnly defaultValue="لالجین" label="فقط خواندنی" />
        </div>
      ))}
    </div>
  );
}
export function Product() {
  const [ready, set] = React.useState(false);
  React.useEffect(() => {
    const state = seed();
    useStore.setState({ data: { ...state, me: profile(), u: "" } });
    set(true);
  }, []);
  return ready ? (
    <div className="cards" dir="rtl">
      {seed()
        .items.slice(0, 4)
        .map((p, i) => (
          <Card key={p.id} p={{ ...p, available: i ? p.stock : 0 }} />
        ))}
    </div>
  ) : null;
}
export function Feedback() {
  const { modal, set } = useStore();
  return (
    <div dir="rtl" className="box stack">
      <Field
        label="نام غرفه"
        error="نام غرفه قبلاً استفاده شده است."
        defaultValue="کارگاه آبی"
      />
      <Field label="شناسه" hint="حروف کوچک انگلیسی و عدد" required />
      <label className="field">
        انتخاب شهر
        <select>
          <option>لالجین</option>
          <option>اصفهان</option>
        </select>
      </label>
      <div className="row wrap">
        <button className="chip" aria-pressed>
          فیروزه‌ای
        </button>
        <button className="chip">سفید</button>
        <button className="chip" disabled>
          ناموجود
        </button>
      </div>
      <B full onClick={() => set({ modal: "preview" })}>
        <Plus /> پیش‌نمایش پنجره <ChevronLeft />
      </B>
      {modal && (
        <Sheet title="اطلاعات بیشتر">
          <div dir="rtl">
            <p>برای بستن از کلید Escape استفاده کن.</p>
            <B onClick={() => set({ modal: "" })}>متوجه شدم</B>
          </div>
        </Sheet>
      )}
      <Countdown end={Date.now() + 3600000} />
    </div>
  );
}
