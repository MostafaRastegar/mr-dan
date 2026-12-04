"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Form } from "antd";

import type { Page } from "@/modules/advising/domain/models";
import type { ActionState } from "@/utils/app-error";
import {
  useActionMutation,
  useFormAction,
  useServerFormErrors,
  type FormValues,
} from "@/utils/use-form-action";

import { CatalogManagerView } from "./catalog-manager.view";
import type {
  CatalogActions,
  CatalogConfig,
  CatalogFieldSpec,
  CatalogRow,
} from "./catalog-types";

interface CatalogManagerWrapperProps<T extends CatalogRow> {
  config: CatalogConfig;
  page: Page<T>;
  basePath: string;
  q: string;
  activeFilter: string;
  actions: CatalogActions;
  readFailed?: boolean;
}

export function CatalogManagerWrapper<T extends CatalogRow>(
  props: CatalogManagerWrapperProps<T>,
): React.ReactNode {
  const {
    config,
    page,
    basePath,
    q,
    activeFilter,
    actions,
    readFailed = false,
  } = props;
  const router = useRouter();
  const [form] = Form.useForm();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [search, setSearch] = useState(q);
  const [active, setActive] = useState(activeFilter);
  const typingRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [navigating, startNavigation] = useTransition();

  // The URL is the only filter state; back/forward re-syncs the controls.
  useEffect(() => {
    setSearch(q);
    setActive(activeFilter);
  }, [q, activeFilter]);

  useEffect(
    () => () => {
      if (typingRef.current) clearTimeout(typingRef.current);
    },
    [],
  );

  const create = useFormAction(actions.create);
  const update = useFormAction(actions.update);
  const retire = useActionMutation(actions.retire);
  const reactivate = useActionMutation(actions.reactivate);
  const createError = useServerFormErrors(create.state, form);
  const updateError = useServerFormErrors(update.state, form);

  useEffect(() => {
    if (!create.state?.ok) return;
    form.resetFields();
    setEditingId(null);
    setIsFormOpen(false);
    router.refresh();
  }, [create.state, form, router]);

  useEffect(() => {
    if (!update.state?.ok) return;
    form.resetFields();
    setEditingId(null);
    setIsFormOpen(false);
    router.refresh();
  }, [update.state, form, router]);

  useEffect(() => {
    if (!retire.state?.ok) return;
    router.refresh();
  }, [retire.state, router]);

  useEffect(() => {
    if (!reactivate.state?.ok) return;
    router.refresh();
  }, [reactivate.state, router]);

  const startEdit = (row: T) => {
    setEditingId(row.id);
    form.setFieldsValue(readFormValues(row, config.fields));
    setIsFormOpen(true);
  };

  const cancelEdit = () => {
    setEditingId(null);
    form.resetFields();
    setIsFormOpen(false);
  };

  const submit = (values: FormValues) => {
    if (editingId) update.submit({ ...values, id: editingId });
    else create.submit(values);
  };

  const goToPage = (nextPage: number) => {
    startNavigation(() => {
      const qs = new URLSearchParams(window.location.search);
      qs.set("page", String(nextPage));
      router.push(`${basePath}?${qs.toString()}`);
    });
  };

  // A new needle or status invalidates the offset; the server re-slices.
  // Typing uses `replace` (no history entry per key); selects push.
  const pushFilter = (
    patch: { q?: string; active?: string },
    replace = false,
  ) => {
    const qs = new URLSearchParams(window.location.search);
    qs.delete("page");
    for (const [key, value] of Object.entries(patch)) {
      if (value) qs.set(key, value);
      else qs.delete(key);
    }
    const next = qs.toString();
    const href = next ? `${basePath}?${next}` : basePath;
    startNavigation(() =>
      replace ? router.replace(href) : router.push(href),
    );
  };

  return (
    <CatalogManagerView
      form={form}
      config={config}
      isFormOpen={isFormOpen}
      onOpenCreate={() => setIsFormOpen(true)}
      rows={page.items}
      total={page.total}
      currentPage={page.page}
      pageSize={page.pageSize}
      loading={navigating}
      onPageChange={goToPage}
      filterScope={`catalog-${basePath.split("/").pop() ?? ""}`}
      search={search}
      onSearchChange={(value) => {
        setSearch(value);
        if (typingRef.current) clearTimeout(typingRef.current);
        typingRef.current = setTimeout(
          () => pushFilter({ q: value.trim() }, true),
          300,
        );
      }}
      active={active}
      onActiveChange={(value) => {
        setActive(value);
        pushFilter({ active: value });
      }}
      readFailed={readFailed}
      submit={submit}
      pending={create.pending || update.pending}
      formError={editingId ? updateError : createError}
      editingId={editingId}
      onEdit={startEdit}
      onCancelEdit={cancelEdit}
      onRetire={(row) =>
        row.active ? retire.run({ id: row.id }) : reactivate.run({ id: row.id })
      }
      retirePending={retire.pending || reactivate.pending}
      saved={Boolean(
        create.state?.ok ||
          update.state?.ok ||
          retire.state?.ok ||
          reactivate.state?.ok,
      )}
      mutationError={
        stateError(retire.state) ?? stateError(reactivate.state)
      }
    />
  );
}

function stateError(state: ActionState<unknown> | null): string | null {
  return state && !state.ok ? state.error.message : null;
}

function readFormValues(
  row: CatalogRow,
  fields: CatalogFieldSpec[],
): Record<string, unknown> {
  const source = row as unknown as Record<string, unknown>;
  return Object.fromEntries(
    fields.map((field) => [field.name, source[field.name]]),
  );
}
