import { describe, expect, it } from "vitest";

import {
  GRADES_FORM_CLOSED,
  reduceGradesForm,
} from "@/app/(advising)/grades/grades-form-state";

describe("grades form state", () => {
  it("starts closed and opens create for the add button", () => {
    expect(GRADES_FORM_CLOSED).toEqual({ mode: "closed" });
    expect(reduceGradesForm(GRADES_FORM_CLOSED, { type: "add" })).toEqual({
      mode: "create",
    });
  });

  it("closes from create", () => {
    const create = reduceGradesForm(GRADES_FORM_CLOSED, { type: "add" });
    expect(reduceGradesForm(create, { type: "close" })).toEqual({ mode: "closed" });
  });

  it("opens edit with the row id and cancel returns to an empty create form", () => {
    const edit = reduceGradesForm(GRADES_FORM_CLOSED, { type: "edit", id: "row-1" });
    expect(edit).toEqual({ mode: "edit", id: "row-1" });
    expect(reduceGradesForm(edit, { type: "cancel" })).toEqual({ mode: "create" });
  });

  it("closes after a save from either mode", () => {
    const edit = { mode: "edit", id: "row-1" } as const;
    expect(reduceGradesForm(edit, { type: "saved" })).toEqual({ mode: "closed" });
  });
});
