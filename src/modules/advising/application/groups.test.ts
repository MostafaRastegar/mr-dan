import { beforeEach, describe, expect, it } from "vitest";

import {
  AssignStudentToGroupUseCase,
  CounselorRosterUseCase,
  CreateGroupUseCase,
} from "@/modules/advising/application/groups";
import { createAdvisingFakes, type AdvisingFakes } from "../../../../test/fakes/advising";
import type { Role } from "@/modules/advising/domain/models";

const PASSWORD = "a".repeat(8);

let fakes: AdvisingFakes;

beforeEach(() => {
  fakes = createAdvisingFakes();
});

async function createUser(
  username: string,
  role: Role,
  fullName = username,
  onboarded = true,
) {
  const user = await fakes.users.create({
    username,
    email: null,
    role,
    fullName,
    grade: null,
    fieldOfStudy: null,
    schoolName: null,
    groupId: null,
    counselorId: null,
    passwordHash: await fakes.crypto.hashPassword(PASSWORD),
  });
  // Counselor surfaces only list onboarded students; default the fixture to
  // onboarded so the roster tests exercise the real path.
  if (role === "student" && onboarded) {
    await fakes.users.markOnboardedOnce(user.id);
  }
  return user;
}

function createGroup(actor: { id: string; role: Role }, name = "گروه یک") {
  return new CreateGroupUseCase(fakes.groups).execute({ actor, name });
}

function assign(
  actor: { id: string; role: Role },
  studentId: string,
  groupId: string | null,
) {
  return new AssignStudentToGroupUseCase(fakes.users, fakes.groups).execute({
    actor,
    studentId,
    groupId,
  });
}

describe("groups", () => {
  it("non-counselor cannot create a group", async () => {
    const student = await createUser("student1", "student");

    await expect(createGroup({ id: student.id, role: student.role })).rejects.toMatchObject({
      code: "forbidden",
    });
    expect(fakes.groups.count()).toBe(0);
  });

  it("create group returns studentCount 0", async () => {
    const counselor = await createUser("counselor1", "counselor");
    const group = await createGroup({ id: counselor.id, role: counselor.role });

    expect(group.studentCount).toBe(0);
    expect(group.counselorId).toBe(counselor.id);
  });

  it("assign student sets both groupId and counselorId", async () => {
    const counselor = await createUser("counselor1", "counselor");
    const student = await createUser("student1", "student");
    const group = await createGroup({ id: counselor.id, role: counselor.role });

    await assign({ id: counselor.id, role: counselor.role }, student.id, group.id);

    const row = fakes.users.rowByUsername("student1");
    expect(row?.groupId).toBe(group.id);
    expect(row?.counselorId).toBe(counselor.id);
  });

  it("assign to another counselor's group is forbidden and changes nothing", async () => {
    const owner = await createUser("counselor1", "counselor");
    const other = await createUser("counselor2", "counselor");
    const student = await createUser("student1", "student");
    const group = await createGroup({ id: owner.id, role: owner.role });

    await expect(
      assign({ id: other.id, role: other.role }, student.id, group.id),
    ).rejects.toMatchObject({ code: "forbidden" });

    const row = fakes.users.rowByUsername("student1");
    expect(row?.groupId).toBeNull();
    expect(row?.counselorId).toBeNull();
  });

  it("counselor cannot assign another counselor's student and changes nothing", async () => {
    const owner = await createUser("counselor1", "counselor");
    const other = await createUser("counselor2", "counselor");
    const student = await createUser("student1", "student");
    const ownerGroup = await createGroup({ id: owner.id, role: owner.role });
    const otherGroup = await createGroup(
      { id: other.id, role: other.role },
      "گروه دو",
    );

    await assign({ id: owner.id, role: owner.role }, student.id, ownerGroup.id);

    await expect(
      assign({ id: other.id, role: other.role }, student.id, otherGroup.id),
    ).rejects.toMatchObject({ code: "forbidden" });

    const row = fakes.users.rowByUsername("student1");
    expect(row?.groupId).toBe(ownerGroup.id);
    expect(row?.counselorId).toBe(owner.id);
  });

  it("unassigning keeps the student's counselor id", async () => {
    const owner = await createUser("counselor1", "counselor");
    const student = await createUser("student1", "student");
    const group = await createGroup({ id: owner.id, role: owner.role });

    await assign({ id: owner.id, role: owner.role }, student.id, group.id);
    await assign({ id: owner.id, role: owner.role }, student.id, null);

    const row = fakes.users.rowByUsername("student1");
    expect(row?.groupId).toBeNull();
    expect(row?.counselorId).toBe(owner.id);
  });

  it("assign with a missing group or student returns not_found", async () => {
    const counselor = await createUser("counselor1", "counselor");
    const student = await createUser("student1", "student");
    const group = await createGroup({ id: counselor.id, role: counselor.role });

    await expect(
      assign({ id: counselor.id, role: counselor.role }, student.id, "group-404"),
    ).rejects.toMatchObject({ code: "not_found" });

    await expect(
      assign({ id: counselor.id, role: counselor.role }, "user-404", group.id),
    ).rejects.toMatchObject({ code: "not_found" });
  });

  it("assigning a counselor as a student returns invalid_input", async () => {
    const counselor = await createUser("counselor1", "counselor");
    const target = await createUser("counselor2", "counselor");
    const group = await createGroup({ id: counselor.id, role: counselor.role });

    await expect(
      assign({ id: counselor.id, role: counselor.role }, target.id, group.id),
    ).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("roster excludes other counselors' students", async () => {
    const first = await createUser("counselor1", "counselor");
    const second = await createUser("counselor2", "counselor");
    const mine = await createUser("student1", "student", "دانش‌آموز من");
    const unassigned = await createUser("student2", "student", "بدون مشاور");
    const foreign = await createUser("student3", "student", "دانش‌آموز دیگر");
    const group = await createGroup({ id: first.id, role: first.role });

    await assign({ id: first.id, role: first.role }, mine.id, group.id);
    const secondGroup = await createGroup(
      { id: second.id, role: second.role },
      "گروه دو",
    );
    await assign(
      { id: second.id, role: second.role },
      foreign.id,
      secondGroup.id,
    );

    const roster = await new CounselorRosterUseCase(
      fakes.users,
      fakes.groups,
    ).execute({ actor: { id: first.id, role: first.role } });

    const mineIds = roster.myStudents.items.map((student) => student.id);
    const unassignedIds = roster.unassigned.items.map((student) => student.id);
    expect(mineIds).toEqual([mine.id]);
    expect(unassignedIds).toEqual([unassigned.id]);
    expect([...mineIds, ...unassignedIds]).not.toContain(foreign.id);
    expect(roster.groups).toHaveLength(1);
  });

  it("foreign students stay out of another counselor's roster and assign pool", async () => {
    const owner = await createUser("counselor1", "counselor");
    const other = await createUser("counselor2", "counselor");
    const student = await createUser("student1", "student");
    const group = await createGroup({ id: owner.id, role: owner.role });

    await assign({ id: owner.id, role: owner.role }, student.id, group.id);

    const pool = await fakes.users.listAssignableStudents(other.id);
    expect(pool.map((row) => row.id)).not.toContain(student.id);

    const roster = await new CounselorRosterUseCase(
      fakes.users,
      fakes.groups,
    ).execute({ actor: { id: other.id, role: other.role } });
    expect(roster.myStudents.items).toEqual([]);
    expect(roster.unassigned.items).toEqual([]);
  });

  it("partition keeps mine and unassigned disjoint and complete", async () => {
    const counselor = await createUser("counselor1", "counselor");
    const mine = await createUser("student1", "student");
    const free = await createUser("student2", "student");
    const group = await createGroup({ id: counselor.id, role: counselor.role });
    await assign({ id: counselor.id, role: counselor.role }, mine.id, group.id);

    const roster = await new CounselorRosterUseCase(
      fakes.users,
      fakes.groups,
    ).execute({ actor: { id: counselor.id, role: counselor.role } });

    expect(roster.myStudents.items.map((row) => row.id)).toEqual([mine.id]);
    expect(roster.unassigned.items.map((row) => row.id)).toEqual([free.id]);
    expect(roster.myStudents.total).toBe(1);
    const allIds = [
      ...roster.myStudents.items,
      ...roster.unassigned.items,
    ].map((row) => row.id);
    const sourceIds = roster.assignable.map((row) => row.id);
    expect(new Set(allIds)).toEqual(new Set(sourceIds));
  });

  it("reassign of a foreign student is forbidden and writes nothing", async () => {
    const owner = await createUser("counselor1", "counselor");
    const other = await createUser("counselor2", "counselor");
    const student = await createUser("student1", "student");
    const ownerGroup = await createGroup({ id: owner.id, role: owner.role });
    const otherGroup = await createGroup(
      { id: other.id, role: other.role },
      "گروه دو",
    );
    await assign({ id: owner.id, role: owner.role }, student.id, ownerGroup.id);

    await expect(
      assign({ id: other.id, role: other.role }, student.id, otherGroup.id),
    ).rejects.toMatchObject({ code: "forbidden" });

    const row = fakes.users.rowByUsername("student1");
    expect(row?.counselorId).toBe(owner.id);
    expect(row?.groupId).toBe(ownerGroup.id);
  });
});

describe("counselor scope excludes un-onboarded students", () => {
  it("never lists, offers, or assigns a flag-null student", async () => {
    const counselor = await createUser("scope-counselor", "counselor");
    const pending = await createUser(
      "scope-pending",
      "student",
      "Pending Student",
      false,
    );
    const ready = await createUser("scope-ready", "student", "Ready Student");
    const group = await createGroup({ id: counselor.id, role: counselor.role });
    await assign({ id: counselor.id, role: counselor.role }, ready.id, group.id);

    const roster = await new CounselorRosterUseCase(
      fakes.users,
      fakes.groups,
    ).execute({ actor: { id: counselor.id, role: counselor.role } });

    const listed = [
      ...roster.myStudents.items,
      ...roster.unassigned.items,
      ...roster.assignable,
    ].map((row) => row.id);
    expect(listed).not.toContain(pending.id);
    expect(listed).toContain(ready.id);

    await expect(
      assign({ id: counselor.id, role: counselor.role }, pending.id, group.id),
    ).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("counselor roster q filter (S5)", () => {
  async function seeded() {
    const counselor = await createUser("roster-counselor", "counselor");
    const other = await createUser("roster-other", "counselor");
    const mineAli = await createUser("roster-mine-ali", "student", "Ali Rezaei");
    const mineSara = await createUser("roster-mine-sara", "student", "Sara Ahmadi");
    const freeAli = await createUser("roster-free-ali", "student", "Ali Karimi");
    const freeNima = await createUser("roster-free-nima", "student", "Nima Sadeghi");
    const foreignAli = await createUser("roster-foreign-ali", "student", "Ali Foreign");

    const group = await createGroup({ id: counselor.id, role: counselor.role });
    await assign({ id: counselor.id, role: counselor.role }, mineAli.id, group.id);
    await assign({ id: counselor.id, role: counselor.role }, mineSara.id, group.id);

    const otherGroup = await createGroup({ id: other.id, role: other.role }, "گروه دیگر");
    await assign({ id: other.id, role: other.role }, foreignAli.id, otherGroup.id);

    return {
      counselor,
      mineAli,
      mineSara,
      freeAli,
      freeNima,
      foreignAli,
      roster: (q?: string, myPage?: string, unPage?: string) =>
        new CounselorRosterUseCase(fakes.users, fakes.groups).execute({
          actor: { id: counselor.id, role: counselor.role },
          q,
          myPage,
          unassignedPage: unPage,
        }),
    };
  }

  it("absent q returns exactly the unfiltered roster", async () => {
    const { roster, mineAli, mineSara, freeAli, freeNima } = await seeded();

    const absent = await roster();
    const blank = await roster("   ");

    expect(absent.myStudents.items.map((row) => row.id).sort()).toEqual([mineAli.id, mineSara.id].sort());
    expect(absent.unassigned.items.map((row) => row.id).sort()).toEqual([freeAli.id, freeNima.id].sort());
    expect(blank.myStudents).toEqual(absent.myStudents);
    expect(blank.unassigned).toEqual(absent.unassigned);
  });

  it("q narrows BOTH sections within their own scope", async () => {
    const { roster, mineAli, mineSara, freeAli, freeNima } = await seeded();

    const filtered = await roster("  ALI  ");

    expect(filtered.myStudents.items.map((row) => row.id)).toEqual([mineAli.id]);
    expect(filtered.unassigned.items.map((row) => row.id)).toEqual([freeAli.id]);
    expect(filtered.myStudents.total).toBe(1);
    expect(filtered.unassigned.total).toBe(1);
    expect(filtered.assignable.map((row) => row.id)).toEqual(
      expect.arrayContaining([mineAli.id, mineSara.id, freeAli.id, freeNima.id]),
    );
  });

  it("matches username as well as full name", async () => {
    const { roster, freeNima } = await seeded();

    const byUsername = await roster("free-nima");
    expect(byUsername.unassigned.items.map((row) => row.id)).toEqual([freeNima.id]);
    expect(byUsername.myStudents.items).toEqual([]);
  });

  it("never surfaces another counselor's student under any q", async () => {
    const { roster, foreignAli } = await seeded();

    for (const q of ["", "Ali", "Foreign", "roster-foreign"]) {
      const result = await roster(q);
      expect(result.myStudents.items.map((row) => row.id)).not.toContain(foreignAli.id);
      expect(result.unassigned.items.map((row) => row.id)).not.toContain(foreignAli.id);
    }
  });

  it("pagination rails hold with q set", async () => {
    const counselor = await createUser("pager-counselor", "counselor");
    const group = await createGroup({ id: counselor.id, role: counselor.role });
    for (let index = 1; index <= 12; index += 1) {
      const student = await createUser(`pager-${index}`, "student", `Pager Student ${index}`);
      await assign({ id: counselor.id, role: counselor.role }, student.id, group.id);
    }
    await createUser("unrelated-1", "student", "Someone Else");

    const roster = (page: string) =>
      new CounselorRosterUseCase(fakes.users, fakes.groups).execute({
        actor: { id: counselor.id, role: counselor.role },
        q: "Pager",
        myPage: page,
      });

    const first = await roster("1");
    expect(first.myStudents.items).toHaveLength(10);
    expect(first.myStudents.total).toBe(12);

    const second = await roster("2");
    expect(second.myStudents.items).toHaveLength(2);
    expect(second.myStudents.total).toBe(12);
    expect(second.unassigned.total).toBe(0);
  });
});
