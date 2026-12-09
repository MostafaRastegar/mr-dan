import { describe, expect, it } from "vitest";

import {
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

const studentA: Actor = { id: "student-a", role: "student" };
const studentB: Actor = { id: "student-b", role: "student" };
const operator: Actor = { id: "operator-1", role: "operator" };

function build() {
  const store = new InMemorySupportTickets();
  const categories = new InMemoryTicketCategories();
  store.registerUser(studentA.id, "سارا محمدی", "student");
  store.registerUser(studentB.id, "رضا کریمی", "student");
  store.registerUser(operator.id, "کارشناس پشتیبانی", "operator");
  const [first] = categories.entries();
  for (const row of categories.entries()) store.registerCategory(row.id, row.label);
  return {
    store,
    categories,
    categoryId: first.id,
    create: new CreateTicketUseCase(store, categories),
    list: new ListTicketsUseCase(store),
    get: new GetTicketUseCase(store),
    reply: new ReplyTicketUseCase(store),
    status: new UpdateTicketStatusUseCase(store),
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
});
