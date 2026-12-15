"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { MaterialIcon } from "@/components/ui/material-icon";
import { ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { getReview } from "@/lib/api/endpoints";
import { ApiError } from "@/lib/api/errors";
import { OPTION_KEYS, type OptionKey, type ReviewEntry } from "@/lib/api/types";
import { parseExplanation } from "@/lib/explanation";
import { vi } from "@/messages/vi";
import { cn } from "@/lib/utils";

type FilterType = "all" | "wrong" | "vocab" | "grammar";

function renderStemWithBlanks(text: string): ReactNode {
  const parts = text.split(/(_{3,})/g);
  if (parts.length === 1) return text;
  return parts.map((part, idx) =>
    /^_{3,}$/.test(part) ? (
      <span
        key={idx}
        className="mx-1 inline-block rounded bg-surface-container-high px-2 py-0.5 font-semibold text-primary-container"
      >
        {part}
      </span>
    ) : (
      part
    ),
  );
}

function ExplanationPanel({ entry, index }: { entry: ReviewEntry; index: number }) {
  const exp = parseExplanation(entry.explanation);
  if (!exp) {
    return (
      <div
        data-testid={`no-explanation-${index}`}
        className="flex items-center gap-3 rounded-xl bg-surface-container-low p-space-md text-body-default text-on-surface-variant italic"
      >
        <MaterialIcon name="info" size={20} className="shrink-0 text-outline" />
        <span>Câu này chưa có giải thích chi tiết từ hệ thống.</span>
      </div>
    );
  }

  return (
    <div
      data-testid={`review-explanation-${index}`}
      className="flex flex-col gap-space-xs rounded-xl bg-surface-container-low p-space-md sm:p-space-lg"
    >
      <div className="flex items-center gap-2 text-primary-container">
        <MaterialIcon name="lightbulb" size={20} className="shrink-0 text-primary-container" />
        <span className="font-label-primary text-label-primary font-semibold">
          Giải thích chi tiết từ AI
        </span>
      </div>

      {exp.general && (
        <p
          data-testid="explanation-general"
          className="mt-1 font-body-default text-body-default leading-relaxed text-on-surface"
        >
          {exp.general}
        </p>
      )}

      {/* Chi tiết từng phương án nếu có */}
      {OPTION_KEYS.some((k) => exp.options[k]) && (
        <div className="mt-1 space-y-1.5">
          {OPTION_KEYS.filter((k) => exp.options[k]).map((k) => (
            <div
              key={k}
              data-testid={`explanation-option-${k}`}
              className="flex items-start gap-2.5 rounded-lg bg-surface-container-lowest p-3 font-body-sm text-body-sm text-on-surface-variant"
            >
              <span className="w-4 shrink-0 font-bold text-primary">{k}:</span>
              <span className="leading-relaxed">{exp.options[k]}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ReviewView({
  sessionId,
  embedded = false,
}: {
  sessionId: string;
  embedded?: boolean;
}) {
  const [openItems, setOpenItems] = useState<Record<number, boolean>>({ 1: true });
  const [filter, setFilter] = useState<FilterType>("all");

  const q = useQuery({
    queryKey: ["review", sessionId],
    queryFn: ({ signal }) => getReview(sessionId, signal),
    retry: false,
  });

  const toggleAccordion = (order: number) => {
    setOpenItems((prev) => ({
      ...prev,
      [order]: !prev[order],
    }));
  };

  const backBtn = (
    <Button
      asChild
      variant="ghost"
      className="flex h-11 items-center justify-center gap-2 rounded-lg bg-surface-container-low px-6 font-label-primary text-label-primary text-on-surface transition-colors hover:bg-surface-container"
    >
      <Link href={`/student/results/${sessionId}`}>
        <MaterialIcon name="arrow_back" size={18} />
        <span>Quay lại kết quả</span>
      </Link>
    </Button>
  );

  if (q.isPending) return <LoadingBlock rows={5} />;

  if (q.isError) {
    if (q.error instanceof ApiError && q.error.code === "REVIEW_DISABLED") {
      return (
        <div
          className={cn(
            "w-full space-y-5",
            !embedded && "mx-auto max-w-[800px] px-margin-mobile py-6 md:px-margin",
          )}
        >
          <Alert
            data-testid="review-disabled"
            className="rounded-xl border-amber-500/30 bg-amber-50 p-5 text-amber-900 shadow-sm"
          >
            <AlertTitle className="text-base font-bold">{vi.review.disabledTitle}</AlertTitle>
            <AlertDescription className="mt-1 text-body-default">
              {vi.review.disabledBody}
            </AlertDescription>
          </Alert>
          {!embedded && backBtn}
        </div>
      );
    }
    return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  }

  const entries = q.data ?? [];
  const correctCount = entries.filter((e) => e.isCorrect).length;
  const wrongCount = entries.length - correctCount;
  const vocabCount = entries.filter((e) => e.skill === "VOCABULARY").length;
  const grammarCount = entries.filter((e) => e.skill === "GRAMMAR").length;

  const filteredEntries = entries.filter((e) => {
    if (filter === "wrong") return !e.isCorrect;
    if (filter === "vocab") return e.skill === "VOCABULARY";
    if (filter === "grammar") return e.skill === "GRAMMAR";
    return true;
  });

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-space-lg",
        !embedded && "mx-auto max-w-[800px] px-margin-mobile py-space-lg md:px-margin",
      )}
    >
      {/* 1. Header Navigation & Action */}
      <div className="flex flex-col gap-space-sm sm:flex-row sm:items-center sm:justify-between">
        {!embedded ? (
          <Link
            href={`/student/results/${sessionId}`}
            className="group inline-flex w-fit items-center gap-space-xs font-label-primary text-label-primary text-primary-container hover:underline"
          >
            <MaterialIcon
              name="arrow_back"
              size={18}
              className="transition-transform group-hover:-translate-x-1"
            />
            <span>Quay lại kết quả</span>
          </Link>
        ) : (
          <span className="font-label-tag text-label-tag tracking-wider text-on-surface-variant uppercase">
            Bảng tra cứu câu hỏi &amp; lời giải
          </span>
        )}
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-surface-container-high px-3 py-1 font-label-tag text-label-tag text-on-surface-variant">
          <span className="h-2 w-2 rounded-full bg-teal" />
          Mã phiên: {sessionId.slice(0, 8)}...
        </span>
      </div>

      {/* 2. Title & Context Metadata */}
      <div className="flex flex-col gap-1">
        <h1 className="font-headline-lg text-headline-lg font-bold tracking-tight text-on-surface">
          Xem lại bài thi
        </h1>
        <p className="font-body-default text-body-default text-on-surface-variant">
          Chi tiết từng câu hỏi thích ứng CAT, đối chiếu đáp án và giải thích chuyên sâu từ AI.
        </p>
      </div>

      {/* 3. Overview Performance Banner (Stitch UI) */}
      <div className="flex flex-col items-center justify-between gap-space-md rounded-xl bg-surface-container-lowest p-space-md shadow-sm sm:flex-row sm:p-space-lg">
        <div className="flex w-full items-center gap-space-md sm:w-auto">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-primary-container">
            <MaterialIcon name="analytics" size={28} />
          </div>
          <div>
            <div className="font-headline-md text-headline-md font-bold text-on-surface">
              {entries.length} / {entries.length} Câu
            </div>
            <div className="font-body-sm text-body-sm text-on-surface-variant">
              Tổng số câu hỏi thích ứng đã hoàn tất
            </div>
          </div>
        </div>

        <div className="flex w-full items-center justify-start gap-space-md sm:w-auto sm:justify-end">
          <div className="flex items-center gap-2 rounded-lg bg-surface-container-low px-3.5 py-2">
            <MaterialIcon name="check_circle" size={20} className="text-teal" />
            <span className="font-label-primary text-label-primary font-semibold text-on-surface">
              {correctCount}
            </span>
            <span className="font-body-sm text-body-sm text-on-surface-variant">Đúng</span>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-surface-container-low px-3.5 py-2">
            <MaterialIcon name="cancel" size={20} className="text-error" />
            <span className="font-label-primary text-label-primary font-semibold text-on-surface">
              {wrongCount}
            </span>
            <span className="font-body-sm text-body-sm text-on-surface-variant">Sai</span>
          </div>
        </div>
      </div>

      {/* 4. Filter Buttons Bar (Stitch UI) */}
      <div
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-outline-variant/30 bg-surface-container-low p-2.5 shadow-xs sm:gap-3 sm:p-3"
        data-testid="review-filter"
      >
        <span className="inline-flex items-center gap-1.5 px-1.5 font-label-primary text-body-sm font-semibold text-on-surface">
          <MaterialIcon name="filter_list" size={18} className="text-primary-container" />
          {vi.review.filterLabel}
        </span>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {(
            [
              { key: "all", label: `Tất cả (${entries.length})` },
              { key: "wrong", label: `Chỉ câu sai (${wrongCount})` },
              { key: "vocab", label: `Từ vựng (${vocabCount})` },
              { key: "grammar", label: `Ngữ pháp (${grammarCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={filter === tab.key}
              onClick={() => setFilter(tab.key)}
              className={cn(
                "min-h-11 cursor-pointer rounded-xl px-4 py-2.5 font-label-primary text-body-sm font-semibold transition-all sm:px-5",
                filter === tab.key
                  ? "bg-primary text-on-primary shadow-sm ring-2 ring-primary/25"
                  : "bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container hover:text-on-surface",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 5. Question Review List (Stitch UI Accordion) */}
      {entries.length === 0 ? (
        <Alert className="rounded-xl border bg-surface-container-low/50 p-4">
          <MaterialIcon name="info" size={18} className="text-outline" />
          <AlertDescription className="text-body-default text-on-surface-variant">
            Chưa có dữ liệu câu hỏi hoặc câu trả lời nào cho phiên thi này.
          </AlertDescription>
        </Alert>
      ) : filteredEntries.length === 0 ? (
        <Alert
          data-testid="review-empty-filter"
          className="rounded-xl border bg-surface-container-low/50 p-4"
        >
          <MaterialIcon name="info" size={18} className="text-outline" />
          <AlertDescription className="text-body-default text-on-surface-variant">
            {filter === "wrong"
              ? "Bạn không có câu sai nào trong bài thi này."
              : "Không có câu hỏi nào khớp bộ lọc này."}
          </AlertDescription>
        </Alert>
      ) : (
        <div className="flex flex-col gap-space-sm" data-testid="review-list">
          {filteredEntries.map((e, idx) => {
            const entryOrder = typeof e.order === "number" && e.order > 0 ? e.order : idx + 1;
            const isOpen = openItems[entryOrder] ?? idx === 0;
            const skillLabel = e.skill === "VOCABULARY" ? "Từ vựng" : "Ngữ pháp";

            return (
              <article
                key={`review-${entryOrder}-${idx}`}
                data-testid={`review-item-${entryOrder}`}
                className="overflow-hidden rounded-xl bg-surface-container-lowest shadow-sm transition-all duration-200"
              >
                {/* Accordion Header */}
                <header
                  onClick={() => toggleAccordion(entryOrder)}
                  className="flex cursor-pointer items-center justify-between p-space-md transition-colors select-none hover:bg-surface-container-low/50 sm:p-space-lg"
                >
                  <div className="flex min-w-0 items-start gap-space-md pr-2 sm:items-center">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-container-high font-title-question text-body-sm font-semibold text-on-surface">
                      {entryOrder}
                    </span>
                    <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                      <span
                        className={cn(
                          "inline-flex w-fit shrink-0 items-center rounded px-2 py-0.5 font-label-tag text-label-tag",
                          e.skill === "VOCABULARY"
                            ? "bg-surface-container-highest text-primary-container"
                            : "bg-primary-fixed text-primary-container",
                        )}
                      >
                        {skillLabel}
                      </span>
                      <p className="truncate font-body-default text-body-default text-on-surface">
                        {e.content}
                      </p>
                    </div>
                  </div>

                  <div className="ml-2 flex shrink-0 items-center gap-space-sm">
                    {e.isCorrect ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-secondary-container px-2.5 py-0.5 font-label-tag text-label-tag text-on-secondary-container">
                        <MaterialIcon name="check" size={14} />
                        <span>Đúng</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-error-container px-2.5 py-0.5 font-label-tag text-label-tag text-on-error-container">
                        <MaterialIcon name="close" size={14} />
                        <span>Sai</span>
                      </span>
                    )}
                    <MaterialIcon
                      name="expand_more"
                      size={20}
                      className={cn(
                        "text-on-surface-variant transition-transform duration-200",
                        isOpen && "rotate-180",
                      )}
                    />
                  </div>
                </header>

                {/* Accordion Body */}
                {isOpen && (
                  <div className="flex flex-col gap-space-md border-t border-outline-variant/15 px-space-md pt-3 pb-space-lg sm:px-space-lg">
                    <div className="font-title-question text-title-question leading-relaxed font-medium text-on-surface">
                      {renderStemWithBlanks(e.content)}
                    </div>

                    {/* Options Grid */}
                    <div className="grid grid-cols-1 gap-2.5">
                      {OPTION_KEYS.map((key: OptionKey) => {
                        const isChosen = key === e.chosen;
                        const isCorrect = key === e.correct;

                        let containerClass =
                          "flex items-center justify-between rounded-xl bg-surface-container-low p-3.5 sm:p-4";
                        let badgeClass =
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-container font-label-tag text-label-tag text-on-surface-variant";
                        let textClass =
                          "font-body-default text-body-default text-on-surface-variant";

                        if (isCorrect) {
                          containerClass =
                            "flex items-center justify-between rounded-xl bg-secondary-container/40 p-3.5 sm:p-4";
                          badgeClass =
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal font-label-tag text-label-tag text-on-secondary shadow-xs";
                          textClass =
                            "font-body-default text-body-default font-semibold text-on-surface";
                        } else if (isChosen) {
                          containerClass =
                            "flex items-center justify-between rounded-xl bg-error-container/40 p-3.5 sm:p-4";
                          badgeClass =
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-error font-label-tag text-label-tag text-on-error";
                          textClass =
                            "font-body-default text-body-default font-medium text-on-surface";
                        }

                        return (
                          <div key={key} className={containerClass}>
                            <div className="flex min-w-0 items-center gap-3 pr-2">
                              <span className={badgeClass}>{key}</span>
                              <span className={textClass}>{e.options ? e.options[key] : ""}</span>
                            </div>

                            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                              {isChosen && (
                                <span
                                  data-testid="chosen-mark"
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded bg-surface-container-lowest px-2 py-0.5 font-label-tag text-label-tag shadow-xs",
                                    isCorrect ? "text-primary" : "text-error",
                                  )}
                                >
                                  <MaterialIcon name="person" size={14} />
                                  <span>Bạn đã chọn</span>
                                </span>
                              )}
                              {isCorrect && (
                                <span
                                  data-testid="correct-mark"
                                  className="inline-flex items-center gap-1 rounded bg-surface-container-lowest px-2 py-0.5 font-label-tag text-label-tag text-teal shadow-xs"
                                >
                                  <MaterialIcon name="check" size={14} />
                                  <span>Đáp án đúng</span>
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* AI Explanation Block */}
                    <ExplanationPanel entry={e} index={entryOrder} />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* 6. Bottom Navigation Footer Link */}
      <div className="flex flex-col items-center justify-between gap-space-md border-t border-outline-variant/30 pt-space-md pb-space-2xl sm:flex-row">
        <div className="flex items-center gap-2 font-body-sm text-body-sm text-on-surface-variant">
          <MaterialIcon name="verified" size={18} className="shrink-0 text-teal" />
          <span>Câu hỏi và giải thích đã được kiểm duyệt bởi giảng viên</span>
        </div>
        {!embedded && backBtn}
      </div>
    </div>
  );
}
