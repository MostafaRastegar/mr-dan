import type { ReactNode } from "react";
import {
  Alert,
  Button,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Tag,
  type FormInstance,
} from "antd";
import Title from "antd/es/typography/Title";
import { IconPlus } from "@tabler/icons-react";

import { FormSheet } from "@/app/_components/form-sheet";
import { ResponsiveTable } from "@/app/_components/responsive-table";
import { TableFilter } from "@/app/_components/table-filter";
import type { ColumnType } from "antd/es/table";

import { TEST_IDS } from "@/constants/test-ids";
import type { FormValues } from "@/utils/use-form-action";

import type {
  CatalogConfig,
  CatalogFieldSpec,
  CatalogRow,
} from "./catalog-types";

interface CatalogManagerViewProps<T extends CatalogRow> {
  form: FormInstance;
  config: CatalogConfig;
  isFormOpen: boolean;
  onOpenCreate: () => void;
  rows: readonly T[];
  total: number;
  currentPage: number;
  pageSize: number;
  loading: boolean;
  onPageChange: (page: number) => void;
  filterScope: string;
  search: string;
  onSearchChange: (value: string) => void;
  active: string;
  onActiveChange: (value: string) => void;
  readFailed: boolean;
  submit: (values: FormValues) => void;
  pending: boolean;
  formError: string | null;
  editingId: string | null;
  onEdit: (row: T) => void;
  onCancelEdit: () => void;
  onRetire: (row: T) => void;
  retirePending: boolean;
  saved: boolean;
  mutationError: string | null;
}

export function CatalogManagerView<T extends CatalogRow>(
  props: CatalogManagerViewProps<T>,
): ReactNode {
  const {
    form,
    config,
    isFormOpen,
    onOpenCreate,
    rows,
    total,
    currentPage,
    pageSize,
    loading,
    onPageChange,
    filterScope,
    search,
    onSearchChange,
    active,
    onActiveChange,
    readFailed,
    submit,
    pending,
    formError,
    editingId,
    onEdit,
    onCancelEdit,
    onRetire,
    retirePending,
    saved,
    mutationError,
  } = props;

  const columns: ColumnType<T>[] = [
    ...config.columns.map((column) => ({
      key: column.key,
      title: column.label,
      render: (_: unknown, row: T) => renderCell(readCell(row, column.key)),
    })),
    {
      key: "active",
      title: "وضعیت",
      render: (_: unknown, row: T) =>
        row.active ? <Tag color="green">فعال</Tag> : <Tag>غیرفعال</Tag>,
    },
    {
      key: "actions",
      title: "عملیات",
      render: (_: unknown, row: T) => (
        <div className="flex flex-wrap gap-2">
          <Button
            size="small"
            onClick={() => onEdit(row)}
            data-testid={TEST_IDS.ADMIN.CATALOG_EDIT(row.id)}
          >
            ویرایش
          </Button>
          {row.active ? (
            <Popconfirm
              title="این مورد بازنشسته شود؟"
              okText="بله"
              cancelText="انصراف"
              okButtonProps={{ loading: retirePending }}
              onConfirm={() => onRetire(row)}
            >
              <Button
                size="small"
                danger
                data-testid={TEST_IDS.ADMIN.CATALOG_RETIRE(row.id)}
              >
                بازنشسته
              </Button>
            </Popconfirm>
          ) : (
            <Button
              size="small"
              onClick={() => onRetire(row)}
              data-testid={TEST_IDS.ADMIN.CATALOG_RETIRE(row.id)}
            >
              فعال‌سازی
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <Title level={3} className="!mb-0">
            {config.title}
          </Title>
          <p className="m-0 text-sm text-slate-600">
            افزودن، ویرایش و بازنشستگی
          </p>
        </div>
        <Button
          icon={<IconPlus size={16} stroke={2} aria-hidden="true" />}
          onClick={onOpenCreate}
          data-testid={config.createTestId}
        >
          افزودن
        </Button>
      </header>

      {readFailed ? (
        <Alert
          type="error"
          showIcon
          role="alert"
          message="خطا در دریافت داده‌ها. دوباره تلاش کنید."
        />
      ) : (
        <>
          <FormSheet
            open={isFormOpen}
            onClose={onCancelEdit}
            title={editingId ? `ویرایش — ${config.title}` : `افزودن — ${config.title}`}
          >
            <Form
              form={form}
              layout="vertical"
              requiredMark={false}
              onFinish={submit}
            >
            <div className="grid gap-4 sm:grid-cols-2">
              {config.fields.map((field) => (
                <Form.Item
                  key={field.name}
                  name={field.name}
                  label={field.label}
                  style={{ marginBottom: 0 }}
                  rules={
                    field.required
                      ? [
                          {
                            required: true,
                            message: `${field.label} را وارد کنید`,
                          },
                        ]
                      : undefined
                  }
                >
                  {renderField(field)}
                </Form.Item>
              ))}
            </div>

            {formError ? (
              <Alert
                className="mt-4"
                type="error"
                showIcon
                role="alert"
                message={formError}
              />
            ) : null}
            {saved ? (
              <p role="status" className="mt-4 text-sm text-brand-700">
                ذخیره شد.
              </p>
            ) : null}
            {mutationError ? (
              <Alert
                className="mt-4"
                type="error"
                showIcon
                role="alert"
                message={mutationError}
              />
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button type="primary" htmlType="submit" loading={pending} block>
                {editingId ? "ذخیرهٔ ویرایش" : "افزودن"}
              </Button>
            </div>
          </Form>
          </FormSheet>

          <TableFilter
            items={[
              {
                key: "q",
                label: "جستجو",
                id: `${filterScope}-q`,
                control: (
                  <Input
                    id={`${filterScope}-q`}
                    allowClear
                    placeholder="بخشی از متن"
                    value={search}
                    onChange={(event) => onSearchChange(event.target.value)}
                    className="min-w-56"
                    data-testid={TEST_IDS.TABLE_FILTER(filterScope, "q")}
                  />
                ),
              },
              {
                key: "active",
                label: "وضعیت",
                id: `${filterScope}-active`,
                control: (
                  <Select<string>
                    id={`${filterScope}-active`}
                    allowClear
                    placeholder="همه"
                    value={active || undefined}
                    options={[
                      { value: "active", label: "فعال" },
                      { value: "inactive", label: "غیرفعال" },
                    ]}
                    onChange={(value) => onActiveChange(value ?? "")}
                    className="min-w-40"
                    data-testid={TEST_IDS.TABLE_FILTER(filterScope, "active")}
                  />
                ),
              },
            ]}
          />

          <ResponsiveTable<T>
            testId={config.tableTestId}
            rowKey="id"
            columns={columns}
            dataSource={rows as T[]}
            loading={loading}
            emptyText={
              search.trim() || active
                ? "موردی با این فیلتر پیدا نشد"
                : "موردی ثبت نشده است"
            }
            pagination={{
              current: currentPage,
              pageSize,
              total,
              showSizeChanger: false,
              onChange: onPageChange,
            }}
          />
        </>
      )}
    </section>
  );
}

function renderField(field: CatalogFieldSpec): ReactNode {
  switch (field.kind) {
    case "select":
      return (
        <Select
          allowClear
          options={field.options}
          data-testid={TEST_IDS.FORM.SELECT(field.name)}
        />
      );
    case "multiselect":
      return (
        <Select
          mode="multiple"
          allowClear
          options={field.options}
          data-testid={TEST_IDS.FORM.SELECT(field.name)}
        />
      );
    case "number":
      return (
        <InputNumber
          className="w-full"
          data-testid={TEST_IDS.FORM.INPUT(field.name)}
        />
      );
    default:
      return <Input data-testid={TEST_IDS.FORM.INPUT(field.name)} />;
  }
}

function readCell(row: CatalogRow, key: string): unknown {
  return (row as unknown as Record<string, unknown>)[key];
}

function renderCell(value: unknown): ReactNode {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return value.length ? value.join("، ") : "—";
  if (typeof value === "boolean") return value ? "بله" : "خیر";
  return <span className="whitespace-nowrap">{String(value)}</span>;
}
