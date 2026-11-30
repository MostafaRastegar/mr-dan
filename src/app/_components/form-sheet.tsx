"use client";

import { Drawer } from "antd";
import type { ReactNode } from "react";

interface FormSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  testId?: string;
  children: ReactNode;
}

/** Shared mobile-style bottom sheet for add/edit forms. One behavior
 *  everywhere: slides up, drag handle, dismiss via handle/ESC/backdrop.
 *  On desktop it stays a bottom sheet, centered and capped. */
export function FormSheet({
  open,
  onClose,
  title,
  testId,
  children,
}: FormSheetProps): ReactNode {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      placement="bottom"
      height="auto"
      title={title}
      rootClassName="form-sheet"
      styles={{
        wrapper: { maxHeight: "85dvh", height: "auto" },
        // The body is the scroll container: cap it to the viewport minus the
        // header so the drawer can never grow past the screen and clip. The
        // header stays outside it, so it remains reachable while scrolling.
        body: {
          maxHeight: "calc(85dvh - 4rem)",
          paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))",
          overflowY: "auto",
          overscrollBehavior: "contain",
        },
      }}
      data-testid={testId}
    >
      <div
        aria-hidden="true"
        className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-300"
      />
      <div className="mx-auto max-w-lg">{children}</div>
    </Drawer>
  );
}
