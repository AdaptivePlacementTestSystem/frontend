"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useCallback, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { MaterialIcon } from "@/components/ui/material-icon";
import { ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { getNextItem, submitResponse } from "@/lib/api/endpoints";
import { ApiError } from "@/lib/api/errors";
import { errorMessage } from "@/lib/api/error-message";
import { notifyError } from "@/lib/api/notify-error";
import { OPTION_KEYS, type ExamItem, type OptionKey, type SessionMeta } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { vi } from "@/messages/vi";
import { formatClock, useCountdown } from "./use-countdown";

const MIN_COMPLETED_ITEMS = 8;
const ABANDONED_TIMEOUT_MESSAGE =
  "Bài thi đã hết giờ khi chưa đủ 8 câu nên được ghi nhận là bỏ dở và chưa tính kết quả.";

function renderQuestionContent(text: string): ReactNode {
  const parts = text.split(/(_{3,})/g);
  if (parts.length === 1) return text;
  return parts.map((part, idx) =>
    /^_{3,}$/.test(part) ? (
      <span
        key={idx}
        className="mx-1 inline-block border-b-2 border-primary px-3 py-0.5 font-semibold tracking-wide text-primary"
      >
        {part}
      </span>
    ) : (
      part
    ),
  );
}

interface QuestionProps {
  sessionId: string;
  item: ExamItem;
  session: SessionMeta;
  receivedAt: number;
  onExpired: (itemCount: number) => void;
  isFetchingNext?: boolean;
}

function Question({
  sessionId,
  item,
  session,
  receivedAt,
  onExpired,
  isFetchingNext = false,
}: QuestionProps) {
  const router = useRouter();
  const qc = useQueryClient();
  const [choice, setChoice] = useState<OptionKey | null>(null);
  const [advancing, setAdvancing] = useState(false);
  const [shownAt] = useState(() => Date.now());
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [networkError, setNetworkError] = useState(false);
  const submittingRef = useRef(false);

  const left = useCountdown(session.expiresAt, session.serverTime, receivedAt);
  const isUrgent = left !== null && left < 300; // Còn dưới 5 phút (DESIGN.md: đỏ tĩnh #DC2626, KHÔNG nhấp nháy)
  const isAdvancing = advancing || isFetchingNext;

  // Cảnh báo một lần khi thời gian còn lại lần đầu giảm xuống ≤ 60 giây.
  const warnedLowTimeRef = useRef(false);
  useEffect(() => {
    if (left !== null && left > 0 && left <= 60 && !warnedLowTimeRef.current) {
      warnedLowTimeRef.current = true;
      toast.warning(vi.exam.timeWarning, { id: "exam-time-warning" });
    }
  }, [left]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const expired = left === 0;
  const fired = useRef(false);
  useEffect(() => {
    if (expired && !fired.current) {
      fired.current = true;
      onExpired(session.itemCount);
    }
  }, [expired, onExpired, session.itemCount]);

  const submit = useMutation({
    mutationFn: (v: { itemId: string; response: OptionKey }) =>
      submitResponse(sessionId, {
        ...v,
        responseTimeMs: Date.now() - shownAt,
      }),
    onSuccess: async (res) => {
      setNetworkError(false);
      if (res.shouldStop) {
        if (res.sessionStatus === "ABANDONED") {
          toast.warning(ABANDONED_TIMEOUT_MESSAGE, { id: "exam-abandoned" });
          router.replace("/student/dashboard");
          return;
        }
        router.replace(`/student/results/${sessionId}`);
        return;
      }
      setAdvancing(true);
      setChoice(null);
      await qc.invalidateQueries({ queryKey: ["next-item", sessionId] });
      setAdvancing(false);
    },
    onSettled: () => {
      submittingRef.current = false;
    },
    onError: async (e) => {
      setAdvancing(false);
      if (e instanceof ApiError && e.code === "SESSION_ITEM_MISMATCH") {
        toast.warning(errorMessage(e));
        await qc.invalidateQueries({ queryKey: ["next-item", sessionId] });
      } else if (e instanceof ApiError && e.code === "SESSION_EXPIRED") {
        if (session.itemCount < MIN_COMPLETED_ITEMS) {
          toast.warning(ABANDONED_TIMEOUT_MESSAGE, { id: "exam-abandoned" });
          router.replace("/student/dashboard");
        } else {
          toast.info("Thời gian làm bài đã kết thúc.");
          router.replace(`/student/results/${sessionId}`);
        }
      } else {
        setNetworkError(true);
        notifyError(e); // lỗi mạng: giữ nguyên lựa chọn để thử nộp lại
      }
    },
  });

  const handleSelect = useCallback(
    (key: OptionKey) => {
      if (isAdvancing) return;
      setChoice(key);
      setNetworkError(false);
    },
    [isAdvancing],
  );

  const handleSubmit = useCallback(() => {
    if (
      !choice ||
      submit.isPending ||
      submittingRef.current ||
      isAdvancing ||
      !isOnline ||
      expired
    ) {
      return;
    }
    submittingRef.current = true;
    submit.mutate({ itemId: item.id, response: choice });
  }, [choice, submit, isAdvancing, isOnline, expired, item.id]);

  // Phím tắt bàn phím: A-D hoặc 1-4, Enter để nộp
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        isAdvancing ||
        e.repeat
      ) {
        return;
      }
      const k = e.key.toUpperCase();
      if (k === "A" || k === "1") handleSelect("A");
      else if (k === "B" || k === "2") handleSelect("B");
      else if (k === "C" || k === "3") handleSelect("C");
      else if (k === "D" || k === "4") handleSelect("D");
      else if (k === "ENTER") {
        e.preventDefault();
        handleSubmit();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleSelect, handleSubmit, isAdvancing]);

  const skillName = item.skill === "VOCABULARY" ? "Từ vựng" : "Ngữ pháp";

  return (
    <div className="mx-auto flex w-full max-w-[800px] flex-col gap-5 select-none">
      {/* Banner khi mất kết nối mạng */}
      {!isOnline && (
        <div
          data-testid="offline-banner"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-[13px] text-amber-900"
        >
          <div className="flex items-center gap-2">
            <MaterialIcon name="wifi_off" size={20} className="shrink-0 text-amber-600" />
            <span className="font-medium">
              Mất kết nối mạng. Đáp án của bạn được giữ tạm và sẽ gửi lại khi có mạng.
            </span>
          </div>
          <span className="hidden rounded bg-amber-100 px-2 py-0.5 font-mono text-xs text-amber-700 sm:inline-block">
            Tự động kết nối lại...
          </span>
        </div>
      )}

      {/* L-FOCUS Assessment Top Bar (tách riêng theo Stitch S04) */}
      <div className="flex w-full items-center justify-between rounded-xl border border-outline-variant/30 bg-surface-container-lowest px-5 py-4 shadow-sm sm:px-6">
        <div className="flex items-center gap-2.5" data-testid="question-index">
          <span className="flex h-2.5 w-2.5 animate-pulse rounded-full bg-primary-container" />
          <div className="flex items-baseline gap-1.5">
            <span className="font-headline-md text-headline-md text-on-surface">
              Câu {session.itemCount + 1}
            </span>
            <span className="font-body-sm text-body-sm text-on-surface-variant">
              (tối đa {session.maxItems})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span
            data-testid="question-skill"
            className="hidden items-center rounded-full bg-surface-container px-2.5 py-0.5 font-label-tag text-label-tag text-on-surface-variant sm:inline-flex"
          >
            {skillName}
          </span>

          {left !== null && (
            <div
              data-testid="timer"
              role="timer"
              aria-live={isUrgent ? "assertive" : "off"}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3.5 py-1.5 transition-colors",
                isUrgent
                  ? "border-[#DC2626]/40 bg-error-container/50 text-[#DC2626]"
                  : "border-outline-variant/40 bg-surface-container-low text-on-surface",
              )}
            >
              <MaterialIcon
                name="timer"
                size={20}
                className={isUrgent ? "text-[#DC2626]" : "text-primary"}
              />
              <span className="font-timer-display text-timer-display font-bold tracking-wider">
                {formatClock(left)}
              </span>
              {isUrgent && (
                <span
                  data-testid="timer-urgent-label"
                  className="font-label-primary text-label-tag font-bold whitespace-nowrap"
                >
                  {vi.exam.urgent}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Question Container (L-FOCUS) */}
      <section
        aria-label="Nội dung bài thi"
        data-testid="exam-card"
        className="relative flex w-full flex-col gap-6 rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-6 shadow-sm sm:p-8"
      >
        {/* Question Prompt */}
        <div className="py-2" data-testid="question-content">
          <h1 className="font-headline-md text-headline-md leading-relaxed font-medium text-on-surface">
            {renderQuestionContent(item.content)}
          </h1>
        </div>

        {/* 4 Multiple Choice Options (A, B, C, D) */}
        <div
          className="flex flex-col gap-3 pt-2"
          role="radiogroup"
          aria-label="Danh sách phương án trả lời"
        >
          {OPTION_KEYS.map((key) => {
            const isSelected = choice === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                data-testid={`option-${key}`}
                data-option={key}
                aria-checked={isSelected}
                disabled={isAdvancing}
                onClick={() => handleSelect(key)}
                className={cn(
                  "group flex min-h-[58px] w-full cursor-pointer items-center justify-between rounded-[10px] px-4 py-3 text-left transition-all duration-150 sm:px-5",
                  isSelected
                    ? "border-2 border-primary bg-primary-fixed/20 shadow-sm"
                    : "border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container-low",
                  isAdvancing && "cursor-not-allowed opacity-60",
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5 pr-2">
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-headline-md text-title-question font-semibold transition-colors",
                      isSelected
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container-high text-on-surface-variant",
                    )}
                  >
                    {key}
                  </span>
                  <span
                    className={cn(
                      "font-title-question text-title-question leading-relaxed text-on-surface",
                      isSelected ? "font-semibold" : "font-normal",
                    )}
                  >
                    {item.options[key]}
                  </span>
                </div>

                {isSelected && (
                  <MaterialIcon name="check_circle" size={24} className="shrink-0 text-primary" />
                )}
              </button>
            );
          })}
        </div>

        {/* Bottom Controls & Submit Action */}
        <div className="mt-2 flex flex-col items-center justify-between gap-4 border-t border-outline-variant/20 pt-5 sm:flex-row">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 font-body-sm text-body-sm text-on-surface-variant">
              <MaterialIcon name="keyboard" size={18} className="text-outline" />
              <span>
                Phím tắt nhanh: bấm{" "}
                <kbd className="rounded bg-surface-container px-1.5 py-0.5 font-mono text-[11px] font-semibold text-on-surface">
                  A
                </kbd>
                ,{" "}
                <kbd className="rounded bg-surface-container px-1.5 py-0.5 font-mono text-[11px] font-semibold text-on-surface">
                  B
                </kbd>
                ,{" "}
                <kbd className="rounded bg-surface-container px-1.5 py-0.5 font-mono text-[11px] font-semibold text-on-surface">
                  C
                </kbd>
                ,{" "}
                <kbd className="rounded bg-surface-container px-1.5 py-0.5 font-mono text-[11px] font-semibold text-on-surface">
                  D
                </kbd>{" "}
                hoặc{" "}
                <kbd className="rounded bg-surface-container px-1.5 py-0.5 font-mono text-[11px] font-semibold text-on-surface">
                  1-4
                </kbd>
              </span>
            </div>
            <span className="ml-6 text-[11px] text-outline">
              (Vui lòng chọn 1 đáp án trước khi bấm Nộp hoặc nhấn Enter)
            </span>
          </div>

          <div className="flex w-full flex-col items-end gap-1.5 sm:w-auto">
            <Button
              type="button"
              data-testid="submit-answer"
              disabled={!choice || submit.isPending || isAdvancing || !isOnline || expired}
              onClick={handleSubmit}
              className={cn(
                "flex h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl font-label-primary text-label-primary font-semibold shadow-sm transition-all duration-150 sm:w-[220px]",
                choice && isOnline && !expired && !isAdvancing
                  ? "cursor-pointer bg-primary-container text-on-primary hover:bg-primary"
                  : "cursor-not-allowed bg-slate-200 text-slate-400",
              )}
            >
              {isAdvancing ? (
                <>
                  <MaterialIcon name="progress_activity" size={20} className="animate-spin" />
                  <span>{vi.exam.advancing}</span>
                </>
              ) : submit.isPending ? (
                <>
                  <MaterialIcon name="progress_activity" size={20} className="animate-spin" />
                  <span>Đang ghi nhận...</span>
                </>
              ) : (
                <>
                  <span>Nộp đáp án</span>
                  <MaterialIcon name="arrow_forward" size={20} />
                </>
              )}
            </Button>

            {networkError && (
              <div
                id="submit-error-msg"
                className="flex items-center gap-1 text-[12px] font-medium text-error"
              >
                <MaterialIcon name="error" size={16} />
                <span>Không gửi được đáp án. Vui lòng thử lại.</span>
              </div>
            )}
          </div>
        </div>

        {/* Next-question loading overlay sau khi nộp đáp án */}
        {isAdvancing && !expired && (
          <div
            data-testid="advancing-overlay"
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-xl bg-surface/90 p-6 text-center shadow-lg backdrop-blur-sm"
          >
            <MaterialIcon
              name="progress_activity"
              size={32}
              className="mb-3 animate-spin text-primary"
            />
            <h3 className="text-headline-md font-semibold text-on-surface">{vi.exam.advancing}</h3>
          </div>
        )}

        {/* Timeout Overlay (Stitch S04) */}
        {expired && (
          <div
            data-testid="timeout-overlay"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-xl bg-surface/90 p-6 text-center shadow-lg backdrop-blur-sm"
          >
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-error/10 text-error">
              <MaterialIcon name="progress_activity" size={32} className="animate-spin" />
            </div>
            <h3 className="mb-1 text-headline-md font-semibold text-on-surface">
              Đã hết thời gian làm bài
            </h3>
            <p className="max-w-md text-body-default text-on-surface-variant">
              Hệ thống đang ghi nhận kết quả của bạn và chuẩn bị chuyển sang màn hình tiếp theo...
            </p>
          </div>
        )}
      </section>

      {/* Micro Visual Guarantee of Adaptive Item Delivery */}
      <div className="flex w-full items-center justify-center gap-2 font-body-sm text-[12px] text-on-surface-variant/70">
        <MaterialIcon name="verified_user" size={15} />
        <span>Thuật toán Rasch CAT • Bài thi được lưu và bảo mật tự động</span>
      </div>
    </div>
  );
}

export function ExamRunner({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const next = useQuery({
    queryKey: ["next-item", sessionId],
    queryFn: ({ signal }) => getNextItem(sessionId, signal),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
  const { refetch } = next;

  const onExpired = useCallback(
    (itemCount: number) => {
      if (itemCount < MIN_COMPLETED_ITEMS) {
        toast.warning(ABANDONED_TIMEOUT_MESSAGE, { id: "exam-abandoned" });
        router.replace("/student/dashboard");
      } else {
        toast.info("Đã hết thời gian làm bài.");
        router.replace(`/student/results/${sessionId}`);
      }
    },
    [sessionId, router],
  );

  const finished = next.data?.kind === "finished" ? next.data : null;
  const finishedHandledRef = useRef<string | null>(null);
  useEffect(() => {
    if (!finished) {
      finishedHandledRef.current = null;
      return;
    }
    const key = `${finished.sessionId}:${finished.sessionStatus ?? ""}`;
    if (finishedHandledRef.current === key) return;
    finishedHandledRef.current = key;
    if (finished.sessionStatus === "ABANDONED") {
      toast.warning(ABANDONED_TIMEOUT_MESSAGE, { id: "exam-abandoned" });
      router.replace("/student/dashboard");
    } else {
      router.replace(`/student/results/${finished.sessionId}`);
    }
  }, [finished, router]);

  const goHome =
    next.isError &&
    next.error instanceof ApiError &&
    (next.error.code === "NOT_FOUND" || next.error.code === "FORBIDDEN");
  useEffect(() => {
    if (goHome) router.replace("/student/dashboard");
  }, [goHome, router]);

  if (next.isPending) return <LoadingBlock rows={4} />;
  if (next.isError) {
    const e = next.error;
    if (e instanceof ApiError && e.code === "NO_ITEMS_AVAILABLE") {
      return (
        <Alert data-testid="no-items">
          <AlertTitle>{vi.errors.NO_ITEMS_AVAILABLE}</AlertTitle>
        </Alert>
      );
    }
    if (goHome) return null;
    return <ErrorBlock error={e} onRetry={() => refetch()} />;
  }

  const current = next.data;
  if (current.kind === "finished") {
    const isAbandoned = current.sessionStatus === "ABANDONED";
    return (
      <div className="space-y-3 py-12 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-fixed text-primary">
          <MaterialIcon name={isAbandoned ? "schedule" : "check_circle"} size={24} />
        </div>
        <p className="text-base font-semibold text-on-surface">
          {isAbandoned
            ? "Bài thi đã kết thúc do hết giờ khi chưa đủ 8 câu. Đang chuyển về trang chủ..."
            : "Đang tổng hợp kết quả bài thi..."}
        </p>
      </div>
    );
  }

  return (
    <Question
      key={current.item.id}
      sessionId={sessionId}
      item={current.item}
      session={current.session}
      receivedAt={next.dataUpdatedAt}
      onExpired={onExpired}
      isFetchingNext={next.isFetching}
    />
  );
}
