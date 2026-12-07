/**
 * Profile read/update, including password change.
 *
 * A password change verifies the current password before writing anything,
 * then revokes every other session and keeps the current one alive.
 */

import { UnauthorizedError, ValidationError } from "../domain/errors";
import type { ProfileView, UserAccount } from "../domain/models";
import type {
  AuthCryptoPort,
  SchoolProgramRepositoryPort,
  SessionRepositoryPort,
  UserRepositoryPort,
} from "../domain/ports";
import { completeOnboardingIfNeeded } from "./profile-onboarding";

export class GetProfileUseCase {
  constructor(private readonly users: UserRepositoryPort) {}

  execute(input: { userId: string }): Promise<ProfileView | null> {
    return this.users.findProfileById(input.userId);
  }
}

export type UpdateProfileInput = {
  userId: string;
  token: string;
  fullName: string;
  email?: string;
  /** `undefined` = keep the stored value; `null` = clear it. */
  grade?: string | null;
  fieldOfStudy?: string | null;
  goalType?: string | null;
  schoolName?: string | null;
  sleepMinutes?: number | null;
  wakeMinutes?: number | null;
  currentPassword?: string;
  newPassword?: string;
};

function normalizeOptional(value?: string | null): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

export class UpdateProfileUseCase {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly sessions: SessionRepositoryPort,
    private readonly crypto: AuthCryptoPort,
    /** Optional so unit tests that only exercise the profile patch stay terse. */
    private readonly program?: SchoolProgramRepositoryPort,
  ) {}

  async execute(input: UpdateProfileInput): Promise<UserAccount> {
    const existing = await this.users.findById(input.userId);
    if (!existing) throw new UnauthorizedError();

    let nextPasswordHash: string | null = null;
    if (input.newPassword) {
      if (!input.currentPassword) {
        throw new ValidationError("رمز عبور فعلی الزامی است");
      }
      const credentials = await this.users.findCredentialsByUsername(
        existing.username,
      );
      const currentMatches = credentials
        ? await this.crypto.verifyPassword(
            input.currentPassword,
            credentials.passwordHash,
          )
        : false;
      if (!currentMatches) throw new UnauthorizedError();

      nextPasswordHash = await this.crypto.hashPassword(input.newPassword);
    }

    const patch: Parameters<UserRepositoryPort["updateProfile"]>[1] = {
      fullName: input.fullName.trim(),
      email: normalizeOptional(input.email)?.toLowerCase() ?? null,
    };
    if (input.grade !== undefined) patch.grade = normalizeOptional(input.grade);
    if (input.fieldOfStudy !== undefined) {
      patch.fieldOfStudy = normalizeOptional(input.fieldOfStudy);
    }
    if (input.goalType !== undefined) {
      patch.goalType = normalizeOptional(input.goalType);
    }
    if (input.schoolName !== undefined) {
      patch.schoolName = normalizeOptional(input.schoolName);
    }
    if (input.sleepMinutes !== undefined) {
      patch.sleepMinutes = input.sleepMinutes;
    }
    if (input.wakeMinutes !== undefined) patch.wakeMinutes = input.wakeMinutes;

    const updated = await this.users.updateProfile(input.userId, patch);

    if (nextPasswordHash) {
      await this.users.updatePassword(input.userId, nextPasswordHash);
      await this.sessions.deleteManyByUserId(
        input.userId,
        this.crypto.hashToken(input.token),
      );
    }

    if (this.program) {
      await completeOnboardingIfNeeded({
        userId: input.userId,
        users: this.users,
        program: this.program,
      });
    }

    return updated;
  }
}
