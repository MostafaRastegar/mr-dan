"use client";

import { useEffect, useState } from "react";

/** Tailwind's `md` breakpoint: forms render inline at ≥768px, as a bottom
 *  sheet below it. Server renders desktop; hydration corrects on mobile. */
export function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const sync = () => setMobile(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  return mobile;
}
