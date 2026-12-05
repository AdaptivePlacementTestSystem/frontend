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
  approveTeacherItem,
  editTeacherItem,
  getBatchItemsForReview,
  rejectTeacherItem,
} from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/api/error-message";
import type { ReviewItemDetail, ReviewOptionMap } from "@/lib/api/types";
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

export default function BatchReviewPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const batchId = params.batchId as string;
  const itemParam = searchParams.get("item");

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ["teacher", "tasks", "reviews", batchId],
    queryFn: ({ signal }) => getBatchItemsForReview(batchId, signal),
  });

  const items = useMemo(() => data?.items ?? [], [data?.items]);
  const batchName = data?.batchName;

  // Selected item index (derived default unless manually changed)
  const [manualSelectedIndex, setManualSelectedIndex] = useState<number | null>(null);
  const defaultIndex = useMemo(() => {
    if (items.length === 0) return 0;
    if (itemParam) {
      const idx = items.findIndex((it) => it.id === itemParam);
      if (idx !== -1) return idx;
    }
    const firstUndecided = items.findIndex((it) => it.status === "DRAFT");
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

  const [isDiffOpen, setIsDiffOpen] = useState<boolean>(false);
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState<boolean>(false);
  const [rejectComment, setRejectComment] = useState<string>("");

  const currentItem: ReviewItemDetail | undefined = items[selectedIndex];

  const currentItemKey = currentItem
    ? JSON.stringify([
        currentItem.id,
        currentItem.content,
        currentItem.options.A ?? "",
        currentItem.options.B ?? "",
        currentItem.options.C ?? "",
        currentItem.options.D ?? "",
        currentItem.correctAnswer ?? "A",
        currentItem.explanation ?? "",
      ])
    : "";

  const baseFormState = currentItem
    ? {
        itemKey: currentItemKey,
        content: currentItem.content,
        options: {
          A: currentItem.options.A || "",
          B: currentItem.options.B || "",
          C: currentItem.options.C || "",
          D: currentItem.options.D || "",
        },
        correctAnswer: currentItem.correctAnswer || "A",
        explanation: currentItem.explanation || "",
        editError: null as string | null,
      }
    : {
        itemKey: "",
        content: "",
        options: { A: "", B: "", C: "", D: "" },
        correctAnswer: "A",
        explanation: "",
        editError: null as string | null,
      };

  const [formDraft, setFormDraft] = useState<typeof baseFormState | null>(null);
  const activeDraft = formDraft && formDraft.itemKey === currentItemKey ? formDraft : baseFormState;

  const { content, options, correctAnswer, explanation, editError } = activeDraft;

  const updateDraft = (updater: (prev: typeof baseFormState) => typeof baseFormState) => {
    setFormDraft((prev) => {
      const current = prev && prev.itemKey === currentItemKey ? prev : baseFormState;
      return { ...updater(current), itemKey: currentItemKey };
    });
  };

  const setContent = (val: string) => updateDraft((prev) => ({ ...prev, content: val }));
  const setOptions = (updater: ReviewOptionMap | ((prev: ReviewOptionMap) => ReviewOptionMap)) =>
    updateDraft((prev) => ({
      ...prev,
      options: typeof updater === "function" ? updater(prev.options) : updater,
    }));
  const setCorrectAnswer = (val: string) =>
    updateDraft((prev) => ({ ...prev, correctAnswer: val }));
  const setExplanation = (val: string) => updateDraft((prev) => ({ ...prev, explanation: val }));
  const setEditError = (val: string | null) => updateDraft((prev) => ({ ...prev, editError: val }));

  const hasUnsavedChanges = currentItem
    ? content.trim() !== currentItem.content.trim() ||
      options.A.trim() !== (currentItem.options.A || "").trim() ||
      options.B.trim() !== (currentItem.options.B || "").trim() ||
      options.C.trim() !== (currentItem.options.C || "").trim() ||
      options.D.trim() !== (currentItem.options.D || "").trim() ||
      correctAnswer !== currentItem.correctAnswer ||
      explanation.trim() !== (currentItem.explanation || "").trim()
    : false;

  const decidedCount = useMemo(
    () => items.filter((it) => it.status === "FIRST_APPROVED" || it.status === "REJECTED").length,
    [items],
  );

  const advanceToNext = (startIndex: number) => {
    const nextUndecided = items.findIndex((it, idx) => idx > startIndex && it.status === "DRAFT");
    if (nextUndecided !== -1) {
      setSelectedIndex(nextUndecided);
    } else {
      const anyUndecided = items.findIndex((it) => it.status === "DRAFT");
      if (anyUndecided !== -1) {
        setSelectedIndex(anyUndecided);
      } else if (startIndex + 1 < items.length) {
        setSelectedIndex(startIndex + 1);
      }
    }
  };

  const editMutation = useMutation({
    mutationFn: async () => {
      if (!currentItem) return;
      return editTeacherItem(currentItem.id, {
        content: content.trim(),
        options: {
          A: options.A.trim(),
          B: options.B.trim(),
          C: options.C.trim(),
          D: options.D.trim(),
        },
        correctAnswer,
        explanation: explanation.trim(),
      });
    },
    onSuccess: () => {
      toast.success(vi.tasks.saveSuccess);
      setEditError(null);
      queryClient.invalidateQueries({ queryKey: ["teacher", "tasks", "reviews"] });
    },
    onError: (err: unknown) => {
      const msg = errorMessage(err);
      setEditError(msg);
      toast.error(msg);
    },
  });

  const approveMutation = useMutation({
    mutationFn: async () => {
      if (!currentItem) return;
      return approveTeacherItem(currentItem.id);
    },
    onSuccess: () => {
      toast.success(vi.tasks.approveSuccess);
      queryClient.invalidateQueries({ queryKey: ["teacher", "tasks", "reviews"] });
      advanceToNext(selectedIndex);
    },
    onError: (err: unknown) => {
      toast.error(errorMessage(err));
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (reason: string) => {
      if (!currentItem) return;
      return rejectTeacherItem(currentItem.id, reason);
    },
    onSuccess: () => {
      toast.success(vi.tasks.rejectSuccess);
      setIsRejectDialogOpen(false);
      setRejectComment("");
      queryClient.invalidateQueries({ queryKey: ["teacher", "tasks", "reviews"] });
      advanceToNext(selectedIndex);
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
        <EmptyBlock text="Lô này chưa có câu hỏi nào được phân công cho bạn." />
      </div>
    );
  }

  const isCurrentDraft = currentItem?.status === "DRAFT";
  const dueAt = currentItem?.firstReview?.dueAt;
  const skillLabel = currentItem ? (vi.skill[currentItem.skill as Skill] ?? currentItem.skill) : "";
  const cefrSwatch = currentItem
    ? (CEFR_COLORS[currentItem.cefrTarget as CefrLevel] ?? CEFR_COLORS.B1)
    : CEFR_COLORS.B1;
  const statusLabel = currentItem
    ? (vi.itemStatus[currentItem.status as ItemStatus] ?? currentItem.status)
    : "";
  const statusSwatch = currentItem
    ? (ITEM_STATUS_COLORS[currentItem.status as ItemStatus] ?? ITEM_STATUS_COLORS.DRAFT)
    : ITEM_STATUS_COLORS.DRAFT;

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-space-lg pb-space-2xl">
      {/* Top Command & Status Bar (Stitch S11) */}
      <div className="flex flex-col items-start justify-between gap-space-md rounded-xl bg-surface-container-lowest p-space-lg shadow-sm lg:flex-row lg:items-center">
        <div className="flex flex-col gap-space-xs">
          <Link
            href="/teacher/tasks/reviews"
            className="inline-flex w-fit items-center gap-1 font-label-primary text-label-primary text-on-surface-variant transition-colors hover:text-primary"
          >
            <MaterialIcon name="arrow_back" size={18} />
            <span>Hộp việc</span>
          </Link>

          <div className="flex flex-wrap items-center gap-space-sm pt-space-xs">
            <h1 className="font-headline-lg text-headline-lg font-bold text-on-surface">
              Lô: {batchName || batchId.slice(0, 8).toUpperCase()}
            </h1>
            <span className="text-body-sm text-outline">•</span>
            <span
              className="font-body-default text-body-default text-on-surface-variant"
              data-testid="review-progress"
            >
              {vi.tasks.decidedProgress}:{" "}
              <strong className="font-semibold text-primary">
                {decidedCount} / {items.length} câu
              </strong>{" "}
              <span className="text-body-sm">
                (còn {items.length - decidedCount} câu chưa quyết)
              </span>
            </span>
          </div>
        </div>

        <DueBadge dueAt={dueAt} />
      </div>

      {/* Workspace Grid: 280px Fixed Panel + Fluid Canvas (Stitch S11) */}
      <div className="grid grid-cols-1 items-start gap-space-lg lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* Left Navigation Bar: Item Tracker */}
        <aside
          className="flex max-h-[calc(100vh-220px)] flex-col gap-space-sm overflow-y-auto rounded-xl bg-surface-container-lowest p-space-md shadow-sm"
          data-testid="review-list"
        >
          <div className="flex items-center justify-between border-b border-surface-container-high px-space-xs pb-space-xs">
            <span className="font-label-primary text-label-primary font-semibold text-on-surface">
              Danh sách {items.length} câu
            </span>
            <span className="font-label-tag text-label-tag text-on-surface-variant">
              {decidedCount}/{items.length} Đã xét
            </span>
          </div>

          <div className="flex flex-col gap-1">
            {items.map((it, idx) => {
              const isSelected = idx === selectedIndex;
              const hasFlags = it.flags && it.flags.length > 0;
              const isEdited = it.hasEdited || Boolean(it.firstReview?.originalSnapshot);
              const isApproved = it.status === "FIRST_APPROVED";
              const isRejected = it.status === "REJECTED";

              return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  data-testid={`review-item-row-${it.id}`}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-space-sm py-2.5 text-left transition-all",
                    isSelected
                      ? "bg-surface-container-low text-primary shadow-sm ring-2 ring-primary"
                      : "hover:bg-surface-container-low",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <MaterialIcon
                      name={
                        isApproved
                          ? "check_circle"
                          : isRejected
                            ? "cancel"
                            : isSelected
                              ? "radio_button_checked"
                              : "radio_button_unchecked"
                      }
                      size={18}
                      className={cn(
                        "shrink-0",
                        isApproved
                          ? "text-teal"
                          : isRejected
                            ? "text-error"
                            : isSelected
                              ? "text-primary"
                              : "text-outline",
                      )}
                    />
                    <span
                      className={cn(
                        "truncate font-body-sm text-body-sm",
                        isSelected ? "font-bold text-primary" : "font-medium text-on-surface",
                      )}
                    >
                      Câu {idx + 1}
                    </span>
                    {isEdited && (
                      <span
                        className="rounded bg-surface-container-high px-1.5 py-0.5 text-[10px] font-semibold text-primary"
                        title="Đã chỉnh sửa"
                      >
                        sửa
                      </span>
                    )}
                  </div>

                  <span
                    className={cn(
                      "shrink-0 font-label-tag text-[11px] font-semibold",
                      isApproved
                        ? "text-teal"
                        : isRejected
                          ? "text-error"
                          : hasFlags
                            ? "rounded-full bg-error-container px-2 py-0.5 text-on-error-container"
                            : "text-outline",
                    )}
                  >
                    {isApproved
                      ? "✓ Đã duyệt"
                      : isRejected
                        ? "✕ Từ chối"
                        : hasFlags
                          ? "Chưa quyết (!)"
                          : "Chưa quyết"}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Primary Panel: Item Editor & Psychometric Metadata */}
        {currentItem && (
          <section
            className="flex flex-col gap-space-lg rounded-xl bg-surface-container-lowest p-space-lg shadow-sm lg:p-space-xl"
            data-testid="item-editor"
          >
            {/* Psychometric Metabar (Read-Only, 100% tiếng Việt) */}
            <div
              className="flex flex-wrap items-center justify-between gap-space-md rounded-xl bg-surface-container-low p-space-md"
              data-testid="review-meta"
            >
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
                    Độ khó IRT (b):
                  </span>
                  <span className="font-mono text-body-sm font-semibold text-on-surface">
                    {currentItem.irtB?.toFixed(2)}
                  </span>
                </div>
                {currentItem.topicTag && (
                  <>
                    <span className="h-3 w-px bg-outline-variant/60" />
                    <div className="flex items-center gap-1.5">
                      <span className="font-body-sm text-body-sm text-on-surface-variant">
                        Chủ đề:
                      </span>
                      <span className="font-body-sm text-body-sm font-medium text-on-surface">
                        {currentItem.topicTag}
                      </span>
                    </div>
                  </>
                )}
              </div>

              <span
                className="rounded-full px-2.5 py-0.5 font-label-tag text-label-tag font-semibold"
                style={{ backgroundColor: statusSwatch.bg, color: statusSwatch.fg }}
              >
                {statusLabel}
              </span>
            </div>

            {/* Soft Flags Warning (Deduplicated) */}
            <SoftFlags flags={currentItem.flags} />

            {/* Edit Error Alert if any */}
            {editError && (
              <Alert variant="destructive" className="rounded-xl border-error/40">
                <MaterialIcon name="error" size={18} />
                <AlertDescription className="text-body-sm">
                  Lỗi kiểm tra bản sửa: {editError}
                </AlertDescription>
              </Alert>
            )}

            {/* Question Content Form */}
            <div className="flex flex-col gap-space-sm">
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor="review-content"
                  className="font-title-question text-title-question text-on-surface"
                >
                  Nội dung câu hỏi (Item Stem)
                </Label>
                {isCurrentDraft && (
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Cho phép tinh chỉnh câu từ
                  </span>
                )}
              </div>
              <Textarea
                id="review-content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                disabled={!isCurrentDraft}
                rows={3}
                className="min-h-[96px] w-full resize-y rounded-xl border-transparent bg-surface-container-low p-space-md font-body-reading text-body-reading text-on-surface shadow-inner transition-all focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary"
                data-testid="review-content"
              />
            </div>

            {/* Options Matrix: 1-column Stitch interactive answer selector */}
            <div className="flex flex-col gap-space-md" data-testid="review-options">
              <h2 className="font-title-question text-title-question text-on-surface">
                Phương án lựa chọn &amp; Đáp án đúng
              </h2>
              <div
                className="flex flex-col gap-space-sm"
                role="radiogroup"
                aria-label="Chọn đáp án đúng"
                data-testid="review-correct"
              >
                {(["A", "B", "C", "D"] as const).map((opt) => {
                  const isCorrect = correctAnswer === opt;
                  return (
                    <div
                      key={opt}
                      className={cn(
                        "flex items-center gap-space-md rounded-xl bg-surface-container-low p-space-md transition-all",
                        isCorrect && "shadow-sm ring-1 ring-primary/25",
                      )}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={isCorrect}
                        aria-label={`Chọn đáp án ${opt} là đáp án đúng`}
                        disabled={!isCurrentDraft}
                        onClick={() => setCorrectAnswer(opt)}
                        className={cn(
                          "flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-label-primary font-bold transition-all disabled:cursor-default",
                          isCorrect
                            ? "bg-primary text-on-primary shadow-sm ring-2 ring-primary"
                            : "bg-surface-container-high text-on-surface-variant hover:bg-primary-fixed hover:text-primary",
                        )}
                      >
                        {opt}
                      </button>

                      <div className="min-w-0 flex-1">
                        <input
                          type="text"
                          value={options[opt]}
                          onChange={(e) =>
                            setOptions((prev) => ({ ...prev, [opt]: e.target.value }))
                          }
                          disabled={!isCurrentDraft}
                          placeholder={`Phương án ${opt}`}
                          data-testid={`review-option-${opt}`}
                          className="w-full rounded-lg bg-surface-container-lowest px-4 py-2.5 font-body-default text-body-default text-on-surface shadow-xs outline-none transition-all focus:ring-2 focus:ring-primary disabled:opacity-80"
                        />
                      </div>

                      {isCorrect && (
                        <span className="hidden shrink-0 rounded bg-secondary-container px-2.5 py-1 font-label-tag text-label-tag font-semibold text-on-secondary-container sm:inline-flex">
                          Đáp án đúng
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Explanation Component */}
            <div className="flex flex-col gap-space-sm">
              <Label
                htmlFor="review-explanation"
                className="font-title-question text-title-question text-on-surface"
              >
                Giải thích chi tiết (Rationales)
              </Label>
              <Textarea
                id="review-explanation"
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                disabled={!isCurrentDraft}
                placeholder="Giải thích tại sao đáp án đúng..."
                rows={3}
                className="min-h-[84px] w-full resize-y rounded-xl border-transparent bg-surface-container-low p-space-md font-body-default text-body-default text-on-surface shadow-inner transition-all focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary"
                data-testid="review-explanation"
              />
            </div>

            {/* Footer Action Bar (Stitch h-12 buttons) */}
            <footer className="mt-space-sm flex flex-col items-stretch justify-between gap-space-md border-t border-surface-container-high pt-space-md md:flex-row md:items-center">
              {/* Prev / Next Navigation */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={selectedIndex === 0}
                  onClick={() => setSelectedIndex((prev) => prev - 1)}
                  data-testid="review-prev"
                  className="inline-flex h-12 cursor-pointer items-center gap-1 rounded-lg bg-surface-container-low px-3.5 font-label-primary text-label-primary text-on-surface transition-all hover:bg-surface-container-high disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <MaterialIcon name="arrow_back" size={18} />
                  <span className="hidden sm:inline">Câu trước</span>
                </button>
                <button
                  type="button"
                  disabled={selectedIndex === items.length - 1}
                  onClick={() => setSelectedIndex((prev) => prev + 1)}
                  data-testid="review-next"
                  className="inline-flex h-12 cursor-pointer items-center gap-1 rounded-lg bg-surface-container-low px-3.5 font-label-primary text-label-primary text-on-surface transition-all hover:bg-surface-container-high disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="hidden sm:inline">Câu sau</span>
                  <MaterialIcon name="arrow_forward" size={18} />
                </button>
              </div>

              {/* Decision Triggers */}
              <div className="flex flex-wrap items-center justify-end gap-space-sm">
                {(currentItem.hasEdited || currentItem.firstReview?.originalSnapshot) && (
                  <button
                    type="button"
                    onClick={() => setIsDiffOpen(true)}
                    data-testid="review-view-original"
                    className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-lg bg-surface-container-low px-4 font-label-primary text-label-primary text-on-surface shadow-xs transition-all hover:bg-surface-container"
                  >
                    <MaterialIcon name="history_edu" size={18} className="text-primary" />
                    <span>{vi.tasks.viewOriginal}</span>
                  </button>
                )}

                {isCurrentDraft ? (
                  <>
                    <button
                      type="button"
                      disabled={!hasUnsavedChanges || editMutation.isPending}
                      onClick={() => editMutation.mutate()}
                      data-testid="review-save"
                      className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-lg bg-surface-container-low px-5 font-label-primary text-label-primary text-on-surface shadow-sm transition-all hover:bg-surface-container disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <MaterialIcon name="save" size={18} />
                      <span>{editMutation.isPending ? "Đang lưu..." : vi.tasks.saveEdit}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsRejectDialogOpen(true)}
                      data-testid="review-reject"
                      className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-lg bg-error-container px-5 font-label-primary text-label-primary text-error shadow-sm transition-all hover:bg-error hover:text-on-error"
                    >
                      <MaterialIcon name="block" size={18} />
                      <span>Từ chối</span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        hasUnsavedChanges || Boolean(editError) || approveMutation.isPending
                      }
                      onClick={() => approveMutation.mutate()}
                      data-testid="review-approve"
                      className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-lg bg-primary-container px-7 font-label-primary text-label-primary font-semibold text-on-primary shadow-md transition-all hover:bg-primary hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <MaterialIcon name="check" size={20} />
                      <span>{approveMutation.isPending ? "Đang duyệt..." : "Duyệt câu hỏi"}</span>
                    </button>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full px-3 py-1.5 font-label-tag text-label-tag font-semibold"
                      style={{ backgroundColor: statusSwatch.bg, color: statusSwatch.fg }}
                    >
                      Đã quyết định: {statusLabel}
                    </span>
                    {currentItem.firstReview && (
                      <span
                        className="font-body-sm text-body-sm text-on-surface-variant italic"
                        data-testid="review-decided-comment"
                      >
                        {currentItem.firstReview.comment?.trim()
                          ? `Ghi chú: ${currentItem.firstReview.comment}`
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

      {/* Dialog: Reject confirmation (WP-7.3: bắt buộc nhập comment sau trim) */}
      <Dialog
        open={isRejectDialogOpen}
        onOpenChange={(open) => {
          setIsRejectDialogOpen(open);
          if (!open) setRejectComment("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{vi.tasks.rejectConfirmTitle}</DialogTitle>
            <DialogDescription>{vi.tasks.rejectConfirmDesc}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="reject-reason-input" className="text-sm font-semibold">
              Lý do từ chối *
            </Label>
            <Textarea
              id="reject-reason-input"
              data-testid="reject-comment-input"
              placeholder="Nhập lý do từ chối câu hỏi (bắt buộc)..."
              value={rejectComment}
              onChange={(e) => setRejectComment(e.target.value)}
              className="min-h-[90px]"
            />
            {rejectComment.trim().length === 0 && (
              <p className="text-xs text-muted-foreground">
                Vui lòng nhập nội dung lý do trước khi xác nhận từ chối.
              </p>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                setIsRejectDialogOpen(false);
                setRejectComment("");
              }}
            >
              {vi.tasks.cancel}
            </Button>
            <Button
              variant="destructive"
              data-testid="confirm-reject-submit"
              disabled={rejectMutation.isPending || rejectComment.trim().length === 0}
              onClick={() => rejectMutation.mutate(rejectComment.trim())}
            >
              {rejectMutation.isPending ? "Đang xử lý..." : "Từ chối"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: View Original Diff */}
      <Dialog open={isDiffOpen} onOpenChange={setIsDiffOpen}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>So sánh với bản gốc (C-DIFF)</DialogTitle>
            <DialogDescription>
              Đối chiếu nội dung bản gốc (Import / AI) và bản chỉnh sửa hiện tại của GV A.
            </DialogDescription>
          </DialogHeader>
          {currentItem && (
            <DiffViewer
              original={currentItem.firstReview?.originalSnapshot}
              current={{
                content: currentItem.content,
                options: currentItem.options,
                correctAnswer: currentItem.correctAnswer,
                explanation: currentItem.explanation,
              }}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDiffOpen(false)}>
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
