import { describe, expect, it } from "vitest";

import {
  assignStudentSchema,
  loginSchema,
  makeRegisterSchemas,
} from "./schemas";

const FIELDS = ["ریاضی فیزیک", "علوم تجربی"] as const;
const GRADES = ["دهم", "یازدهم"] as const;

const { registerSchema, updateProfileSchema, createGroupSchema } =
  makeRegisterSchemas({ fields: FIELDS, grades: GRADES });

const PASSWORD = "a".repeat(8);
const NEW_PASSWORD = "b".repeat(9);

const validRegister = {
  username: "student1",
  password: PASSWORD,
  role: "student",
  fullName: "دانش‌آموز یک",
};

describe("register schema", () => {
  it("password minimum is 8 characters", () => {
    const seven = registerSchema.safeParse({
      ...validRegister,
      password: "a".repeat(7),
    });
    const eight = registerSchema.safeParse({
      ...validRegister,
      password: "a".repeat(8),
    });

    expect(seven.success).toBe(false);
    expect(eight.success).toBe(true);
  });

  it("rejects an empty username", () => {
    expect(
      registerSchema.safeParse({ ...validRegister, username: "   " }).success,
    ).toBe(false);
  });

  it("rejects an invalid role", () => {
    for (const role of ["admin", "operator", "owner"]) {
      expect(
        registerSchema.safeParse({ ...validRegister, role }).success,
      ).toBe(false);
    }
  });

  it("rejects grade and field values outside the runtime list", () => {
    expect(
      registerSchema.safeParse({ ...validRegister, grade: "سیزدهم" }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...validRegister, fieldOfStudy: "هنر" }).success,
    ).toBe(false);
    // Not retired by the DB, simply absent from the list this schema was built from.
    expect(
      registerSchema.safeParse({ ...validRegister, grade: "دوازدهم" }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...validRegister, fieldOfStudy: "علوم انسانی" })
        .success,
    ).toBe(false);
  });

  it("accepts values supplied by the runtime list", () => {
    const parsed = registerSchema.parse({
      ...validRegister,
      grade: "یازدهم",
      fieldOfStudy: "علوم تجربی",
    });

    expect(parsed.grade).toBe("یازدهم");
    expect(parsed.fieldOfStudy).toBe("علوم تجربی");
  });

  it("treats an empty email as absent", () => {
    const parsed = registerSchema.parse({ ...validRegister, email: "" });

    expect(parsed.email).toBeUndefined();
  });

  it("rejects overly long input", () => {
    expect(
      registerSchema.safeParse({ ...validRegister, username: "a".repeat(40) })
        .success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...validRegister, password: "a".repeat(129) })
        .success,
    ).toBe(false);
  });

  it("normalizes Persian digits in username and email", () => {
    const parsed = registerSchema.parse({
      ...validRegister,
      username: "دانش۱۲۳",
      email: "USER۱۲۳@EXAMPLE.COM",
    });

    expect(parsed.username).toBe("دانش123");
    expect(parsed.email).toBe("user123@example.com");
  });

  it("leaves Persian digits in the password untouched", () => {
    const password = "رمز۱۲۳۴۵۶۷۸";
    const parsed = registerSchema.parse({ ...validRegister, password });

    expect(parsed.password).toBe(password);
  });
});

describe("login schema", () => {
  it("normalizes the username before lookup", () => {
    const parsed = loginSchema.parse({
      username: "  دانش۱۲۳ ",
      password: "whatever1",
    });

    expect(parsed.username).toBe("دانش123");
  });
});

describe("update profile schema", () => {
  it("allows an absent new password", () => {
    const parsed = updateProfileSchema.parse({
      fullName: "نام",
    });

    expect(parsed.newPassword).toBeUndefined();
    expect(parsed.email).toBeUndefined();
  });

  it("accepts a known goal and rejects free text", () => {
    const parsed = updateProfileSchema.parse({
      fullName: "نام",
      goalType: "termim",
    });
    expect(parsed.goalType).toBe("termim");
    expect(
      updateProfileSchema.parse({ fullName: "نام", goalType: "" }).goalType,
    ).toBeUndefined();

    const rejected = updateProfileSchema.safeParse({
      fullName: "نام",
      goalType: "konkoor",
    });
    expect(rejected.success).toBe(false);
    if (!rejected.success) {
      expect(rejected.error.issues[0].path).toEqual(["goalType"]);
    }
  });

  it("requires the current password when a new password is present", () => {
    const parsed = updateProfileSchema.safeParse({
      fullName: "نام",
      newPassword: NEW_PASSWORD,
    });

    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0].path).toEqual(["currentPassword"]);
    }
  });
});

describe("group schemas", () => {
  it("rejects an empty group name", () => {
    expect(createGroupSchema.safeParse({ name: "  " }).success).toBe(false);
  });

  it("treats an empty groupId as no group", () => {
    const parsed = assignStudentSchema.parse({
      studentId: "student-1",
      groupId: "",
    });

    expect(parsed.groupId).toBeNull();
  });
});

describe("update profile schema sleep/wake", () => {
  const base = { fullName: "نام", email: undefined };

  it("accepts absent sleep/wake", () => {
    const parsed = updateProfileSchema.parse({ ...base });
    expect(parsed.sleepMinutes).toBeUndefined();
    expect(parsed.wakeMinutes).toBeUndefined();
  });

  it("converts hh:mm to minutes", () => {
    const parsed = updateProfileSchema.parse({
      ...base,
      sleepTime: "23:00",
      wakeTime: "06:30",
    });
    expect(parsed.sleepMinutes).toBe(1380);
    expect(parsed.wakeMinutes).toBe(390);
  });

  it("rejects equal sleep and wake times", () => {
    const result = updateProfileSchema.safeParse({
      ...base,
      sleepTime: "23:00",
      wakeTime: "23:00",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.path[0] === "sleepTime")).toBe(
        true,
      );
      expect(
        result.error.issues.some((i) =>
          String(i.message).includes("ساعت خواب و بیداری نمی‌توانند برابر باشد"),
        ),
      ).toBe(true);
    }
  });

  it("accepts different times across midnight", () => {
    const parsed = updateProfileSchema.parse({
      ...base,
      sleepTime: "02:00",
      wakeTime: "10:00",
    });
    expect(parsed.sleepMinutes).toBe(120);
    expect(parsed.wakeMinutes).toBe(600);
  });
});
