export function HomeHero() {
  return (
    <section className="relative flex flex-col justify-between gap-8 overflow-hidden rounded-2xl bg-linear-to-bl from-brand-600 to-brand-800 px-6 py-7 text-white md:px-8 md:py-9">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-14 -left-10 size-40 rounded-full bg-accent-400/20 md:size-56"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -bottom-16 size-44 rounded-full bg-white/10 md:size-60"
      />
      <div className="relative flex items-center justify-between gap-3">
        <p className="text-xl font-bold" translate="no">
          mr-dan<span className="text-accent-400">.</span>
        </p>
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs text-white/90">
          مشاور تحصیلی هوشمند
        </span>
      </div>
      <div className="relative">
        <h1 className="max-w-md text-3xl font-bold text-balance md:text-4xl">
          برنامهٔ امروزت، همین‌جا.
        </h1>
        <p className="mt-3 max-w-md text-sm leading-7 text-white/90">
          تکلیف‌ها، برنامهٔ مطالعه، وقت آزاد و تغذیه — بدون دفتر و
          یادداشت‌های پراکنده.
        </p>
      </div>
    </section>
  );
}
