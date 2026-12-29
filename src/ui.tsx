"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { cva } from "class-variance-authority";
import { X, Check, LoaderCircle } from "lucide-react";
import { create } from "zustand";
import { useId, useRef, useEffect, useState } from "react";
import { fa, price, money } from "./domain";
const button = cva("btn", {
  variants: {
    variant: {
      primary: "primary",
      secondary: "secondary",
      outline: "outline",
      ghost: "ghost",
      destructive: "danger",
      link: "link",
      accent: "accent",
    },
    size: { s: "sm", m: "md", l: "lg", xl: "xl" },
  },
  defaultVariants: { variant: "primary", size: "m" },
});
export function B({
  children,
  v,
  size,
  className = "",
  busy = false,
  success = false,
  full = false,
  iconOnly = false,
  ...rest
}: any) {
  return (
    <button
      type="button"
      aria-busy={busy}
      data-full={full}
      data-icon={iconOnly}
      data-success={success}
      className={button({ variant: v, size }) + " " + className}
      {...rest}
      disabled={busy || rest.disabled}
    >
      {busy ? (
        <>
          <LoaderCircle aria-hidden className="animate-spin" />
          <span className="sr-only">در حال پردازش</span>
        </>
      ) : success ? (
        <>
          <Check aria-hidden /> انجام شد
        </>
      ) : (
        children
      )}
    </button>
  );
}
export const useStore = create<any>((set) => ({
  data: null,
  modal: "",
  busy: false,
  msg: "",
  city: "",
  set,
}));
export function Sheet({ title, children }: any) {
  const { modal, set } = useStore();
  const opener = useRef<HTMLElement | null>(
    typeof document === "undefined"
      ? null
      : (document.activeElement as HTMLElement),
  );
  useEffect(
    () => () => {
      const el = opener.current;
      requestAnimationFrame(() => {
        if (el?.isConnected && !useStore.getState().modal)
          el.focus({ preventScroll: true });
      });
    },
    [],
  );
  return (
    <Dialog.Root open={!!modal} onOpenChange={(b) => !b && set({ modal: "" })}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="sheet" aria-describedby={undefined}>
          <div className="row between">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label="بستن">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Photo({ p, n = p?.img || 0, className = "", idx = 0 }: any) {
  let src = p?.pics?.[idx] || p?.pics?.[0];
  return (
    <div
      role="img"
      aria-label={p?.title || "دست‌آورد"}
      className={"photo " + className}
      style={
        src || n < 4
          ? { backgroundImage: "url(" + (src || "/media/" + n + ".webp") + ")" }
          : {
              backgroundImage: "url(/media/grid.png)",
              backgroundSize: "409% 409%",
              backgroundPosition:
                (((n - 4) % 4) * 100) / 3 +
                "% " +
                (Math.floor((n - 4) / 4) * 100) / 3 +
                "%",
            }
      }
    />
  );
}
export function Price({ p }: any) {
  return (
    <div className="cost">
      {p.off > 0 && <del>{money(p.price)}</del>}{" "}
      <strong>{money(price(p))}</strong> <small>تومان</small>
    </div>
  );
}
export function Countdown({ end }) {
  let [now, t] = useState(Date.now());
  useEffect(() => {
    let a = setInterval(() => t(Date.now()), 1000);
    return () => clearInterval(a);
  }, []);
  let x = Math.max(0, Math.floor((end - now) / 1000));
  return (
    <span dir="ltr">
      {[Math.floor(x / 3600), Math.floor(x / 60) % 60, x % 60]
        .map((n) => fa(String(n).padStart(2, "0")))
        .join(" : ")}
    </span>
  );
}
export function Logo() {
  return (
    <a className="brand row" href="#home">
      <img src="/mark.svg" alt="" width="44" />
      دست‌آورد
    </a>
  );
}
export function Field({ label, hint, error, onChange, onBlur, ...props }: any) {
  const id = useId(),
    [issue, show] = useState("");
  function validate(el: HTMLInputElement) {
    const v = el.validity;
    show(
      v.valid
        ? ""
        : v.valueMissing
          ? "این بخش را کامل کن."
          : v.rangeUnderflow
            ? "حداقل مقدار " + fa(el.min) + " است."
            : v.rangeOverflow
              ? "حداکثر مقدار " + fa(el.max) + " است."
              : v.stepMismatch
                ? "یک مقدار مجاز انتخاب کن."
                : "قالب ورودی را بررسی کن.",
    );
  }
  const problem = error || issue;
  return (
    <label className="field">
      {label}
      <input
        {...props}
        aria-invalid={!!problem}
        aria-describedby={problem || hint ? id : undefined}
        onInvalid={(e) => validate(e.currentTarget)}
        onChange={(e) => {
          if (issue) validate(e.currentTarget);
          onChange?.(e);
        }}
        onBlur={(e) => {
          validate(e.currentTarget);
          onBlur?.(e);
        }}
      />
      {(problem || hint) && (
        <small id={id} role={problem ? "alert" : undefined}>
          {problem || hint}
        </small>
      )}
    </label>
  );
}

type Query = {
  title: string;
  initial: string;
  confirm: boolean;
  resolve: (v: string | null) => void;
  opener: HTMLElement | null;
};
const useQuery = create<{ current: Query | null }>(() => ({ current: null }));
export function ask(title: string, initial: any = "", confirm = false) {
  return new Promise<string | null>((resolve) =>
    useQuery.setState({
      current: {
        title,
        initial: String(initial ?? ""),
        confirm,
        resolve,
        opener: document.activeElement as HTMLElement,
      },
    }),
  );
}
export function Question() {
  const q = useQuery((x) => x.current);
  if (!q) return null;
  const finish = (answer: string | null) => {
    useQuery.setState({ current: null });
    q.resolve(answer);
    requestAnimationFrame(() => q.opener?.focus({ preventScroll: true }));
  };
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) finish(null);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay question-overlay" />
        <Dialog.Content
          className="sheet question"
          dir="rtl"
          aria-describedby={undefined}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const text = q.confirm
                ? "yes"
                : String(
                    new FormData(e.currentTarget).get("body") || "",
                  ).trim();
              if (text) finish(text);
            }}
          >
            <Dialog.Title>{q.title}</Dialog.Title>
            {!q.confirm && (
              <Field
                name="body"
                label="پاسخ"
                defaultValue={q.initial}
                required
                maxLength={1000}
                pattern=".*\S.*"
              />
            )}
            <div className="row">
              <B type="submit" v={q.confirm ? "destructive" : "primary"}>
                تأیید
              </B>
              <B v="ghost" onClick={() => finish(null)}>
                انصراف
              </B>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
