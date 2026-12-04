"use client";

import { Alert, Button } from "antd";

export default function ApiDocsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div
      dir="ltr"
      className="min-h-dvh bg-cream px-4 py-6 text-left md:px-6 md:py-8"
    >
      <div className="mx-auto max-w-7xl">
        <Alert
          type="error"
          showIcon
          message="API reference could not be loaded"
          description="The server did not respond. Try again in a moment."
          data-digest={error.digest}
          action={
            <Button size="small" onClick={reset}>
              Retry
            </Button>
          }
        />
      </div>
    </div>
  );
}
