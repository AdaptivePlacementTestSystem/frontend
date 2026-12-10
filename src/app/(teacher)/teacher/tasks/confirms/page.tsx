"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { DueBadge } from "@/components/review/due-badge";
import { TasksTabs } from "@/components/review/tasks-tabs";
import { MaterialIcon } from "@/components/ui/material-icon";
import { getTeacherConfirmTasks } from "@/lib/api/endpoints";
import { vi } from "@/messages/vi";

export default function ConfirmTasksPage() {
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["teacher", "tasks", "confirms"],
    queryFn: ({ signal }) => getTeacherConfirmTasks(signal),
  });

  const batches = data?.batches ?? [];
  const totalAssignedAll = batches.reduce((acc, b) => acc + b.totalAssigned, 0);
  const totalDecidedAll = batches.reduce((acc, b) => acc + b.decidedCount, 0);

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-space-lg pb-space-2xl">
      {/* Header & Page Context (Stitch S34) */}
      <div className="flex flex-col justify-between gap-space-md md:flex-row md:items-end">
        <div className="flex flex-col gap-space-xs">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-secondary-container/60 px-2.5 py-0.5 font-label-tag text-label-tag font-semibold tracking-wide text-on-secondary-container uppercase">
              Vai trò B • Xác nhận chéo vòng 2
            </span>
          </div>
          <h1 className="font-headline-lg text-headline-lg font-bold tracking-tight text-on-surface">
            {vi.tasks.title}
          </h1>
          <p className="font-body-default text-body-default text-on-surface-variant">
            Đối chiếu nội dung trước và sau khi chỉnh sửa, rồi xác nhận độc lập các câu hỏi đã qua
            vòng duyệt đầu tiên.
          </p>
        </div>

        {/* Quick Stat Pill */}
        {batches.length > 0 && (
          <div className="flex flex-wrap items-center gap-space-md self-start rounded-xl bg-surface-container-low px-space-md py-space-sm shadow-sm md:self-auto">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-teal" />
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                Tiến độ xác nhận:
              </span>
              <span className="font-label-primary text-label-primary font-bold text-on-surface">
                {totalDecidedAll} / {totalAssignedAll} câu
              </span>
            </div>
            <div className="h-4 w-px bg-outline-variant" />
            <div className="flex items-center gap-1.5 text-primary">
              <MaterialIcon name="verified" size={18} />
              <span className="font-label-tag text-label-tag font-semibold">Chuẩn Rasch CAT</span>
            </div>
          </div>
        )}
      </div>

      <TasksTabs
        pendingReviews={data?.stats.pendingReviews}
        pendingConfirms={data?.stats.pendingConfirms}
      />

      {isPending ? (
        <LoadingBlock />
      ) : isError ? (
        <ErrorBlock error={error} onRetry={() => refetch()} />
      ) : batches.length === 0 ? (
        <div className="rounded-xl bg-surface-container-lowest p-space-xl shadow-sm">
          <EmptyBlock text={vi.tasks.emptyConfirms} />
        </div>
      ) : (
        <div className="flex flex-col gap-space-md" data-testid="inbox-confirm-list">
          {batches.map((batch) => {
            const percent =
              batch.totalAssigned > 0
                ? Math.round((batch.decidedCount / batch.totalAssigned) * 100)
                : 0;
            const isComplete = batch.pendingCount === 0 && batch.totalAssigned > 0;
            const shortCode = batch.batchId.slice(0, 8).toUpperCase();

            return (
              <div
                key={batch.batchId}
                data-testid={`batch-row-${batch.batchId}`}
                className="flex flex-col gap-space-md rounded-xl bg-surface-container-lowest p-space-lg shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="flex flex-col justify-between gap-space-sm md:flex-row md:items-start">
                  <div className="flex flex-col gap-space-xs">
                    <div className="flex flex-wrap items-center gap-space-sm">
                      <span className="rounded bg-surface-container px-2 py-0.5 font-mono text-label-tag text-on-surface-variant">
                        Mã lô: {shortCode}
                      </span>
                      {isComplete && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-secondary-container px-2.5 py-0.5 font-label-tag text-label-tag font-semibold text-on-secondary-container">
                          <MaterialIcon name="check_circle" size={14} />
                          Hoàn tất
                        </span>
                      )}
                    </div>
                    <h2 className="font-title-question text-title-question font-bold tracking-tight text-on-surface">
                      {batch.batchName}
                    </h2>
                  </div>

                  <DueBadge dueAt={batch.dueAt} />
                </div>

                {/* Progress block */}
                <div
                  className="flex flex-col gap-space-sm rounded-xl bg-surface-container-low p-space-md"
                  data-testid="batch-progress"
                >
                  <div className="flex items-center justify-between font-body-sm text-body-sm">
                    <div className="flex items-center gap-2">
                      <MaterialIcon
                        name={isComplete ? "task_alt" : "fact_check"}
                        size={18}
                        className={isComplete ? "text-teal" : "text-primary"}
                      />
                      <span className="font-label-primary text-label-primary font-semibold text-on-surface">
                        {vi.tasks.processedProgress} {batch.decidedCount} / {batch.totalAssigned}{" "}
                        câu
                      </span>
                    </div>
                    <span
                      className={`font-label-tag text-label-tag font-bold ${
                        isComplete ? "text-teal" : "text-primary"
                      }`}
                    >
                      {percent}% {isComplete ? "Hoàn tất" : "Hoàn thành"}
                    </span>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container-high">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isComplete ? "bg-teal" : "bg-primary-container"
                      }`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-space-xs font-body-sm text-body-sm text-on-surface-variant">
                    {batch.pendingCount > 0 ? (
                      <div className="flex items-center gap-1.5 font-medium text-error">
                        <MaterialIcon name="pending" size={16} />
                        <span>
                          Còn <strong>{batch.pendingCount}</strong> câu cần thẩm định
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 font-medium text-teal">
                        <MaterialIcon name="check_circle" size={16} />
                        <span>Đã hoàn tất thẩm định cho toàn bộ câu được giao</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 font-label-tag text-label-tag">
                      <span className="flex items-center gap-1 text-on-secondary-container">
                        <span className="h-2 w-2 rounded-full bg-teal" />
                        Đã xác nhận: {batch.confirmedCount}
                      </span>
                      <span className="flex items-center gap-1 text-error">
                        <span className="h-2 w-2 rounded-full bg-error" />
                        Đã loại: {batch.removedCount}
                      </span>
                      <span className="flex items-center gap-1 text-on-surface-variant">
                        <span className="h-2 w-2 rounded-full bg-outline" />
                        Chờ xác nhận: {batch.pendingCount}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Bar */}
                <div className="flex items-center justify-end pt-space-xs">
                  <Link
                    href={`/teacher/tasks/confirms/${batch.batchId}`}
                    data-testid={`open-confirm-batch-${batch.batchId}`}
                    className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg px-6 font-label-primary text-label-primary font-semibold shadow-sm transition-colors sm:w-auto ${
                      isComplete
                        ? "border border-outline-variant/40 bg-surface-container-lowest text-on-surface hover:bg-surface-container"
                        : "bg-primary-container text-on-primary hover:bg-primary"
                    }`}
                  >
                    <MaterialIcon name={isComplete ? "visibility" : "rate_review"} size={20} />
                    <span>{vi.tasks.openConfirmBatch}</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
