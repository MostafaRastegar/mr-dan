/**
 * Counselor group management.
 *
 * Every operation re-checks the actor role on the server; the route guard is a
 * UX shortcut, not the authorization boundary.
 */

import {
  ForbiddenError,
  NotFoundError,
  StudentNotOnboardedError,
  ValidationError,
} from "../domain/errors";
import { hasCapability, type Capability } from "../domain/capabilities";
import type { GroupSummary, Page, StudentSummary } from "../domain/models";
import type {
  GroupRepositoryPort,
  UserRepositoryPort,
} from "../domain/ports";
import type { Actor } from "./planning-access";

function assertCapability(actor: Actor, capability: Capability): void {
  if (!hasCapability(actor.role, capability)) throw new ForbiddenError();
}

export class CreateGroupUseCase {
  constructor(private readonly groups: GroupRepositoryPort) {}

  async execute(input: {
    actor: Actor;
    name: string;
    description?: string;
    targetGrade?: string;
    targetField?: string;
    color?: string;
  }): Promise<GroupSummary> {
    assertCapability(input.actor, "group:manage");

    const name = input.name.trim();
    if (!name) throw new ValidationError("نام گروه الزامی است");

    return this.groups.create({
      counselorId: input.actor.id,
      name,
      description: input.description?.trim() || null,
      targetGrade: input.targetGrade?.trim() || null,
      targetField: input.targetField?.trim() || null,
      color: input.color,
    });
  }
}

export class AssignStudentToGroupUseCase {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly groups: GroupRepositoryPort,
  ) {}

  async execute(input: {
    actor: Actor;
    studentId: string;
    groupId: string | null;
  }): Promise<void> {
    assertCapability(input.actor, "group:manage");

    if (input.groupId) {
      const group = await this.groups.findById(input.groupId);
      if (!group) throw new NotFoundError("گروه");
      if (group.counselorId !== input.actor.id) throw new ForbiddenError();
    }

    const student = await this.users.findById(input.studentId);
    if (!student) throw new NotFoundError("دانش‌آموز");
    if (student.role !== "student") {
      throw new ValidationError("فقط دانش‌آموز را می‌توان به گروه تخصیص داد");
    }
    if (!student.onboardedAt) throw new StudentNotOnboardedError();
    if (student.counselorId && student.counselorId !== input.actor.id) {
      throw new ForbiddenError();
    }

    await this.users.assignToGroup({
      studentId: input.studentId,
      groupId: input.groupId,
      // Unassigning never transfers ownership: only a group assignment by the
      // authorized counselor writes `counselorId`.
      counselorId: input.groupId ? input.actor.id : undefined,
    });
  }
}

const ROSTER_PAGE_SIZE = 10;

export class CounselorRosterUseCase {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly groups: GroupRepositoryPort,
  ) {}

  async execute(input: {
    actor: Actor;
    myPage?: string | undefined;
    unassignedPage?: string | undefined;
    q?: string | undefined;
  }): Promise<{
    groups: GroupSummary[];
    myStudents: Page<StudentSummary>;
    unassigned: Page<StudentSummary>;
    // Full pool for the assign sheet's search select (client-side search).
    assignable: StudentSummary[];
  }> {
    assertCapability(input.actor, "group:manage");

    const myPage = Math.max(1, Number(input.myPage ?? "1") || 1);
    const unassignedPage = Math.max(
      1,
      Number(input.unassignedPage ?? "1") || 1,
    );
    // The partition is server-side; q narrows within each scope, never across.
    const q = input.q?.trim() || undefined;
    const [groups, myStudents, unassigned, assignable] = await Promise.all([
      this.groups.listByCounselor(input.actor.id),
      this.users.listStudentsPaged(
        "mine",
        input.actor.id,
        myPage,
        ROSTER_PAGE_SIZE,
        q,
      ),
      this.users.listStudentsPaged(
        "unassigned",
        input.actor.id,
        unassignedPage,
        ROSTER_PAGE_SIZE,
        q,
      ),
      this.users.listAssignableStudents(input.actor.id),
    ]);

    return { groups, myStudents, unassigned, assignable };
  }
}
