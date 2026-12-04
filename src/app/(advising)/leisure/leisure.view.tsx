import type { ReactNode } from "react";
import Link from "next/link";
import { Alert, Card, Empty } from "antd";
import Title from "antd/es/typography/Title";
import Text from "antd/es/typography/Text";

import type { LeisureOverview } from "@/modules/advising/application/leisure";
import { TEST_IDS } from "@/constants/test-ids";

export function LeisureView({
  overview,
}: {
  overview: LeisureOverview;
}): ReactNode {
  const { suggestion, book } = overview;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Title level={3} className="!mb-1">
          فراغت و کتاب
        </Title>
        <p className="text-sm text-slate-600">
          پیشنهاد استراحت بر پایهٔ وقت آزاد و تکالیف این هفته.
        </p>
      </div>

      <div data-testid={TEST_IDS.LEISURE.PANEL}>
        <Card className="rounded-2xl">
          <Title level={5} className="!mb-2">
            {suggestion.title}
          </Title>
          <p className="text-sm text-slate-600">{suggestion.reason}</p>
          {suggestion.actions.length > 0 ? (
            <ul className="mt-3 list-inside list-disc text-sm text-slate-700">
              {suggestion.actions.map((action) => (
                <li key={action}>{action}</li>
              ))}
            </ul>
          ) : (
            <Alert
              type="info"
              showIcon
              className="mt-3"
              message="اقدام خاصی پیشنهاد نمی‌شود."
            />
          )}
        </Card>
      </div>

      <Link
        href="/budget"
        className="text-sm font-semibold text-brand-700 hover:text-brand-800"
      >
        برنامه‌ریزی وقت آزاد
      </Link>

      <div data-testid={TEST_IDS.LEISURE.BOOK}>
        <Card className="rounded-2xl" title={<Text strong>پیشنهاد کتاب</Text>}>
          {book ? (
            <div>
              <p className="text-sm font-medium text-ink">{book.title}</p>
              <p className="text-xs text-slate-500">{book.author}</p>
            </div>
          ) : (
            <Empty description="پیشنهاد کتابی برای این هفته ثبت نشده است." />
          )}
        </Card>
      </div>
    </div>
  );
}
