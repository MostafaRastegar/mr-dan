"use client";

import { usePathname } from "next/navigation";
import {
  IconApple,
  IconBook,
  IconBooks,
  IconCalendarWeek,
  IconClock,
  IconClipboardList,
  IconDatabase,
  IconFileText,
  IconInbox,
  IconLayoutDashboard,
  IconListCheck,
  IconListDetails,
  IconListNumbers,
  IconMapPin,
  IconMessage,
  IconSchool,
  IconSettings,
  IconStairs,
  IconUser,
  IconUsers,
  IconUsersGroup,
  IconWallet,
} from "@tabler/icons-react";

export type AdvisingNavLink = {
  href: string;
  label: string;
  testId: string;
};

export type AdvisingNavGroup = {
  heading: string | null;
  links: AdvisingNavLink[];
};

const NAV_ICONS: Record<
  string,
  React.ComponentType<{ size: number; stroke: number }>
> = {
  "/dashboard": IconLayoutDashboard,
  "/exams": IconClipboardList,
  "/grades": IconSchool,
  "/schedule": IconCalendarWeek,
  "/nutrition": IconApple,
  "/leisure": IconClock,
  "/budget": IconWallet,
  "/homework": IconListCheck,
  "/profile": IconUser,
  "/chat": IconMessage,
  "/counselor": IconUsersGroup,
  "/counselor/students": IconUsers,
  "/counselor/requests": IconInbox,
  "/support": IconInbox,
  "/admin": IconSettings,
  "/admin/dashboard": IconLayoutDashboard,
  "/admin/users": IconUsersGroup,
  "/admin/support/categories": IconListDetails,
  "/admin/support": IconInbox,
  "/admin/knowledge": IconDatabase,
  "/admin/catalog/fields": IconMapPin,
  "/admin/catalog/grades": IconStairs,
  "/admin/catalog/subjects": IconBook,
  "/admin/catalog/books": IconBooks,
  "/admin/catalog/terms": IconCalendarWeek,
  "/admin/catalog/needs": IconListDetails,
  "/admin/catalog/exams": IconFileText,
  "/admin/catalog/chapters": IconListNumbers,
  "/api-docs": IconFileText,
};

export function navIcon(href: string, size = 22) {
  const Icon = NAV_ICONS[href];
  return Icon ? <Icon size={size} stroke={1.8} /> : null;
}

/** Shared active-route logic for the desktop rail and mobile tab bar. */
export function useActiveRoute() {
  const pathname = usePathname();
  // Exact match for links whose own URL is a prefix of a sibling link
  // (`/counselor` vs `/counselor/students`), so only one link highlights.
  const isExact = (href: string) => href === "/dashboard" || href === "/counselor";
  const isActive = (href: string) =>
    isExact(href) ? pathname === href : pathname.startsWith(href);
  return { isActive };
}
