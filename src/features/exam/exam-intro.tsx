"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MaterialIcon } from "@/components/ui/material-icon";
import { ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { getExamRoundDetail, startSession } from "@/lib/api/endpoints";
import { ApiError } from "@/lib/api/errors";
import { errorMessage } from "@/lib/api/error-message";

function formatClosingSummary(closesAt: string): { timeLabel: string; remainingText: string } {
  const closeDate = new Date(closesAt);
  if (isNaN(closeDate.getTime())) {
    return { timeLabel: "—", remainingText: "" };
  }
  const now = new Date();
  const isSameDay =
    closeDate.getDate() === now.getDate() &&
    closeDate.getMonth() === now.getMonth() &&
    closeDate.getFullYear() === now.getFullYear();

  const hhmm = closeDate.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  const datePart = isSameDay
    ? "hôm nay"
    : closeDate.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });

  const diffMin = Math.floor((closeDate.getTime() - now.getTime()) / 60000);
  let remainingText = "";
  if (diffMin > 0 && diffMin < 60) {
    remainingText = ` (còn ${diffMin} phút)`;
  } else if (diffMin >= 60 && diffMin < 24 * 60) {
    const h = Math.floor(diffMin / 60);
    const m = diffMin % 60;
    remainingText = m > 0 ? ` (còn ${h} giờ ${m} phút)` : ` (còn ${h} giờ)`;
  } else if (diffMin >= 24 * 60) {
    const d = Math.ceil(diffMin / (24 * 60));
    remainingText = ` (còn ${d} ngày)`;
  }

  return { timeLabel: `${hhmm} ${datePart}`, remainingText };
}

export function ExamIntro({ roundId }: { roundId: string }) {
  const router = useRouter();
  const [inProgressSessionId, setInProgressSessionId] = useState<string | null>(null);

  const roundQuery = useQuery({
    queryKey: ["exam-round", roundId],
    queryFn: ({ signal }) => getExamRoundDetail(roundId, signal),
  });

  const start = useMutation({
    mutationFn: () => startSession(roundId),
    onSuccess: () => {
      router.push(`/student/exams/${roundId}/take`);
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === "SESSION_IN_PROGRESS") {
        const id = (e.details as { sessionId?: string } | undefined)?.sessionId;
        if (id) {
          setInProgressSessionId(id);
          toast.info("Bạn đang có một bài thi dở dang trong hệ thống.");
          return;
        }
      }
      toast.error(errorMessage(e));
    },
  });

  if (roundQuery.isPending) return <LoadingBlock />;
  if (roundQuery.isError) {
    return <ErrorBlock error={roundQuery.error} onRetry={() => roundQuery.refetch()} />;
  }

  const round = roundQuery.data;
  const hasInProgressSession =
    Boolean(inProgressSessionId) || round.sessionStatus === "IN_PROGRESS";
  const isCompleted = round.sessionStatus === "COMPLETED";
  const isOpen = round.effectiveStatus === "OPEN";
  const startDisabled = start.isPending || !isOpen || hasInProgressSession || isCompleted;
  const startBlockedReason = start.isPending
    ? null
    : hasInProgressSession
      ? "Bạn đang có một bài thi dở dang. Hãy tiếp tục bài thi đó trước khi bắt đầu lượt mới."
      : isCompleted
        ? "Bạn đã hoàn thành bài thi của kỳ này nên không thể bắt đầu lại."
        : !isOpen
          ? round.effectiveStatus === "SCHEDULED"
            ? "Kỳ thi chưa mở nên chưa thể bắt đầu làm bài."
            : "Kỳ thi đã đóng nên không thể bắt đầu làm bài."
          : null;
  const closing = formatClosingSummary(round.closesAt);

  return (
    <div className="flex w-full justify-center px-gutter-mobile py-space-xl md:px-gutter md:py-space-2xl">
      <div className="flex w-full max-w-[600px] flex-col gap-space-lg">
        {/* Cảnh báo nếu đang có phiên dở dang */}
        {hasInProgressSession && (
          <div className="rounded-xl border border-primary/25 bg-primary-fixed/40 p-space-md shadow-sm">
            <div className="flex items-start gap-3">
              <MaterialIcon
                name="pending_actions"
                size={24}
                className="mt-0.5 shrink-0 text-primary"
              />
              <div className="flex-1 space-y-2">
                <h3 className="font-title-question text-base font-bold text-on-surface">
                  Bạn đang có một bài thi dở dang
                </h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Hệ thống phát hiện phiên thi trước của bạn chưa được nộp. Bạn có thể tiếp tục làm
                  bài ngay để không bị mất thời gian.
                </p>
                <div className="pt-1">
                  <Button
                    asChild
                    className="h-11 rounded-lg bg-primary-container px-5 font-label-primary text-label-primary font-semibold text-on-primary shadow-sm hover:bg-primary"
                  >
                    <Link href={`/student/exams/${roundId}/take`}>
                      <MaterialIcon name="play_arrow" size={18} className="mr-1.5" />
                      Tiếp tục bài thi
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Thẻ chính Giới thiệu bài thi S03 (Stitch max-w-[600px]) */}
        <div className="flex flex-col gap-space-lg rounded-xl bg-surface-container-lowest p-6 shadow-[0_1px_3px_0_rgba(15,23,42,0.05),0_1px_2px_-1px_rgba(15,23,42,0.03)] md:p-8">
          {/* Header band */}
          <div className="-mx-6 -mt-6 flex items-center justify-between rounded-t-xl bg-surface-container-low/40 p-6 pb-space-md md:-mx-8 md:-mt-8 md:p-8">
            <div className="flex items-center gap-space-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-container text-on-primary shadow-sm">
                <MaterialIcon name="school" size={24} />
              </div>
              <div className="flex flex-col">
                <span className="font-label-tag text-label-tag tracking-wider text-primary-container uppercase">
                  Khảo thí thích ứng
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Computerized Adaptive Testing
                </span>
              </div>
            </div>
          </div>

          {/* Title */}
          <div className="flex flex-col gap-space-xs">
            <h1 className="font-headline-lg text-headline-lg font-bold tracking-tight text-on-surface">
              Trước khi bắt đầu
            </h1>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              Vui lòng đọc kỹ hướng dẫn kiểm tra thích ứng để đảm bảo tính chuẩn xác cho kết quả xếp
              lớp.
            </p>
          </div>

          {/* Round summary box */}
          <div
            className="flex flex-col gap-space-xs rounded-xl bg-surface-container-low p-space-md"
            data-testid="intro-round"
          >
            <div className="flex flex-wrap items-center justify-between gap-space-xs">
              <h2 className="min-w-[200px] flex-1 font-title-question text-title-question font-bold text-on-surface">
                {round.title}
              </h2>
              <span
                className={
                  isOpen
                    ? "inline-flex h-6 items-center rounded-full bg-secondary-container px-2.5 font-label-tag text-label-tag font-semibold text-on-secondary-container"
                    : "inline-flex h-6 items-center rounded-full bg-surface-container px-2.5 font-label-tag text-label-tag font-semibold text-on-surface-variant"
                }
              >
                {isOpen ? "Đang mở" : round.effectiveStatus === "SCHEDULED" ? "Chưa mở" : "Đã đóng"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-space-xs font-body-sm text-body-sm text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <MaterialIcon name="schedule" size={18} className="text-primary-container" />
                <span>
                  Kỳ đóng lúc{" "}
                  <strong className="font-semibold text-on-surface">{closing.timeLabel}</strong>
                  {closing.remainingText}
                </span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 font-body-sm text-body-sm text-on-surface-variant">
              <span className="inline-flex items-center gap-1 font-medium text-on-surface">
                <MaterialIcon name="timer" size={16} className="text-primary" />
                Thời lượng: {round.durationMinutes} phút
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 font-medium text-on-surface">
                <MaterialIcon name="help_outline" size={16} className="text-primary" />
                Tối đa 25 câu hỏi (Dừng khi SE &lt; 0.45)
              </span>
            </div>
          </div>

          {/* 6 Quy tắc làm bài (1 cột dọc chuẩn Stitch, cỡ chữ 15px dễ đọc) */}
          <div className="flex flex-col gap-space-md">
            <div className="flex items-center gap-space-xs">
              <MaterialIcon name="psychology" size={20} className="text-primary" />
              <h3 className="font-label-primary text-label-primary font-bold text-on-surface">
                Quy tắc làm bài theo mô hình Rasch (CAT)
              </h3>
            </div>

            <div className="flex flex-col gap-3" data-testid="intro-rules">
              <div className="flex items-start gap-3 rounded-lg bg-surface-bright p-3 transition-colors hover:bg-surface-container">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-fixed font-label-tag text-label-tag font-bold text-primary-container">
                  1
                </div>
                <div className="space-y-0.5">
                  <p className="font-label-tag text-label-tag font-semibold text-primary">
                    1. Tính giờ làm bài
                  </p>
                  <p className="font-body-default text-body-default leading-snug text-on-surface">
                    Bài thi gồm{" "}
                    <strong className="font-semibold text-primary">tối đa 25 câu hỏi</strong> trong{" "}
                    <strong className="font-semibold">{round.durationMinutes} phút</strong>. Đồng hồ
                    chỉ bắt đầu đếm ngược khi bạn bấm bắt đầu bên dưới.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg bg-surface-bright p-3 transition-colors hover:bg-surface-container">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-fixed font-label-tag text-label-tag font-bold text-primary-container">
                  2
                </div>
                <div className="space-y-0.5">
                  <p className="font-label-tag text-label-tag font-semibold text-primary">
                    2. Giờ đóng kỳ thi
                  </p>
                  <p className="font-body-default text-body-default leading-snug text-on-surface">
                    Thời gian làm bài không vượt quá giờ đóng kỳ thi ({closing.timeLabel}), nên nếu
                    vào muộn bạn chỉ còn phần thời gian còn lại.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg bg-surface-bright p-3 transition-colors hover:bg-surface-container">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-fixed font-label-tag text-label-tag font-bold text-primary-container">
                  3
                </div>
                <div className="space-y-0.5">
                  <p className="font-label-tag text-label-tag font-semibold text-primary">
                    3. Đề thi thích ứng
                  </p>
                  <p className="font-body-default text-body-default leading-snug text-on-surface">
                    Mỗi thí sinh có một đề thi riêng: câu hỏi tự động thay đổi độ khó tương thích
                    với năng lực thực tế của bạn.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg bg-surface-bright p-3 transition-colors hover:bg-surface-container">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-fixed font-label-tag text-label-tag font-bold text-primary-container">
                  4
                </div>
                <div className="space-y-0.5">
                  <p className="font-label-tag text-label-tag font-semibold text-primary">
                    4. Không thể quay lại
                  </p>
                  <p className="font-body-default text-body-default leading-snug text-on-surface">
                    Thí sinh{" "}
                    <strong className="font-semibold text-error">không thể quay lại</strong> câu hỏi
                    trước sau khi đã bấm nộp.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg bg-surface-bright p-3 transition-colors hover:bg-surface-container">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-fixed font-label-tag text-label-tag font-bold text-primary-container">
                  5
                </div>
                <div className="space-y-0.5">
                  <p className="font-label-tag text-label-tag font-semibold text-primary">
                    5. Bảo mật kết quả
                  </p>
                  <p className="font-body-default text-body-default leading-snug text-on-surface">
                    Hệ thống không hiển thị kết quả đúng/sai hay điểm số ước lượng trong suốt quá
                    trình làm bài.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg bg-surface-bright p-3 transition-colors hover:bg-surface-container">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-fixed font-label-tag text-label-tag font-bold text-primary-container">
                  6
                </div>
                <div className="space-y-0.5">
                  <p className="font-label-tag text-label-tag font-semibold text-primary">
                    6. Kết thúc sớm
                  </p>
                  <p className="font-body-default text-body-default leading-snug text-on-surface">
                    Bài thi có thể dừng sớm (từ câu 8) khi đạt độ tin cậy chuẩn (SE &lt; 0.45). Kết
                    quả chi tiết và giải thích sẽ hiển thị ngay sau khi hoàn tất.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Cảnh báo đường truyền */}
          <div className="flex items-center gap-space-sm rounded-xl bg-surface-variant/40 p-space-sm font-body-sm text-body-sm text-on-surface-variant md:p-space-md">
            <MaterialIcon name="wifi" size={20} className="shrink-0 text-primary-container" />
            <span>
              Lưu ý: Đảm bảo kết nối mạng internet ổn định trong suốt quá trình làm bài để tránh
              gián đoạn dữ liệu thích ứng.
            </span>
          </div>

          {/* Dòng nhắc đồng hồ */}
          <p className="-mb-1 text-center font-body-sm text-body-sm text-on-surface-variant italic">
            <MaterialIcon
              name="timer"
              size={16}
              className="mr-1 inline-block align-middle text-primary"
            />
            Đồng hồ chỉ bắt đầu chạy khi bạn bấm &apos;Tôi đã hiểu, bắt đầu làm bài&apos;.
          </p>

          {startBlockedReason && (
            <p
              data-testid="start-blocked-reason"
              className="flex items-start gap-2 rounded-lg bg-surface-container-low p-3 font-body-sm text-body-sm text-on-surface-variant"
            >
              <MaterialIcon name="info" size={18} className="mt-0.5 shrink-0 text-primary" />
              <span>{startBlockedReason}</span>
            </p>
          )}

          {/* Nút hành động */}
          <div className="flex flex-col items-center justify-between gap-space-sm pt-space-xs sm:flex-row-reverse">
            <Button
              onClick={() => start.mutate()}
              disabled={startDisabled}
              data-testid="confirm-start"
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-space-xs rounded-xl bg-primary-container px-space-xl font-label-primary text-label-primary font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary sm:w-auto"
            >
              {start.isPending ? (
                <span>Đang chuẩn bị đề thi...</span>
              ) : (
                <>
                  <span>Tôi đã hiểu, bắt đầu làm bài</span>
                  <MaterialIcon name="arrow_forward" size={18} />
                </>
              )}
            </Button>

            <Button
              asChild
              variant="ghost"
              data-testid="intro-back"
              className="flex h-12 w-full items-center justify-center gap-space-xs rounded-xl px-space-lg font-label-primary text-label-primary font-medium text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface sm:w-auto"
            >
              <Link href="/student/dashboard">
                <MaterialIcon name="arrow_back" size={18} />
                <span>Quay lại</span>
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
