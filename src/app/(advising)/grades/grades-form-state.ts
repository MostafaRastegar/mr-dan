/**
 * `/grades` form state. Antd form values are remounted by `editingId`, so
 * «لغو ویرایش» returning to `create` yields empty fields without touching the
 * form instance; a save always returns to `closed`.
 */
export type GradesFormState =
  | { mode: "closed" }
  | { mode: "create" }
  | { mode: "edit"; id: string };

export type GradesFormAction =
  | { type: "add" }
  | { type: "edit"; id: string }
  | { type: "cancel" }
  | { type: "close" }
  | { type: "saved" };

export const GRADES_FORM_CLOSED: GradesFormState = { mode: "closed" };

export function reduceGradesForm(
  _state: GradesFormState,
  action: GradesFormAction,
): GradesFormState {
  switch (action.type) {
    case "add":
      return { mode: "create" };
    case "edit":
      return { mode: "edit", id: action.id };
    case "cancel":
      return { mode: "create" };
    case "close":
    case "saved":
      return GRADES_FORM_CLOSED;
  }
}
