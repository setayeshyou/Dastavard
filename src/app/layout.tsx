import "./style.css";
export const metadata = {
  title: "دست‌آورد | بازار دست‌سازه‌ها و خوراکی‌های محلی",
  description: "از دستِ سازنده، به خانه‌ی تو.",
  icons: { icon: "/mark.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html dir="rtl" lang="fa">
      <body>{children}</body>
    </html>
  );
}
