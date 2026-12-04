/**
 * List all ingested documents.
 */

import type { DocumentRecord } from "@/modules/rag/domain/models";
import type { DocumentRepositoryPort } from "@/modules/rag/domain/ports";

export interface ListDocumentsInput {
  fileType?: string;
  q?: string;
}

export interface ListDocumentsOutput {
  documents: DocumentRecord[];
}

export class ListDocumentsUseCase {
  constructor(private readonly documentRepository: DocumentRepositoryPort) {}

  async execute(input: ListDocumentsInput = {}): Promise<ListDocumentsOutput> {
    const fileType = input.fileType?.trim() || undefined;
    const q = input.q?.trim() || undefined;
    const documents = await this.documentRepository.list({ fileType, q });
    return { documents };
  }
}
