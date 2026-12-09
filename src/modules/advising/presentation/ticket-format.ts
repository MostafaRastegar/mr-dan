/**
 * URL state and presentation constants for the support-ticket surfaces.
 *
 * The URL is the only filter state (`?status=&q=&page=`): unknown statuses
 * degrade to «همه», a bad page clamps to 1, and the helpers here keep that
 * untrusted parsing out of the pages and views.
 */

import {
  SUPPORT_TICKET_STATUSES,
  SUPPORT_TICKET_STATUS_LABELS,
  type Role,
  type TicketStatus,
} from "@/modules/advising/domain/models";

export type TicketStatusFilter = TicketStatus | "all";

export interface TicketFilters {
  status: TicketStatusFilter;
  q: string;
  page: number;
  /** Counselor «ارجاع‌شده به من» tab; ignored for every other role. */
  assigned: boolean;
}

/** Text is always rendered beside the tag: colour is never the only signal. */
export const TICKET_STATUS_COLOR: Record<TicketStatus, string> = {
  open: "gold",
  in_review: "blue",
  answered: "green",
  closed: "default",
};

export const TICKET_STATUS_OPTIONS: ReadonlyArray<{
  value: TicketStatusFilter;
  label: string;
}> = [
  { value: "all", label: "همه" },
  ...SUPPORT_TICKET_STATUSES.map((status) => ({
    value: status,
    label: SUPPORT_TICKET_STATUS_LABELS[status],
  })),
];

export const ROLE_LABEL: Record<Role, string> = {
  student: "دانش‌آموز",
  counselor: "مشاور",
  admin: "مدیر",
  operator: "پشتیبان",
};

export const AUTHOR_TICKETS_PATH = "/support";
export const SUPPORT_TICKETS_PATH = "/admin/support";

/** Assignment surface labels, kept here so views never hard-code Persian. */
export const TICKET_ASSIGN_LABELS = {
  authorCounselor: "مشاور دانش‌آموز",
  noCounselor: "بدون مشاور",
  assignToAuthor: "ارجاع به این مشاور",
  assignToOther: "ارجاع به مشاور دیگر",
  assign: "ارجاع",
  assignedTo: "ارجاع‌شده به",
  unassign: "لغو ارجاع",
  noCounselors: "مشاوری در دسترس نیست",
} as const;

export const TICKET_SCOPE_TABS = {
  mine: "تیکت‌های من",
  assigned: "ارجاع‌شده به من",
} as const;

export function parseTicketAssigned(raw: string | undefined): boolean {
  return raw === "1";
}

export function parseTicketStatus(raw: string | undefined): TicketStatusFilter {
  return SUPPORT_TICKET_STATUSES.find((status) => status === raw) ?? "all";
}

export function parseTicketPage(raw: string | undefined): number {
  const parsed = raw === undefined ? Number.NaN : Number(raw);
  return Number.isFinite(parsed) ? Math.max(1, Math.floor(parsed)) : 1;
}

export function readTicketFilters(params: {
  status?: string;
  q?: string;
  page?: string;
  assigned?: string;
}): TicketFilters {
  return {
    status: parseTicketStatus(params.status),
    q: params.q?.trim() ?? "",
    page: parseTicketPage(params.page),
    assigned: parseTicketAssigned(params.assigned),
  };
}

/** Defaults are omitted so the clean list keeps the bare path. */
export function ticketListHref(
  basePath: string,
  filters: TicketFilters,
): string {
  const params = new URLSearchParams();
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.q) params.set("q", filters.q);
  if (filters.page > 1) params.set("page", String(filters.page));
  if (filters.assigned) params.set("assigned", "1");
  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}
