import { IconLogout } from "@tabler/icons-react";

import { TEST_IDS } from "@/constants/test-ids";
import { hasCapability } from "@/modules/advising/domain/capabilities";
import type { Role } from "@/modules/advising/domain/models";
import { logoutAction } from "./advising.actions";
import { requireSessionUser } from "@/server/advising-guards";
import {
  AdvisingBottomBar,
} from "./advising-bottom-bar.view";
import { AdvisingRail } from "./advising-nav.view";
import type { AdvisingNavGroup } from "./advising-nav.vm";
import { NAV_GROUPS, type NavGroup } from "./advising-nav.config";
import { getContainer } from "@/server/container";
import { logger } from "@/shared/logger";
import { OnboardingNag } from "@/components/advising/onboarding-nag.view";
import { ExamsNudgeBanner } from "@/components/advising/exams-nudge-banner.view";
import {
  ADMIN_DOCS_LINK,
  ADMIN_LINKS,
  isCatalogLink,
  type AdminLink,
} from "@/app/admin/admin-nav.config";

/** Admin/operator sidebar: admin menu only, never mixed with the advising nav.
 *  Each entry is filtered by its own capability, so nothing renders dead. */
function buildAdminGroups(role: Role): AdvisingNavGroup[] {
  const visible = [...ADMIN_LINKS, ADMIN_DOCS_LINK].filter((link) =>
    hasCapability(role, link.capability),
  );
  const toNav = ({ href, label, testId }: AdminLink) => ({ href, label, testId });
  return [
    {
      heading: "مدیریت",
      links: visible.filter((link) => !isCatalogLink(link)).map(toNav),
    },
    { heading: "کاتالوگ", links: visible.filter(isCatalogLink).map(toNav) },
  ];
}

export default async function AdvisingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const { user } = await requireSessionUser();

  const activeLinks = (group: NavGroup) =>
    group.links.filter(
      (link) =>
        (!link.roles || link.roles.includes(user.role)) &&
        (!link.capability || hasCapability(user.role, link.capability)),
    );

  const filteredGroups: AdvisingNavGroup[] = NAV_GROUPS.map((group) => ({
    heading: group.heading,
    links: activeLinks(group).map(({ href, label, testId }) => ({
      href,
      label,
      testId,
    })),
  }));
  const accountGroups = filteredGroups.filter(
    (group) => group.heading === "حساب",
  );
  const isAdmin = hasCapability(user.role, "user:read");
  const navGroups = isAdmin
    ? [...buildAdminGroups(user.role), ...accountGroups].filter(
        (group) => group.links.length > 0,
      )
    : filteredGroups;

  const container = getContainer();
  const actor = { id: user.id, role: user.role };
  const onboarding =
    user.role === "student"
      ? await container.advising.onboarding.execute({ actor })
      : null;
  const showNag = onboarding !== null && onboarding.onboardedAt === null;
  const profileComplete = onboarding !== null && onboarding.onboardedAt !== null;

  let examCount = 0;
  let gradeCount = 0;
  if (user.role === "student" && profileComplete) {
    try {
      const results = await container.advising.examData.listExamResults.execute({
        actor,
      });
      examCount = results.length;
    } catch (error) {
      logger.warn(
        { err: error, studentId: user.id, read: "listExamResults" },
        "advising layout: exam count read failed",
      );
    }
    try {
      const grades = await container.advising.examData.getSchoolGrades.execute({
        actor,
      });
      gradeCount = grades.rows.length;
    } catch (error) {
      logger.warn(
        { err: error, studentId: user.id, read: "getSchoolGrades" },
        "advising layout: grade count read failed",
      );
    }
  }

  return (
    <div className="min-h-dvh bg-cream text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-2 focus:rounded-lg focus:bg-brand-700 focus:px-4 focus:py-2 focus:text-white"
      >
        رفتن به محتوای اصلی
      </a>

      {/* Mobile app header: brand + logout. Desktop keeps the rail. */}
      <header
        className="sticky top-0 z-40 flex items-center justify-between border-b border-hairline bg-white/95 px-4 py-2 backdrop-blur md:hidden"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <span className="text-base font-bold" translate="no">
          mr-dan<span className="text-brand-600">.</span>
        </span>
        <form action={logoutAction}>
          <button
            type="submit"
            aria-label="خروج"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            data-testid={TEST_IDS.NAV.LOGOUT}
          >
            <IconLogout size={20} stroke={1.8} aria-hidden="true" />
          </button>
        </form>
      </header>

      <div className="flex flex-row">
        <AdvisingRail groups={navGroups} />
        <AdvisingBottomBar groups={navGroups} />

        <main
          id="main-content"
          className={`flex-1 mx-auto w-full ${
            isAdmin ? "max-w-6xl" : "max-w-4xl"
          } px-4 pb-24 pt-5 md:px-6 md:pb-8 md:pt-8`}
        >
          {showNag ? <OnboardingNag doneCount={onboarding.doneCount} /> : null}
          {user.role === "student" ? (
            <ExamsNudgeBanner
              examCount={examCount}
              gradeCount={gradeCount}
              profileComplete={profileComplete}
            />
          ) : null}
          {children}
        </main>
      </div>
    </div>
  );
}
