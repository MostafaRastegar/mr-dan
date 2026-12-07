---
last_verified: 2026-12-07
source_files: src/modules/advising/application/review-request.ts, src/modules/advising/domain/models.ts, src/modules/advising/domain/ports.ts, src/modules/advising/infrastructure/prisma-review-request-repository.ts, src/modules/advising/presentation/review-queue-query.ts, src/modules/advising/application/counselor-dashboard.ts, src/modules/advising/application/admin-dashboard.ts, src/constants/test-ids.ts, src/app/(advising)/advising-nav.config.ts, src/app/(advising)/counselor/review-queue.read.ts, src/app/(advising)/counselor/counselor-dashboard.server.tsx, src/app/(advising)/counselor/counselor-dashboard.view.tsx, src/app/(advising)/schedule/page.tsx, src/app/(advising)/schedule/_components/review-request-form.vm.tsx, src/app/(advising)/schedule/_components/review-request-form.view.tsx, src/app/(advising)/schedule/_components/my-review-requests.view.tsx, src/app/(advising)/schedule/review-request.actions.ts, src/app/(advising)/schedule/schedule.server.tsx, src/app/(advising)/schedule/schedule-week.vm.tsx, src/app/(advising)/schedule/schedule-week.view.tsx, src/app/(advising)/counselor/requests/page.tsx, src/app/(advising)/counselor/requests/requests.actions.ts, src/app/(advising)/counselor/requests/requests.vm.tsx, src/app/(advising)/counselor/requests/requests.view.tsx, src/app/(advising)/counselor/requests/requests.server.tsx, src/app/(advising)/counselor/students/[studentId]/page.tsx, src/app/(advising)/counselor/students/[studentId]/counselor-student.vm.tsx, src/app/(advising)/counselor/students/[studentId]/student-detail.read.ts, src/app/(advising)/counselor/students/[studentId]/counselor-student.view.tsx, src/app/(advising)/counselor/students/[studentId]/_components/review-requests.view.tsx, src/app/admin/dashboard/page.tsx, src/app/admin/dashboard/admin-dashboard.server.tsx, src/app/admin/dashboard/admin-dashboard.vm.tsx, src/app/admin/dashboard/admin-dashboard.view.tsx
---

# Behavior — plan review requests

## Student

On `/schedule` the student opens «درخواست بازبینی برنامه», writes a description
(required, at most 1000 characters) and submits. The request is created with
status `open`. Below the form the student sees their own requests with their
status (`open`, `in_review`, `resolved`) and the counselor's response once it
exists. Students cannot see other students' requests and cannot change status.
Until the student has an assigned weekly study plan, the form is hidden and a
notice says no plan exists yet and the counselor is analyzing their academic
status.

## Counselor

`/counselor/requests` is the queue of the counselor's own students' requests.
The status filter and page number live in the URL (`status`, `page`) and are
validated server-side; an unknown status or a bad page falls back to `all` and
page 1. Each row links the student name to `/counselor/students/<studentId>`.

Actions on a request follow exactly `open → in_review → resolved`:

- «شروع بررسی» moves `open` to `in_review`;
- «ثبت پاسخ» resolves an `in_review` request and requires a non-empty note.

A resolved request is immutable: it cannot be reopened or re-resolved. A
concurrent move loses with a conflict. The student page (`/counselor/students/<id>`)
shows that student's requests in the same read-only section.

## Admin

Admin supervision is read-only. The admin `/admin/dashboard` shows the review
stats block (open and this-week counts). The admin can read every request
through the queue but has no start/resolve controls. The counselor dashboard also
shows the counselor's own stats card.

## Counts

`open` is the number of requests currently in `open`; `thisWeek` is the number
created in the current Iran week (Saturday boundary). Counters are scoped: a
student's own rows, a counselor's own students, or global for admin.

## Errors

- Empty or too-long description → Persian validation error on the message field.
- Resolving without a response → Persian validation error on the response field.
- An illegal transition (for example `open → resolved` or any move out of
  `resolved`) → Persian validation error; nothing is written.
- A non-owner counselor, a student, or an admin trying to transition → forbidden;
  nothing is written.
