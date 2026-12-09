/**
 * In-memory support-ticket store for the `UI_MOCK=1` branch (UI gate only).
 *
 * Implements the real port with real domain types, so the use cases' scope and
 * lifecycle rails run untouched; the backend stage swaps the adapter, not the
 * pages. `empty` demos the honest empty state, `fail` makes every read/write
 * reject, `demo` seeds realistic rows (never in unit tests).
 */

import { ConflictError } from "@/modules/advising/domain/errors";
import type {
  Page,
  Role,
  SupportTicket,
  SupportTicketMessage,
  TicketStats,
  TicketStatus,
} from "@/modules/advising/domain/models";
import type {
  SupportTicketRepositoryPort,
  TicketListQuery,
  TicketScope,
} from "@/modules/advising/domain/ports";

export interface SupportTicketMockOptions {
  /** `UI_MOCK_EMPTY=1`: no rows, zero stats. */
  empty?: boolean;
  /** `UI_MOCK_FAIL=1`: reads and writes reject. */
  fail?: boolean;
  /** Seed demo rows for the live demo (never in tests). */
  demo?: boolean;
}

type DemoUser = {
  fullName: string;
  role: Role;
  counselorId?: string | null;
  counselorName?: string | null;
};

const DEMO_STUDENTS = [
  "سارا محمدی",
  "رضا کریمی",
  "نیلوفر احمدی",
  "علی نادری",
] as const;

const DEMO_TITLES = [
  "مشکل در برنامهٔ هفتگی",
  "سؤال دربارهٔ بودجه‌بندی آزمون",
  "درخواست تغییر مشاور",
  "خطا در ثبت نمرات ترمیم",
  "راهنمایی برای انتخاب رشته",
  "پیگیری تکلیف ثبت‌نشده",
] as const;

const DEMO_MESSAGES = [
  "سلام، برنامهٔ این هفته با آزمون هم‌خوان نیست؛ راهنمایی می‌کنید؟",
  "برای بودجهٔ فصل ۳ کتاب زیست سؤالی دارم.",
  "می‌خواهم مشاورم را تغییر دهم؛ چه مراحلی دارد؟",
  "نمرهٔ ترمیم ریاضی من ثبت نشده است.",
  "برای انتخاب رشته بین تجربی و ریاضی مرددم.",
  "تکلیفی که دیروز ثبت کردم در لیست نیست.",
] as const;

function daysAgo(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date;
}

export class InMemorySupportTickets implements SupportTicketRepositoryPort {
  private readonly rows: SupportTicket[] = [];
  private readonly msgs: SupportTicketMessage[] = [];
  private readonly users = new Map<string, DemoUser>();
  private readonly categoryLabels = new Map<string, string>();
  private readonly seeded = new Set<string>();
  private readonly empty: boolean;
  private readonly fail: boolean;
  private readonly demo: boolean;
  private nextId = 1;

  constructor(options: SupportTicketMockOptions = {}) {
    this.empty = options.empty ?? false;
    this.fail = options.fail ?? false;
    this.demo = options.demo ?? false;
  }

  /** Seed an author's display name/role so the thread/table can render it. */
  registerUser(
    id: string,
    fullName: string,
    role: Role,
    counselor?: { id: string; name: string } | null,
  ): void {
    this.users.set(id, {
      fullName,
      role,
      counselorId: counselor?.id ?? null,
      counselorName: counselor?.name ?? null,
    });
  }

  /** Seed a category so a created ticket can join its label. */
  registerCategory(id: string, label: string): void {
    this.categoryLabels.set(id, label);
  }

  async create(input: {
    authorId: string;
    categoryId: string;
    title: string;
    content: string;
  }): Promise<SupportTicket> {
    this.guard();
    const now = new Date();
    const ticket: SupportTicket = {
      id: `mock-ticket-${this.nextId++}`,
      authorId: input.authorId,
      authorName: this.nameOf(input.authorId),
      authorRole: this.roleOf(input.authorId),
      authorCounselorId: this.counselorOf(input.authorId)?.id ?? null,
      authorCounselorName: this.counselorOf(input.authorId)?.name ?? null,
      assignedCounselorId: null,
      assignedCounselorName: null,
      assignedAt: null,
      categoryId: input.categoryId,
      categoryLabel: this.categoryLabels.get(input.categoryId) ?? "سایر",
      title: input.title,
      status: "open",
      handledBy: null,
      closedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.unshift(ticket);
    this.pushMessage(ticket, input.authorId, input.content, now);
    return ticket;
  }

  async findById(id: string): Promise<SupportTicket | null> {
    this.guard();
    return this.rows.find((row) => row.id === id) ?? null;
  }

  async listMessages(ticketId: string): Promise<SupportTicketMessage[]> {
    this.guard();
    return this.msgs
      .filter((message) => message.ticketId === ticketId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async list(query: TicketListQuery): Promise<Page<SupportTicket>> {
    this.guard();
    this.seed(query.scope);

    const q = query.q?.trim();
    const matching = this.rows.filter(
      (row) =>
        this.inScope(row, query.scope) &&
        (query.status === "all" || row.status === query.status) &&
        (!q || row.authorName.includes(q)),
    );
    const total = matching.length;
    const lastPage = Math.max(1, Math.ceil(total / query.pageSize));
    const page = Math.min(Math.max(1, query.page), lastPage);
    const start = (page - 1) * query.pageSize;
    return {
      items: matching
        .slice(start, start + query.pageSize)
        .map((row) => ({ ...row })),
      page,
      pageSize: query.pageSize,
      total,
    };
  }

  async addMessage(input: {
    id: string;
    authorId: string;
    content: string;
    from: TicketStatus;
    to: TicketStatus;
    handledBy: string | null;
  }): Promise<SupportTicket> {
    this.guard();
    const index = this.rows.findIndex((row) => row.id === input.id);
    if (index < 0) throw new ConflictError("تیکت یافت نشد");
    const current = this.rows[index];
    if (current.status !== input.from) {
      throw new ConflictError();
    }
    const now = new Date();
    const next: SupportTicket = {
      ...current,
      status: input.to,
      handledBy: input.handledBy,
      updatedAt: now,
    };
    this.rows[index] = next;
    this.pushMessage(next, input.authorId, input.content, now);
    return next;
  }

  async setStatus(input: {
    id: string;
    from: TicketStatus;
    to: TicketStatus;
    handledBy: string | null;
    closedAt: Date | null;
  }): Promise<SupportTicket> {
    this.guard();
    const index = this.rows.findIndex((row) => row.id === input.id);
    if (index < 0) throw new ConflictError("تیکت یافت نشد");
    const current = this.rows[index];
    if (current.status !== input.from) {
      throw new ConflictError();
    }
    const next: SupportTicket = {
      ...current,
      status: input.to,
      handledBy: input.handledBy,
      closedAt: input.closedAt,
      updatedAt: new Date(),
    };
    this.rows[index] = next;
    return next;
  }

  async setAssignee(input: {
    id: string;
    from: TicketStatus;
    to: TicketStatus;
    handledBy: string | null;
    assignedCounselorId: string | null;
    assignedAt: Date | null;
  }): Promise<SupportTicket> {
    this.guard();
    const index = this.rows.findIndex((row) => row.id === input.id);
    if (index < 0) throw new ConflictError("تیکت یافت نشد");
    const current = this.rows[index];
    if (current.status !== input.from) {
      throw new ConflictError();
    }
    const next: SupportTicket = {
      ...current,
      status: input.to,
      handledBy: input.handledBy,
      assignedCounselorId: input.assignedCounselorId,
      assignedCounselorName: input.assignedCounselorId
        ? this.nameOf(input.assignedCounselorId)
        : null,
      assignedAt: input.assignedAt,
      updatedAt: new Date(),
    };
    this.rows[index] = next;
    return next;
  }

  async stats(scope: TicketScope): Promise<TicketStats> {
    this.guard();
    this.seed(scope);    const scoped = this.rows.filter((row) => this.inScope(row, scope));
    const count = (status: TicketStatus) =>
      scoped.filter((row) => row.status === status).length;
    return {
      open: count("open"),
      in_review: count("in_review"),
      answered: count("answered"),
      closed: count("closed"),
    };
  }

  private guard(): void {
    if (this.fail) throw new Error("mock: support ticket store failed");
  }

  private nameOf(authorId: string): string {
    return this.users.get(authorId)?.fullName ?? "کاربر پشتیبانی";
  }

  private roleOf(authorId: string): Role {
    return this.users.get(authorId)?.role ?? "student";
  }

  private counselorOf(
    authorId: string,
  ): { id: string; name: string } | null {
    const user = this.users.get(authorId);
    return user?.counselorId
      ? { id: user.counselorId, name: user.counselorName ?? user.counselorId }
      : null;
  }

  private inScope(row: SupportTicket, scope: TicketScope): boolean {
    if (scope.kind === "support") return true;
    if (scope.kind === "assigned") {
      return row.assignedCounselorId === scope.counselorId;
    }
    return row.authorId === scope.authorId;
  }

  private pushMessage(
    ticket: SupportTicket,
    authorId: string,
    content: string,
    createdAt: Date,
  ): void {
    this.msgs.push({
      id: `mock-message-${this.nextId++}`,
      ticketId: ticket.id,
      authorId,
      authorName: this.nameOf(authorId),
      authorRole: this.roleOf(authorId),
      content,
      createdAt,
    });
  }

  private seed(scope: TicketScope): void {
    if (!this.demo || this.empty) return;
    const key =
      scope.kind === "author"
        ? `author:${scope.authorId}`
        : scope.kind === "assigned"
          ? `assigned:${scope.counselorId}`
          : "support";
    if (this.seeded.has(key)) return;
    this.seeded.add(key);
    if (scope.kind === "author") this.seedAuthor(scope.authorId);
    else if (scope.kind === "assigned") this.seedAssigned(scope.counselorId);
    else this.seedQueue();
  }

  private seedAssigned(counselorId: string): void {
    // Register the demo counselors here too, so a ticket seeded for the
    // `?assigned=1` tab resolves Persian names before `seedQueue` runs.
    this.registerUser("u-karimi", "نگار کریمی", "counselor");
    this.registerUser("u-ahmadi", "مریم احمدی", "counselor");
    const authorId = `demo-student-assigned`;
    this.registerUser(authorId, DEMO_STUDENTS[0], "student", {
      id: "u-karimi",
      name: "نگار کریمی",
    });
    this.seedTicket({
      authorId,
      title: DEMO_TITLES[0],
      content: DEMO_MESSAGES[0],
      status: "in_review",
      ageDays: 1,
      assignedCounselorId: counselorId,
    });
  }

  private seedAuthor(authorId: string): void {
    this.registerUser(authorId, "دانش‌آموز نمونه", "student");
    this.seedTicket({
      authorId,
      title: DEMO_TITLES[0],
      content: DEMO_MESSAGES[0],
      status: "open",
      ageDays: 1,
    });
    this.seedTicket({
      authorId,
      title: DEMO_TITLES[1],
      content: DEMO_MESSAGES[1],
      status: "answered",
      ageDays: 3,
      reply: "سلام، بودجهٔ فصل ۳ را بازبینی کردیم؛ راهنمای صفحهٔ ۴۰ ارسال شد.",
    });
    this.seedTicket({
      authorId,
      title: DEMO_TITLES[3],
      content: DEMO_MESSAGES[3],
      status: "closed",
      ageDays: 6,
      reply: "نمره اصلاح و ثبت شد. موفق باشید.",
    });
  }

  private seedQueue(): void {
    const statuses: TicketStatus[] = [
      "open",
      "open",
      "in_review",
      "answered",
      "closed",
      "answered",
    ];
    this.registerUser("u-karimi", "نگار کریمی", "counselor");
    this.registerUser("u-ahmadi", "مریم احمدی", "counselor");
    this.registerUser("demo-operator", "کارشناس پشتیبانی", "operator");
    for (let index = 0; index < 6; index += 1) {
      const authorId = `demo-student-${(index % DEMO_STUDENTS.length) + 1}`;
      const counselor =
        index % 2 === 0
          ? { id: "u-karimi", name: "نگار کریمی" }
          : { id: "u-ahmadi", name: "مریم احمدی" };
      this.registerUser(
        authorId,
        DEMO_STUDENTS[index % DEMO_STUDENTS.length],
        "student",
        counselor,
      );
      const status = statuses[index];
      // One ticket carries an assignment so the admin detail shows it.
      const assigned = index === 2;
      this.seedTicket({
        authorId,
        title: DEMO_TITLES[index % DEMO_TITLES.length],
        content: DEMO_MESSAGES[index % DEMO_MESSAGES.length],
        status,
        ageDays: index,
        reply:
          status === "open"
            ? null
            : "سلام، درخواست شما ثبت شد و در حال بررسی است.",
        handledBy: status === "open" || status === "in_review" ? null : "demo-operator",
        assignedCounselorId: assigned ? counselor.id : null,
      });
    }
  }

  private seedTicket(input: {
    authorId: string;
    title: string;
    content: string;
    status: TicketStatus;
    ageDays: number;
    reply?: string | null;
    handledBy?: string | null;
    assignedCounselorId?: string | null;
  }): void {
    const createdAt = daysAgo(input.ageDays);
    const authorCounselor = this.counselorOf(input.authorId);
    const ticket: SupportTicket = {
      id: `mock-ticket-${this.nextId++}`,
      authorId: input.authorId,
      authorName: this.nameOf(input.authorId),
      authorRole: this.roleOf(input.authorId),
      authorCounselorId: authorCounselor?.id ?? null,
      authorCounselorName: authorCounselor?.name ?? null,
      assignedCounselorId: input.assignedCounselorId ?? null,
      assignedCounselorName: input.assignedCounselorId
        ? this.nameOf(input.assignedCounselorId)
        : null,
      assignedAt: input.assignedCounselorId ? createdAt : null,
      categoryId: "mock-category-other",
      categoryLabel: this.categoryLabels.get("mock-category-other") ?? "سایر",
      title: input.title,
      status: input.status,
      handledBy: input.handledBy ?? null,
      closedAt: input.status === "closed" ? createdAt : null,
      createdAt,
      updatedAt: createdAt,
    };
    this.rows.push(ticket);
    this.pushMessage(ticket, input.authorId, input.content, createdAt);
    if (input.reply) {
      const repliedAt = new Date(createdAt.getTime() + 60 * 60 * 1000);
      this.registerUser("demo-operator", "کارشناس پشتیبانی", "operator");
      this.pushMessage(ticket, "demo-operator", input.reply, repliedAt);
      ticket.updatedAt = repliedAt;
    }
  }
}
