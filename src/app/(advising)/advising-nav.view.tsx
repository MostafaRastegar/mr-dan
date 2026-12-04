"use client";

import Link from "next/link";
import { IconLogout } from "@tabler/icons-react";

import { TEST_IDS } from "@/constants/test-ids";
import { logoutAction } from "./advising.actions";
import {
  navIcon,
  useActiveRoute,
  type AdvisingNavGroup,
} from "./advising-nav.vm";

export function AdvisingRail({ groups }: { groups: AdvisingNavGroup[] }) {
  const { isActive } = useActiveRoute();

  return (
    <nav className="hidden w-64 shrink-0 border-e border-hairline bg-white md:flex md:flex-col">
      <Link
        href="/dashboard"
        translate="no"
        className="flex items-center px-5 pb-2 pt-5 text-xl font-extrabold tracking-tight text-ink"
      >
        mr-dan<span className="text-brand-600">.</span>
      </Link>

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map(
          (group) =>
            group.links.length > 0 && (
              <div
                key={group.heading ?? "root"}
                className="flex flex-col gap-1"
              >
                {group.heading && (
                  <h3
                    className="mt-5 mb-1 px-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400"
                    dir="rtl"
                  >
                    {group.heading}
                  </h3>
                )}
                {group.links.map((link) => (
                  <Link
                    key={link.testId}
                    href={link.href}
                    aria-current={isActive(link.href) ? "page" : undefined}
                    className={`flex min-h-[44px] items-center gap-2 rounded-xl px-3 py-2 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                      isActive(link.href)
                        ? "bg-brand-600 text-white shadow-sm"
                        : "text-slate-700 hover:bg-brand-50 hover:text-brand-700"
                    }`}
                    data-testid={link.testId}
                  >
                    {navIcon(link.href)}
                    {link.label}
                  </Link>
                ))}
              </div>
            ),
        )}
      </div>

      {/* Desktop logout: the mobile header copy keeps `NAV.LOGOUT`. */}
      <div className="border-t border-hairline p-3">
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 font-medium text-slate-600 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
            data-testid={TEST_IDS.NAV.LOGOUT_DESKTOP}
          >
            <IconLogout size={20} stroke={1.8} aria-hidden="true" />
            خروج
          </button>
        </form>
      </div>
    </nav>
  );
}
