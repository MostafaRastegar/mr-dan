/**
 * In-memory AdminUsersRepositoryPort fake.
 *
 * Records the page query so tests prove the use case hands the port a
 * `skip/take` slice instead of loading the whole table.
 */

import { NotFoundError } from "@/modules/advising/domain/errors";
import type {
  AdminCounselorOption,
  AdminUserRow,
  Page,
  Role,
} from "@/modules/advising/domain/models";
import type {
  AdminUserListQuery,
  AdminUsersRepositoryPort,
} from "@/modules/advising/domain/ports";

export class FakeAdminUsersRepository implements AdminUsersRepositoryPort {
  private readonly rows = new Map<string, AdminUserRow>();
  private readonly hashes = new Map<string, string>();
  lastQuery: AdminUserListQuery | null = null;

  seed(rows: readonly AdminUserRow[]): void {
    for (const row of rows) this.rows.set(row.id, row);
  }

  count(): number {
    return this.rows.size;
  }

  roleById(id: string): Role | null {
    return this.rows.get(id)?.role ?? null;
  }

  async listUsers(query: AdminUserListQuery): Promise<Page<AdminUserRow>> {
    this.lastQuery = query;
    const needle = query.q?.toLowerCase();
    const sorted = [...this.rows.values()]
      .filter((row) => !query.counselorId || row.counselorId === query.counselorId)
      .filter((row) => !query.role || row.role === query.role)
      .filter((row) => {
        if (!query.onboarded || query.onboarded === "all") return true;
        return query.onboarded === "pending"
          ? !row.onboardedAt
          : Boolean(row.onboardedAt);
      })
      .filter(
        (row) =>
          !needle ||
          row.username.toLowerCase().includes(needle) ||
          row.fullName.toLowerCase().includes(needle),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const start = (query.page - 1) * query.pageSize;
    return {
      items: sorted.slice(start, start + query.pageSize),
      page: query.page,
      pageSize: query.pageSize,
      total: sorted.length,
    };
  }

  async listCounselors(): Promise<AdminCounselorOption[]> {
    const ids = new Set(
      [...this.rows.values()]
        .map((row) => row.counselorId)
        .filter((id): id is string => id !== null),
    );
    return [...ids]
      .map((id) => ({ id, username: this.rows.get(id)?.username ?? id }))
      .sort((a, b) => a.username.localeCompare(b.username));
  }

  async findById(id: string): Promise<AdminUserRow | null> {
    return this.rows.get(id) ?? null;
  }

  async countAdmins(): Promise<number> {
    return [...this.rows.values()].filter((row) => row.role === "admin").length;
  }

  async updateRole(userId: string, role: Role): Promise<void> {
    const row = this.rows.get(userId);
    if (!row) throw new NotFoundError("کاربر");
    this.rows.set(userId, { ...row, role });
  }

  async updateProfile(
    userId: string,
    input: { fullName: string; email: string | null },
  ): Promise<void> {
    const row = this.rows.get(userId);
    if (!row) throw new NotFoundError("کاربر");
    this.rows.set(userId, { ...row, fullName: input.fullName, email: input.email });
  }

  async resetPasswordHash(userId: string, passwordHash: string): Promise<void> {
    if (!this.rows.has(userId)) throw new NotFoundError("کاربر");
    this.hashes.set(userId, passwordHash);
  }

  passwordHashOf(userId: string): string | null {
    return this.hashes.get(userId) ?? null;
  }

  rowById(userId: string): AdminUserRow | null {
    return this.rows.get(userId) ?? null;
  }
}

const DEMO_ADMIN_USERS: readonly AdminUserRow[] = [
  {
    id: "u-admin",
    username: "admin",
    fullName: "مدیر سامانه",
    email: "admin@mr-dan.local",
    role: "admin",
    counselorId: null,
    counselorUsername: null,
    createdAt: "2026-11-28T09:00:00.000Z",
  },
  {
    id: "u-karimi",
    username: "karimi",
    fullName: "نگار کریمی",
    email: "karimi@mr-dan.local",
    role: "counselor",
    counselorId: null,
    counselorUsername: null,
    createdAt: "2026-11-27T09:00:00.000Z",
  },
  {
    id: "u-ahmadi",
    username: "ahmadi",
    fullName: "مریم احمدی",
    email: "ahmadi@mr-dan.local",
    role: "counselor",
    counselorId: null,
    counselorUsername: null,
    createdAt: "2026-11-26T09:00:00.000Z",
  },
  {
    id: "u-sara",
    username: "sara",
    fullName: "سارا رضایی",
    email: "sara@mr-dan.local",
    role: "student",
    counselorId: "u-karimi",
    counselorUsername: "karimi",
    createdAt: "2026-11-25T09:00:00.000Z",
    onboardedAt: "2026-11-25T10:00:00.000Z",
  },
  {
    id: "u-reza",
    username: "reza",
    fullName: "رضا محمدی",
    email: "reza@mr-dan.local",
    role: "student",
    counselorId: "u-karimi",
    counselorUsername: "karimi",
    createdAt: "2026-11-24T09:00:00.000Z",
  },
  {
    id: "u-mina",
    username: "mina",
    fullName: "مینا حسینی",
    email: "mina@mr-dan.local",
    role: "student",
    counselorId: "u-ahmadi",
    counselorUsername: "ahmadi",
    createdAt: "2026-11-23T09:00:00.000Z",
    onboardedAt: "2026-11-24T09:00:00.000Z",
  },
  {
    id: "u-ops",
    username: "ops",
    fullName: "اپراتور پشتیبانی",
    email: null,
    role: "operator",
    counselorId: null,
    counselorUsername: null,
    createdAt: "2026-11-22T09:00:00.000Z",
  },
];

/**
 * Dev-only (`UI_MOCK=1`) admin directory read source. `empty` demos the honest
 * empty table, `fail` demos the page's read-failed state.
 */
export function adminUsersMock(
  options: { empty?: boolean; fail?: boolean } = {},
): FakeAdminUsersRepository {
  const repo = new FakeAdminUsersRepository();
  if (options.fail) {
    const fail = (): Promise<never> => {
      throw new Error("mock: admin users read failed");
    };
    repo.listUsers = fail;
    repo.listCounselors = fail;
    return repo;
  }
  if (!options.empty) repo.seed(DEMO_ADMIN_USERS);
  return repo;
}
