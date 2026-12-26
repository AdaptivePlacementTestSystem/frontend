"use client";

import Link from "next/link";
import { ArrowLeft, X } from "lucide-react";
import { BatchDeadlines } from "./batch-deadlines";
import { BatchReassign } from "./batch-reassign";
import { formatCheckResults } from "./check-reason-labels";
import {
  DuplicateCompareModal,
  type ComparableItem,
} from "@/components/review/duplicate-compare-modal";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api/client";
import type { paths } from "@/lib/api/schema";
import { formatTopicLabel } from "@/lib/ui/topic-labels";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/layout/states";

type BatchDetail =
  paths["/api/v1/item-batches/{id}"]["get"]["responses"][200]["content"]["application/json"];

function extractDueAt(review: unknown): string | null {
  if (!review || typeof review !== "object" || Array.isArray(review)) return null;
  const dueAt = (review as Record<string, unknown>).dueAt;
  return typeof dueAt === "string" && dueAt.trim() ? dueAt : null;
}

function formatDeadline(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour12: false,
  }).format(date);
}

export const batchStatusLabels: Record<string, string> = {
  DRAFT: "Chờ duyệt vòng 1",
  FIRST_APPROVED: "Đã duyệt vòng 1",
  SECOND_APPROVED: "Đã xác nhận vòng 2",
  FINAL_APPROVED: "Đã vào ngân hàng",
  REJECTED: "Giảng viên đã loại",
  AI_REJECTED: "AI đã loại",
  GENERATING: "Đang sinh câu hỏi",
  IMPORTING: "Đang nhập",
  CHECKING: "Chờ kiểm tra chất lượng",
  READY_TO_ASSIGN: "Chờ giao việc",
  IN_REVIEW: "Đang duyệt",
  READY_TO_FINALIZE: "Chờ kiểm tra cuối",
  FINAL_CHECKED: "Đã kiểm tra cuối",
  DONE: "Hoàn tất",
  FAILED: "Thất bại",
  PARTIAL: "Hoàn tất một phần",
  PARTIALLY_IMPORTED: "Đã nhập một phần",
};

export function BatchDetailView({ batchId }: { batchId: string }) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [rejectComments, setRejectComments] = useState<Record<string, string>>({});
  const [cancelReason, setCancelReason] = useState("");
  const [activeModal, setActiveModal] = useState<
    null | "reassignA" | "changeB" | "deadlines" | "cancelPending"
  >(null);
  const [compareTarget, setCompareTarget] = useState<{
    item: ComparableItem;
    duplicateId: string;
  } | null>(null);
  const q = useQuery({
    queryKey: ["admin-item-batch", batchId, page],
    queryFn: ({ signal }) =>
      apiRequest<BatchDetail>(`/item-batches/${encodeURIComponent(batchId)}`, {
        query: { page, limit: 10 },
        signal,
      }),
    refetchInterval: (query) => {
      const batch = query.state.data?.batch;
      const job = batch?.jobs?.find(
        (entry) => entry.kind === (batch.status === "GENERATING" ? "GENERATE" : "CHECK"),
      );
      return ["CHECKING", "GENERATING"].includes(batch?.status ?? "") &&
        job &&
        ["PENDING", "RUNNING"].includes(job.status)
        ? 5000
        : false;
    },
  });
  if (q.isLoading) return <LoadingBlock />;
  if (q.error) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <EmptyBlock text="Không có dữ liệu lô câu hỏi." />;
  const { batch, items, total, limit, statusCounts } = q.data;
  const checkJob = batch.jobs?.find((job) => job.kind === "CHECK");
  const generationJob = batch.jobs?.find((job) => job.kind === "GENERATE");
  const counts = new Map(statusCounts.map((entry) => [entry.status, entry.count]));
  const firstDueAt =
    batch.firstDueAt ?? items.map((item) => extractDueAt(item.firstReview)).find(Boolean) ?? null;
  const secondDueAt =
    batch.secondDueAt ?? items.map((item) => extractDueAt(item.secondReview)).find(Boolean) ?? null;
  const firstDueLabel = formatDeadline(firstDueAt);
  const secondDueLabel = formatDeadline(secondDueAt);
  async function action(path: string, body?: unknown): Promise<boolean> {
    setActionBusy(true);
    setActionError("");
    const longRunning = path.endsWith("/final-check") || path.endsWith("/retry-checks");
    try {
      await apiRequest<
        paths[
          | "/api/v1/item-batches/{id}/final-check"
          | "/api/v1/item-batches/{id}/import"
          | "/api/v1/item-batches/{id}/cancel-pending"
          | "/api/v1/item-batches/{id}/retry-generation"
          | "/api/v1/item-batches/{id}/retry-checks"
          | "/api/v1/item-batches/{id}/items/{itemId}/flag-decision"]["post"]["responses"][201]["content"]["application/json"]
      >(path, { method: "POST", body, ...(longRunning ? { timeoutMs: 110_000 } : {}) });
      await q.refetch();
      return true;
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Không thể thực hiện thao tác");
      return false;
    } finally {
      setActionBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <Link
        href="/admin/item-batches"
        className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-2xs transition-all hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 active:scale-[0.98]"
      >
        <ArrowLeft className="size-4" />
        Danh sách lô câu hỏi
      </Link>
      <section className="rounded-xl bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">{batch.name || "Lô câu hỏi"}</h1>
            <p className="mt-2 text-sm text-slate-600">Mã lô: {batch.id}</p>
            <p className="mt-1 text-sm text-slate-600">
              {batch.source === "AI_GENERATED" ? "AI sinh" : "Import file"} ·{" "}
              {batch.skill || "Nhiều kỹ năng"} · {batch.cefrTarget || "Nhiều cấp CEFR"}
            </p>
            {batch.aiCallCount !== undefined && batch.aiCallLimit !== undefined && (
              <p className="mt-1 text-sm text-slate-600">
                Lượt gọi AI: {batch.aiCallCount}/{batch.aiCallLimit}
              </p>
            )}
            {(firstDueLabel || secondDueLabel) && (
              <div
                data-testid="batch-deadlines"
                className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600"
              >
                {firstDueLabel && (
                  <span>
                    Hạn vòng A: <strong className="text-slate-800">{firstDueLabel}</strong>
                  </span>
                )}
                {secondDueLabel && (
                  <span>
                    Hạn vòng B: <strong className="text-slate-800">{secondDueLabel}</strong>
                  </span>
                )}
              </div>
            )}
          </div>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900">
            {batchStatusLabels[batch.status] || batch.status}
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {batch.status === "READY_TO_ASSIGN" && (
            <Link
              href={`/admin/item-batches/${batchId}/assign`}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm text-white"
            >
              Giao việc
            </Link>
          )}
          {(batch.status === "READY_TO_FINALIZE" ||
            batch.status === "FINAL_CHECKED" ||
            batch.status === "PARTIALLY_IMPORTED") && (
            <button
              disabled={actionBusy}
              onClick={() => void action(`/item-batches/${batchId}/final-check`)}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              {batch.status === "READY_TO_FINALIZE" ? "Kiểm tra cuối" : "Kiểm tra lại"}
            </button>
          )}
          {(batch.status === "FINAL_CHECKED" || batch.status === "PARTIALLY_IMPORTED") && (
            <button
              disabled={actionBusy}
              onClick={() => void action(`/item-batches/${batchId}/import`)}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm text-white disabled:opacity-50"
            >
              Import vào ngân hàng
            </button>
          )}
          {batch.status === "IN_REVIEW" && (
            <>
              <button
                type="button"
                onClick={() => setActiveModal("reassignA")}
                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              >
                Giao lại câu chưa duyệt
              </button>
              <button
                type="button"
                onClick={() => setActiveModal("changeB")}
                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              >
                Đổi giảng viên xác nhận B
              </button>
              <button
                type="button"
                onClick={() => setActiveModal("deadlines")}
                className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              >
                Điều chỉnh hạn chung
              </button>
              <button
                type="button"
                onClick={() => setActiveModal("cancelPending")}
                className="cursor-pointer rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 shadow-2xs transition-colors hover:bg-red-50"
              >
                Hủy câu chờ duyệt
              </button>
            </>
          )}
        </div>
        {actionError && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {actionError}
          </p>
        )}
      </section>
      {batch.status === "IN_REVIEW" && activeModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-2 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Đóng hộp thoại"
              onClick={() => setActiveModal(null)}
              className="absolute right-4 top-4 cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="size-4" />
            </button>
            {(activeModal === "reassignA" || activeModal === "changeB") && (
              <BatchReassign
                batchId={batchId}
                confirmerId={batch.confirmer?.id}
                mode={activeModal}
                onSaved={() => {
                  void q.refetch();
                }}
              />
            )}
            {activeModal === "deadlines" && (
              <BatchDeadlines
                batchId={batchId}
                onSaved={() => {
                  void queryClient.invalidateQueries({ queryKey: ["admin-item-batch", batchId] });
                  void q.refetch();
                }}
              />
            )}
            {activeModal === "cancelPending" && (
              <section className="space-y-3 rounded-xl bg-white p-4">
                <h2 className="font-semibold">Hủy các câu còn chờ duyệt</h2>
                <p className="text-sm text-slate-600">
                  Chỉ các câu chưa hoàn tất vòng A hoặc B được chuyển sang đã loại; kết quả đã có
                  được giữ lại.
                </p>
                <label className="block text-sm">
                  Lý do hủy{" "}
                  <textarea
                    maxLength={500}
                    value={cancelReason}
                    onChange={(event) => setCancelReason(event.target.value)}
                    className="mt-1 block w-full rounded-lg border border-slate-200 p-2"
                  />
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="cursor-pointer rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy || !cancelReason.trim()}
                    onClick={() => {
                      if (window.confirm("Hủy các câu còn chờ duyệt trong lô?")) {
                        void action(`/item-batches/${batchId}/cancel-pending`, {
                          reason: cancelReason.trim(),
                        }).then((ok) => {
                          if (ok) {
                            setCancelReason("");
                            setActiveModal(null);
                          }
                        });
                      }
                    }}
                    className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                  >
                    Hủy câu chờ duyệt
                  </button>
                </div>
              </section>
            )}
          </div>
        </div>
      )}
      {batch.status === "GENERATING" && generationJob && (
        <div role="status" className="rounded bg-amber-50 p-4">
          {generationJob.status === "FAILED"
            ? generationJob.lastError === "AI_BUDGET_EXCEEDED"
              ? "Lô đã hết lượt gọi AI."
              : generationJob.lastError === "INSUFFICIENT_REFERENCE_ITEMS"
                ? "Cần ít nhất 3 câu mẫu đã duyệt cùng kỹ năng và CEFR trong ngân hàng."
                : "Sinh câu thất bại; hãy kiểm tra cấu hình dịch vụ AI."
            : "Đang chờ hoặc đang sinh câu hỏi."}
          {generationJob.status === "FAILED" &&
            generationJob.lastError !== "AI_BUDGET_EXCEEDED" && (
              <button
                disabled={actionBusy}
                onClick={() => void action(`/item-batches/${batchId}/retry-generation`)}
                className="ml-3 rounded bg-blue-700 px-3 py-2 text-white disabled:opacity-50"
              >
                Thử sinh lại
              </button>
            )}
        </div>
      )}
      {batch.status === "CHECKING" && (
        <div role="status" className="rounded bg-amber-50 p-4">
          {checkJob?.status === "FAILED"
            ? checkJob.lastError === "AI_BUDGET_EXCEEDED"
              ? "Lô đã hết lượt gọi AI."
              : "Kiểm tra chất lượng thất bại; hãy kiểm tra cấu hình rồi thử lại."
            : "Lô chưa hoàn tất kiểm tra chất lượng; hiện chưa thể giao việc."}
          {(!checkJob ||
            (checkJob.status === "FAILED" && checkJob.lastError !== "AI_BUDGET_EXCEEDED")) && (
            <button
              disabled={actionBusy}
              onClick={() => void action(`/item-batches/${batchId}/retry-checks`)}
              className="ml-3 rounded bg-blue-700 px-3 py-2 text-white disabled:opacity-50"
            >
              Thử kiểm tra lại
            </button>
          )}
        </div>
      )}
      <section
        aria-label="Thống kê trạng thái"
        className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6"
      >
        {[
          "DRAFT",
          "FIRST_APPROVED",
          "SECOND_APPROVED",
          "FINAL_APPROVED",
          "REJECTED",
          "AI_REJECTED",
        ].map((status) => (
          <div key={status} className="rounded-xl bg-white p-4 shadow-sm">
            <p className="text-xs text-slate-600">{batchStatusLabels[status]}</p>
            <p className="mt-2 text-2xl font-semibold">{counts.get(status) ?? 0}</p>
          </div>
        ))}
      </section>
      {(q.data.administrativelyCancelledCount ?? 0) > 0 && (
        <p>
          Đã hủy hành chính: {q.data.administrativelyCancelledCount} câu (nằm trong số câu đã loại).
        </p>
      )}
      <section className="overflow-hidden rounded-xl bg-white shadow-sm">
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="font-semibold">Câu hỏi trong lô</h2>
          <span className="text-sm text-slate-600">{total} câu</span>
        </div>
        {items.length === 0 ? (
          <div className="p-4">
            <EmptyBlock text="Không có câu hỏi ở trang này." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="p-4">Nội dung</th>
                  <th className="p-4">Trạng thái</th>
                  <th className="p-4">GV duyệt</th>
                  <th className="p-4">GV xác nhận</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => {
                  const topicLabel = formatTopicLabel(item.topicTag);
                  return (
                    <tr key={item.id} className="border-t">
                      <td className="max-w-xl p-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-slate-500">{item.id}</span>
                          {topicLabel && (
                            <span
                              title={item.topicTag ?? undefined}
                              className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                            >
                              Chủ đề: {topicLabel}
                            </span>
                          )}
                        </div>
                        {item.content}
                        <details className="mt-2">
                          <summary className="cursor-pointer text-blue-700">Xem chi tiết</summary>
                          {topicLabel && (
                            <p className="mt-1 text-xs text-slate-600">
                              Chủ đề:{" "}
                              <span className="font-medium text-slate-800">{topicLabel}</span>
                              {item.topicTag && topicLabel !== item.topicTag && (
                                <code className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
                                  {item.topicTag}
                                </code>
                              )}
                            </p>
                          )}
                          <ul>
                            {Object.entries(item.options ?? {}).map(([key, value]) => (
                              <li key={key}>
                                {key}. {value}
                                {key === item.correctAnswer ? " ✓ Đáp án" : ""}
                              </li>
                            ))}
                          </ul>
                          {item.explanation?.content && (
                            <p className="mt-1">Giải thích: {item.explanation.content}</p>
                          )}
                          {formatCheckResults(item.checkResults).map((check) => (
                            <p
                              key={check.key}
                              className={`mt-1 text-xs ${
                                check.level === "HARD"
                                  ? "text-red-700"
                                  : check.level === "SOFT"
                                    ? "text-amber-700"
                                    : "text-emerald-700"
                              }`}
                            >
                              {check.checkpointLabel}: {check.reasonText}
                              {check.suspectedDuplicateId && (
                                <>
                                  {" · câu nghi trùng: "}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCompareTarget({
                                        item: {
                                          id: item.id,
                                          content: item.content,
                                          options: item.options,
                                          correctAnswer: item.correctAnswer,
                                          skill: item.skill,
                                          cefrTarget: item.cefrTarget,
                                          topicTag: item.topicTag,
                                          irtB: item.irtB,
                                          status: item.status,
                                          explanation: item.explanation?.content ?? null,
                                        },
                                        duplicateId: check.suspectedDuplicateId!,
                                      })
                                    }
                                    className="inline-flex cursor-pointer items-center rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-amber-900 underline decoration-amber-400 underline-offset-2 transition-colors hover:bg-amber-100"
                                    title="Bấm để so sánh 2 câu hỏi"
                                  >
                                    {check.suspectedDuplicateId}
                                  </button>
                                </>
                              )}
                            </p>
                          ))}
                        </details>
                        {(batch.status === "FINAL_CHECKED" ||
                          batch.status === "PARTIALLY_IMPORTED") &&
                          item.status === "SECOND_APPROVED" &&
                          item.checkResults?.some((check) => {
                            const marker = item.checkResults?.find(
                              (c) =>
                                c.checkpoint === "C3" &&
                                c.reasonCodes.includes("INDEPENDENT_ANSWER_CHECKED"),
                            );
                            const accepted = item.reviewEvents?.[0]?.createdAt;
                            return (
                              check.checkpoint === "C3" &&
                              check.level === "SOFT" &&
                              marker &&
                              new Date(check.checkedAt) >= new Date(marker.checkedAt) &&
                              (!accepted || new Date(accepted) < new Date(check.checkedAt))
                            );
                          }) && (
                            <div className="mt-2 flex gap-2">
                              <label>
                                Lý do loại câu{" "}
                                <input
                                  value={rejectComments[item.id] ?? ""}
                                  onChange={(event) =>
                                    setRejectComments({
                                      ...rejectComments,
                                      [item.id]: event.target.value,
                                    })
                                  }
                                  className="border p-1"
                                />
                              </label>
                              <button
                                disabled={actionBusy}
                                onClick={() =>
                                  void action(
                                    `/item-batches/${batchId}/items/${item.id}/flag-decision`,
                                    { decision: "IMPORT" },
                                  )
                                }
                                className="rounded border px-2 py-1 text-blue-700"
                              >
                                Chấp nhận cờ
                              </button>
                              <button
                                disabled={actionBusy || !rejectComments[item.id]?.trim()}
                                onClick={() =>
                                  void action(
                                    `/item-batches/${batchId}/items/${item.id}/flag-decision`,
                                    {
                                      decision: "REJECT",
                                      comment: (rejectComments[item.id] ?? "").trim(),
                                    },
                                  )
                                }
                                className="rounded border px-2 py-1 text-red-700"
                              >
                                Loại câu
                              </button>
                            </div>
                          )}
                      </td>
                      <td className="p-4">
                        {item.administrativelyCancelled
                          ? "Hủy hành chính"
                          : batchStatusLabels[item.status] || item.status}
                      </td>
                      <td className="p-4">{item.reviewer?.fullName || "Chưa giao"}</td>
                      <td className="p-4">{item.confirmer?.fullName || "Chưa giao"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-end gap-3 border-t p-4 text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="rounded px-3 py-2 disabled:opacity-40"
          >
            Trước
          </button>
          <span>Trang {page}</span>
          <button
            type="button"
            disabled={page * limit >= total}
            onClick={() => setPage(page + 1)}
            className="rounded px-3 py-2 disabled:opacity-40"
          >
            Sau
          </button>
        </div>
      </section>
      <DuplicateCompareModal
        open={Boolean(compareTarget)}
        onOpenChange={(open) => {
          if (!open) setCompareTarget(null);
        }}
        currentItem={compareTarget?.item ?? null}
        suspectedDuplicateId={compareTarget?.duplicateId ?? null}
      />
    </div>
  );
}
