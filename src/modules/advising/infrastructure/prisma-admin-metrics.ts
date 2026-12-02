/**
 * Prisma implementation of AdminMetricsPort.
 *
 * Bounded aggregates, no per-row reads. Coverage counts distinct `studentId`s
 * via `groupBy`, which the unique/foreign-key indexes cover. The supervision
 * snapshot is four bounded reads over `role`-filtered users.
 */

import { startOfIranDay } from "@/modules/advising/domain/day-key";
import { toRole } from "@/modules/advising/domain/models";
import type {
  AdminMetricsPort,
  SupervisionQuery,
} from "@/modules/advising/domain/ports";
import { prisma } from "@/shared/prisma";

export class PrismaAdminMetricsRepository implements AdminMetricsPort {
  async countUsersByRole() {
    const rows = await prisma.user.groupBy({
      by: ["role"],
      _count: { _all: true },
    });
    return rows.map((row) => ({
      role: toRole(row.role),
      count: row._count._all,
    }));
  }

  async countStudentCoverage() {
    const [students, exams, grades, tests] = await Promise.all([
      prisma.user.count({ where: { role: "student" } }),
      prisma.studentExamResult.groupBy({
        by: ["studentId"],
        where: { student: { role: "student" } },
      }),
      prisma.schoolGrade.groupBy({
        by: ["studentId"],
        where: { student: { role: "student" } },
      }),
      prisma.testRecord.groupBy({
        by: ["studentId"],
        where: { student: { role: "student" } },
      }),
    ]);
    return {
      students,
      withExams: exams.length,
      withGrades: grades.length,
      withTests: tests.length,
    };
  }

  async failedIngestionRuns(limit: number) {
    const where = { status: "failed" };
    const [failedCount, recent] = await Promise.all([
      prisma.ingestionRun.count({ where }),
      prisma.ingestionRun.findMany({
        where,
        orderBy: { startedAt: "desc" },
        take: limit,
        select: {
          id: true,
          status: true,
          error: true,
          startedAt: true,
          documentId: true,
        },
      }),
    ]);
    return { failedCount, recent };
  }

  /**
   * Supervision gaps: four bounded reads over role-filtered users. Every count
   * filters `role = "student"`, so a non-student row with a stale `counselorId`
   * never enters. The homework relation filter is bounded to each student's
   * pending homework; `deadline` is unindexed (plan's honest caveat).
   *
   * The table's name search is DB-level; status, sort and paging are applied by
   * the use case over these aggregate rows (Prisma cannot order by a filtered
   * relation count), so the gap counters stay global.
   */
  async readSupervisionSnapshot(query: SupervisionQuery) {
    const dayStart = startOfIranDay(new Date());
    const [byCounselor, planless, overdue, counselors] = await Promise.all([
      prisma.user.groupBy({
        by: ["counselorId"],
        where: { role: "student" },
        _count: { _all: true },
      }),
      prisma.user.groupBy({
        by: ["counselorId"],
        where: { role: "student", studyPlan: null },
        _count: { _all: true },
      }),
      prisma.user.groupBy({
        by: ["counselorId"],
        where: {
          role: "student",
          homework: {
            some: { completedAt: null, deadline: { lt: dayStart } },
          },
        },
        _count: { _all: true },
      }),
      prisma.user.findMany({
        where: {
          role: "counselor",
          ...(query.name
            ? { fullName: { contains: query.name, mode: "insensitive" as const } }
            : {}),
        },
        select: { id: true, fullName: true },
      }),
    ]);

    const studentsByCounselor = new Map<string, number>();
    let studentsWithoutCounselor = 0;
    for (const row of byCounselor) {
      if (row.counselorId) {
        studentsByCounselor.set(row.counselorId, row._count._all);
      } else {
        studentsWithoutCounselor = row._count._all;
      }
    }

    // «با مشاور، بدون پلن»: an unassigned student is already counted above.
    const planlessByCounselor = new Map<string, number>();
    let studentsWithoutPlan = 0;
    for (const row of planless) {
      if (row.counselorId) {
        planlessByCounselor.set(row.counselorId, row._count._all);
        studentsWithoutPlan += row._count._all;
      }
    }

    const overdueCounselors = new Set<string>();
    for (const row of overdue) {
      if (row.counselorId) overdueCounselors.add(row.counselorId);
    }

    return {
      studentsWithoutCounselor,
      studentsWithoutPlan,
      counselorsWithoutStudents: counselors.filter(
        (row) => !studentsByCounselor.has(row.id),
      ).length,
      counselors: counselors.map((row) => ({
        id: row.id,
        fullName: row.fullName,
        studentCount: studentsByCounselor.get(row.id) ?? 0,
        studentsWithoutPlan: planlessByCounselor.get(row.id) ?? 0,
        hasOverdueHomework: overdueCounselors.has(row.id),
      })),
    };
  }
}
