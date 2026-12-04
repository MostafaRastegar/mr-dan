"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, notification } from "antd";
import type { ColumnType } from "antd/es/table";
import { apiDelete, apiGet, apiPost } from "@/lib/api";

import { KnowledgePageView } from "./knowledge-page.view";

export interface DocumentRow {
  id: string;
  filename: string;
  originalFilename: string;
  sourcePath: string;
  fileType: string;
  chunkCount: number;
  ingestedAt: string;
}

export interface Stats {
  documents: number;
  chunks: number;
  conversations: number;
  cache: { exact: number; semantic: number };
  upstream: Record<string, string>;
}

export interface SearchResultItem {
  chunk: {
    metadata: Record<string, unknown>;
    text: string;
  };
}

export function KnowledgePageWrapper({
  fileType = "",
  q = "",
}: {
  fileType?: string;
  q?: string;
}): React.ReactNode {
  const [docs, setDocs] = useState<DocumentRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [docType, setDocType] = useState(fileType);
  const [docQuery, setDocQuery] = useState(q);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();

  useEffect(
    () => () => {
      if (typingRef.current) clearTimeout(typingRef.current);
    },
    [],
  );

  // Filters are server-side; the URL is the only filter state. Typing uses
  // `replace` (no history entry per key); the type select pushes.
  const pushFilter = (
    patch: { type?: string; q?: string },
    replace = false,
  ) => {
    const search = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value) search.set(key, value);
      else search.delete(key);
    }
    const query = search.toString();
    const href = query ? `/admin/knowledge?${query}` : "/admin/knowledge";
    if (replace) router.replace(href);
    else router.push(href);
  };

  const loadDocs = useCallback(async () => {
    try {
      const search = new URLSearchParams();
      if (fileType) search.set("type", fileType);
      if (q) search.set("q", q);
      const suffix = search.toString();
      const data = await apiGet(
        suffix ? `/api/documents?${suffix}` : "/api/documents",
      );
      setDocs((data as { data?: DocumentRow[] }).data ?? []);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, [fileType, q]);

  const loadStats = useCallback(async () => {
    try {
      const data = await apiGet("/api/admin/stats");
      setStats((data as { data?: Stats }).data ?? null);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    setDocType(fileType);
    setDocQuery(q);
  }, [fileType, q]);

  useEffect(() => {
    loadDocs();
    loadStats();
  }, [loadDocs, loadStats]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      if (!res.ok) throw new Error(await res.text());
      await loadDocs();
      loadStats();
      notification.success({ message: "بارگذاری انجام شد" });
    } catch (err) {
      notification.error({ message: "خطا در بارگذاری: " + (err as Error).message });
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  };

  const handleIngest = async (filePath: string, originalFilename: string, fileType: string) => {
    setLoading(true);
    try {
      await apiPost("/api/ingest", {
        filePath,
        originalFilename,
        fileType: fileType as "json" | "md" | "txt" | "pdf",
      });
      await loadDocs();
      loadStats();
      notification.success({ message: "فایل ingestion شد" });
    } catch (err) {
      notification.error({
        message: "خطا در ingestion: " + (err as Error).message,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteDoc = async (id: string) => {
    try {
      await apiDelete(`/api/documents/${id}`);
      await loadDocs();
      loadStats();
      notification.success({ message: "حذف شد" });
    } catch (err) {
      notification.error({ message: "خطا در حذف: " + (err as Error).message });
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    try {
      const data = await apiPost("/api/search", {
        question: searchQuery,
        topK: 5,
      });
      setSearchResults(
        (data as { data?: { answer?: { sources?: SearchResultItem[] } } }).data
          ?.answer?.sources ?? [],
      );
    } catch (err) {
      notification.error({ message: "خطا در جستجو: " + (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  const handleClearCache = async () => {
    try {
      await apiPost("/api/admin/cache/clear", {});
      notification.success({ message: "کیش پاک شد" });
      loadStats();
    } catch (err) {
      notification.error({ message: "خطا در پاک کردن کش: " + (err as Error).message });
    }
  };

  const columns: ColumnType<DocumentRow>[] = [
    {
      title: "نام فایل",
      dataIndex: "originalFilename",
      key: "originalFilename",
    },
    {
      title: "نوع",
      dataIndex: "fileType",
      key: "fileType",
    },
    {
      title: "تعداد چانک",
      dataIndex: "chunkCount",
      key: "chunkCount",
    },
    {
      title: "تاریخ",
      dataIndex: "ingestedAt",
      key: "ingestedAt",
    },
    {
      title: "عملیات",
      key: "action",
      render: (_: unknown, record: DocumentRow) => (
        <Button danger onClick={() => handleDeleteDoc(record.id)} size="small">
          حذف
        </Button>
      ),
    },
  ];

  return (
    <KnowledgePageView
      docs={docs}
      docType={docType}
      docQuery={docQuery}
      onDocTypeChange={(value) => {
        setDocType(value);
        pushFilter({ type: value });
      }}
      onDocQueryChange={(value) => {
        setDocQuery(value);
        if (typingRef.current) clearTimeout(typingRef.current);
        typingRef.current = setTimeout(
          () => pushFilter({ q: value.trim() }, true),
          300,
        );
      }}
      stats={stats}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      searchResults={searchResults}
      loading={loading}
      loadFailed={loadFailed}
      fileInputRef={fileInputRef}
      onUpload={handleUpload}
      onIngest={handleIngest}
      onSearch={handleSearch}
      onClearCache={handleClearCache}
      onLoadDocs={loadDocs}
      columns={columns}
    />
  );
}
