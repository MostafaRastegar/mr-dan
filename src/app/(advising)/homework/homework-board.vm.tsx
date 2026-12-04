"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import type {
  HomeworkFilter,
  HomeworkItem,
  Page,
} from "@/modules/advising/domain/models";
import type { SubjectOption } from "@/modules/advising/domain/catalog";

import { HomeworkBoardView } from "./homework-board.view";

interface HomeworkBoardVMProps {
  pageData: Page<HomeworkItem>;
  filter: HomeworkFilter;
  canWrite: boolean;
  todayKey: string;
  labels: Record<string, string>;
  subjectOptions: SubjectOption[];
}

export function HomeworkBoardWrapper({
  pageData,
  filter,
  canWrite,
  todayKey,
  labels,
  subjectOptions,
}: HomeworkBoardVMProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const router = useRouter();

  const applyFilter = (next: HomeworkFilter) => {
    if (next === filter) return;
    router.push(next === "all" ? "/homework" : `/homework?filter=${next}`);
  };

  return (
    <HomeworkBoardView
      items={pageData.items}
      filter={filter}
      onFilterChange={applyFilter}
      onPageChange={(next) =>
        router.push(
          filter === "all"
            ? `/homework?page=${next}`
            : `/homework?filter=${filter}&page=${next}`,
        )
      }
      currentPage={pageData.page}
      total={pageData.total}
      canWrite={canWrite}
      todayKey={todayKey}
      labels={labels}
      subjectOptions={subjectOptions}
      isFormOpen={isFormOpen}
      onOpenForm={() => setIsFormOpen(true)}
      onCloseForm={() => setIsFormOpen(false)}
    />
  );
}
