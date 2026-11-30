---
last_verified: 2026-11-30
source_files: prisma/schema.prisma, scripts/seed-advising.ts, tests/e2e/access-control.spec.ts, src/app/(advising)/exams/exam-entry.mode.ts, src/app/(advising)/grades/grades-form-state.ts, src/app/_components/form-sheet.tsx, src/app/_components/responsive-table.tsx, src/app/_components/use-mobile.ts, src/app/admin/catalog/exams/_components/exam-occurrences-table.tsx, src/app/(advising)/exams/exam-entry.vm.tsx, src/app/(advising)/grades/grades.vm.tsx, src/app/(advising)/exams/_components/exam-results-table.tsx, src/app/(advising)/exams/exam-entry.view.tsx, src/app/(advising)/grades/grades.view.tsx, src/constants/test-ids.ts, test/fakes/in-memory-exam-data.ts, src/app/(advising)/profile/profile-form.view.tsx, src/app/(advising)/profile/profile-form.vm.tsx, src/modules/advising/domain/models.ts, src/modules/advising/domain/ports.ts, src/modules/advising/domain/errors.ts, src/modules/advising/domain/capabilities.ts, src/modules/advising/application/exam-admin.ts, src/modules/advising/application/exam-entry.ts, src/modules/advising/application/school-grade.ts, src/modules/advising/application/term-catalog.ts, src/modules/advising/application/catalog-admin.ts, src/modules/advising/application/study-profile.ts, src/modules/advising/presentation/exam-schemas.ts, src/modules/advising/presentation/messages.ts, src/modules/advising/infrastructure/prisma-exam-budget-repository.ts, src/modules/advising/infrastructure/prisma-exam-entry-repository.ts, src/modules/advising/infrastructure/prisma-school-grade-repository.ts, src/modules/advising/infrastructure/prisma-term-repository.ts, src/server/container.ts, src/app/(advising)/exams/page.tsx, src/app/(advising)/grades/page.tsx, src/app/admin/catalog/exams/page.tsx, src/app/admin/catalog/exams/[examId]/page.tsx, src/app/admin/catalog/terms/page.tsx
---

# رفتار: دادهٔ آزمون، کارنامه و نمرات ترمیم

## کاربر الان چه کار می‌کند

- دانش‌آموز در `/exams` فهرست آزمون‌های دارای بودجه را می‌بیند که پایه و رشتهٔ
  پروفایل او را دارند (فقط ردیف‌های `examDate != null`، جدیدترین اول). آزمون را
  انتخاب می‌کند، تراز و ردیف‌های درس‌به‌درس (درصد، غلط/کل/نزده، وضعیت زمان، نوع
  خطا، حداکثر ۳ فصل ضعیف از فصل‌های همان بودجه) را وارد و ذخیره می‌کند.
- همان دانش‌آموز با دوباره‌ذخیرهٔ همان آزمون، همان ردیف نتیجه را به‌روز می‌کند؛
  ردیف درس اضافه نمی‌شود.
- در همان `/exams` جدول «کارنامه‌های ثبت‌شده» فقط کارنامه‌های خود او را نشان
  می‌دهد (آزمون و تاریخ، تراز، تعداد دروس ثبت‌شده، آخرین ویرایش)؛ اگر کارنامه‌ای
  نباشد حالت خالی صادق نمایش داده می‌شود. فرم به‌طور پیش‌فرض بسته است: «افزودن
  کارنامه» حالت ثبت تازه با آزمون خالی باز می‌کند، «ویرایش» هر ردیف همان آزمون را
  با مقادیر ذخیره‌شده پر می‌کند، و «بستن» / «لغو ویرایش» فرم را می‌بندد و انتخاب
  آزمون را پاک می‌کند. بعد از ذخیرهٔ موفق، پیام موفقیت نمایش داده می‌شود، فرم
  بسته و فیلدها پاک می‌شوند و ردیف تازه از سرور دوباره خوانده می‌شود.
- در موبایل (عرض کمتر از `md`) همان فرم به‌شکل شیت پایین‌کشویی باز می‌شود و
  «کارنامه‌های ثبت‌شده» به‌جای جدول، فهرست کارتی همان فیلدها را نشان می‌دهد؛
  هیچ اسکرول افقی لازم نیست. روی دسکتاپ فرم درون صفحه و جدول باقی می‌ماند.
- دانش‌آموز در `/grades` نمرات ترمیم را وارد می‌کند. فرم فقط برای `goalType`
  برابر `termim` یا `both` فعال است؛ ترم از فهرست `Term`های فعال انتخاب می‌شود و
  نمرهٔ همان `(ترم، درس)` به‌روز می‌شود، نه تکرار.
- جدول «نمرات ثبت‌شده» همهٔ ترم‌های همان دانش‌آموز را نشان می‌دهد (درس، ترم،
  نمره و مقیاس، آخرین ویرایش). فرم پیش‌فرض بسته است: «افزودن نمره» فرم خالی باز
  می‌کند، «ویرایش» هر ردیف مقادیرش را در همان فرم می‌ریزد، «لغو ویرایش» به فرم
  خالی برمی‌گردد و «بستن» آن را می‌بندد. بعد از ذخیره، پیام موفقیت می‌آید، فرم
  بسته و فیلدها پاک می‌شوند؛ ذخیرهٔ دوباره ردیف را جایگزین می‌کند و تعداد ردیف‌ها
  ثابت می‌ماند. در موبایل فرم شیت پایین‌کشویی است و «نمرات ثبت‌شده» فهرست کارتی
  با همان فیلدها و دکمهٔ «ویرایش» هر ردیف نمایش داده می‌شود.
- هدف تحصیلی در `/profile` با سه گزینهٔ «کنکور / ترمیم / کنکور و ترمیم»
  (`konkur` / `termim` / `both`) انتخاب می‌شود؛ هر مقدار دیگر با
  `هدف تحصیلی نامعتبر است` روی همان فیلد رد می‌شود. پاک‌کردن هدف مجاز است و
  `/grades` را به حالت غیرفعال با لینک `/profile` برمی‌گرداند.
- ادمین در `/admin/catalog/exams` آزمون دارای بودجه می‌سازد: منتشرکننده، پایه و
  رشته از کاتالوگ دیتابیس انتخاب می‌شوند (منتشرکننده = ردیف‌های قدیمی `Exam` بدون
  تاریخ، پایه = `Grade`، رشته = `Field`)؛ اگر کاتالوگی خالی باشد فرم با لینک به
  همان کاتالوگ غیرفعال می‌ماند. بعد از ثبت به ویرایشگر همان آزمون می‌رود.
- در `/admin/catalog/exams/[examId]` مشخصات آزمون (عنوان، منتشرکننده، پایه، رشته،
  تاریخ، جلد) ویرایش می‌شود و بودجهٔ دروس و ضریب‌ها جداگانه جایگزین می‌شوند؛ کد آزمون
  ثابت است. فهرست «آزمون‌های دارای بودجه» بالای صفحهٔ فهرست است.
- ادمین در `/admin/catalog/terms` ترم‌ها را می‌سازد، تغییر نام می‌دهد، بازنشانی و
  دوباره فعال می‌کند.

## چطور رفتار می‌شود

- ساخت آزمون: کد از `publisher`، `grade` و `examDate` (حروف کوچک، فاصله→`-`،
  حذف کاراکترهای غیرحرفی) ساخته می‌شود؛ کد تکراری `code_conflict` (۴۰۹) و بدون
  نوشتن است. همهٔ فیلدها در use case اعتبارسنجی می‌شوند و فقط
  `catalog:manage` اجازهٔ نوشتن دارد. مقدار خارج از کاتالوگ با
  `publisher_invalid` / `grade_invalid` / `field_invalid` (۴۲۲، همان فیلد فرم)
  رد می‌شود، حتی اگر فرم دستکاری شود؛ تغییر نام ردیف کاتالوگ غیربازگشتی است.
- ویرایش مشخصات: تغییر رشته وقتی مجاز است که همهٔ دروس موجود در بودجه‌ها و
  ضریب‌ها با رشتهٔ جدید هم‌خوان باشند؛ در غیر این صورت `exam_scope_conflict`
  (۴۲۲، فیلد `field`) و هیچ ردیفی بازنویسی نمی‌شود.
- دامنهٔ درس در ویرایشگر: فهرست دروس و اعتبارسنجی سروری فقط دروس همان رشتهٔ آزمون
  را می‌پذیرد (`fieldLabels` خالی = عمومی)؛ درس بیرون از رشته
  `subject_out_of_field` (۴۲۲، فیلد `subject`).
- جایگزینی ردیف/ضریب برای شناسهٔ ناموجود `not_found` است، نه خطای داخلی.
- کارنامه: `SaveExamEntryUseCase` فقط نقش `student` را می‌پذیرد
  (`exam:write`)، درصد ۰..۱۰۰ و غلط/نزده ≤ کل را چک می‌کند، کلید تکراری
  `(subject, volume)` را رد می‌کند و هر شناسهٔ فصل ضعیف باید در مجموعهٔ
  `chaptersForExam` باشد؛ در غیر این صورت `weak_chapter_out_of_scope` و بیش از ۳
  فصل `too_many_weak_chapters`، هر دو بدون نوشتن. اگر پایه یا رشتهٔ پروفایل
  دانش‌آموز با آزمون نخوانَد، ذخیره با `exam_out_of_profile` (۴۲۲، فیلد `exam`)
  و بدون نوشتن رد می‌شود.
- دامنهٔ فصل: برای هر ردیف بودجه، جلد ۱/۲/۳ به پایه‌های دهم/یازدهم/دوازدهم نگاشت
  می‌شود و جلد `null` یعنی پایهٔ خود آزمون؛ فصل‌ها از کاتالوگ `Chapter` با همان
  درس/پایه/رشته خوانده می‌شوند.
- نمرات ترمیم: برچسب ترم باید ردیف فعال `Term` باشد؛ در غیر این صورت
  `term_invalid` (۴۲۲) با فیلد `term` و بدون نوشتن. چون `SchoolGrade.term` برچسب
  را ذخیره می‌کند، تغییر نام ترم روی ردیف‌های قبلی اثر ندارد (غیربازگشتی).
- ذخیرهٔ کارنامه در یک تراکنش: `StudentExamResult` با کلید یکتای
  `(studentId, examId)` upsert می‌شود و ردیف‌های `StudentExamSubjectResult` قبلی
  حذف و دوباره درج می‌شوند؛ پس تعداد ردیف‌ها ثابت می‌مانَد.
- حذف آزمون: بودجه‌ها، ضریب‌ها، نتایج و ردیف‌های درس با cascade حذف می‌شوند.
- seed: `scripts/seed-advising.ts` هشت آزمون قلمچی ۱۲ تجربی پاییز ۱۴۰۵ را با کد
  ثابت upsert می‌کند (۱۳ ردیف بودجه + ۹ ضریب برای هر آزمون، ۲ ترم، درس
  `zamin`). جایگزینی دوباره همان تعداد را نگه می‌دارد؛ ردیف `volume = null` با
  `findFirst` تشخیص داده می‌شود چون PG مقدار NULL را در unique یکتا نمی‌شمارد.

## F4 — سرنوشت سطح قدیمی آزمون

سطح قدیمی نشرکننده (`EXAM_CONFIG` و CRUD `Exam` بدون تاریخ) **نگه داشته شد**، نه
حذف؛ چون ثبت سریع تراز در پروفایل (`study-profile.ts`، `catalogs.listExams` و
`catalogs.findExam`) و جدول کاتالوگ ادمین (`catalog-admin.ts`) هنوز همین ردیف‌ها
را می‌خوانند و هیچ داده‌ای در این تغییر حذف نشده است. ردیف‌های دارای `examDate`
در بخش «آزمون‌های دارای بودجه» دیده می‌شوند و ردیف‌های قدیمی در جدول پایین صفحه
دست‌نخورده می‌مانند.

## حالت‌های خطا و خالی

- پروفایل بدون پایه/رشته: `/exams` حالت «پروفایل کامل نیست» و `/grades` فرم
  غیرفعال نشان می‌دهد؛ هر دو لینک `/profile` دارند و آزمون بدون پایه/رشته هم به
  همان لینک اشاره می‌کند.
- seed دمو پروفایل دانش‌آموز `student` را روی «دوازدهم / علوم تجربی» و هدف
  `termim` همگرا می‌کند تا با آزمون‌های seed‌شده هم‌خوان باشد و فرم `/grades`
  قابل تمرین باشد؛ اجرای دوبارهٔ seed ردیف کهنه را اصلاح می‌کند.
- خواندن ناموفق: هر صفحه پیام خطای خواندن دارد (`readFailed`) و داده‌ی خالی جای
  آن نمی‌گذارد.
- بدون آزمون یا بدون ترم فعال: حالت خالی با متن فارسی؛ هیچ کنترل بی‌عمل نیست.
