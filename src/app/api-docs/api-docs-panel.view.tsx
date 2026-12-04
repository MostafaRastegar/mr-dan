import type { RefObject } from "react";
import { Alert, Button, Card } from "antd";
// antd dot-subcomponents (Typography.Title) are undefined in RSC; import the component directly.
import Title from "antd/es/typography/Title";
import Text from "antd/es/typography/Text";

interface ApiDocsPanelViewProps {
  containerRef: RefObject<HTMLDivElement | null>;
  error: string | null;
}

export function ApiDocsPanelView({
  containerRef,
  error,
}: ApiDocsPanelViewProps): React.ReactNode {
  return (
    <div
      dir="ltr"
      className="swagger-docs min-h-dvh bg-cream px-4 py-6 text-left md:px-6 md:py-8"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-4 md:gap-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Title level={3} className="!mb-1">
              API reference
            </Title>
            <Text type="secondary">
              Interactive Swagger UI over the live OpenAPI 3.0 spec.
            </Text>
          </div>
          <Button href="/api/openapi" target="_blank" rel="noreferrer">
            Raw spec
          </Button>
        </div>

        {error ? (
          <Alert
            type="error"
            showIcon
            message="Failed to load API docs"
            description={
              <span>
                {error} — you can still read the{" "}
                <a href="/api/openapi" className="text-brand-700 underline">
                  raw spec
                </a>
                .
              </span>
            }
            action={
              <Button
                size="small"
                href="/api/openapi"
                target="_blank"
                rel="noreferrer"
              >
                Open spec
              </Button>
            }
          />
        ) : (
          <Card className="rounded-2xl" styles={{ body: { padding: 16 } }}>
            <div ref={containerRef} className="min-h-[60vh]" />
          </Card>
        )}
      </div>
    </div>
  );
}
