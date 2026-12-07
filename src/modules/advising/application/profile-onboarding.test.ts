import { beforeEach, describe, expect, it } from "vitest";

import {
  FakeCatalogRepository,
  FakeSchoolProgramRepository,
} from "../../../../test/fakes/advisor-program";
import {
  createAdvisingFakes,
  type AdvisingFakes,
} from "../../../../test/fakes/advising";
import { RegisterUserUseCase } from "@/modules/advising/application/auth";
import { GetProfileUseCase, UpdateProfileUseCase } from "@/modules/advising/application/profile";
import { UpdateStudyProfileUseCase } from "@/modules/advising/application/study-profile";
import { AddSchoolProgramEntryUseCase } from "@/modules/advising/application/school-program";
import type { Actor } from "@/modules/advising/application/planning-access";
import {
  ONBOARDING_SECTIONS,
  GetOnboardingStatusUseCase,
  completeOnboardingIfNeeded,
  computeOnboardingStatus,
  examsNudgeVisible,
} from "@/modules/advising/application/profile-onboarding";

const PASSWORD = "a".repeat(8);

let fakes: AdvisingFakes;
let program: FakeSchoolProgramRepository;
let catalogs: FakeCatalogRepository;

beforeEach(() => {
  fakes = createAdvisingFakes();
  program = new FakeSchoolProgramRepository();
  catalogs = new FakeCatalogRepository();
  catalogs.seed([{ id: "need-1", code: "n1", label: "نیاز", active: true }], []);
});

async function registerStudent(): Promise<{ id: string; token: string }> {
  const { user, token } = await new RegisterUserUseCase(
    fakes.users,
    fakes.sessions,
    fakes.crypto,
  ).execute({
    username: "student1",
    password: PASSWORD,
    role: "student",
    fullName: "دانش‌آموز یک",
  });
  return { id: user.id, token };
}

/** Fills every section except the one named, directly on the fake row. */
async function fillExcept(
  userId: string,
  except: "school" | "study" | "program" | "sleep",
): Promise<void> {
  await fakes.users.updateProfile(userId, {
    goalType: "konkur",
    grade: except === "school" ? null : "دوازدهم",
    fieldOfStudy: except === "school" ? null : "ریاضی فیزیک",
    schoolMode: except === "study" ? null : "in_person",
    needId: except === "study" ? null : "need-1",
    takesMockExams: except === "study" ? null : true,
    sleepMinutes: except === "sleep" ? null : 1380,
    wakeMinutes: except === "sleep" ? null : 420,
  });
  if (except !== "program") {
    await program.create({
      studentId: userId,
      dayOfWeek: 0,
      subject: "riazi",
      minutes: 120,
    });
  }
}

function statusReader() {
  return new GetOnboardingStatusUseCase(new GetProfileUseCase(fakes.users), program);
}

describe("computeOnboardingStatus / GetOnboardingStatusUseCase", () => {
  it("AC: fresh registration is 0/4 and opens on step 1 (school)", async () => {
    const { id } = await registerStudent();
    const status = await statusReader().execute({
      actor: { id, role: "student" } satisfies Actor,
    });
    expect(status.sections.map((s) => s.key)).toEqual(
      ONBOARDING_SECTIONS.map((s) => s.key),
    );
    expect(status.doneCount).toBe(0);
    expect(status.nextStep).toBe(1);
    expect(status.onboardedAt).toBeNull();
  });

  it("AC: partially complete study (schoolMode set, needId null) is not done", async () => {
    const { id } = await registerStudent();
    await fillExcept(id, "study");
    // A half-filled study section: schoolMode present but needId missing.
    await fakes.users.updateProfile(id, { schoolMode: "in_person" });
    const status = await statusReader().execute({
      actor: { id, role: "student" },
    });
    const study = status.sections.find((s) => s.key === "study");
    expect(study?.done).toBe(false);
  });

  it("AC: program.done is false until a school-program row exists", async () => {
    const { id } = await registerStudent();
    await fillExcept(id, "program");
    const before = await statusReader().execute({
      actor: { id, role: "student" },
    });
    expect(before.sections.find((s) => s.key === "program")?.done).toBe(false);
    await program.create({
      studentId: id,
      dayOfWeek: 1,
      subject: "riazi",
      minutes: 60,
    });
    const after = await statusReader().execute({
      actor: { id, role: "student" },
    });
    expect(after.sections.find((s) => s.key === "program")?.done).toBe(true);
  });

  it("non-student receives no sections", async () => {
    const status = await statusReader().execute({
      actor: { id: "u-admin", role: "admin" },
    });
    expect(status.sections).toHaveLength(0);
    expect(status.onboardedAt).toBeNull();
  });
});

describe("completeOnboardingIfNeeded", () => {
  it("AC: sets the flag exactly once when all four sections are done", async () => {
    const { id } = await registerStudent();
    await fillExcept(id, "school");

    const incomplete = await statusReader().execute({
      actor: { id, role: "student" },
    });
    expect(incomplete.doneCount).toBe(3);

    await completeOnboardingIfNeeded({ userId: id, users: fakes.users, program });
    expect((await fakes.users.findById(id))?.onboardedAt).toBeNull();

    await fakes.users.updateProfile(id, {
      grade: "دوازدهم",
      fieldOfStudy: "ریاضی فیزیک",
    });
    await completeOnboardingIfNeeded({ userId: id, users: fakes.users, program });
    const first = (await fakes.users.findById(id))?.onboardedAt;
    expect(first).not.toBeNull();

    // Idempotent: a second run never overwrites the stored timestamp.
    await completeOnboardingIfNeeded({ userId: id, users: fakes.users, program });
    expect((await fakes.users.findById(id))?.onboardedAt).toBe(first);
  });

  it("AC: the last section via the normal profile form sets the flag", async () => {
    const { id, token } = await registerStudent();
    await fillExcept(id, "school");
    await new UpdateProfileUseCase(
      fakes.users,
      fakes.sessions,
      fakes.crypto,
      program,
    ).execute({
      userId: id,
      token,
      fullName: "دانش‌آموز یک",
      grade: "دوازدهم",
      fieldOfStudy: "ریاضی فیزیک",
    });
    expect((await fakes.users.findById(id))?.onboardedAt).not.toBeNull();
  });

  it("AC: the last section via the study form sets the flag", async () => {
    const { id } = await registerStudent();
    await fillExcept(id, "study");
    await new UpdateStudyProfileUseCase(fakes.users, catalogs, program).execute({
      actor: { id, role: "student" },
      schoolMode: "in_person",
      needId: "need-1",
      takesMockExams: true,
    });
    expect((await fakes.users.findById(id))?.onboardedAt).not.toBeNull();
  });

  it("AC: the first school-program row sets the flag", async () => {
    const { id } = await registerStudent();
    await fillExcept(id, "program");
    await new AddSchoolProgramEntryUseCase(fakes.users, program).execute({
      actor: { id, role: "student" },
      dayOfWeek: 2,
      subject: "riazi",
      hours: 2,
    });
    expect((await fakes.users.findById(id))?.onboardedAt).not.toBeNull();
  });
});

describe("examsNudgeVisible", () => {
  it("is suppressed while the profile is incomplete", () => {
    expect(examsNudgeVisible(false, false, false)).toBe(false);
    expect(examsNudgeVisible(false, true, true)).toBe(false);
  });

  it("shows until both exam results and grades exist", () => {
    expect(examsNudgeVisible(true, false, false)).toBe(true);
    expect(examsNudgeVisible(true, true, false)).toBe(true);
    expect(examsNudgeVisible(true, false, true)).toBe(true);
    expect(examsNudgeVisible(true, true, true)).toBe(false);
  });

  it("never writes the flag (derived, read-only)", async () => {
    const { id } = await registerStudent();
    await fillExcept(id, "program");
    const status = await statusReader().execute({
      actor: { id, role: "student" },
    });
    examsNudgeVisible(status.onboardedAt !== null, false, true);
    expect((await fakes.users.findById(id))?.onboardedAt).toBeNull();
  });

  it("computeOnboardingStatus is pure", () => {
    const fakeProfile = {
      id: "x",
      username: "x",
      email: null,
      role: "student" as const,
      fullName: "x",
      groupId: null,
      counselorId: null,
      grade: null,
      fieldOfStudy: null,
      schoolName: null,
      sleepMinutes: null,
      wakeMinutes: null,
      schoolMode: null,
      goalType: null,
      needId: null,
      takesMockExams: null,
      otherOccupiedMinutes: null,
      homeworkAverageMinutes: null,
      createdAt: new Date(),
      onboardedAt: null,
      groupName: null,
      counselorName: null,
    };
    const status = computeOnboardingStatus(fakeProfile, null, 0);
    expect(status.doneCount).toBe(0);
    expect(status.nextStep).toBe(1);
  });
});
