"use client";

import { useState } from "react";

import type { SupervisionCounselor } from "@/modules/advising/domain/ports";
import {
  matchesCounselorFilter,
  type CounselorStatusFilter,
} from "@/modules/advising/presentation/admin-dashboard-table";

import { SupervisionTableView } from "./supervision-table.view";

export const SUPERVISION_PAGE_SIZE = 10;

/** Filter + pager state for the supervision table; the view stays markup-only. */
export function SupervisionTable({
  rows,
}: {
  rows: readonly SupervisionCounselor[];
}) {
  const [name, setName] = useState("");
  const [status, setStatus] = useState<CounselorStatusFilter>("all");
  const [page, setPage] = useState(1);

  const filtered = rows.filter((row) =>
    matchesCounselorFilter(row, { name, status }),
  );

  return (
    <SupervisionTableView
      rows={filtered}
      totalCount={rows.length}
      page={page}
      pageSize={SUPERVISION_PAGE_SIZE}
      name={name}
      status={status}
      onNameChange={(value) => {
        setName(value);
        setPage(1);
      }}
      onStatusChange={(value) => {
        setStatus(value);
        setPage(1);
      }}
      onPageChange={setPage}
    />
  );
}
