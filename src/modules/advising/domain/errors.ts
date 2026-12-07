/**
 * Advising domain errors.
 *
 * Extend the shared AppError kernel so presentation maps `code`/`status`
 * exactly like the rag module.
 */

import { AppError } from "@/shared/errors";

export { AppError, NotFoundError, ValidationError } from "@/shared/errors";

export class UsernameTakenError extends AppError {
  constructor(cause?: unknown) {
    super("username_taken", 409, "Username already taken", cause);
  }
}

export class EmailTakenError extends AppError {
  constructor(cause?: unknown) {
    super("email_taken", 409, "Email already taken", cause);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Unauthorized", cause?: unknown) {
    super("unauthorized", 401, message, cause);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden", cause?: unknown) {
    super("forbidden", 403, message, cause);
  }
}

/** Counselor surfaces refuse a student who never finished onboarding. */
export class StudentNotOnboardedError extends ForbiddenError {
  constructor(cause?: unknown) {
    super(
      "این دانش‌آموز پروفایل خود را کامل نکرده است و قابل مشاوره نیست",
      cause,
    );
  }
}

export class ScheduleConflictError extends AppError {
  constructor(cause?: unknown) {
    super("schedule_conflict", 409, "این بازه با یک درس دیگر همان روز تداخل دارد", cause);
  }
}

export class PlanOverCapacityError extends AppError {
  constructor(message: string, cause?: unknown) {
    super("plan_over_capacity", 409, message, cause);
  }
}

export class FreeTimeBelowPlannedError extends AppError {
  constructor(message: string, cause?: unknown) {
    super("free_time_below_planned", 409, message, cause);
  }
}

export class PlanConcurrencyError extends AppError {
  constructor(cause?: unknown) {
    super("plan_concurrent_write", 409, "برنامه هم‌زمان تغییر کرد؛ دوباره تلاش کنید", cause);
  }
}

export class ConflictError extends AppError {
  constructor(message = "تداخل در داده‌ها", cause?: unknown) {
    super("conflict", 409, message, cause);
  }
}

export class HomeworkCompletedError extends AppError {
  constructor(cause?: unknown) {
    super("homework_completed", 409, "این تکلیف قبلاً تکمیل شده است", cause);
  }
}

export class PlanAfterDeadlineError extends AppError {
  constructor(cause?: unknown) {
    super("plan_after_deadline", 400, "تاریخ برنامه‌ریزی بعد از مهلت تکلیف است", cause);
  }
}

export class ProfileIncompleteError extends AppError {
  constructor(cause?: unknown) {
    super("profile_incomplete", 422, "Physical profile is incomplete", cause);
  }
}

export class SlugConflictError extends AppError {
  constructor(cause?: unknown) {
    super("slug_conflict", 409, "این شناسه یا برچسب قبلاً ثبت شده است", cause);
  }
}

export class WeakChapterOutOfScopeError extends AppError {
  constructor(cause?: unknown) {
    super("weak_chapter_out_of_scope", 422, "فصل ضعیف خارج از بودجه این آزمون است", cause);
  }
}

export class TooManyWeakChaptersError extends AppError {
  constructor(cause?: unknown) {
    super("too_many_weak_chapters", 422, "حداکثر ۳ فصل ضعیف مجاز است", cause);
  }
}

export class TermInvalidError extends AppError {
  constructor(cause?: unknown) {
    super("term_invalid", 422, "ترم انتخاب‌شده معتبر نیست", cause);
  }
}

export class ExamCodeConflictError extends AppError {
  constructor(cause?: unknown) {
    super("code_conflict", 409, "این آزمون قبلاً ثبت شده است", cause);
  }
}

export class ExamPublisherInvalidError extends AppError {
  constructor(cause?: unknown) {
    super("publisher_invalid", 422, "این منتشرکننده در کاتالوگ آزمون‌ها نیست", cause);
  }
}

export class ExamGradeInvalidError extends AppError {
  constructor(cause?: unknown) {
    super("grade_invalid", 422, "این پایه در کاتالوگ پایه‌ها نیست", cause);
  }
}

export class ExamFieldInvalidError extends AppError {
  constructor(cause?: unknown) {
    super("field_invalid", 422, "این رشته در کاتالوگ رشته‌ها نیست", cause);
  }
}

export class ExamScopeConflictError extends AppError {
  constructor(cause?: unknown) {
    super(
      "exam_scope_conflict",
      422,
      "تغییر رشته بودجه‌های ثبت‌شده برای رشتهٔ فعلی را بی‌اعتبار می‌کند",
      cause,
    );
  }
}

export class ExamSubjectOutOfFieldError extends AppError {
  constructor(cause?: unknown) {
    super("subject_out_of_field", 422, "این درس با رشتهٔ آزمون هم‌خوان نیست", cause);
  }
}

export class ExamOutOfProfileError extends AppError {
  constructor(cause?: unknown) {
    super(
      "exam_out_of_profile",
      422,
      "این آزمون با پایه یا رشتهٔ پروفایل شما هم‌خوان نیست",
      cause,
    );
  }
}

export class RoleChangeForbiddenError extends AppError {
  constructor(cause?: unknown) {
    super("role_change_forbidden", 403, "نقش خود را نمی‌توانید تغییر دهید", cause);
  }
}

export class LastAdminError extends AppError {
  constructor(cause?: unknown) {
    super("last_admin", 409, "آخرین مدیر را نمی‌توان تنزل داد", cause);
  }
}

/** ۵.۱۱: the model call failed. Provider internals stay in `cause`, never the message. */
export class PlanModelError extends AppError {
  constructor(cause?: unknown) {
    super(
      "plan_model_error",
      502,
      "تولید برنامه با مدل ممکن نشد؛ چند لحظه بعد دوباره تلاش کنید",
      cause,
    );
  }
}
