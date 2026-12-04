"use client";

import Link from "next/link";

import { FormSheet } from "@/app/_components/form-sheet";

import {
  navIcon,
  useActiveRoute,
  type AdvisingNavGroup,
} from "./advising-nav.vm";

/** "More" bottom sheet: full grouped menu, closes on navigation. */
export function AdvisingMoreSheet({
  open,
  onClose,
  groups,
}: {
  open: boolean;
  onClose: () => void;
  groups: AdvisingNavGroup[];
}) {
  const { isActive } = useActiveRoute();
  const visible = groups.filter((group) => group.links.length > 0);

  return (
    <FormSheet open={open} onClose={onClose} title="منو">
      <ul className="grid" role="menu">
        {visible.map((group) => (
          <li key={group.heading ?? "root"} role="none">
            {group.heading ? (
              <h3
                className="mt-3 px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400"
                dir="rtl"
              >
                {group.heading}
              </h3>
            ) : null}
            <ul role="none">
              {group.links.map((link) => (
                <li key={link.testId} role="none">
                  <Link
                    href={link.href}
                    onClick={onClose}
                    aria-current={isActive(link.href) ? "page" : undefined}
                    className={`relative flex min-h-[52px] items-center gap-3 px-2 py-2 text-[15px] text-slate-800 no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 ${
                      isActive(link.href) ? "font-semibold text-brand-700" : ""
                    }`}
                    data-testid={link.testId}
                  >
                    <span
                      className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                        isActive(link.href)
                          ? "bg-brand-600 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                      aria-hidden="true"
                    >
                      {navIcon(link.href, 20)}
                    </span>
                    <span>{link.label}</span>
                    {isActive(link.href) ? (
                      <span
                        className="absolute inset-y-2 right-0 w-1 rounded-full bg-brand-600"
                        aria-hidden="true"
                      />
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </FormSheet>
  );
}
