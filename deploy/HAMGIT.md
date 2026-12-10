با توجه به اینکه هم‌گیت (Hamgit) بر پایه GitLab است و ۵۰ گیگابایت فضای رایگان برای رجیستری داکر در اختیار شما قرار می‌دهد ، معماری مورد نظر شما کاملاً قابل پیاده‌سازی است. این ساختار دقیقاً همان **«استقرار مبتنی بر image با جداسازی Build و Deploy»** است که به آن اشاره کردید.

در ادامه، نقشه راه عملیاتی برای پیاده‌سازی این معماری روی زیرساخت شما (هم‌گیت + VPS شخصی) ارائه شده است.

### 🏗️ معماری پیشنهادی برای هم‌گیت + VPS

شما دو مخزن اصلی خواهید داشت:
1.  **مخزن سرویس (Service Repo)**: کدهای پروژه Next.js شما (همان چیزی که روی VPS دارید).
2.  **مخزن عملیات (Ops Repo)**: یک مخزن جدید (مثلاً `cowal-ops`) که فقط شامل فایل‌های پیکربندی استقرار (مثل `docker-compose.yml` و اسکریپت‌های دیپلوی) است.

**جریان کاری کامل به این صورت خواهد بود:**

1.  **Build (در هم‌گیت)**: شما کد را به مخزن سرویس پوش می‌کنید. یک پایپ‌لاین در هم‌گیت اجرا می‌شود که ایمیج داکر را می‌سازد و آن را با یک تگ منحصربه‌فرد (مثلاً `$CI_COMMIT_SHORT_SHA`) به **رجیستری داکر هم‌گیت** پوش می‌کند.
2.  **Trigger (در هم‌گیت)**: پس از موفقیت Build، همان پایپ‌لاین یک **پایپ‌لاین پایین‌دستی (Downstream Pipeline)** در مخزن `cowal-ops` را Trigger می‌کند .
3.  **Update Tag (در مخزن Ops)**: پایپ‌لاین مخزن Ops یک اسکریپت (مثلاً `deploy.py` یا یک `sed` ساده) اجرا می‌کند که تگ ایمیج جدید را در فایل `docker-compose.yml` (که در همان مخزن Ops قرار دارد) به‌روزرسانی می‌کند و تغییر را کامیت و پوش می‌کند.
4.  **Deploy (روی VPS)**: پایپ‌لاین مخزن Ops سپس از طریق SSH به VPS شما متصل می‌شود، آخرین تغییرات مخزن Ops را `git pull` می‌کند و دستور `docker compose up -d` را اجرا می‌کند. این دستور، ایمیج جدید را از رجیستری هم‌گیت Pull کرده و کانتینر قدیمی را با نسخه جدید جایگزین می‌کند.

---

### 🛠️ پیاده‌سازی گام‌به‌گام

#### گام ۱: آماده‌سازی رجیستری هم‌گیت

ابتدا باید مطمئن شوید که به رجیستری داکر هم‌گیت دسترسی دارید و اطلاعات ورود آن را دارید. طبق مستندات هم‌روش، برای هر سازمان یک رجیستری اختصاصی وجود دارد و می‌توانید با `docker login` به آن متصل شوید . در تنظیمات پروژه هم‌گیت (`Settings > CI/CD > Variables`)، این متغیرها را تعریف کنید:

*   `REGISTRY_URL`: آدرس رجیستری (مثلاً `registry.hamdocker.ir/your-username`)
*   `REGISTRY_USER`: نام کاربری
*   `REGISTRY_PASSWORD`: رمز عبور (به عنوان متغیر Masked تعریف شود) 

#### گام ۲: پایپ‌لاین مخزن سرویس (Build & Push & Trigger)

فایل `.gitlab-ci.yml` را در ریشه پروژه Next.js خود ایجاد کنید. این فایل مسئول ساخت ایمیج و Trigger کردن مخزن Ops است.

```yaml
stages:
  - build
  - trigger-ops

# مرحله ۱: ساخت و پوش ایمیج به رجیستری هم‌گیت
build-image:
  stage: build
  image: hub.hamdocker.ir/library/docker:stable
  services:
    - name: hub.hamdocker.ir/library/docker:dind
      alias: docker
  variables:
    DOCKER_HOST: tcp://docker:2375
    DOCKER_TLS_CERTDIR: ""
    IMAGE_TAG: $CI_COMMIT_SHORT_SHA
    IMAGE_NAME: $REGISTRY_URL/nextjs-app
  script:
    - echo "$REGISTRY_PASSWORD" | docker login $REGISTRY_URL -u $REGISTRY_USER --password-stdin
    - docker build -t $IMAGE_NAME:$IMAGE_TAG .
    - docker push $IMAGE_NAME:$IMAGE_TAG
    - docker tag $IMAGE_NAME:$IMAGE_TAG $IMAGE_NAME:latest
    - docker push $IMAGE_NAME:latest
  only:
    - main
    - rc-*

# مرحله ۲: Trigger کردن پایپ‌لاین مخزن Ops
trigger-ops-pipeline:
  stage: trigger-ops
  trigger:
    project: your-username/cowal-ops  # مسیر مخزن Ops در هم‌گیت
    branch: main
    strategy: depend  # منتظر می‌ماند تا پایپ‌لاین Ops تمام شود
  variables:
    NEW_IMAGE_TAG: $CI_COMMIT_SHORT_SHA  # ارسال تگ جدید به مخزن Ops
    SERVICE_NAME: nextjs-app
  only:
    - main
    - rc-*
```

**نکته:** با `strategy: depend`، پایپ‌لاین سرویس شما تا زمانی که پایپ‌لاین Ops (و در نتیجه دیپلوی) کامل نشود، تمام‌شده علامت نمی‌خورد . این برای دیدن وضعیت نهایی عالی است.

#### گام ۳: پایپ‌لاین مخزن عملیات (Update & Deploy)

در مخزن `cowal-ops`، فایل `.gitlab-ci.yml` را ایجاد کنید. این پایپ‌لاین تگ جدید را دریافت کرده و فرآیند دیپلوی را هدایت می‌کند.

```yaml
stages:
  - update-tag
  - deploy

# مرحله ۱: به‌روزرسانی تگ ایمیج در فایل compose
update-image-tag:
  stage: update-tag
  image: alpine:latest
  script:
    - apk add --no-cache git sed
    - git config --global user.email "ci@hamgit.ir"
    - git config --global user.name "CI Bot"
    # فرض بر این است که فایل docker-compose.yml در ریشه مخزن Ops است
    # و سرویس مورد نظر (nextjs-app) از متغیر IMAGE_TAG استفاده می‌کند
    - sed -i "s|image: $REGISTRY_URL/nextjs-app:.*|image: $REGISTRY_URL/nextjs-app:$NEW_IMAGE_TAG|g" docker-compose.yml
    - git add docker-compose.yml
    - git commit -m "Deploy $SERVICE_NAME with tag $NEW_IMAGE_TAG [skip ci]"
    - git push origin HEAD:main
  only:
    - main

# مرحله ۲: دیپلوی روی VPS از طریق SSH
deploy-to-vps:
  stage: deploy
  image: alpine:latest
  before_script:
    - apk add --no-cache openssh-client
    - eval $(ssh-agent -s)
    - echo "$SSH_PRIVATE_KEY" | tr -d '\r' | ssh-add -
    - mkdir -p ~/.ssh && chmod 700 ~/.ssh
    - ssh-keyscan $VPS_HOST >> ~/.ssh/known_hosts
  script:
    - ssh $VPS_USER@$VPS_HOST "
        cd /path/to/your/ops-repo &&
        git pull origin main &&
        docker compose pull &&
        docker compose up -d --remove-orphans
      "
  only:
    - main
```

**متغیرهای مورد نیاز در مخزن Ops:**
*   `REGISTRY_URL`, `REGISTRY_USER`, `REGISTRY_PASSWORD` (برای لاگین در VPS نیز لازم است)
*   `SSH_PRIVATE_KEY` (کلید خصوصی برای اتصال به VPS)
*   `VPS_HOST`, `VPS_USER`

#### گام ۴: آماده‌سازی VPS

روی VPS خود، باید مطمئن شوید که:
1.  کاربر `VPS_USER` به داکر دسترسی دارد.
2.  یک نسخه از مخزن `cowal-ops` را در مسیری (مثلاً `/opt/cowal-ops`) کلون کرده‌اید.
3.  فایل `docker-compose.yml` در آن مخزن، به‌گونه‌ای تنظیم شده که ایمیج سرویس Next.js را از رجیستری هم‌گیت Pull کند، نه اینکه آن را Build کند. (یعنی بخش `build:` را حذف کرده و فقط `image:` را نگه دارید).
4.  یک `docker login` اولیه به رجیستری هم‌گیت انجام داده باشید تا اعتبارنامه‌ها ذخیره شوند.

---

### 💡 نکات کلیدی و مزایا

*   **مزیت اصلی**: VPS شما دیگر درگیر Build نمی‌شود. Build روی رانرهای هم‌گیت انجام می‌شود و VPS فقط یک ایمیج آماده و تست‌شده را Pull و اجرا می‌کند. این کار مصرف منابع VPS را به حداقل می‌رساند و فرآیند دیپلوی را بسیار سریع‌تر می‌کند.
*   **عدم وابستگی به Git در VPS برای کد سرویس**: VPS شما دیگر نیازی به `git pull` کردن کد سرویس Next.js ندارد. فقط مخزن Ops را Pull می‌کند که حاوی فایل‌های پیکربندی است.
*   **Rollback آسان**: برای بازگشت به نسخه قبل، کافی است تگ ایمیج را در فایل `docker-compose.yml` مخزن Ops به تگ قبلی تغییر دهید و پایپ‌لاین را اجرا کنید.
*   **محدودیت رایگان**: طبق تجربه کاربران، رانرهای اشتراکی رایگان هم‌گیت ممکن است در ساعات شلوغی با صف انتظار مواجه شوند . برای پروژه‌های شخصی و استارتاپی کوچک معمولاً کافی است، اما اگر سرعت دیپلوی برایتان حیاتی شد، می‌توانید بعداً به فکر رانر اختصاصی باشید.

این ساختار، پیاده‌سازی همان معماری «GitLab Multi-Project Pipeline با Centralized Ops Repository» است که در ذهن داشتید، اما با ابزارهایی که در دسترس شماست (هم‌گیت + VPS).