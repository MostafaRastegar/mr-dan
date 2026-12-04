import { beforeEach, describe, expect, it } from "vitest";

import {
  ManageBooksUseCase,
  ManageChaptersUseCase,
  ManageLabelCatalogUseCase,
  ManageSubjectsUseCase,
} from "@/modules/advising/application/catalog-admin";
import {
  createCatalogAdminFakes,
  type CatalogAdminFakes,
} from "../../../../test/fakes/catalog-admin";

let fakes: CatalogAdminFakes;

beforeEach(() => {
  fakes = createCatalogAdminFakes();
});

function subjects(): ManageSubjectsUseCase {
  return new ManageSubjectsUseCase(fakes.admin);
}

describe("catalog admin", () => {
  it("rejects a duplicate subject slug with slug_conflict", async () => {
    await subjects().create({
      slug: "riazi",
      label: "ریاضی",
      fieldLabels: [],
      gradeLabels: [],
    });

    await expect(
      subjects().create({
        slug: "riazi",
        label: "ریاضی دیگر",
        fieldLabels: [],
        gradeLabels: [],
      }),
    ).rejects.toMatchObject({ code: "slug_conflict" });
  });

  it("rejects a duplicate book slug with slug_conflict", async () => {
    const books = new ManageBooksUseCase(fakes.admin);
    await books.create({
      slug: "deep-work",
      title: "کار عمیق",
      author: "کال نیوپورت",
      fieldLabel: null,
      codes: ["heavy_workload"],
    });

    await expect(
      books.create({
        slug: "deep-work",
        title: "تکراری",
        author: "نویسنده",
        fieldLabel: null,
        codes: [],
      }),
    ).rejects.toMatchObject({ code: "slug_conflict" });
  });

  it("trims and validates required text", async () => {
    await expect(
      subjects().create({
        slug: "  ",
        label: "ریاضی",
        fieldLabels: [],
        gradeLabels: [],
      }),
    ).rejects.toMatchObject({ code: "invalid_input" });

    const created = await subjects().create({
      slug: "  fizik  ",
      label: "  فیزیک  ",
      fieldLabels: [" علوم تجربی ", ""],
      gradeLabels: [],
    });
    const page = await subjects().list();
    const row = page.items.find((item) => item.id === created.id);
    expect(row?.slug).toBe("fizik");
    expect(row?.label).toBe("فیزیک");
    expect(row?.fieldLabels).toEqual(["علوم تجربی"]);
  });

  it("retire removes the row from the active option list and keeps it in the admin list", async () => {
    const created = await subjects().create({
      slug: "honar",
      label: "هنر",
      fieldLabels: ["هنر"],
      gradeLabels: [],
    });

    await subjects().retire(created.id);

    const adminPage = await subjects().list();
    expect(adminPage.items.find((item) => item.id === created.id)?.active).toBe(
      false,
    );

    const active = await fakes.reader.listSubjects();
    expect(active.some((item) => item.id === created.id)).toBe(false);
  });

  it("reactivate returns the row to the active option list", async () => {
    const created = await subjects().create({
      slug: "honar",
      label: "هنر",
      fieldLabels: [],
      gradeLabels: [],
    });

    await subjects().retire(created.id);
    await subjects().reactivate(created.id);

    const active = await fakes.reader.listSubjects();
    expect(active.some((item) => item.id === created.id)).toBe(true);
  });

  it("pagination returns one slice with the real total", async () => {
    for (let index = 0; index < 25; index += 1) {
      await subjects().create({
        slug: `subject-${index}`,
        label: `درس ${index}`,
        fieldLabels: [],
        gradeLabels: [],
      });
    }

    const page = await subjects().list({ page: 2, pageSize: 10 });

    expect(page.page).toBe(2);
    expect(page.pageSize).toBe(10);
    expect(page.total).toBe(25);
    expect(page.items).toHaveLength(10);
    expect(fakes.admin.lastQuery).toEqual({ page: 2, pageSize: 10 });
  });

  it("needs derive the code from the label and keep it when the label changes", async () => {
    const needs = new ManageLabelCatalogUseCase(fakes.admin, "needs");

    const created = await needs.create({ label: "انگیزه" });
    const first = await fakes.admin.listNeeds({ page: 1, pageSize: 20 });
    expect(first.items.find((item) => item.id === created.id)?.code).toBe(
      "انگیزه",
    );

    await needs.update({ id: created.id, label: "انگیزه تحصیلی" });

    const page = await fakes.admin.listNeeds({ page: 1, pageSize: 20 });
    const row = page.items.find((item) => item.id === created.id);
    expect(row?.label).toBe("انگیزه تحصیلی");
    expect(row?.code).toBe("انگیزه");

    const explicit = await needs.create({
      label: "آمادگی",
      code: "readiness",
    });
    const flagged = await fakes.admin.listNeeds({ page: 1, pageSize: 20 });
    expect(flagged.items.find((item) => item.id === explicit.id)?.code).toBe(
      "readiness",
    );

    await expect(needs.create({ label: "انگیزه" })).rejects.toMatchObject({
      code: "slug_conflict",
    });
  });

  it("grade labels persist on update and removing them keeps the subject", async () => {
    const created = await subjects().create({
      slug: "fizik",
      label: "فیزیک",
      fieldLabels: ["ریاضی فیزیک"],
      gradeLabels: ["دهم"],
    });

    const assigned = await subjects().list();
    expect(
      assigned.items.find((item) => item.id === created.id)?.gradeLabels,
    ).toEqual(["دهم"]);

    await subjects().update({
      id: created.id,
      slug: "fizik",
      label: "فیزیک",
      fieldLabels: ["ریاضی فیزیک"],
      gradeLabels: [],
    });

    const cleared = await subjects().list();
    expect(cleared.items).toHaveLength(1);
    expect(
      cleared.items.find((item) => item.id === created.id)?.gradeLabels,
    ).toEqual([]);

    const active = await fakes.reader.listSubjects();
    expect(active.some((item) => item.id === created.id)).toBe(true);
  });
});

describe("catalog filters (S6)", () => {
  it("absent or blank filters return exactly today's rows", async () => {
    const fields = new ManageLabelCatalogUseCase(fakes.admin, "fields");
    await fields.create({ label: "رشتهٔ الف" });
    await fields.create({ label: "رشتهٔ ب" });

    const plain = await fields.list({ page: 1, pageSize: 20 });
    const blank = await fields.list({ page: 1, pageSize: 20, q: "   " });

    expect(blank.items).toEqual(plain.items);
    expect(blank.total).toBe(plain.total);
  });

  it("q contains-matches the text column, case-insensitively", async () => {
    const fields = new ManageLabelCatalogUseCase(fakes.admin, "fields");
    await fields.create({ label: "Alpha" });
    await fields.create({ label: "Alphabet" });
    await fields.create({ label: "Beta" });

    const books = new ManageBooksUseCase(fakes.admin);
    await books.create({
      slug: "alpha-book",
      title: "Alpha Book",
      author: "A",
      fieldLabel: null,
      codes: [],
    });
    await books.create({
      slug: "beta-book",
      title: "Beta Book",
      author: "B",
      fieldLabel: null,
      codes: [],
    });

    const fieldRows = await fields.list({ page: 1, pageSize: 20, q: "  aLpHa " });
    expect(fieldRows.items.map((row) => row.label).sort()).toEqual(["Alpha", "Alphabet"]);
    expect(fieldRows.total).toBe(2);

    const bookRows = await books.list({ page: 1, pageSize: 20, q: "ALPHA" });
    expect(bookRows.items.map((row) => row.title)).toEqual(["Alpha Book"]);
    expect(bookRows.total).toBe(1);
  });

  it("q filters chapters on title and needs on label", async () => {
    const chapters = new ManageChaptersUseCase(fakes.admin);
    await chapters.create({ subject: "riazi", field: "riazi", grade: "10", number: 1, title: "Alpha فصل" });
    await chapters.create({ subject: "riazi", field: "riazi", grade: "10", number: 2, title: "Beta فصل" });

    const needs = new ManageLabelCatalogUseCase(fakes.admin, "needs");
    await needs.create({ label: "Alpha نیاز" });
    await needs.create({ label: "Beta نیاز" });

    const chapterRows = await chapters.list({ page: 1, pageSize: 20, q: "ALPHA" });
    expect(chapterRows.items.map((row) => row.title)).toEqual(["Alpha فصل"]);
    expect(chapterRows.total).toBe(1);

    const needRows = await needs.list({ page: 1, pageSize: 20, q: "alpha" });
    expect(needRows.items.map((row) => row.label)).toEqual(["Alpha نیاز"]);
    expect(needRows.total).toBe(1);
  });

  it("active tri-state narrows the slice and the total together", async () => {
    const fields = new ManageLabelCatalogUseCase(fakes.admin, "fields");
    const active = await fields.create({ label: "فعال" });
    const retired = await fields.create({ label: "بازنشسته" });
    await fields.retire(retired.id);

    const all = await fields.list({ page: 1, pageSize: 20 });
    expect(all.total).toBe(2);

    const onlyActive = await fields.list({ page: 1, pageSize: 20, active: true });
    expect(onlyActive.total).toBe(1);
    expect(onlyActive.items.map((row) => row.id)).toEqual([active.id]);

    const onlyRetired = await fields.list({ page: 1, pageSize: 20, active: false });
    expect(onlyRetired.total).toBe(1);
    expect(onlyRetired.items.map((row) => row.id)).toEqual([retired.id]);

    const combined = await fields.list({ page: 1, pageSize: 20, q: "فعال", active: false });
    expect(combined.items).toEqual([]);
    expect(combined.total).toBe(0);
  });

  it("pagination rails hold under filters", async () => {
    const fields = new ManageLabelCatalogUseCase(fakes.admin, "fields");
    for (let index = 1; index <= 12; index += 1) {
      await fields.create({ label: `درس ${index}` });
    }
    await fields.create({ label: "چیز دیگر" });

    const first = await fields.list({ page: 1, pageSize: 10, q: "درس" });
    expect(first.items).toHaveLength(10);
    expect(first.total).toBe(12);

    const second = await fields.list({ page: 2, pageSize: 10, q: "درس" });
    expect(second.items).toHaveLength(2);
    expect(second.total).toBe(12);
    expect(fakes.admin.lastQuery).toMatchObject({ page: 2, pageSize: 10, q: "درس" });
  });
});
