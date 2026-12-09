import { TEST_IDS } from "@/constants/test-ids";
import type { Capability } from "@/modules/advising/domain/capabilities";
import type { Role } from "@/modules/advising/domain/models";

export type NavLink = {
  href: string;
  label: string;
  testId: string;
  capability?: Capability;
  roles?: Role[];
};

export type NavGroup = { heading: string | null; links: NavLink[] };

/**
 * Single source for the advising nav, grouped by intent:
 * study, the smart advisor, daily life, account, counselor, management.
 * The architecture test locks each capability-backed link's `roles` array to
 * the capability-holder set, so a reachable-but-rejected page or a dead link
 * fails CI. Links without a capability (`/dashboard`, `/chat`) are not synced.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    heading: "داشبورد",
    links: [
      {
        href: "/dashboard",
        label: "داشبورد",
        testId: TEST_IDS.NAV.DASHBOARD,
        roles: ["student", "admin"],
      },
    ],
  },
  {
    heading: "مطالعه",
    links: [
      {
        href: "/schedule",
        label: "برنامه هفتگی",
        testId: TEST_IDS.NAV.SCHEDULE,
        capability: "schedule:read",
        roles: ["student"],
      },
      {
        href: "/homework",
        label: "همهٔ تکالیف",
        testId: TEST_IDS.NAV.HOMEWORK,
        capability: "homework:read",
        roles: ["student"],
      },
      {
        href: "/grades",
        label: "نمرات ترمیم",
        testId: TEST_IDS.NAV.GRADES,
        capability: "grade:read",
        roles: ["student"],
      },
      {
        href: "/exams",
        label: "آزمون‌ها و کارنامه",
        testId: TEST_IDS.NAV.EXAMS,
        capability: "exam:read",
        roles: ["student"],
      },
    ],
  },
  {
    heading: "مشاور هوشمند",
    links: [
      {
        href: "/chat",
        label: "مشاور هوشمند",
        testId: TEST_IDS.NAV.CHAT,
        roles: ["student", "counselor", "admin", "operator"],
      },
    ],
  },
  {
    heading: "زندگی",
    links: [
      {
        href: "/nutrition",
        label: "تغذیه",
        testId: TEST_IDS.NAV.NUTRITION,
        capability: "nutrition:read",
        roles: ["student"],
      },
      {
        href: "/leisure",
        label: "وقت آزاد",
        testId: TEST_IDS.NAV.LEISURE,
        capability: "leisure:read",
        roles: ["student"],
      },
      {
        href: "/budget",
        label: "بودجه",
        testId: TEST_IDS.NAV.BUDGET,
        capability: "budget:read",
        roles: ["student"],
      },
    ],
  },
  {
    heading: "حساب",
    links: [
      {
        href: "/profile",
        label: "پروفایل",
        testId: TEST_IDS.NAV.PROFILE,
        capability: "profile:read",
        roles: ["student", "counselor", "admin", "operator"],
      },
      {
        href: "/support",
        label: "پشتیبانی",
        testId: TEST_IDS.NAV.SUPPORT,
        capability: "ticket:write",
        roles: ["student", "counselor"],
      },
    ],
  },
  {
    heading: "مشاور",
    links: [
      {
        href: "/counselor",
        label: "داشبورد مشاور",
        testId: TEST_IDS.NAV.COUNSELOR_DASHBOARD,
        capability: "group:manage",
        roles: ["counselor", "admin"],
      },
      {
        href: "/counselor/students",
        label: "دانش‌آموزان من",
        testId: TEST_IDS.NAV.STUDENTS,
        capability: "group:manage",
        roles: ["counselor", "admin"],
      },
      {
        href: "/counselor/requests",
        label: "درخواست‌های بازبینی",
        testId: TEST_IDS.NAV.REQUESTS,
        capability: "group:manage",
        roles: ["counselor", "admin"],
      },
    ],
  },
  {
    heading: "مدیریت",
    links: [
      {
        href: "/admin",
        label: "مدیریت",
        testId: TEST_IDS.NAV.ADMIN,
        capability: "user:read",
        roles: ["admin", "operator"],
      },
    ],
  },
];
