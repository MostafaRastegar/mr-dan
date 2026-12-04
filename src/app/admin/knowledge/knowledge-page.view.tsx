import type { RefObject } from "react";
import {
  Alert,
  Button,
  Card,
  Input,
  List,
  Select,
  Skeleton,
  Space,
} from "antd";
import Title from "antd/es/typography/Title";
import type { ColumnType } from "antd/es/table";
import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TableFilter } from "@/app/_components/table-filter";
import { TEST_IDS } from "@/constants/test-ids";
import type { DocumentRow, Stats, SearchResultItem } from "./knowledge-page.vm";

interface KnowledgePageViewProps {
  docs: DocumentRow[];
  docType: string;
  docQuery: string;
  onDocTypeChange: (value: string) => void;
  onDocQueryChange: (value: string) => void;
  stats: Stats | null;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  searchResults: SearchResultItem[];
  loading: boolean;
  loadFailed: boolean;
  fileInputRef: RefObject<HTMLInputElement | null>;
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onIngest: (filePath: string, originalFilename: string, fileType: string) => void;
  onSearch: () => void;
  onClearCache: () => void;
  onLoadDocs: () => void;
  columns: ColumnType<DocumentRow>[];
}

export function KnowledgePageView(props: KnowledgePageViewProps): React.ReactNode {
  const {
    docs,
    docType,
    docQuery,
    onDocTypeChange,
    onDocQueryChange,
    stats,
    searchQuery,
    setSearchQuery,
    searchResults,
    loading,
    loadFailed,
    fileInputRef,
    onUpload,
    onIngest,
    onSearch,
    onClearCache,
    onLoadDocs,
    columns,
  } = props;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <Title level={3} className="!mb-0">
          مدیریت دانش
        </Title>
        <p className="m-0 text-sm text-slate-600">
          آپلود، فهرست، جستجو و پاک‌سازی کش
        </p>
      </header>

      {loadFailed ? (
        <Alert
          type="error"
          showIcon
          message="دریافت داده‌های دانش ناموفق بود. یک‌بار دیگر تلاش کنید."
        />
      ) : null}

      <Card title="آپلود و ingestion">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1.5">
              <label htmlFor="knowledge-file" className="text-sm font-medium">
                فایل
              </label>
              <Input
                id="knowledge-file"
                placeholder="فایل را انتخاب کنید…"
                readOnly
                value={fileInputRef.current?.files?.[0]?.name ?? ""}
                className="w-40 sm:w-48"
              />
            </div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={onUpload}
              className="hidden"
            />
            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
            >
              بارگذاری فایل
            </Button>
          </div>
          {loading && <div className="text-xs text-slate-500">در حال بارگذاری…</div>}

          <div className="space-y-1.5">
            <label
              htmlFor="knowledge-ingest-path"
              className="text-sm font-medium"
            >
              مسیر فایل
            </label>
            <Space.Compact>
              <Input
                id="knowledge-ingest-path"
                placeholder="مسیر فایل برای ingestion"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-40 sm:w-56"
              />
              <Button
                onClick={() =>
                  onIngest(
                    searchQuery,
                    searchQuery.split("/").pop() ?? searchQuery,
                    "txt",
                  )
                }
                disabled={loading || !searchQuery.trim()}
              >
                Ingest
              </Button>
            </Space.Compact>
          </div>

          <Button onClick={onLoadDocs} disabled={loading}>
            بازخوانی لیست
          </Button>
          <Button onClick={onClearCache} disabled={loading} danger>
            پاک‌سازی کش
          </Button>
        </div>
      </Card>

      <Card title="آمار سیستم">
        {stats ? (
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <dt className="text-xs text-slate-500">اسناد</dt>
              <dd className="m-0 text-2xl font-bold text-ink">{stats.documents}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">چانک‌ها</dt>
              <dd className="m-0 text-2xl font-bold text-ink">{stats.chunks}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">مکالمه‌ها</dt>
              <dd className="m-0 text-2xl font-bold text-ink">
                {stats.conversations}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">کیش (دقیق/ماهیتی)</dt>
              <dd className="m-0 text-2xl font-bold text-ink">
                {stats.cache.exact}/{stats.cache.semantic}
              </dd>
            </div>
          </dl>
        ) : (
          <Skeleton active title={false} paragraph={{ rows: 2 }} />
        )}
      </Card>

      <Card title="لیست اسناد">
        <TableFilter
          items={[
            {
              key: "file-type",
              label: "نوع فایل",
              id: "knowledge-filter-file-type",
              control: (
                <Select<string>
                  id="knowledge-filter-file-type"
                  allowClear
                  placeholder="همه"
                  value={docType || undefined}
                  // Fixed ingestion types: never derive from the (already
                  // filtered) rows, which would collapse the options.
                  options={["json", "md", "txt", "pdf"].map((type) => ({
                    value: type,
                    label: type,
                  }))}
                  onChange={(value) => onDocTypeChange(value ?? "")}
                  className="min-w-40"
                  data-testid={TEST_IDS.TABLE_FILTER("knowledge", "file-type")}
                />
              ),
            },
            {
              key: "filename",
              label: "نام فایل",
              id: "knowledge-filter-filename",
              control: (
                <Input
                  id="knowledge-filter-filename"
                  allowClear
                  placeholder="جستجوی نام فایل"
                  value={docQuery}
                  onChange={(event) => onDocQueryChange(event.target.value)}
                  className="min-w-56"
                  data-testid={TEST_IDS.TABLE_FILTER("knowledge", "filename")}
                />
              ),
            },
          ]}
        />
        <ResponsiveTable
          rowKey="id"
          columns={columns}
          dataSource={docs}
          size="middle"
          emptyText="سندی یافت نشد"
        />
      </Card>

      <Card title="جستجوی مستقیم">
        <div className="space-y-1.5">
          <label htmlFor="knowledge-search" className="text-sm font-medium">
            سوال
          </label>
          <Space.Compact className="w-full sm:w-96">
            <Input
              id="knowledge-search"
              placeholder="سوال را بنویسید…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onPressEnter={onSearch}
            />
            <Button
              type="primary"
              onClick={onSearch}
              disabled={loading || !searchQuery.trim()}
            >
              جستجو
            </Button>
          </Space.Compact>
        </div>
        {searchResults.length > 0 && (
          <List
            className="mt-4"
            itemLayout="horizontal"
            dataSource={searchResults}
            renderItem={(item) => (
              <List.Item>
                <List.Item.Meta
                  title={String(
                    item.chunk.metadata["original_filename"] ??
                      item.chunk.metadata["source"],
                  )}
                  description={item.chunk.text}
                />
              </List.Item>
            )}
          />
        )}
      </Card>
    </div>
  );
}
