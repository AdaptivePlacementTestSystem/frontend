"use client";

import { useState, useMemo } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type {
  CefrLevelValue as CefrLevel,
  ItemStatusValue as ItemStatus,
  SkillValue as Skill,
} from "@apt/shared-types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { MaterialIcon } from "@/components/ui/material-icon";
import { Textarea } from "@/components/ui/textarea";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { DiffViewer } from "@/components/review/diff-viewer";
import { DueBadge } from "@/components/review/due-badge";
import { SoftFlags } from "@/components/review/soft-flags";
import {
  confirmAllRemainingItems,
  confirmTeacherItem,
  getBatchItemsForConfirm,
  removeTeacherItem,
} from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/api/error-message";
import type { ReviewItemDetail } from "@/lib/api/types";
import { CEFR_COLORS, ITEM_STATUS_COLORS } from "@/lib/ui/badge-colors";
import { cn } from "@/lib/utils";
import { vi } from "@/messages/vi";

const CEFR_LABEL_MAP: Record<string, string> = {
  PRE_A1: "Pre-A1 - Beginner",
  A1: "A1 - Elementary",
  A2: "A2 - Pre-Intermediate",
  B1: "B1 - Intermediate",
  B2: "B2 - Upper-Intermediate",
  C1_PLUS: "C1+ - Advanced",
};

export default function BatchConfirmPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const batchId = params.batchId as string;
  const itemParam = searchParams.get("item");

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["teacher", "tasks", "confirms", batchId],
    queryFn: ({ signal }) => getBatchItemsForConfirm(batchId, signal),
  });

  const items = useMemo(() => data?.items ?? [], [data?.items]);
  const batchName = data?.batchName;

  const [manualSelectedIndex, setManualSelectedIndex] = useState<number | null>(null);
  const defaultIndex = useMemo(() => {
    if (items.length === 0) return 0;
    if (itemParam) {
      const idx = items.findIndex((it) => it.id === itemParam);
      if (idx !== -1) return idx;
    }
    const firstUndecided = items.findIndex((it) => it.status === "FIRST_APPROVED");
    return firstUndecided !== -1 ? firstUndecided : 0;
  }, [items, itemParam]);

  const selectedIndex =
    manualSelectedIndex !== null && manualSelectedIndex < items.length
      ? manualSelectedIndex
      : defaultIndex;

  const setSelectedIndex = (updater: number | ((prev: number) => number)) => {
    setManualSelectedIndex((prev) => {
      const current = prev !== null && prev < items.length ? prev : defaultIndex;
      return typeof updater === "function" ? updater(current) : updater;
    });
  };

  const [isConfirmAllOpen, setIsConfirmAllOpen] = useState<boolean>(false);
  const [isRemoveDialogOpen, setIsRemoveDialogOpen] = useState<boolean>(false);
  const [itemToRemoveId, setItemToRemoveId] = useState<string | null>(null);
  const [removeComment, setRemoveComment] = useState<string>("");

  const currentItem: ReviewItemDetail | undefined = items[selectedIndex];

  const undecidedCount = useMemo(
    () => items.filter((it) => it.status === "FIRST_APPROVED").length,
    [items],
  );
  const decidedCount = items.length - undecidedCount;
  const isAllDecided = items.length > 0 && undecidedCount === 0;

  const advanceToNext = (startIndex: number) => {
    const nextUndecided = items.findIndex(
      (it, idx) => idx > startIndex && it.status === "FIRST_APPROVED",
    );
    if (nextUndecided !== -1) {
      setSelectedIndex(nextUndecided);
    } else {
      const anyUndecided = items.findIndex((it) => it.status === "FIRST_APPROVED");
      if (anyUndecided !== -1) {
        setSelectedIndex(anyUndecided);
      }
    }
  };

  const confirmMutation = useMutation({
    mutationFn: async (itemId: string) => confirmTeacherItem(itemId),
    onSuccess: () => {
      toast.success(vi.tasks.confirmSuccess);
      queryClient.invalidateQueries({ queryKey: ["teacher", "tasks", "confirms"] });
      advanceToNext(selectedIndex);
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err));
    },
  });

  const removeMutation = useMutation({
    mutationFn: async ({ itemId, comment }: { itemId: string; comment: string }) =>
      removeTeacherItem(itemId, comment),
    onSuccess: () => {
      toast.success(vi.tasks.removeSuccess);
      setIsRemoveDialogOpen(false);
      setItemToRemoveId(null);
      setRemoveComment("");
      queryClient.invalidateQueries({ queryKey: ["teacher", "tasks", "confirms"] });
      advanceToNext(selectedIndex);
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err));
    },
  });

  const confirmAllMutation = useMutation({
    mutationFn: async () => confirmAllRemainingItems(batchId),
    onSuccess: () => {
      toast.success(vi.tasks.confirmAllSuccess);
      setIsConfirmAllOpen(false);
      queryClient.invalidateQueries({ queryKey: ["teacher", "tasks", "confirms"] });
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err));
    },
  });

  if (isPending) return <LoadingBlock />;
  if (isError) return <ErrorBlock error={error} onRetry={() => refetch()} />;
  if (!items || items.length === 0) {
    return (
      <div className="mx-auto max-w-[1120px] rounded-xl bg-surface-container-lowest p-space-xl shadow-sm">
        <EmptyBlock text="Lô này chưa có câu hỏi nào cần thẩm định cho bạn." />
      </div>
    );
  }

  const isCurrentUndecided = currentItem?.status === "FIRST_APPROVED";
  const dueAt = currentItem?.secondReview?.dueAt;
  const skillLabel = currentItem ? (vi.skill[currentItem.skill as Skill] ?? currentItem.skill) : "";
  const cefrSwatch = currentItem
    ? (CEFR_COLORS[currentItem.cefrTarget as CefrLevel] ?? CEFR_COLORS.B1)
    : CEFR_COLORS.B1;
  const statusLabel = currentItem
    ? (vi.itemStatus[currentItem.status as ItemStatus] ?? currentItem.status)
    : "";
  const statusSwatch = currentItem
    ? (ITEM_STATUS_COLORS[currentItem.status as ItemStatus] ?? ITEM_STATUS_COLORS.FIRST_APPROVED)
    : ITEM_STATUS_COLORS.FIRST_APPROVED;

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-space-lg pb-space-2xl">
      {/* Top Command & Status Bar (Stitch S35) */}
      <div
        className="flex flex-col items-start justify-between gap-space-md rounded-xl bg-surface-container-lowest p-space-lg shadow-sm lg:flex-row lg:items-center"
        data-testid="confirm-header"
      >
        <div className="flex flex-col gap-space-xs">
          <Link
            href="/teacher/tasks/confirms"
            className="inline-flex w-fit items-center gap-1 font-label-primary text-label-primary text-on-surface-variant transition-colors hover:text-primary"
          >
            <MaterialIcon name="arrow_back" size={18} />
            <span>Hộp việc</span>
          </Link>

          <div className="flex flex-wrap items-center gap-space-sm pt-space-xs">
            <h1 className="font-headline-lg text-headline-lg font-bold text-on-surface">
              Thẩm định lô: {batchName || batchId.slice(0, 8).toUpperCase()}
            </h1>
            <span className="text-body-sm text-outline">•</span>
            <span className="font-body-default text-body-default text-on-surface-variant">
              {vi.tasks.processedProgress}:{" "}
              <strong className="font-semibold text-primary">
                {decidedCount} / {items.length} câu
              </strong>{" "}
              <span className="text-body-sm">(còn {undecidedCount} câu cần thẩm định)</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-space-md">
          <DueBadge dueAt={dueAt} />

          <button
            type="button"
            disabled={undecidedCount === 0 || confirmAllMutation.isPending}
            onClick={() => setIsConfirmAllOpen(true)}
            data-testid="confirm-all"
            className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-lg bg-primary-container px-5 font-label-primary text-label-primary font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            <MaterialIcon name="done_all" size={20} />
            <span>
              {vi.tasks.confirmAll} ({undecidedCount})
            </span>
          </button>
        </div>
      </div>

      {/* Done Banner */}
      {isAllDecided && (
        <Alert
          className="rounded-xl border border-teal/30 bg-secondary-container/30 text-on-secondary-container"
          data-testid="confirm-done"
        >
          <MaterialIcon name="check_circle" size={20} className="text-teal" />
          <AlertDescription className="text-body-default font-semibold">
            {vi.tasks.allDone}
          </AlertDescription>
        </Alert>
      )}

      {/* Main Split-view */}
      <div className="grid grid-cols-1 items-start gap-space-lg lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Left Column: Item List */}
        <aside
          className="flex max-h-[calc(100vh-220px)] flex-col gap-space-sm overflow-y-auto rounded-xl bg-surface-container-lowest p-space-md shadow-sm"
          data-testid="confirm-items"
        >
          <div className="flex items-center justify-between border-b border-surface-container-high px-space-xs pb-space-xs">
            <span className="font-label-primary text-label-primary font-semibold text-on-surface">
              Danh sách {items.length} câu
            </span>
            <span className="font-label-tag text-label-tag text-on-surface-variant">
              {decidedCount}/{items.length} Đã xét
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {items.map((it, idx) => {
              const isSelected = idx === selectedIndex;
              const isEdited = it.hasEdited || Boolean(it.firstReview?.originalSnapshot);
              const hasFlags = it.flags && it.flags.length > 0;
              const isUndecided = it.status === "FIRST_APPROVED";
              const isConfirmed = it.status === "SECOND_APPROVED";
              const isRemoved = it.status === "REJECTED";

              return (
                <div
                  key={it.id}
                  onClick={() => setSelectedIndex(idx)}
                  className={cn(
                    "cursor-pointer rounded-xl p-3 transition-all",
                    isSelected
                      ? "bg-surface-container-low shadow-sm ring-2 ring-primary"
                      : "bg-surface hover:bg-surface-container-low/70",
                  )}
                  data-testid={`confirm-row-${it.id}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <MaterialIcon
                          name={
                            isConfirmed
                              ? "check_circle"
                              : isRemoved
                                ? "cancel"
                                : isSelected
                                  ? "radio_button_checked"
                                  : "radio_button_unchecked"
                          }
                          size={16}
                          className={cn(
                            "shrink-0",
                            isConfirmed
                              ? "text-teal"
                              : isRemoved
                                ? "text-error"
                                : isSelected
                                  ? "text-primary"
                                  : "text-outline",
                          )}
                        />
                        <span
                          className={cn(
                            "font-body-sm text-body-sm",
                            isSelected ? "font-bold text-primary" : "font-semibold text-on-surface",
                          )}
                        >
                          Câu {idx + 1}
                        </span>

                        {isEdited && (
                          <span
                            className="rounded-full bg-amber-100 px-2 py-0.5 font-label-tag text-[10px] font-semibold text-amber-900"
                            data-testid={`item-edited-flag-${it.id}`}
                          >
                            {vi.tasks.teacherAEdited}
                          </span>
                        )}

                        {hasFlags && (
                          <span
                            className="rounded-full bg-error-container px-1.5 py-0.5 font-label-tag text-[10px] font-bold text-on-error-container"
                            title="Có cờ cảnh báo mềm"
                          >
                            (!)
                          </span>
                        )}
                      </div>

                      <p className="truncate font-body-sm text-body-sm text-on-surface-variant">
                        {it.content}
                      </p>

                      <p className="text-[11px] text-outline">
                        {vi.tasks.reviewerLabel} {it.reviewerName || "GV A"}
                      </p>
                    </div>
                  </div>

                  {/* Quick action buttons on list row */}
                  {isUndecided && (
                    <div className="mt-2.5 flex items-center justify-end gap-2 border-t border-outline-variant/20 pt-2">
                      <button
                        type="button"
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-error-container/70 px-2.5 font-label-tag text-label-tag text-error transition-colors hover:bg-error hover:text-on-error"
                        onClick={(e) => {
                          e.stopPropagation();
                          setItemToRemoveId(it.id);
                          setIsRemoveDialogOpen(true);
                        }}
                        data-testid={`remove-item-${it.id}`}
                      >
                        <MaterialIcon name="block" size={14} />
                        <span>Loại bỏ</span>
                      </button>
                      <button
                        type="button"
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-primary-container px-3 font-label-tag text-label-tag text-on-primary transition-colors hover:bg-primary disabled:opacity-50"
                        disabled={confirmMutation.isPending}
                        onClick={(e) => {
                          e.stopPropagation();
                          confirmMutation.mutate(it.id);
                        }}
                        data-testid={`confirm-item-${it.id}`}
                      >
                        <MaterialIcon name="check" size={14} />
                        <span>Xác nhận</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right Column: Read-Only Detail & Diff */}
        {currentItem && (
          <section
            className="flex flex-col gap-space-lg rounded-xl bg-surface-container-lowest p-space-lg shadow-sm lg:p-space-xl"
            data-testid="diff-view"
          >
            {/* Metadata bar (100% tiếng Việt) */}
            <div className="flex flex-wrap items-center justify-between gap-space-md rounded-xl bg-surface-container-low p-space-md">
              <div className="flex flex-wrap items-center gap-x-space-md gap-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-body-sm text-body-sm text-on-surface-variant">Câu:</span>
                  <span className="font-label-primary text-label-primary font-bold text-on-surface">
                    #{selectedIndex + 1} / {items.length}
                  </span>
                </div>
                <span className="h-3 w-px bg-outline-variant/60" />
                <div className="flex items-center gap-1.5">
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Kỹ năng:
                  </span>
                  <span className="font-label-primary text-label-primary font-semibold text-on-surface">
                    {skillLabel}
                  </span>
                </div>
                <span className="h-3 w-px bg-outline-variant/60" />
                <div className="flex items-center gap-1.5">
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Khung CEFR:
                  </span>
                  <span
                    className="rounded-full px-2.5 py-0.5 font-label-tag text-label-tag font-bold"
                    style={{ backgroundColor: cefrSwatch.bg, color: cefrSwatch.fg }}
                  >
                    {CEFR_LABEL_MAP[currentItem.cefrTarget] ?? currentItem.cefrTarget}
                  </span>
                </div>
                <span className="h-3 w-px bg-outline-variant/60" />
                <div className="flex items-center gap-1.5">
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    GV duyệt (vòng 1):
                  </span>
                  <span className="font-body-sm text-body-sm font-semibold text-on-surface">
                    {currentItem.reviewerName || "GV A"}
                  </span>
                </div>
              </div>

              <span
                className="rounded-full px-2.5 py-0.5 font-label-tag text-label-tag font-semibold"
                style={{ backgroundColor: statusSwatch.bg, color: statusSwatch.fg }}
              >
                {statusLabel}
              </span>
            </div>

            {/* Flags if any */}
            <SoftFlags flags={currentItem.flags} />

            {/* Question View: C-DIFF if edited, or standard read-only view */}
            {currentItem.hasEdited || currentItem.firstReview?.originalSnapshot ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <MaterialIcon name="difference" size={20} className="text-primary" />
                  <h2 className="font-title-question text-title-question text-on-surface">
                    Bản so sánh đối chiếu C-DIFF (Bản gốc vs Bản GV A đã sửa)
                  </h2>
                </div>
                <DiffViewer
                  original={currentItem.firstReview?.originalSnapshot}
                  current={{
                    content: currentItem.content,
                    options: currentItem.options,
                    correctAnswer: currentItem.correctAnswer,
                    explanation: currentItem.explanation,
                  }}
                />
              </div>
            ) : (
              <div className="space-y-5">
                <div className="space-y-2">
                  <h2 className="font-title-question text-title-question text-on-surface">
                    Nội dung câu hỏi
                  </h2>
                  <p className="rounded-xl bg-surface-container-low p-space-md font-body-reading text-body-reading text-on-surface">
                    {currentItem.content}
                  </p>
                </div>

                <div className="space-y-2.5">
                  <h3 className="font-title-question text-title-question text-on-surface">
                    Các phương án
                  </h3>
                  <div className="flex flex-col gap-2">
                    {(["A", "B", "C", "D"] as const).map((opt) => {
                      const isCorrect = currentItem.correctAnswer === opt;
                      return (
                        <div
                          key={opt}
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-xl p-3.5",
                            isCorrect ? "bg-secondary-container/40" : "bg-surface-container-low",
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={cn(
                                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-label-tag text-label-tag font-bold",
                                isCorrect
                                  ? "bg-teal text-on-secondary"
                                  : "bg-surface-container-high text-on-surface-variant",
                              )}
                            >
                              {opt}
                            </span>
                            <span
                              className={cn(
                                "font-body-default text-body-default",
                                isCorrect
                                  ? "font-semibold text-on-surface"
                                  : "text-on-surface-variant",
                              )}
                            >
                              {currentItem.options[opt]}
                            </span>
                          </div>
                          {isCorrect && (
                            <span className="shrink-0 rounded bg-surface-container-lowest px-2.5 py-0.5 font-label-tag text-label-tag font-semibold text-teal shadow-xs">
                              Đáp án đúng
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="font-title-question text-title-question text-on-surface">
                    Giải thích
                  </h3>
                  <p className="rounded-xl bg-surface-container-low p-space-md font-body-default text-body-default text-on-surface-variant">
                    {currentItem.explanation || "(Không có giải thích)"}
                  </p>
                </div>
              </div>
            )}

            {/* Footer Action Bar */}
            <footer className="mt-space-sm flex flex-col items-stretch justify-between gap-space-md border-t border-surface-container-high pt-space-md md:flex-row md:items-center">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={selectedIndex === 0}
                  onClick={() => setSelectedIndex((prev) => prev - 1)}
                  className="inline-flex h-12 cursor-pointer items-center gap-1 rounded-lg bg-surface-container-low px-3.5 font-label-primary text-label-primary text-on-surface transition-all hover:bg-surface-container-high disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <MaterialIcon name="arrow_back" size={18} />
                  <span className="hidden sm:inline">Câu trước</span>
                </button>
                <button
                  type="button"
                  disabled={selectedIndex === items.length - 1}
                  onClick={() => setSelectedIndex((prev) => prev + 1)}
                  className="inline-flex h-12 cursor-pointer items-center gap-1 rounded-lg bg-surface-container-low px-3.5 font-label-primary text-label-primary text-on-surface transition-all hover:bg-surface-container-high disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="hidden sm:inline">Câu sau</span>
                  <MaterialIcon name="arrow_forward" size={18} />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-space-sm">
                {isCurrentUndecided ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setItemToRemoveId(currentItem.id);
                        setIsRemoveDialogOpen(true);
                      }}
                      className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-lg bg-error-container px-5 font-label-primary text-label-primary text-error shadow-sm transition-all hover:bg-error hover:text-on-error"
                    >
                      <MaterialIcon name="block" size={18} />
                      <span>Loại bỏ câu hỏi</span>
                    </button>
                    <button
                      type="button"
                      disabled={confirmMutation.isPending}
                      onClick={() => confirmMutation.mutate(currentItem.id)}
                      className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-lg bg-primary-container px-7 font-label-primary text-label-primary font-semibold text-on-primary shadow-md transition-all hover:bg-primary hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <MaterialIcon name="check" size={20} />
                      <span>
                        {confirmMutation.isPending ? "Đang xác nhận..." : "Xác nhận câu hỏi"}
                      </span>
                    </button>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full px-3 py-1.5 font-label-tag text-label-tag font-semibold"
                      style={{ backgroundColor: statusSwatch.bg, color: statusSwatch.fg }}
                    >
                      Đã thẩm định: {statusLabel}
                    </span>
                    {currentItem.secondReview && (
                      <span
                        className="font-body-sm text-body-sm text-on-surface-variant italic"
                        data-testid="confirm-decided-comment"
                      >
                        {currentItem.secondReview.comment?.trim()
                          ? `Ghi chú: ${currentItem.secondReview.comment}`
                          : "Không có ghi chú (dữ liệu trước khi bắt buộc lý do)"}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </footer>
          </section>
        )}
      </div>

      {/* Dialog: Remove confirmation (WP-7.3: bắt buộc nhập comment sau trim) */}
      <Dialog
        open={isRemoveDialogOpen}
        onOpenChange={(open) => {
          setIsRemoveDialogOpen(open);
          if (!open) {
            setItemToRemoveId(null);
            setRemoveComment("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{vi.tasks.removeConfirmTitle}</DialogTitle>
            <DialogDescription>{vi.tasks.removeConfirmDesc}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="remove-reason-input" className="text-sm font-semibold">
              Lý do loại bỏ *
            </Label>
            <Textarea
              id="remove-reason-input"
              data-testid="remove-comment-input"
              placeholder="Nhập lý do loại bỏ câu hỏi (bắt buộc)..."
              value={removeComment}
              onChange={(e) => setRemoveComment(e.target.value)}
              className="min-h-[90px]"
            />
            {removeComment.trim().length === 0 && (
              <p className="text-xs text-muted-foreground">
                Vui lòng nhập nội dung lý do trước khi xác nhận loại bỏ.
              </p>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                setIsRemoveDialogOpen(false);
                setItemToRemoveId(null);
                setRemoveComment("");
              }}
            >
              {vi.tasks.cancel}
            </Button>
            <Button
              variant="destructive"
              data-testid="confirm-remove-submit"
              disabled={removeMutation.isPending || removeComment.trim().length === 0}
              onClick={() => {
                if (itemToRemoveId && removeComment.trim().length > 0) {
                  removeMutation.mutate({
                    itemId: itemToRemoveId,
                    comment: removeComment.trim(),
                  });
                }
              }}
            >
              {removeMutation.isPending ? "Đang loại..." : "Loại bỏ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Confirm All Remaining */}
      <Dialog open={isConfirmAllOpen} onOpenChange={setIsConfirmAllOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{vi.tasks.confirmAllTitle}</DialogTitle>
            <DialogDescription>
              Toàn bộ {undecidedCount} câu hỏi đang chờ xác nhận trong lô này sẽ được duyệt đạt và
              chuyển sang trạng thái Đã xác nhận (vòng 2). Thao tác này sẽ ghi nhận log kiểm toán.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setIsConfirmAllOpen(false)}>
              {vi.tasks.cancel}
            </Button>
            <Button
              className="bg-primary-container font-semibold text-on-primary hover:bg-primary"
              disabled={confirmAllMutation.isPending}
              onClick={() => confirmAllMutation.mutate()}
            >
              {confirmAllMutation.isPending ? "Đang xử lý..." : "Xác nhận tất cả"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
