import type { ReactNode } from "react";

const TAGLINE =
  "برنامهٔ مطالعه، تکلیف‌ها و مشاورهٔ هوشمند — همه در یک جا، هر روز.";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-cream lg:grid lg:grid-cols-2">
      <section className="relative overflow-hidden bg-linear-to-bl from-brand-600 to-brand-800 px-5 py-8 text-white lg:flex lg:flex-col lg:justify-between lg:px-10 lg:py-12">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -left-10 size-48 rounded-full bg-accent-400/20 lg:size-72"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -bottom-20 size-56 rounded-full bg-white/10 lg:size-80"
        />
        <p className="relative text-2xl font-bold" translate="no">
          mr-dan<span className="text-accent-400">.</span>
        </p>
        <div className="relative mt-3 lg:mt-0">
          <p className="max-w-sm text-sm leading-7 text-white/90 lg:text-base">
            {TAGLINE}
          </p>
        </div>
      </section>

      <section className="flex items-center justify-center px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
        <div className="w-full max-w-md rounded-2xl border border-hairline bg-white p-5 sm:p-8">
          {children}
        </div>
      </section>
    </main>
  );
}
