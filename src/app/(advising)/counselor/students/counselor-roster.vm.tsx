"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import type {
  GroupSummary,
  Page,
  StudentSummary,
} from "@/modules/advising/domain/models";
import { CounselorRosterView } from "./counselor-roster.view";

export function CounselorRosterWrapper({
  groups,
  myStudents,
  unassigned,
  assignable,
  query,
  notice,
  fieldOptions,
  gradeOptions,
}: {
  groups: GroupSummary[];
  myStudents: Page<StudentSummary>;
  unassigned: Page<StudentSummary>;
  assignable: StudentSummary[];
  query: string;
  notice: "not-onboarded" | null;
  fieldOptions: string[];
  gradeOptions: string[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState(query);
  const typingRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The URL is the only filter state; back/forward re-syncs the control.
  useEffect(() => {
    setSearch(query);
  }, [query]);

  useEffect(
    () => () => {
      if (typingRef.current) clearTimeout(typingRef.current);
    },
    [],
  );

  const push = (
    patch: { q?: string; myPage?: number; unPage?: number },
    replace = false,
  ) => {
    const qs = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || value === "") qs.delete(key);
      else qs.set(key, String(value));
    }
    const next = qs.toString();
    const href = next ? `/counselor/students?${next}` : "/counselor/students";
    if (replace) router.replace(href);
    else router.push(href);
  };

  return (
    <CounselorRosterView
      groups={groups}
      myStudents={myStudents}
      unassigned={unassigned}
      assignable={assignable}
      search={search}
      onSearchChange={(value) => {
        setSearch(value);
        // A new needle invalidates both pagers; the server re-partitions.
        // Typing commits after a short debounce with `replace`.
        if (typingRef.current) clearTimeout(typingRef.current);
        typingRef.current = setTimeout(
          () =>
            push(
              { q: value.trim(), myPage: undefined, unPage: undefined },
              true,
            ),
          300,
        );
      }}
      onPageMy={(page) => push({ myPage: page })}
      onPageUnassigned={(page) => push({ unPage: page })}
      notice={notice}
      fieldOptions={fieldOptions}
      gradeOptions={gradeOptions}
    />
  );
}
