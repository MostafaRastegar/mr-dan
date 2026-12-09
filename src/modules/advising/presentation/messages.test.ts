import { describe, expect, it } from "vitest";

import { ConflictError, SlugConflictError, ValidationError } from "../domain/errors";
import { toActionError } from "./messages";

describe("admin action error mapping", () => {
  it("maps a duplicate catalog slug to a slug field error", () => {
    const error = toActionError(new SlugConflictError());

    expect(error.code).toBe("slug_conflict");
    expect(error.fieldErrors?.slug).toBe(error.message);
  });

  it("maps the support-ticket codes to Persian messages", () => {
    expect(toActionError(new ValidationError("category_invalid")).message).toBe(
      "موضوع پشتیبانی نامعتبر است",
    );
    expect(toActionError(new ValidationError("title")).message).toBe(
      "عنوان تیکت باید بین ۵ تا ۱۲۰ نویسه باشد",
    );
    expect(toActionError(new ValidationError("content")).message).toBe(
      "متن پیام نباید خالی و نباید بیشتر از ۲۰۰۰ نویسه باشد",
    );
    expect(toActionError(new ValidationError("status_transition")).message).toBe(
      "تغییر وضعیت تیکت مجاز نیست",
    );
    expect(toActionError(new ConflictError()).message).toBe(
      "این مورد هم‌زمان تغییر کرد؛ صفحه را تازه کنید و دوباره تلاش کنید",
    );
  });

  it("maps assignee_invalid to the counselor field error", () => {
    expect(toActionError(new ValidationError("assignee_invalid"))).toMatchObject({
      message: "مشاور انتخاب‌شده معتبر نیست",
      fieldErrors: { counselorId: "مشاور انتخاب‌شده معتبر نیست" },
    });
  });
});
