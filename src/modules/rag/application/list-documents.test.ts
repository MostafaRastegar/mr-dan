import { describe, expect, it } from "vitest";

import { ListDocumentsUseCase } from "./list-documents";
import {
  documentRow,
  InMemoryDocumentRepository,
} from "../../../../test/fakes/rag-documents";

const rows = [
  documentRow("d1", "Algebra.md", "md", new Date("2026-01-03T00:00:00Z")),
  documentRow("d2", "algebra-notes.txt", "txt", new Date("2026-01-02T00:00:00Z")),
  documentRow("d3", "physics.pdf", "pdf", new Date("2026-01-01T00:00:00Z")),
];

describe("ListDocumentsUseCase", () => {
  it("returns every document when no filter is given", async () => {
    const useCase = new ListDocumentsUseCase(
      new InMemoryDocumentRepository(rows),
    );

    const { documents } = await useCase.execute();

    expect(documents.map((doc) => doc.id)).toEqual(["d1", "d2", "d3"]);
  });

  it("filters by file type and case-insensitive filename query together", async () => {
    const useCase = new ListDocumentsUseCase(
      new InMemoryDocumentRepository(rows),
    );

    const { documents } = await useCase.execute({
      fileType: "md",
      q: "  ALGEBRA  ",
    });

    expect(documents.map((doc) => doc.id)).toEqual(["d1"]);
  });

  it("matches the query against either filename column", async () => {
    const useCase = new ListDocumentsUseCase(
      new InMemoryDocumentRepository(rows),
    );

    const { documents } = await useCase.execute({ q: "notes" });

    expect(documents.map((doc) => doc.id)).toEqual(["d2"]);
  });

  it("treats blank filters as absent", async () => {
    const useCase = new ListDocumentsUseCase(
      new InMemoryDocumentRepository(rows),
    );

    const { documents } = await useCase.execute({ fileType: "  ", q: " " });

    expect(documents).toHaveLength(3);
  });
});
