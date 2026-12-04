"use client";

import Link from "next/link";
import { useState } from "react";
import { IconDots } from "@tabler/icons-react";

import { AdvisingMoreSheet } from "./advising-more-sheet.view";
import {
  navIcon,
  useActiveRoute,
  type AdvisingNavGroup,
} from "./advising-nav.vm";

/** How many destinations fit comfortably in the bar before "more". */
const MAX_PRIMARY = 4;

/** Mobile app-style bottom tab bar: first few destinations plus a
 *  "more" sheet — no horizontal scrolling. Used by advising and admin. */
export function AdvisingBottomBar({ groups }: { groups: AdvisingNavGroup[] }) {
  const { isActive } = useActiveRoute();
  const [moreOpen, setMoreOpen] = useState(false);

  const links = groups.flatMap((group) => group.links);
  const primary = links.slice(0, MAX_PRIMARY);
  const rest = links.slice(MAX_PRIMARY);
  const restActive = rest.some((link) => isActive(link.href));

  const primaryIds = new Set(primary.map((link) => link.testId));
  const restGroups = groups
    .map((g) => ({ ...g, links: g.links.filter((l) => !primaryIds.has(l.testId)) }))
    .filter((g) => g.links.length > 0);

  const tabClass = (active: boolean) =>
    `flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
      active ? "font-semibold text-brand-700" : "text-slate-500"
    }`;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-white/95 backdrop-blur md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="ناوبری اصلی"
    >
      <div className="flex">
        {primary.map((link) => (
          <Link
            key={link.testId}
            href={link.href}
            aria-current={isActive(link.href) ? "page" : undefined}
            className={tabClass(isActive(link.href))}
            data-testid={link.testId}
          >
            {navIcon(link.href)}
            {link.label}
          </Link>
        ))}
        {rest.length > 0 ? (
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            className={tabClass(restActive)}
          >
            <IconDots size={22} stroke={1.8} aria-hidden="true" />
            بیشتر
          </button>
        ) : null}
      </div>

      <AdvisingMoreSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        groups={restGroups}
      />
    </nav>
  );
}
