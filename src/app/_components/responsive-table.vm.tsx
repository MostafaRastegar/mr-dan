"use client";

import { useState } from "react";

import {
  ResponsiveTableView,
  type ResponsiveTableProps,
} from "./responsive-table.view";

export type { ResponsiveTableProps } from "./responsive-table.view";

/** Desktop paging comes from antd; mobile follows the same page when the
 *  caller controls `current`, else pages locally. */
export function ResponsiveTable<T extends object>(
  props: ResponsiveTableProps<T>,
) {
  const { dataSource, pagination } = props;
  const pageSize = 10;
  const [currentPage, setCurrentPage] = useState(1);

  type Pager = {
    total?: number;
    current?: number;
    pageSize?: number;
    onChange?: (page: number, pageSize: number) => void;
  };
  const pager: Pager | null =
    pagination && typeof pagination === "object" ? (pagination as Pager) : null;
  const serverPager =
    pager && typeof pager.total === "number" && pager.total > 0
      ? (pager as Pager & { total: number })
      : null;
  // Controlled page without a server total: mobile must use the same page.
  const controlledPager =
    !serverPager &&
    pager &&
    typeof pager.current === "number" &&
    typeof pager.onChange === "function"
      ? pager
      : null;
  const totalPages = serverPager
    ? Math.max(1, Math.ceil(serverPager.total / (serverPager.pageSize ?? pageSize)))
    : Math.max(1, Math.ceil(dataSource.length / pageSize));
  const page = serverPager
    ? (serverPager.current ?? 1)
    : Math.min(controlledPager?.current ?? currentPage, totalPages);
  const mobileRows = serverPager
    ? dataSource
    : dataSource.slice((page - 1) * pageSize, page * pageSize);

  const onGoto = (next: number) => {
    const external = serverPager ?? controlledPager;
    if (external?.onChange) {
      external.onChange(next, external.pageSize ?? pageSize);
    } else {
      setCurrentPage(next);
    }
  };

  return (
    <ResponsiveTableView
      {...props}
      pager={{ page, totalPages, mobileRows, onGoto }}
    />
  );
}
