import { Button } from "antd";
import Link from "next/link";

export function HomeActions() {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <Button type="primary" size="large" href="/register" block>
          ساخت حساب
        </Button>
        <Button size="large" href="/login" block>
          ورود
        </Button>
      </div>

      <nav
        aria-label="پیوندهای دیگر"
        className="flex flex-wrap gap-x-4 gap-y-2 text-xs"
      >
        <Link href="/chat" className="text-slate-500 hover:text-brand-700">
          چت هوشمند
        </Link>
        <Link
          href="/admin/knowledge"
          className="text-slate-500 hover:text-brand-700"
        >
          پنل دانش
        </Link>
        <Link href="/api-docs" className="text-slate-500 hover:text-brand-700">
          اسناد API
        </Link>
      </nav>
    </div>
  );
}
