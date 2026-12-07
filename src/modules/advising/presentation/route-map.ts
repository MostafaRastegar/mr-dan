/**
 * Post-login landing map. Presentation concern: a role maps to the surface it
 * can actually render. Kept out of use cases so no `role ===` decision leaks
 * into the application layer.
 */

export function dashboardHrefForRole(role: string): string {
  if (role === "counselor") return "/counselor";
  if (role === "admin") return "/admin/dashboard";
  if (role === "student") return "/dashboard";
  return "/profile";
}

/** Student with a null flag is pulled back to the wizard on every login. */
export function postLoginHref(user: {
  role: string;
  onboardedAt?: string | null;
}): string {
  if (user.role === "student" && !user.onboardedAt) return "/onboarding";
  return dashboardHrefForRole(user.role);
}
