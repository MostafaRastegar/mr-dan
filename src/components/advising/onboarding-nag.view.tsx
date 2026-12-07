"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconSparkles } from "@tabler/icons-react";

import { TEST_IDS } from "@/constants/test-ids";

/**
 * Slim nag shown on every advising surface while the student's onboarding
 * flag is null. One component, one condition (`onboardedAt === null`).
 * Suppressed on `/onboarding` itself (the wizard is the onboarding surface).
 */
export function OnboardingNag({ doneCount }: { doneCount: number }) {
  const pathname = usePathname();
  if (pathname === "/onboarding" || pathname.startsWith("/onboarding/")) {
    return null;
  }
  return (
    <div
      role="status"
      data-testid={TEST_IDS.ONBOARDING.BANNER}
      className="mb-4 flex flex-col gap-2 rounded-2xl border border-accent-400 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="m-0 flex items-center gap-2 text-sm text-ink">
        <IconSparkles size={18} stroke={1.8} aria-hidden="true" className="text-accent-500" />
        پروفایلت را تکمیل کن تا مشاوره بگیری — {doneCount} از ۴ گام کامل شد.
      </p>
      <Link
        href="/onboarding"
        className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
      >
        تکمیل پروفایل
      </Link>
    </div>
  );
}
