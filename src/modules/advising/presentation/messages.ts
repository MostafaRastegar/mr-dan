/**
 * domain error code -> safe Persian message.
 *
 * Internal details (stack, SQL, provider errors) never reach the client: an
 * unknown error always becomes `internal_error`.
 */

import type { ActionError } from "@/utils/app-error";
import { AppError } from "@/shared/errors";

const MESSAGES: Record<string, string> = {
  invalid_input: "اطلاعات وارد شده معتبر نیست",
  unauthorized: "نام کاربری یا رمز عبور اشتباه است",
  forbidden: "دسترسی به این عملیات مجاز نیست",
  not_found: "موردی یافت نشد",
  username_taken: "این نام کاربری قبلاً ثبت شده است",
  email_taken: "این ایمیل قبلاً ثبت شده است",
  slug_conflict: "این شناسه یا برچسب قبلاً ثبت شده است",
  code_conflict: "این آزمون قبلاً ثبت شده است",
  exam_out_of_profile: "این آزمون با پایه یا رشتهٔ پروفایل شما هم‌خوان نیست",
  publisher_invalid: "این منتشرکننده در کاتالوگ آزمون‌ها نیست",
  grade_invalid: "این پایه در کاتالوگ پایه‌ها نیست",
  field_invalid: "این رشته در کاتالوگ رشته‌ها نیست",
  exam_scope_conflict: "تغییر رشته بودجه‌های ثبت‌شده برای رشتهٔ فعلی را بی‌اعتبار می‌کند",
  subject_out_of_field: "این درس با رشتهٔ آزمون هم‌خوان نیست",
  term_invalid: "ترم انتخاب‌شده معتبر نیست",
  weak_chapter_out_of_scope: "فصل ضعیف خارج از بودجه این آزمون است",
  too_many_weak_chapters: "حداکثر ۳ فصل ضعیف مجاز است",
  role_change_forbidden: "نقش خود را نمی‌توانید تغییر دهید",
  last_admin: "آخرین مدیر را نمی‌توان تنزل داد",
  schedule_conflict: "این بازه با یک درس دیگر همان روز تداخل دارد",
  profile_incomplete: "برای محاسبهٔ کالری، ابتدا اطلاعات فیزیکی خود را کامل کنید",
  plan_concurrent_write: "برنامه هم‌زمان تغییر کرد؛ دوباره تلاش کنید",
  plan_after_deadline: "این برنامه بعد از مهلت تکلیف است",
  plan_model_error: "تولید برنامه با مدل ممکن نشد؛ چند لحظه بعد دوباره تلاش کنید",
  no_target_exam: "برای این دانش‌آموز آزمون هدف با بودجه‌بندی ثبت نشده است",
  homework_completed: "این تکلیف قبلاً انجام شده است",
  conflict: "این مورد هم‌زمان تغییر کرد؛ صفحه را تازه کنید و دوباره تلاش کنید",
  title: "عنوان تیکت باید بین ۵ تا ۱۲۰ نویسه باشد",
  content: "متن پیام نباید خالی و نباید بیشتر از ۲۰۰۰ نویسه باشد",
  category_invalid: "موضوع پشتیبانی نامعتبر است",
  assignee_invalid: "مشاور انتخاب‌شده معتبر نیست",
  status_transition: "تغییر وضعیت تیکت مجاز نیست",
  category_label: "برچسب موضوع معتبر نیست",
  chapters: "فصل‌های انتخاب‌شده معتبر نیستند",
  note: "یادداشت نباید بیشتر از ۲۰۰ نویسه باشد",
  subject: "این درس در برنامهٔ مشاور نیست",
  internal_error: "خطای داخلی رخ داد. لطفاً دوباره تلاش کنید.",
};

/** Contains only formatted integers and fixed Persian words: safe to pass through. */
const PASSTHROUGH_CODES = new Set(["plan_over_capacity", "free_time_below_planned"]);

const FIELD_FOR_CODE: Record<string, string> = {
  username_taken: "username",
  email_taken: "email",
  slug_conflict: "slug",
  term_invalid: "term",
  exam_out_of_profile: "exam",
  publisher_invalid: "publisher",
  grade_invalid: "grade",
  field_invalid: "field",
  exam_scope_conflict: "field",
  subject_out_of_field: "subject",
  weak_chapter_out_of_scope: "rows",
  too_many_weak_chapters: "rows",
  schedule_conflict: "startTime",
  profile_incomplete: "age",
  plan_over_capacity: "plannedTime",
  free_time_below_planned: "freeTime",
  plan_concurrent_write: "plannedTime",
  plan_after_deadline: "date",
  homework_completed: "homeworkId",
  chapters: "chapters",
  note: "note",
  subject: "subject",
  title: "title",
  content: "content",
  category_invalid: "categoryId",
  assignee_invalid: "counselorId",
};

export function toActionError(error: unknown): ActionError {
  if (error instanceof AppError) {
    const message = PASSTHROUGH_CODES.has(error.code)
      ? error.message
      : error.code === "invalid_input"
        ? (MESSAGES[error.message] ?? MESSAGES.invalid_input)
        : (MESSAGES[error.code] ?? MESSAGES.internal_error);
    const field =
      FIELD_FOR_CODE[error.code] ??
      (error.code === "invalid_input" ? FIELD_FOR_CODE[error.message] : undefined);
    return field
      ? { code: error.code, message, fieldErrors: { [field]: message } }
      : { code: error.code, message };
  }

  return { code: "internal_error", message: MESSAGES.internal_error };
}
