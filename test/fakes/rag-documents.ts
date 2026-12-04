/**
 * In-memory document repository for the rag use-case tests.
 *
 * Mirrors the Prisma adapter's list semantics: `fileType` equality and a
 * case-insensitive substring match on `filename` or `originalFilename`,
 * newest-first.
 */

import type { DocumentRecord, FileType } from "@/modules/rag/domain/models";
import type {
  DocumentListQuery,
  DocumentRepositoryPort,
} from "@/modules/rag/domain/ports";

export function documentRow(
  id: string,
  originalFilename: string,
  fileType: FileType,
  ingestedAt = new Date("2026-01-01T00:00:00Z"),
): DocumentRecord {
  return {
    id,
    filename: originalFilename,
    originalFilename,
    sourcePath: `/docs/${originalFilename}`,
    fileType,
    chunkCount: 1,
    ingestedAt,
  };
}

export class InMemoryDocumentRepository implements DocumentRepositoryPort {
  constructor(readonly rows: DocumentRecord[] = []) {}

  async findByContentHash(): Promise<DocumentRecord | null> {
    return null;
  }

  async findById(id: string): Promise<DocumentRecord | null> {
    return this.rows.find((row) => row.id === id) ?? null;
  }

  async list(query?: DocumentListQuery): Promise<DocumentRecord[]> {
    const needle = query?.q?.toLowerCase();
    return this.rows
      .filter((row) => !query?.fileType || row.fileType === query.fileType)
      .filter(
        (row) =>
          !needle ||
          row.originalFilename.toLowerCase().includes(needle) ||
          row.filename.toLowerCase().includes(needle),
      )
      .slice()
      .sort((a, b) => b.ingestedAt.getTime() - a.ingestedAt.getTime())
      .map((row) => ({ ...row }));
  }

  async create(): Promise<DocumentRecord> {
    throw new Error("not used in list tests");
  }

  async delete(id: string): Promise<void> {
    const index = this.rows.findIndex((row) => row.id === id);
    if (index >= 0) this.rows.splice(index, 1);
  }
}
