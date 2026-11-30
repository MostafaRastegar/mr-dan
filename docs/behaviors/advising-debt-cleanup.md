---
last_verified: 2026-11-30
source_files: tests/e2e/advising-auth.spec.ts, tests/e2e/advising-planning.spec.ts, tests/e2e/knowledge-flow.spec.ts, src/app/(advising)/advising-nav.view.tsx, README.md
---

# رفتار: بدهی و همگام‌سازی فاز ۵.۶

## کاربر الان چه کار می‌کند

هیچ تغییر رفتاری در فیچرهای محصول اضافه نشده؛ فقط دو رفتار موجود دوباره در دسترس و تست‌پذیر شده‌اند: خروج از حساب روی دسکتاپ، و مجموعهٔ تست‌های e2e که اکنون با UI واقعی هم‌خوان است.

## چطور رفتار می‌شود

- وقتی کاربر دسکتاپ روی ریل ناوبری است، دکمهٔ «خروج» انتهای ریل دیده می‌شود؛ قبلاً خروج فقط در هدر موبایل بود و دسکتاپ راهی برای پایان نشست نداشت.
- وقتی کاربر موبایل است، همان دکمهٔ خروج در هدر بالای صفحه می‌ماند.
- پیام موفقیت پروفایل دقیقاً «ذخیره شد.» است (نه «پروفایل ذخیره شد.»).
- فرم وقت آزاد و فرم برنامه‌ریزی تکلیف داخل `FormSheet` باز می‌شوند: اول دکمهٔ «ثبت وقت آزاد» یا «افزودن برنامه»، بعد فرم. موفقیت شیت را می‌بندد و پنل روز با `router.refresh()` به‌روز می‌شود.
- منوی نسخهٔ lite هیچ‌کدام از `nav-budget` و `nav-study` را ندارد؛ `/budget` فقط با URL مستقیم باز می‌شود.
- knowledge-flow با ادمینِ ساخته‌شده با `scripts/create-user.ts` اجرا می‌شود، چون ثبت‌نام تنها student/counselor می‌سازد و `/admin/knowledge` به `rag:manage` نیاز دارد.

## چه کاری نمی‌کند

- رفتار محصول تغییر نکرده جز رفع نبودِ خروج روی دسکتاپ.
- سویپ ده‌ها سند کهنهٔ از پیش موجود در `docs/behaviors/` انجام نمی‌شود؛ فقط سندهای لمس‌شده باید به‌روز باشند.
- هیچ `test.skip`/`test.fixme` تازه‌ای برای سبزکردن تست‌ها اضافه نشده و هیچ assertion شل نشده است.

## Files touched

- `tests/e2e/advising-auth.spec.ts`
- `tests/e2e/advising-planning.spec.ts`
- `tests/e2e/knowledge-flow.spec.ts`
- `src/app/(advising)/advising-nav.view.tsx`
- `README.md`
- `docs/behaviors/advising-debt-cleanup.md`

## Verification

- `pnpm typecheck` → 0
- `pnpm lint` → 0
- `pnpm test` → 505 passed (72 files), exit 0
- `pnpm build` → 0
- `E2E_ENABLED=true pnpm test:e2e --workers=1` → 28 passed / 3 skipped / 0 failed, exit 0
