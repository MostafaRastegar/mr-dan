# Roadmap: advising-roadmap-5x — فازهای ۵.۶ تا ۵.۱۱

ادامهٔ `docs/plan/phases.md` §۵.۱–۵.۵ بدون تغییر شماره‌ها. این سند فقط نقشهٔ راه است؛ هر فاز پیش از اجرا پلن مستقل خودش را با Contract، AC کامل و Manual Smoke می‌گیرد. ترتیب اجرا: دقیقاً یکی‌یکی.

Prior findings: `.opencode/reviews/counselor-roster-separation.md`, `.opencode/reviews/exam-data-foundation.md`

از بازبینی‌ها (قید می‌شوند، نه تکرار):
- manual_smoke تأییدنشده پلن‌های قبلی + `next-server` گیرکرده روی پورت ۳۰۰۰ باعث «e2e قابل‌اجرا نبود» شده — بدهی فرایندی فاز ۵.۶.
- `createOccurrence` نقشهٔ P2002 → `ExamCodeConflictError` ندارد (check-then-create؛ رخداد هم‌زمان = `internal_error`). قاعدهٔ تکرارپذیر برای فازهای آینده: هر create با unique constraint باید P2002 را در adapter نگاشت کند.

## قواعد سراسری همهٔ فازها

- ممنوع همیشگی: scheduler، pgvector/Redis/BullMQ، Telegram/scraper.
- `application` هرگز `infrastructure` را import نمی‌کند؛ نقطهٔ اتصال فقط `src/server/container.ts`.
- هر فاز: به‌روزرسانی `README.md` + یک behavior doc تازه در `docs/behaviors/` + ثبت ردیف فاز در `docs/plan/phases.md`.
- هر فاز دارای UI جدید: گیت UI-first دو مرحله‌ای (ماک → دموی انسان → بک‌اند) طبق `AGENTS.md`.
- قبل از گزارش هر فاز: `secret-audit`؛ دروازهٔ پایانی همیشه `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
- اضافه‌کردن dependency فقط با ذکر صریح در پلن فاز و تأیید انسان.

---

## ۵.۶ — بدهی و همگام‌سازی (S)

**هدف:** پاک‌کردن بدهی فرایندی تا گیت‌های فازهای بعد قابل‌اتکا باشند.

**در محدوده:**
- بستن دو state کهنهٔ workflow: `advisor-program.orchestrator.json` (phase=verify، تا حدی با commit `7a895e7` جلوتر رفته) و `lite-edition.orchestrator.json` (blocker «B1 منتظر S5» — S5 تحویل شده). هرکدام یا confirm/close با evidence یا آرشیو با دلیل.
- ۵ مشخصهٔ e2e کهنه: هرکدام یا اصلاح به رفتار فعلی یا حذف رسمی با ثبت در README (همان بخش «stale specs»).
- سیاست بدهی behavior-docs (۱۰۲ سند کهنه): یک قاعدهٔ ثبت‌شده (بخش کوتاه README + سخت‌گیری `mro-doctor --docs` فقط روی فایل‌های لمس‌شده). سویپ کامل این فاز نیست.
- شکار هم‌زمان: پروسهٔ dev گیرکرده (پورت ۳۰۰۰) و اعتبار manual_smokeهای باز دو بازبینی.

**خارج از محدوده:** هر تغییر رفتار محصول؛ سویپ ۱۰۲ سند؛ دست‌زدن به کد محصول جز برای رفع مستقیم مشخصه‌های e2e.

**تصمیمات قابل‌تعویق:** روش آرشیو stateها (بستن درجا vs. انتقال به بخش «خارج از فاز ۵»).

**وابستگی:** ندارد — شروع‌کنندهٔ زنجیره.

**دروازه:** `pnpm test` بدون مشخصهٔ کهنه؛ `node .opencode/scripts/mro-doctor.mjs` exit 0؛ `E2E_ENABLED=true pnpm test:e2e` روی سرویس زنده سبز؛ هر state بسته با evidence در خود فایل.

**اسکیل‌ها:** `mro-project-stack`, `mro-testing-parity` (`mr-dan-testing-parity`), `mro-behavior-docs`.

**حجم:** S

**پیش‌نویس AC:**
- هر دو orchestrator state کهنه یا بسته با evidence یا با دلیل آرشیو شده‌اند — verify: `manual: بازکردن هر دو json و دیدن وضعیت/تاریخ`
- `pnpm test:e2e` دیگر مشخصهٔ fail/skip کهنه ندارد — verify: `E2E_ENABLED=true pnpm test:e2e`
- سیاست behavior-docs در README یک‌بند ساده ثبت شده — verify: `grep -i "behavior doc" README.md`
- `mro-doctor` exit 0 — verify: `node .opencode/scripts/mro-doctor.mjs`

---

## ۵.۷ — اسنپ‌شات کامل دانش‌آموز برای مشاور (L)

**هدف:** مشاور همه‌چیز دانش‌آموزِ خودش را یک‌جا ببیند: پروفایل، برنامهٔ مدرسه، پلن مطالعه + پایبندی، تکالیف، جلسات مطالعه/زمان، تغذیه، اوقات فراغت، و حالا کارنامه/نمره/تراز و آزمون‌ها. منبع برنامه‌ریزی مشاور و بعدها دستیار AI همین صفحه است.

**در محدوده:**
- گسترش `src/app/(advising)/counselor/students/[studentId]/` با بخش‌های جدید: کارنامهٔ آزمون‌ها (بخوانش `StudentExamResult`/`StudentExamSubjectResult`)، نمرات ترمیم (`SchoolGrade`)، تاریخچهٔ تراز، تاریخچهٔ جلسات مطالعه (`StudySession`) و زمان.
- ریل مالکیت: هر خواندن از `assertCounselorOfStudent` (`src/server/advising-guards.ts`) می‌گذرد؛ دانش‌آموزِ خارج از گروه = خطای مالکیت.
- جداسازی read-only vs write: این فاز فقط خواندنی است؛ نوشتن از مسیرهای موجود (اکشن‌های صفحات خود دانش‌آموز) می‌ماند.
- گیت UI-first با همان قراردادهای port/type واقعی و فیک‌های `test/fakes/`.

**خارج از محدوده:** نمودار (echarts مال فاز ۵.۹)، هر mutation جدید، تغییر schema، محاسبهٔ جدید تحلیلی (فقط نمایش دادهٔ ثبت‌شده)، صفحهٔ تجمیع‌گر `StudentContext` (فاز ۵.۸).

**تصمیمات قابل‌تعویق:** تفکیک بخش کارنامه به زیرصفحهٔ جدا اگر صفحه از ~۴۰ خط page عبور کرد؛ ترتیب بخش‌ها.

**وابستگی:** ۵.۶. دادهٔ ۵.۲/۵.۳/۵.۵ موجود است؛ بدون migration.

**دروازه:** دموی انسان روی گیت UI (اسکرین‌شات همهٔ حالت‌ها: خالی/لودینگ/خطا/موفق، RTL، ریسپانسیو)؛ سپس `pnpm typecheck && pnpm lint && pnpm test && pnpm build` سبز؛ تست دسترسی: مشاورِ غیرمالک → خطا.

**اسکیل‌ها:** `mr-dan-architecture`, `mr-dan-frontend`, `mr-dan-persistence`, `mr-dan-feature-workflow`, `mr-dan-testing-parity`.

**حجم:** L (بخش‌های view موجود همین مسیر ≈ ۱۲۵۵ خط است؛ اضافه‌شدن کارنامه/تراز/جلسات از آن عبور می‌کند)

**پیش‌نویس AC:**
- وقتی مشاورِ مالک `/counselor/students/{id}` را باز می‌کند، هر ۹ بخش (پروفایل … تراز) با دادهٔ واقعی رندر می‌شود — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/ -g "student snapshot"`
- وقتی مشاورِ غیرمالک id می‌دهد، خطای مالکیت می‌بیند نه داده — verify: `pnpm test -k ownership`
- وقتی دانش‌آموز کارنامه/نمره ندارد، بخش خالیِ گویا می‌بیند نه خطا — verify: `pnpm test -k snapshot_empty`
- هیچ mutation جدیدی در این فاز وجود ندارد — verify: `manual: diff فاز فقط view/page/use-case خواندنی دارد`
- گیت UI: تأیید کتبی انسان قبل از سیم‌کشی به بک‌اند — verify: `manual: ثبت اسکرین‌شات و تأیید`

---

## ۵.۸ — تجمیع‌گر `StudentContext` (M)

**هدف:** یک read model لایهٔ application که کل تصویر دانش‌آموز (همان واقعیت‌های ۵.۷ + ظرفیت/وزن‌های `ExamSubjectBudget`/`ExamSubjectWeight`) را یک‌جا می‌سازد؛ مصرف‌کننده: UI مشاور و بعدها mapper پرامپت AI.

**در محدوده:**
- `src/modules/advising/application/student-context.ts` (use case تجمیع) + port در `domain/ports.ts` + فیک در `test/fakes/` + اتصال در `container.ts`.
- بازگرداندن دیتا از طریق ترکیب repositoryهای موجود؛ بدون import از `infrastructure`/`@prisma/client`.
- سیم‌کشی مجدد مسیر خواندن ۵.۷ به این use case (رفکتور، رفتار ثابت).

**چرا فاز جدا و نه داخل ۵.۷:** ۵.۷ با بخش‌های view موجود همین حالا L می‌شود (≈۱۲۵۵+ خط فقط در `_components`)؛ چسباندن تجمیع‌گر (≈۲۰۰–۴۰۰ خط application + فیک + تست) آن را پرسنگ‌پاره و گیت UI و رفکتور را در یک review قاطی می‌کند. ۵.۸ بدون UI و بدون migration، رفکتور خالص با پوشش تست است.

**خارج از محدوده:** هر تغییر UI و schema؛ mapper پرامپت (فاز ۵.۱۱)؛ کش لایه‌ای.

**تصمیمات قابل‌تعویق:** شکل خروجی (یک شیء درخت‌وار vs. بخش‌بخش)؛ اینکه آیا ظرفیت/وزن از همین فاز داخل context است یا در ۵.۱۱ اضافه می‌شود.

**وابستگی:** ۵.۷ (رفکتور مسیر خواندن آن)؛ دادهٔ ۵.۵ برای ظرفیت/وزن.

**دروازه:** `pnpm typecheck && pnpm lint && pnpm test && pnpm build` سبز؛ تست معماری لایه‌ها سبز؛ رفتار صفحهٔ ۵.۷ با `pnpm test:e2e` دست‌نخورده.

**اسکیل‌ها:** `mr-dan-architecture`, `mr-dan-feature-workflow`, `mr-dan-testing-parity`.

**حجم:** M

**پیش‌نویس AC:**
- `StudentContext` کل واقعیت‌های ۵.۷ + بودجه/وزن را با یک فراخوانی برمی‌گرداند — verify: `pnpm test -k student-context`
- `grep -r "infrastructure" src/modules/advising/application/student-context.ts` خالی — verify: `pnpm test tests/architecture.test.ts`
- برای دانش‌آموز بدون داده، context با بخش‌های خالی معتبر برمی‌گردد (نه throw) — verify: `pnpm test -k context_empty`
- رفتار UI پس از رفکتور عوض نشده — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/ -g "student snapshot"`

---

## ۵.۹ — داشبورد مشاور (M)

**هدف:** نمای سرِانگشتی هر مشاور از دانش‌آموزان خودش: وضعیت هر نفر، عقب‌افتاده‌ها، چه چیزی سمت دانش‌آموز در انتظار است و چه چیزی سمت مشاور، و فهرست پیگیری.

**در محدوده:**
- صفحهٔ `/counselor` (یا `/counselor/dashboard`) با تریاد page/vm/view؛ فقط دانش‌آموزان گروهِ خودِ مشاور (`assertCounselorOfStudent` در سطح فهرست).
- منطق «عقب»: مشتق از دادهٔ موجود (تکالیف سررسیدشده، پایبندی پلن، جلسات ثبت‌نشده).
- `echarts` اینجا وارد می‌شود (تنها فاز مجاز افزودن این dep در این roadmap) — فقط اگر نموداری واقعاً جای‌گاه داشته باشد (پیشنهاد: روند مطالعهٔ گروه).
- گیت UI-first کامل.

**خارج از محدوده:** هر نوشتن/ویرایش پلن از داشبورد (تصمیم d)، آمار سیستمی (مال ۵.۱۰)، دیتای دانش‌آموزان سایر مشاوران.

**تصمیمات قابل‌تعویق:** آدرس نهایی روت؛ اینکه نمودار در نسخهٔ اول بیاید یا فاز ۲ کوچک بعدی.

**وابستگی:** ۵.۸ (وضعیت هر دانش‌آموز از context می‌آید)؛ ۵.۶.

**دروازه:** دموی انسان (حالت‌های خالی/خطا/عقب‌ماندگی)؛ سپس گیت کامل؛ e2e داشبورد مشاور سبز؛ `pnpm build` با echarts سبز.

**اسکیل‌ها:** `mr-dan-frontend`, `mr-dan-architecture`, `mr-dan-feature-workflow`, `mr-dan-testing-parity`.

**حجم:** M

**پیش‌نویس AC:**
- مشاور فقط دانش‌آموزان خودش را در فهرست می‌بیند — verify: `pnpm test -k dashboard_scope`
- عقب‌ماندگی از دادهٔ واقعی مشتق می‌شود (تکلیف سررسیدشده → ردیف «عقب») — verify: `pnpm test -k behind_derivation`
- داشبورد هیچ mutation ندارد — verify: `manual: grep کردن area.actions.ts داشبورد`
- نمودار با دادهٔ واقعی رندر می‌شود یا اگر تصمیم شد نمودار نیست، dep اضافه نشده — verify: `grep echarts package.json`

---

## ۵.۱۰ — داشبورد نظارتی ادمین (M)

**هدف:** آمار سطح سیستم و گزارش‌ها برای ادمین: کاربران/نقش‌ها، فعالیت، پوشش آزمون‌ها و نمرات، سلامت محتوا/RAG. فقط خواندنی.

**در محدوده:**
- صفحهٔ `/admin/dashboard` پشت capability gate موجود (`rbac-feature-gating`)؛ read-only کامل.
- سنجش‌ها: تعداد کاربر per role، پوشش کارنامه/نمره، تعداد سند/ingestionهای شکست (`IngestionRun.status`)، سلامت کش.
- نمودار فقط با reuse همان `echarts` فاز ۵.۹ (بدون وابستگی جدید).

**خارج از محدوده:** هر mutation مدیریتی جدید (پنل‌های CRUD موجود می‌مانند)؛ دیتای فردی دانش‌آموز؛ export/PDF.

**تصمیمات قابل‌تعویق:** کدام سنجش‌ها در نسخهٔ اول؛ آیا RAG health فقط شمارنده است یا لاگ خطا هم.

**وابستگی:** ۵.۹ (برای reuse نمودار/الگوی صفحه)؛ دادهٔ ۵.۵ و ۵.۱.

**دروازه:** دموی انسان؛ گیت کامل؛ دسترسی: non-admin → redirect/خطا — verify e2e؛ `pnpm build` سبز.

**اسکیل‌ها:** `mr-dan-frontend`, `mr-dan-architecture`, `mr-dan-devops`, `mr-dan-feature-workflow`.

**حجم:** M

**پیش‌نویس AC:**
- ادمین آمار را می‌بیند؛ student/counselor دسترسی ندارند — verify: `E2E_ENABLED=true pnpm exec playwright test tests/e2e/ -g "admin dashboard"`
- همهٔ سنجش‌ها read-only هستند — verify: `manual: grep mutations در area.actions.ts داشبورد ادمین`
- بخش RAG health وضعیت ingestion را نشان می‌دهد — verify: `pnpm test -k rag_health`
- capability gate از `domain/capabilities.ts` است، نه چک ad-hoc — verify: `pnpm test -k capability`

---

## ۵.۱۱ — دستیار هوشمند AI (L)

**هدف:** از `StudentContext` به پرامپت v2: mapper بلوک‌های [۱]–[۱۰] `docs/azmoon/prompt-v2.txt` → فراخوانی مدل → طرح هفتگی پیشنهادی → تأیید انسانی در حلقه → فقط پس از تأیید، نوشتن در دادهٔ پلن مطالعه.

**در محدوده:**
- mapper خالص `StudentContext` → بلوک‌های پرامپت (application، بدون I/O) با تست golden.
- فراخوانی مدل از طریق port در `domain` + adapter در `infrastructure` (هم‌الگوی RAG موجود؛ OpenRouter در `src/shared/env.ts` الگوی env است).
- جریان تأیید: پیشنهاد = پیش‌نویس؛ تا تأیید صریح (مشاور/صاحب‌کار) هیچ write به `StudyPlan*` نیست؛ ثبت دمِ پیشنهاد به‌عنوان دادهٔ مستقل.
- گیت UI-first برای صفحهٔ پیشنهاد/تأیید.

**خارج از محدوده:** نوشتن خودکار بدون تأیید؛ تغییر آستانه‌های RAG؛ scheduler؛ حافظهٔ مکالمه.

**تصمیمات باز (برای پلن این فاز):** پروایدر/مدل و محل کلید (c)؛ اینکه تأیید فقط مشاور است یا مشاور+دانش‌آموز؛ نگاشت بلوک‌های بدون‌داده (فقط حذف بلوک، نه پرنگشتن).

**وابستگی:** ۵.۸ (StudentContext)؛ تصمیم c؛ ۵.۶ (گیت‌های سالم).

**دروازه:** تست mapper روی fixture ثابت (بدون فراخوانی شبکه)؛ تست جریان تأیید: بدون تأیید صفر write — verify e2e/unit؛ دموی انسان؛ گیت کامل.

**اسکیل‌ها:** `mr-dan-architecture`, `mr-dan-rag`, `mr-dan-feature-workflow`, `mr-dan-testing-parity`.

**حجم:** L

**پیش‌نویس AC:**
- mapper برای context فیکس، پرامپت پایدار با ۱۰ بلوک می‌سازد — verify: `pnpm test -k prompt-mapper`
- بدون تأیید انسانی، هیچ ردیفی در `StudyPlan*` نوشته نمی‌شود — verify: `pnpm test -k approval_gate`
- adapter خطای مدل را با `cause` wrap می‌کند — verify: `pnpm test -k ai_adapter_error`
- تست‌ها بدون کلید API و بدون شبکه سبز می‌شوند (فیک/ضبط) — verify: `pnpm test -k ai`
- گیت UI: دموی صفحهٔ پیشنهاد/تأیید با ماک — verify: `manual: اسکرین‌شات تأیید انسان`

---

## وابستگی‌ها (ترتیب اجرا)

```text
۵.۶ بدهی ──► ۵.۷ اسنپ‌شات ──► ۵.۸ StudentContext ──► ۵.۱۱ AI
                    │                 │
                    └────► ۵.۹ داشبورد مشاور ──► ۵.۱۰ داشبورد ادمین
```

- ۵.۶ مستقل و کوتاه: اول اجرا می‌شود تا گیت‌های بعدی معتبر باشند.
- ۵.۹ و ۵.۱۰ می‌توانستند موازی باشند، اما اجرا یکی‌یکی است؛ ۵.۹ جلوتر چون reuse نمودار و الگو را برای ۵.۱۰ می‌سازد.
- ۵.۱۱ آخرین فاز است: به ۵.۸ و به تصمیم بازِ پروایدر وابسته است.

## تصمیمات باز (a–e) — پیشنهادها، نه تصمیم

| # | تصمیم | پیشنهاد | دلیل |
|---|---|---|---|
| a | echarts کجا؟ | افزودن در ۵.۹ (داشبورد مشاور، روند مطالعهٔ گروه)؛ ۵.۱۰ فقط reuse اگر نمودار واقعاً مصرف داشته باشد | نمودار مشاور مصرف‌کنندهٔ مستقیم دادهٔ ۵.۲/۵.۸ است؛ ادمین با جدول/شمارنده شروع می‌شود و dep دوباره توجیه می‌شود |
| b | StudentContext فاز جدا؟ | جدا (۵.۸ بعد از ۵.۷) | ۵.۷ از این حالا L است؛ چسباندن تجمیع‌گر گیت UI را با رفکتور خالص قاطی می‌کند |
| c | پروایدر/مدل AI و کلید | الگوی موجود RAG: OpenRouter از `src/shared/env.ts`، کلید در `.env` (هرگز commit) — اما انتخاب نهایی با انسان | یک پروایدر و یک الگوی env در ریپو اثبات‌شده دارد؛ مدل و هزینه پیشنهاد انسان در پلن ۵.۱۱ |
| d | نوشتن از داشبورد مشاور؟ | خیر — داشبورد read-only + فهرست پیگیری؛ نوشتن در صفحات جزئیات موجود می‌ماند | داشبورد ارزان و بدون ریسک می‌ماند؛ مسیر mutation یکتا حفظ می‌شود |
| e | بدهی ۱۰۲ behavior-doc | قبول به‌عنوان بدهی با قاعدهٔ ثبت‌شده (README + سخت‌گیری mro-doctor فقط روی فایل‌های لمس‌شده) | سویپ کامل بزرگ‌تر از هر فاز فیچر است و ارزش زمانی‌اش پایین؛ قاعده از انباشت بیشتر جلوگیری می‌کند |

## اثر مستندات (سراسری)

- هر فاز: به‌روزرسانی بخش‌های مربوط در `README.md` (usage/layout، در صورت نیاز env)، یک `docs/behaviors/<feature>.md` تازه با `source_files`، و افزودن ردیف فاز به `docs/plan/phases.md` §۵.
- پیش‌نویس یک‌خطی CHANGELOG پس از تأیید نهایی هر فاز نوشته می‌شود، نه در پلن‌گذاری.
