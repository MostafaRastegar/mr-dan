import { TEST_IDS } from "@/constants/test-ids";
import type { Capability } from "@/modules/advising/domain/capabilities";

export type AdminLink = {
  href: string;
  label: string;
  testId: string;
  capability: Capability;
};

/** Single source for admin navigation; the admin header and the role-aware
 *  advising sidebar both read this list, so hrefs/labels/testIds never drift. */
export const ADMIN_LINKS: AdminLink[] = [
  {
    href: "/admin/dashboard",
    label: "داشبورد نظارتی",
    testId: TEST_IDS.ADMIN.NAV_DASHBOARD,
    capability: "user:read",
  },
  {
    href: "/admin/users",
    label: "کاربران",
    testId: TEST_IDS.ADMIN.NAV_USERS,
    capability: "user:read",
  },
  {
    href: "/admin/catalog/fields",
    label: "رشته‌ها",
    testId: TEST_IDS.ADMIN.NAV_CATALOG("fields"),
    capability: "catalog:manage",
  },
  {
    href: "/admin/catalog/grades",
    label: "پایه‌ها",
    testId: TEST_IDS.ADMIN.NAV_CATALOG("grades"),
    capability: "catalog:manage",
  },
  {
    href: "/admin/catalog/subjects",
    label: "دروس",
    testId: TEST_IDS.ADMIN.NAV_CATALOG("subjects"),
    capability: "catalog:manage",
  },
  {
    href: "/admin/catalog/books",
    label: "کتاب‌ها",
    testId: TEST_IDS.ADMIN.NAV_CATALOG("books"),
    capability: "catalog:manage",
  },
  {
    href: "/admin/catalog/needs",
    label: "نیازها",
    testId: TEST_IDS.ADMIN.NAV_CATALOG("needs"),
    capability: "catalog:manage",
  },
  {
    href: "/admin/catalog/exams",
    label: "آزمون‌ها",
    testId: TEST_IDS.ADMIN.NAV_CATALOG("exams"),
    capability: "catalog:manage",
  },
  {
    href: "/admin/catalog/terms",
    label: "ترم‌ها",
    testId: TEST_IDS.ADMIN.NAV_CATALOG("terms"),
    capability: "catalog:manage",
  },
  {
    href: "/admin/catalog/chapters",
    label: "فصل‌ها",
    testId: TEST_IDS.ADMIN.NAV_CATALOG("chapters"),
    capability: "catalog:manage",
  },
  {
    href: "/admin/support",
    label: "تیکت‌های پشتیبانی",
    testId: TEST_IDS.ADMIN.NAV_SUPPORT,
    capability: "user:support",
  },
  {
    href: "/admin/support/categories",
    label: "موضوع‌های پشتیبانی",
    testId: TEST_IDS.ADMIN.NAV_CATALOG("ticket-categories"),
    capability: "user:support",
  },
  {
    href: "/admin/knowledge",
    label: "دانش RAG",
    testId: TEST_IDS.ADMIN.NAV_KNOWLEDGE,
    capability: "rag:manage",
  },
];

/** Sidebar-only entry; the page is gated by `rag:manage`, so the link uses the
 *  same capability and disappears for operators that couldn't open it. */
export const ADMIN_DOCS_LINK: AdminLink = {
  href: "/api-docs",
  label: "اسناد API",
  testId: TEST_IDS.ADMIN.NAV_API_DOCS,
  capability: "rag:manage",
};

export function isCatalogLink(link: AdminLink): boolean {
  return link.href.startsWith("/admin/catalog/");
}
