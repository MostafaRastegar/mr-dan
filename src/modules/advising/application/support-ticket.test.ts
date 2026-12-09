import { describe, expect, it } from "vitest";

import {
  AssignTicketUseCase,
  CreateTicketUseCase,
  GetTicketUseCase,
  ListActiveTicketCategoriesUseCase,
  ListTicketsUseCase,
  ManageTicketCategoriesUseCase,
  ReplyTicketUseCase,
  TicketStatsUseCase,
  UpdateTicketStatusUseCase,
} from "@/modules/advising/application/support-ticket";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  SlugConflictError,
  ValidationError,
} from "@/modules/advising/domain/errors";
import type { Actor } from "@/modules/advising/application/planning-access";

import { InMemorySupportTickets } from "../../../../test/fakes/in-memory-support-tickets";
import { InMemoryTicketCategories } from "../../../../test/fakes/in-memory-ticket-categories";
import { FakeAdminUsersRepository } from "../../../../test/fakes/admin-users";

const studentA: Actor = { id: "student-a", role: "student" };
const studentB: Actor = { id: "student-b", role: "student" };
const operator: Actor = { id: "operator-1", role: "operator" };
const admin: Actor = { id: "admin-1", role: "admin" };
const counselorA: Actor = { id: "counselor-1", role: "counselor" };
const counselorB: Actor = { id: "counselor-2", role: "counselor" };

function build() {
  const store = new InMemorySupportTickets();
  const categories = new InMemoryTicketCategories();
  store.registerUser(studentA.id, "سارا محمدی", "student", {
    id: counselorA.id,
    name: "نگار کریمی",
  });
  store.registerUser(studentB.id, "رضا کریمی", "student", {
    id: counselorB.id,
    name: "مریم احمدی",
  });
  store.registerUser(operator.id, "کارشناس پشتیبانی", "operator");
  store.registerUser(admin.id, "مدیر سامانه", "admin");
  store.registerUser(counselorA.id, "نگار کریمی", "counselor");
  store.registerUser(counselorB.id, "مریم احمدی", "counselor");
  const users = new FakeAdminUsersRepository();
  users.seed([
    {
      id: counselorA.id,
      username: "karimi",
      fullName: "نگار کریمی",
      email: null,
      role: "counselor",
      counselorId: null,
      counselorUsername: null,
      createdAt: "2026-11-01T00:00:00.000Z",
    },
    {
      id: counselorB.id,
      username: "ahmadi",
      fullName: "مریم احمدی",
      email: null,
      role: "counselor",
      counselorId: null,
      counselorUsername: null,
      createdAt: "2026-11-02T00:00:00.000Z",
    },
    {
      id: studentA.id,
      username: "sara",
      fullName: "سارا محمدی",
      email: null,
      role: "student",
      counselorId: counselorA.id,
      counselorUsername: "karimi",
      createdAt: "2026-11-03T00:00:00.000Z",
    },
  ]);
  const [first] = categories.entries();
  for (const row of categories.entries()) store.registerCategory(row.id, row.label);
  return {
    store,
    users,
    categories,
    categoryId: first.id,
    create: new CreateTicketUseCase(store, categories),
    list: new ListTicketsUseCase(store),
    get: new GetTicketUseCase(store),
    reply: new ReplyTicketUseCase(store),
    status: new UpdateTicketStatusUseCase(store),
    assign: new AssignTicketUseCase(store, users),
    stats: new TicketStatsUseCase(store),
    listCategories: new ListActiveTicketCategoriesUseCase(categories),
    manageCategories: new ManageTicketCategoriesUseCase(categories),
  };
}

describe("support tickets", () => {
  it("happy: a student creates an open ticket that the support queue counts", async () => {
    const uc = build();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "مشکل در برنامهٔ هفتگی",
      content: "برنامهٔ این هفته با آزمون هم‌خوان نیست.",
    });
    expect(ticket.status).toBe("open");

    const stats = await uc.stats.execute({ actor: operator });
    expect(stats.open).toBe(1);

    const queue = await uc.list.execute({ actor: operator });
    expect(queue.page.items.map((row) => row.id)).toContain(ticket.id);
    expect(queue.canManage).toBe(true);
  });

  it("reply: support reply marks answered with handledBy; author reply reopens", async () => {
    const uc = build();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "سؤال دربارهٔ بودجه",
      content: "برای فصل ۳ سؤالی دارم.",
    });

    const answered = await uc.reply.execute({
      actor: operator,
      id: ticket.id,
      content: "راهنمای صفحهٔ ۴۰ ارسال شد.",
    });
    expect(answered.status).toBe("answered");
    expect(answered.handledBy).toBe(operator.id);

    const reopened = await uc.reply.execute({
      actor: studentA,
      id: ticket.id,
      content: "ممنون، یک سؤال دیگر دارم.",
    });
    expect(reopened.status).toBe("open");

    const detail = await uc.get.execute({ actor: studentA, id: ticket.id });
    expect(detail.messages).toHaveLength(3);
    expect(detail.canReply).toBe(true);
  });

  it("status: support starts review then closes, setting closedAt", async () => {
    const uc = build();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "پیگیری تکلیف",
      content: "تکلیفم در لیست نیست.",
    });

    const inReview = await uc.status.execute({
      actor: operator,
      id: ticket.id,
      to: "in_review",
    });
    expect(inReview.status).toBe("in_review");

    const closed = await uc.status.execute({
      actor: operator,
      id: ticket.id,
      to: "closed",
    });
    expect(closed.status).toBe("closed");
    expect(closed.closedAt).not.toBeNull();
  });

  it("closed: a closed ticket is terminal and rejects any reply", async () => {
    const uc = build();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "درخواست بستهٔ آزمایشی",
      content: "این تیکت بسته می‌شود.",
    });
    await uc.status.execute({ actor: operator, id: ticket.id, to: "closed" });

    await expect(
      uc.reply.execute({ actor: studentA, id: ticket.id, content: "دوباره" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      uc.reply.execute({ actor: operator, id: ticket.id, content: "پاسخ" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("scope: author sees only own rows; a foreign ticket is not found", async () => {
    const uc = build();
    const own = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "تیکت دانش‌آموز الف",
      content: "محتوای الف",
    });

    const foreignList = await uc.list.execute({ actor: studentB });
    expect(foreignList.page.items).toHaveLength(0);
    await expect(
      uc.get.execute({ actor: studentB, id: own.id }),
    ).rejects.toBeInstanceOf(NotFoundError);

    const supportView = await uc.get.execute({ actor: operator, id: own.id });
    expect(supportView.ticket.id).toBe(own.id);
    expect(supportView.canManage).toBe(true);
  });

  it("filter: status and q narrow the result; absent args return all", async () => {
    const uc = build();
    await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "موضوع الف",
      content: "متن الف",
    });
    const second = await uc.create.execute({
      actor: studentB,
      categoryId: uc.categoryId,
      title: "موضوع ب",
      content: "متن ب",
    });
    await uc.reply.execute({ actor: operator, id: second.id, content: "پاسخ" });

    const openOnly = await uc.list.execute({ actor: operator, status: "open" });
    expect(openOnly.page.items).toHaveLength(1);
    expect(openOnly.page.items[0].authorId).toBe(studentA.id);

    const byName = await uc.list.execute({ actor: operator, q: "رضا" });
    expect(byName.page.items).toHaveLength(1);
    expect(byName.page.items[0].id).toBe(second.id);

    const all = await uc.list.execute({ actor: operator });
    expect(all.page.total).toBe(2);
  });

  it("category: create requires an active category and joins its label", async () => {
    const uc = build();
    const [active] = uc.categories.entries();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "تیکت دسته‌دار",
      content: "متن تیکت",
    });
    expect(ticket.categoryId).toBe(active.id);
    expect(ticket.categoryLabel).toBe(active.label);

    await expect(
      uc.create.execute({
        actor: studentA,
        categoryId: "unknown-category",
        title: "تیکت بی‌موضوع",
        content: "متن",
      }),
    ).rejects.toBeInstanceOf(ValidationError);

    await uc.manageCategories.retire(operator, active.id);
    await expect(
      uc.create.execute({
        actor: studentA,
        categoryId: active.id,
        title: "تیکت با موضوع بازنشسته",
        content: "متن",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("category-crud: create, duplicate label, retire keeps the ticket label, reactivate", async () => {
    const uc = build();
    const [first] = uc.categories.entries();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: first.id,
      title: "تیکت با موضوع اول",
      content: "متن",
    });

    const created = await uc.manageCategories.create(operator, {
      label: "موضوع تازه",
      sortOrder: 5,
    });
    const active = await uc.listCategories.execute();
    expect(active.map((row) => row.id)).toContain(created.id);

    await expect(
      uc.manageCategories.create(operator, { label: "موضوع تازه" }),
    ).rejects.toBeInstanceOf(SlugConflictError);

    await uc.manageCategories.retire(operator, first.id);
    expect((await uc.listCategories.execute()).map((row) => row.id)).not.toContain(
      first.id,
    );
    const detail = await uc.get.execute({ actor: studentA, id: ticket.id });
    expect(detail.ticket.categoryLabel).toBe(first.label);

    await uc.manageCategories.reactivate(operator, first.id);
    expect((await uc.listCategories.execute()).map((row) => row.id)).toContain(
      first.id,
    );
  });

  it("conflict: a stale from-guard rejects the write", async () => {
    const uc = build();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "تیکت برای تعارض",
      content: "متن",
    });

    // Move the status behind the reader's back.
    await uc.store.setStatus({
      id: ticket.id,
      from: "open",
      to: "answered",
      handledBy: operator.id,
      closedAt: null,
    });

    await expect(
      uc.store.addMessage({
        id: ticket.id,
        authorId: studentA.id,
        content: "پاسخ دیرهنگام",
        from: "open",
        to: "open",
        handledBy: null,
      }),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(
      uc.store.setStatus({
        id: ticket.id,
        from: "open",
        to: "closed",
        handledBy: operator.id,
        closedAt: new Date(),
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("authz: a student cannot move status, manage categories, or read stats", async () => {
    const uc = build();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "تیکت مجوز",
      content: "متن",
    });

    await expect(
      uc.status.execute({ actor: studentA, id: ticket.id, to: "in_review" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      uc.manageCategories.create(studentA, { label: "موضوع غیرمجاز" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(uc.manageCategories.list(studentA)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(uc.stats.execute({ actor: studentA })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it("assign: admin assigns the author's own counselor; re-assign overwrites; unassign clears", async () => {
    const uc = build();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "تیکت ارجاع",
      content: "لطفاً به مشاورم ارجاع دهید.",
    });
    expect(ticket.authorCounselorId).toBe(counselorA.id);

    const assigned = await uc.assign.execute({
      actor: admin,
      id: ticket.id,
      counselorId: ticket.authorCounselorId,
    });
    expect(assigned.status).toBe("in_review");
    expect(assigned.handledBy).toBe(admin.id);
    expect(assigned.assignedCounselorId).toBe(counselorA.id);
    expect(assigned.assignedCounselorName).toBe("نگار کریمی");
    expect(assigned.assignedAt).toBeInstanceOf(Date);

    const reassigned = await uc.assign.execute({
      actor: admin,
      id: ticket.id,
      counselorId: counselorB.id,
    });
    expect(reassigned.assignedCounselorId).toBe(counselorB.id);

    const unassigned = await uc.assign.execute({
      actor: admin,
      id: ticket.id,
      counselorId: null,
    });
    expect(unassigned.assignedCounselorId).toBeNull();
    expect(unassigned.assignedAt).toBeNull();
    expect(unassigned.status).toBe("in_review");
    expect(unassigned.handledBy).toBe(admin.id);

    // Only `user:support` may assign: counselor and student are rejected.
    await expect(
      uc.assign.execute({
        actor: counselorA,
        id: ticket.id,
        counselorId: counselorB.id,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      uc.assign.execute({
        actor: studentA,
        id: ticket.id,
        counselorId: counselorA.id,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("assign: assigning to a non-counselor target is assignee_invalid", async () => {
    const uc = build();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "تیکت هدف نامعتبر",
      content: "متن",
    });
    await expect(
      uc.assign.execute({ actor: admin, id: ticket.id, counselorId: studentA.id }),
    ).rejects.toThrow("assignee_invalid");
    await expect(
      uc.assign.execute({ actor: admin, id: ticket.id, counselorId: admin.id }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      uc.assign.execute({ actor: admin, id: ticket.id, counselorId: "ghost" }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      uc.assign.execute({ actor: admin, id: ticket.id, counselorId: null }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("assign-closed: a closed ticket rejects assignment but keeps its history", async () => {
    const uc = build();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "تیکت بسته برای ارجاع",
      content: "متن",
    });
    await uc.assign.execute({ actor: admin, id: ticket.id, counselorId: counselorA.id });
    await uc.status.execute({ actor: operator, id: ticket.id, to: "closed" });

    await expect(
      uc.assign.execute({ actor: admin, id: ticket.id, counselorId: counselorB.id }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    const kept = await uc.get.execute({ actor: admin, id: ticket.id });
    expect(kept.ticket.assignedCounselorId).toBe(counselorA.id);
  });

  it("assigned-reply: the assignee reads and answers; the author reply re-opens", async () => {
    const uc = build();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "تیکت پاسخ مشاور",
      content: "سؤالی دارم.",
    });
    await uc.assign.execute({ actor: admin, id: ticket.id, counselorId: counselorA.id });

    const detail = await uc.get.execute({ actor: counselorA, id: ticket.id });
    expect(detail.canReply).toBe(true);
    expect(detail.canManage).toBe(false);
    expect(detail.messages.length).toBeGreaterThan(0);

    const answered = await uc.reply.execute({
      actor: counselorA,
      id: ticket.id,
      content: "پاسخ مشاور.",
    });
    expect(answered.status).toBe("answered");
    expect(answered.handledBy).toBe(counselorA.id);

    const studentView = await uc.get.execute({ actor: studentA, id: ticket.id });
    expect(studentView.messages.some((m) => m.content === "پاسخ مشاور.")).toBe(true);

    const reopened = await uc.reply.execute({
      actor: studentA,
      id: ticket.id,
      content: "سؤال بعدی.",
    });
    expect(reopened.status).toBe("open");
  });

  it("assigned-scope: a non-assignee counselor gets not-found; the assignee has no admin moves", async () => {
    const uc = build();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "تیکت دامنه",
      content: "متن",
    });
    await uc.assign.execute({ actor: admin, id: ticket.id, counselorId: counselorA.id });

    await expect(
      uc.get.execute({ actor: counselorB, id: ticket.id }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      uc.reply.execute({ actor: counselorB, id: ticket.id, content: "پاسخ" }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      uc.status.execute({ actor: counselorA, id: ticket.id, to: "closed" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("assigned-filter: the counselor's assigned list returns only assigned rows", async () => {
    const uc = build();
    const authored = await uc.create.execute({
      actor: counselorA,
      categoryId: uc.categoryId,
      title: "تیکت نوشتهٔ مشاور",
      content: "متن",
    });
    const assignedTicket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "تیکت ارجاعی",
      content: "متن",
    });
    await uc.assign.execute({
      actor: admin,
      id: assignedTicket.id,
      counselorId: counselorA.id,
    });

    const assignedList = await uc.list.execute({
      actor: counselorA,
      assigned: true,
    });
    const ids = assignedList.page.items.map((row) => row.id);
    expect(ids).toContain(assignedTicket.id);
    expect(ids).not.toContain(authored.id);

    // A student's `assigned` param is ignored: still only their own rows.
    const studentList = await uc.list.execute({ actor: studentA, assigned: true });
    expect(studentList.page.items.every((row) => row.authorId === studentA.id)).toBe(true);

    // The admin's `assigned` param is ignored too: support scope, full queue.
    const adminList = await uc.list.execute({ actor: admin, assigned: true });
    expect(adminList.canManage).toBe(true);
    expect(adminList.page.items.map((row) => row.id)).toContain(authored.id);
  });

  // Exercises the fake's `from` guard; the production guard is the
  // `updateMany({ where: { id, status: from } })` in
  // prisma-support-ticket-repository.ts (adapter-test gap, no Prisma harness).
  it("assign-conflict: a stale from-guard rejects the assignment write", async () => {
    const uc = build();
    const ticket = await uc.create.execute({
      actor: studentA,
      categoryId: uc.categoryId,
      title: "تیکت تعارض ارجاع",
      content: "متن",
    });
    await uc.store.setStatus({
      id: ticket.id,
      from: "open",
      to: "answered",
      handledBy: operator.id,
      closedAt: null,
    });
    await expect(
      uc.store.setAssignee({
        id: ticket.id,
        from: "open",
        to: "in_review",
        handledBy: admin.id,
        assignedCounselorId: counselorA.id,
        assignedAt: new Date(),
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
