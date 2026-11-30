/**
 * `/exams` form state lives in the URL, so «ویرایش» links are shareable and a
 * refresh lands in the same mode.
 *
 * closed → no `exam`/`new`; create → `new=1` or a picked `exam`; edit → both
 * `exam` and `edit=1` (edit without an exam has nothing to prefill).
 */
export type ExamEntryMode = "closed" | "create" | "edit";

export function examEntryMode(query: {
  exam?: string;
  edit?: string;
  new?: string;
}): ExamEntryMode {
  if (query.exam && query.edit === "1") return "edit";
  if (query.exam || query.new === "1") return "create";
  return "closed";
}
