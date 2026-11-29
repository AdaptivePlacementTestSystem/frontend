"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, FileSpreadsheet, Sparkles } from "lucide-react";
import { apiRequest } from "@/lib/api/client";
import type { paths } from "@/lib/api/schema";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { batchStatusLabels } from "./batch-detail";

type BatchList =
  paths["/api/v1/item-batches"]["get"]["responses"][200]["content"]["application/json"];

export function BatchListView() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const q = useQuery({
    queryKey: ["admin-item-batches", page, status, source],
    queryFn: ({ signal }) =>
      apiRequest<BatchList>("/item-batches", {
        query: { page, limit: 20, status: status || undefined, source: source || undefined },
        signal,
      }),
  });
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Lô câu hỏi</h1>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-2xs transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
            href="/admin/item-batches/rejected"
          >
            <BarChart3 className="size-4 text-amber-600" />
            Thống kê AI loại
          </Link>
          <Link
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 text-sm font-medium text-emerald-700 shadow-2xs transition-all hover:border-emerald-300 hover:bg-emerald-50 active:scale-[0.98]"
            href="/admin/item-batches/import"
          >
            <FileSpreadsheet className="size-4 text-emerald-600" />
            Nhập Excel
          </Link>
          <Link
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-md active:scale-[0.98]"
            href="/admin/item-batches/generate"
          >
            <Sparkles className="size-4" />
            Tạo lô AI
          </Link>
        </div>
      </div>
      <div className="flex flex-wrap gap-4">
        <label>
          Trạng thái{" "}
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="rounded border p-2"
          >
            <option value="">Tất cả</option>
            {[
              "GENERATING",
              "IMPORTING",
              "CHECKING",
              "READY_TO_ASSIGN",
              "IN_REVIEW",
              "READY_TO_FINALIZE",
              "FINAL_CHECKED",
              "PARTIALLY_IMPORTED",
              "DONE",
              "FAILED",
              "PARTIAL",
            ].map((value) => (
              <option key={value} value={value}>
                {batchStatusLabels[value]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Nguồn{" "}
          <select
            value={source}
            onChange={(event) => {
              setSource(event.target.value);
              setPage(1);
            }}
            className="rounded border p-2"
          >
            <option value="">Tất cả</option>
            <option value="AI_GENERATED">AI sinh</option>
            <option value="IMPORTED">Import file</option>
          </select>
        </label>
      </div>
      {q.isLoading ? (
        <LoadingBlock />
      ) : q.error ? (
        <ErrorBlock error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data || q.data.data.length === 0 ? (
        <EmptyBlock text="Không có lô câu hỏi." />
      ) : (
        <section className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="p-4">Lô câu hỏi</th>
                <th className="p-4">Nguồn</th>
                <th className="p-4">Trạng thái</th>
                <th className="p-4">Số câu</th>
                <th className="p-4">
                  <span className="sr-only">Xem chi tiết</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {q.data.data.map((batch) => (
                <tr key={batch.id} className="border-t">
                  <td className="p-4">{batch.name || batch.id}</td>
                  <td className="p-4">
                    {batch.source === "AI_GENERATED" ? "AI sinh" : "Import file"}
                  </td>
                  <td className="p-4">{batchStatusLabels[batch.status] || batch.status}</td>
                  <td className="p-4">{batch._count.items}</td>
                  <td className="p-4">
                    <Link
                      className="text-blue-700 underline"
                      href={`/admin/item-batches/${encodeURIComponent(batch.id)}`}
                    >
                      Chi tiết
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {q.data && (
        <div className="flex justify-end gap-3 text-sm">
          <button
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="rounded px-3 py-2 disabled:opacity-40"
          >
            Trước
          </button>
          <span className="py-2">Trang {page}</span>
          <button
            disabled={page * q.data.limit >= q.data.total}
            onClick={() => setPage(page + 1)}
            className="rounded px-3 py-2 disabled:opacity-40"
          >
            Sau
          </button>
        </div>
      )}
    </div>
  );
}
