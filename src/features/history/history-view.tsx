"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { MaterialIcon } from "@/components/ui/material-icon";
import { getHistory } from "@/lib/api/endpoints";
import { CEFR_COLORS } from "@/lib/ui/badge-colors";
import { vi } from "@/messages/vi";

const PAGE_SIZE = 10;

export function HistoryView({ studentCode }: { studentCode: string | null }) {
  const code = studentCode || "me";
  const [page, setPage] = useState(1);

  const q = useQuery({
    queryKey: ["history", code],
    queryFn: ({ signal }) => getHistory(code, signal),
  });

  if (q.isPending) return <LoadingBlock rows={4} />;
  if (q.isError) return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;

  const history = q.data ?? [];
  const total = history.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const pageRows = history.slice(startIdx, startIdx + PAGE_SIZE);

  const latestCompleted = history.find(
    (h) => h.status === "COMPLETED" || (h.cefrLevel && h.completedAt),
  );
  const latestSwatch = latestCompleted?.cefrLevel ? CEFR_COLORS[latestCompleted.cefrLevel] : null;

  return (
    <div className="mx-auto w-full max-w-[1120px] px-margin-mobile py-space-xl md:px-margin">
      {/* Header & Quick Metrics Pill (Stitch S07) */}
      <div className="mb-space-xl flex flex-col justify-between gap-space-md md:flex-row md:items-end">
        <div>
          <h1 className="font-headline-lg text-headline-lg font-bold text-on-surface">
            Lịch sử bài thi
          </h1>
          <p className="mt-1 font-body-default text-body-default text-on-surface-variant">
            Xem lại toàn bộ kết quả các kỳ thi xếp lớp và đánh giá định kỳ của bạn.
          </p>
        </div>

        {/* Quick Metrics Pill Summary */}
        <div className="flex flex-wrap items-center gap-space-md self-start rounded-xl bg-surface-container-lowest p-space-sm px-space-md shadow-sm md:self-auto">
          <div className="flex items-center gap-space-xs whitespace-nowrap">
            <MaterialIcon name="assignment_turned_in" size={20} className="text-primary" />
            <span className="font-label-tag text-label-tag text-on-surface-variant">
              Tổng số đợt thi:
            </span>
            <span className="font-headline-md text-body-default font-bold text-on-surface">
              {history.length}
            </span>
          </div>

          <div className="h-4 w-px bg-outline-variant/40" />

          <div className="flex items-center gap-space-xs whitespace-nowrap">
            <MaterialIcon name="trending_up" size={20} className="text-teal" />
            <span className="font-label-tag text-label-tag text-on-surface-variant">
              Cấp độ hiện tại:
            </span>
            {latestCompleted?.cefrLevel && latestSwatch ? (
              <span
                className="rounded px-2 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: latestSwatch.bg, color: latestSwatch.fg }}
              >
                {vi.cefrLevel[latestCompleted.cefrLevel] ?? latestCompleted.cefrLevel}
              </span>
            ) : (
              <span className="rounded bg-surface-container px-2 py-0.5 text-[11px] font-semibold text-on-surface-variant">
                Chưa xác định
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Danh sách rỗng */}
      {history.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-dashed border-outline-variant/60 bg-surface-container-lowest p-12 text-center shadow-sm">
          <MaterialIcon name="assignment" size={40} className="mx-auto text-outline" />
          <p className="font-title-question text-title-question font-semibold text-on-surface">
            Bạn chưa hoàn thành bài thi nào.
          </p>
          <p className="mx-auto max-w-md font-body-sm text-body-sm text-on-surface-variant">
            Khi bạn tham gia các kỳ thi xếp lớp hoặc khảo sát năng lực thích ứng CAT, kết quả và
            phân tích chi tiết sẽ được lưu tại đây.
          </p>
          <div className="pt-2">
            <Button
              asChild
              className="h-12 rounded-lg bg-primary-container px-6 font-label-primary text-label-primary font-semibold text-on-primary shadow-sm hover:bg-primary"
            >
              <Link href="/student/dashboard">
                <span>Bắt đầu bài thi</span>
                <MaterialIcon name="arrow_forward" size={18} className="ml-2" />
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div
          data-testid="history-table"
          className="overflow-hidden rounded-xl bg-surface-container-lowest shadow-sm"
        >
          {/* Desktop Table View (>= 768px) */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="h-12 bg-surface-container-low/70 font-label-tag text-label-tag tracking-wider text-on-surface-variant uppercase">
                  <th className="px-space-md font-semibold">Kỳ thi</th>
                  <th className="px-space-md font-semibold">Ngày thi</th>
                  <th className="px-space-md text-center font-semibold">Số câu</th>
                  <th className="px-space-md text-center font-semibold">CEFR</th>
                  <th className="px-space-md text-right font-semibold">Điểm θ (Theta)</th>
                  <th className="px-space-md text-right font-semibold">Sai số SE</th>
                  <th className="px-space-md text-center font-semibold">Trạng thái</th>
                  <th className="px-space-md text-right font-semibold">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20 font-body-default text-body-default">
                {pageRows.map((row) => {
                  const isCompleted =
                    row.status === "COMPLETED" || (!row.status && Boolean(row.completedAt));
                  const isInProgress = row.status === "IN_PROGRESS";
                  const isTimeout = row.stoppingReason === "TIMEOUT";
                  const cefrSwatch = row.cefrLevel ? CEFR_COLORS[row.cefrLevel] : null;

                  const examDate = row.completedAt || row.startedAt;
                  const dateStr = examDate
                    ? new Date(examDate).toLocaleDateString("vi-VN", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                      })
                    : "—";

                  return (
                    <tr
                      key={row.sessionId}
                      data-testid={`history-row-${row.sessionId}`}
                      className="group h-14 transition-colors hover:bg-surface-container-low/50"
                    >
                      <td className="px-space-md py-3 font-medium text-on-surface">
                        <div className="flex items-center gap-space-sm">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              isCompleted
                                ? "bg-primary"
                                : isInProgress
                                  ? "bg-amber-500"
                                  : "bg-outline"
                            }`}
                          />
                          <span>{row.examRoundTitle ?? "Kỳ thi phân lớp tiếng Anh"}</span>
                        </div>
                      </td>

                      <td className="px-space-md py-3 font-body-sm text-body-sm whitespace-nowrap text-on-surface-variant">
                        {dateStr}
                      </td>

                      <td className="px-space-md py-3 text-center whitespace-nowrap">
                        <span className="font-body-sm text-body-sm text-on-surface">
                          {row.itemsAdministered} câu
                        </span>
                        {((row.stoppingReason as string) === "SE_REACHED" ||
                          row.stoppingReason === "SE_THRESHOLD") && (
                          <span className="block font-label-tag text-[11px] font-medium text-tertiary">
                            (Dừng sớm)
                          </span>
                        )}
                      </td>

                      <td className="px-space-md py-3 text-center whitespace-nowrap">
                        {row.cefrLevel && cefrSwatch ? (
                          <span
                            className="inline-flex h-6 min-w-[54px] items-center justify-center rounded-full px-2.5 font-label-tag text-label-tag font-bold shadow-xs"
                            style={{ backgroundColor: cefrSwatch.bg, color: cefrSwatch.fg }}
                          >
                            {vi.cefrLevel[row.cefrLevel] ?? row.cefrLevel}
                          </span>
                        ) : (
                          <span className="font-semibold text-outline">—</span>
                        )}
                      </td>

                      <td className="px-space-md py-3 text-right font-mono text-body-sm font-semibold whitespace-nowrap">
                        {row.theta !== null && row.theta !== undefined ? (
                          <span className="text-primary">
                            {row.theta >= 0 ? `+${row.theta.toFixed(2)}` : row.theta.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-outline">—</span>
                        )}
                      </td>

                      <td className="px-space-md py-3 text-right font-mono text-body-sm whitespace-nowrap text-on-surface-variant">
                        {row.standardError !== null && row.standardError !== undefined ? (
                          row.standardError.toFixed(2)
                        ) : (
                          <span className="text-outline">—</span>
                        )}
                      </td>

                      <td className="px-space-md py-3 text-center whitespace-nowrap">
                        {isCompleted ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-secondary-container/30 px-2.5 py-1 font-label-tag text-label-tag font-medium text-on-secondary-container">
                            <span className="h-1.5 w-1.5 rounded-full bg-teal" />
                            <span>{isTimeout ? "Hết giờ (chấm điểm)" : "Hoàn thành"}</span>
                          </span>
                        ) : isInProgress ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2.5 py-1 font-label-tag text-label-tag font-medium text-amber-800">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                            <span>Đang làm dở</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-surface-container px-2.5 py-1 font-label-tag text-label-tag font-medium text-on-surface-variant">
                            <span className="h-1.5 w-1.5 rounded-full bg-outline" />
                            <span>{isTimeout ? "Hết giờ (hủy)" : "Bỏ dở"}</span>
                          </span>
                        )}
                      </td>

                      <td className="px-space-md py-3 text-right whitespace-nowrap">
                        {isCompleted ? (
                          <Link
                            href={`/student/results/${row.sessionId}`}
                            className="inline-flex items-center gap-1 font-label-primary text-label-primary font-semibold text-primary-container transition-colors group-hover:text-primary"
                          >
                            <span>Xem chi tiết</span>
                            <MaterialIcon
                              name="arrow_forward"
                              size={16}
                              className="transition-transform group-hover:translate-x-1"
                            />
                          </Link>
                        ) : isInProgress ? (
                          <Link
                            href={`/student/exams/${row.examRoundId ?? row.sessionId}/take`}
                            className="inline-flex items-center gap-1 rounded-lg bg-primary-container px-3 py-1.5 font-label-tag text-label-tag font-semibold text-on-primary transition-colors hover:bg-primary"
                          >
                            <span>Tiếp tục</span>
                            <MaterialIcon name="play_arrow" size={16} />
                          </Link>
                        ) : (
                          <span className="text-body-sm text-outline">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List View (< 768px) */}
          <div className="divide-y divide-outline-variant/20 md:hidden">
            {pageRows.map((row) => {
              const isCompleted =
                row.status === "COMPLETED" || (!row.status && Boolean(row.completedAt));
              const isInProgress = row.status === "IN_PROGRESS";
              const isTimeout = row.stoppingReason === "TIMEOUT";
              const cefrSwatch = row.cefrLevel ? CEFR_COLORS[row.cefrLevel] : null;

              const examDate = row.completedAt || row.startedAt;
              const dateStr = examDate
                ? new Date(examDate).toLocaleDateString("vi-VN", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })
                : "—";

              return (
                <div
                  key={row.sessionId}
                  data-testid={`history-card-${row.sessionId}`}
                  className="flex flex-col gap-space-sm bg-surface-container-lowest p-space-md transition-colors hover:bg-surface-container-low/40"
                >
                  <div className="flex items-start justify-between gap-space-sm">
                    <span className="font-headline-md text-[16px] leading-tight font-semibold text-on-surface">
                      {row.examRoundTitle ?? "Kỳ thi phân lớp tiếng Anh"}
                    </span>
                    {row.cefrLevel && cefrSwatch ? (
                      <span
                        className="inline-flex h-6 min-w-[48px] shrink-0 items-center justify-center rounded-full px-2 font-label-tag text-label-tag font-bold"
                        style={{ backgroundColor: cefrSwatch.bg, color: cefrSwatch.fg }}
                      >
                        {vi.cefrLevel[row.cefrLevel] ?? row.cefrLevel}
                      </span>
                    ) : (
                      <span className="inline-flex h-6 min-w-[48px] shrink-0 items-center justify-center rounded-full bg-surface-container px-2 font-label-tag text-label-tag text-outline">
                        —
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-x-space-md gap-y-2 pt-1 font-body-sm text-body-sm">
                    <div className="flex flex-col">
                      <span className="font-label-tag text-[11px] text-on-surface-variant uppercase">
                        Ngày thi
                      </span>
                      <span className="font-medium text-on-surface">{dateStr}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="font-label-tag text-[11px] text-on-surface-variant uppercase">
                        Số câu
                      </span>
                      <span className="font-medium text-on-surface">
                        {row.itemsAdministered} câu
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="font-label-tag text-[11px] text-on-surface-variant uppercase">
                        Điểm θ (Theta)
                      </span>
                      <span className="font-mono font-bold text-primary">
                        {row.theta !== null && row.theta !== undefined
                          ? row.theta >= 0
                            ? `+${row.theta.toFixed(2)}`
                            : row.theta.toFixed(2)
                          : "—"}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="font-label-tag text-[11px] text-on-surface-variant uppercase">
                        Sai số chuẩn SE
                      </span>
                      <span className="font-mono font-medium text-on-surface">
                        {row.standardError !== null && row.standardError !== undefined
                          ? row.standardError.toFixed(2)
                          : "—"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-space-xs flex items-center justify-between border-t border-outline-variant/15 pt-space-xs">
                    {isCompleted ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-secondary-container/30 px-2 py-0.5 font-label-tag text-label-tag font-medium text-on-secondary-container">
                        <span className="h-1.5 w-1.5 rounded-full bg-teal" />
                        <span>{isTimeout ? "Hết giờ (chấm điểm)" : "Hoàn thành"}</span>
                      </span>
                    ) : isInProgress ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 font-label-tag text-label-tag font-medium text-amber-800">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                        <span>Đang làm dở</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-surface-container px-2 py-0.5 font-label-tag text-label-tag font-medium text-on-surface-variant">
                        <span className="h-1.5 w-1.5 rounded-full bg-outline" />
                        <span>{isTimeout ? "Hết giờ (hủy)" : "Bỏ dở"}</span>
                      </span>
                    )}

                    {isCompleted ? (
                      <Link
                        href={`/student/results/${row.sessionId}`}
                        className="inline-flex items-center gap-1 font-label-primary text-label-primary font-semibold text-primary-container"
                      >
                        <span>Xem chi tiết</span>
                        <MaterialIcon name="arrow_forward" size={16} />
                      </Link>
                    ) : isInProgress ? (
                      <Link
                        href={`/student/exams/${row.examRoundId ?? row.sessionId}/take`}
                        className="inline-flex items-center gap-1 rounded-lg bg-primary-container px-3 py-1 font-label-tag text-label-tag font-semibold text-on-primary"
                      >
                        <span>Tiếp tục</span>
                      </Link>
                    ) : (
                      <span className="font-body-sm text-body-sm font-medium text-outline">
                        Không có kết quả
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Footer (Stitch S07 / C-TABLE) */}
          <div className="flex flex-wrap items-center justify-between gap-space-sm border-t border-outline-variant/15 bg-surface-container-low/40 px-space-md py-space-sm md:px-space-lg md:py-space-md">
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              Hiển thị{" "}
              <span className="font-semibold text-on-surface">
                {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, total)}
              </span>{" "}
              / <span className="font-semibold text-on-surface">{total}</span> kết quả
            </span>
            <div className="flex items-center gap-1">
              <button
                aria-label="Trang trước"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:text-outline-variant"
                type="button"
              >
                <MaterialIcon name="chevron_left" size={18} />
              </button>
              <span className="flex h-8 min-w-8 items-center justify-center rounded-lg bg-primary-container px-2 font-label-tag text-label-tag font-bold text-on-primary shadow-xs">
                {currentPage}
              </span>
              <button
                aria-label="Trang sau"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:text-outline-variant"
                type="button"
              >
                <MaterialIcon name="chevron_right" size={18} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
