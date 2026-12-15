"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { MaterialIcon } from "@/components/ui/material-icon";
import { ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { getActiveSession, getHistory, getStudentExamRounds } from "@/lib/api/endpoints";
import { CEFR_SUB_LABELS } from "@/lib/cefr";
import { CEFR_COLORS } from "@/lib/ui/badge-colors";
import { cn } from "@/lib/utils";
import { vi } from "@/messages/vi";

export function StudentHome({
  userFullName,
  studentCode,
}: {
  userFullName?: string;
  studentCode?: string | null;
}) {
  const activeQuery = useQuery({
    queryKey: ["active-session"],
    queryFn: ({ signal }) => getActiveSession(signal),
  });

  const roundsQuery = useQuery({
    queryKey: ["student-exam-rounds"],
    queryFn: ({ signal }) => getStudentExamRounds(signal),
  });

  const historyQuery = useQuery({
    queryKey: ["history", studentCode || "me"],
    queryFn: ({ signal }) => getHistory(studentCode || "me", signal),
    retry: false,
  });

  if (activeQuery.isPending || roundsQuery.isPending) {
    return <LoadingBlock />;
  }

  if (activeQuery.isError && roundsQuery.isError) {
    return (
      <ErrorBlock
        error={activeQuery.error}
        onRetry={() => {
          activeQuery.refetch();
          roundsQuery.refetch();
        }}
      />
    );
  }

  const session = activeQuery.data?.session;
  const isSessionExpired = Boolean(
    session &&
    Number.isFinite(Date.parse(session.expiresAt)) &&
    Number.isFinite(Date.parse(session.serverTime)) &&
    Date.parse(session.serverTime) >= Date.parse(session.expiresAt),
  );
  const closed = activeQuery.data?.closedPrevious;
  const rounds = roundsQuery.data ?? [];
  const activeRound = session?.examRoundId
    ? rounds.find((r) => r.id === session.examRoundId)
    : rounds.find((r) => r.sessionStatus === "IN_PROGRESS");

  const latestCompleted = (historyQuery.data ?? []).find(
    (h) => (h.status === "COMPLETED" || (!h.status && Boolean(h.completedAt))) && h.cefrLevel,
  );
  const latestSwatch = latestCompleted?.cefrLevel ? CEFR_COLORS[latestCompleted.cefrLevel] : null;

  return (
    <div className="mx-auto w-full max-w-[720px] space-y-8 px-margin-mobile py-8 sm:px-margin sm:py-10">
      {/* 1. Header Greeting theo Stitch S02 */}
      <header className="space-y-1">
        <h1 className="font-headline-lg text-headline-lg font-bold tracking-tight text-on-surface">
          {userFullName ? `Xin chào, ${userFullName}` : "Cổng thông tin sinh viên"}
        </h1>
        <p className="font-body-reading text-body-reading text-on-surface-variant">
          Chọn kỳ thi đang mở để làm bài kiểm tra xếp lớp tiếng Anh thích ứng (CAT).
        </p>
      </header>

      {/* Thông báo nếu phiên thi trước vừa bị đóng do quá hạn */}
      {closed && (
        <Alert
          data-testid="closed-previous"
          className="rounded-xl border-amber-500/30 bg-amber-500/10 text-amber-900"
        >
          <MaterialIcon name="warning" size={20} className="text-amber-600" />
          <AlertDescription className="ml-2 flex flex-wrap items-center justify-between gap-2">
            <span>
              {closed.status === "ABANDONED" ? vi.home.closedAbandoned : vi.home.closedCompleted}
            </span>
            {closed.status === "COMPLETED" && (
              <Button asChild variant="link" size="sm" className="font-semibold underline">
                <Link href={`/student/results/${closed.sessionId}`}>{vi.exam.viewResult}</Link>
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* 2. Resume Banner: Màn hình S02 - Banner làm tiếp bài thi dở dang */}
      {session && !isSessionExpired && (
        <section
          data-testid="resume-banner"
          className="rounded-xl border-[1.5px] border-[#F59E0B] bg-[#FFFBEB] p-5 shadow-[0_1px_3px_0_rgba(15,23,42,0.05)] transition-all hover:shadow-md sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-[#F59E0B]" />
                <span className="font-label-tag text-label-tag tracking-wide text-[#B45309] uppercase">
                  Đang diễn ra
                </span>
              </div>
              <h2 className="font-headline-md text-title-question font-bold text-[#78350F]">
                {activeRound
                  ? `Bạn đang có bài thi dở dang tại kỳ ${activeRound.title}`
                  : "Bạn đang có một bài thi chưa hoàn thành!"}
              </h2>
              <div className="flex flex-wrap items-center gap-2 font-body-sm text-body-sm text-[#92400E]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <MaterialIcon name="timelapse" size={18} />
                  Đã hoàn thành {session.itemCount} / {session.maxItems} câu
                </span>
                <span>·</span>
                <span>
                  Hết hạn lúc{" "}
                  {new Date(session.expiresAt).toLocaleTimeString("vi-VN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            </div>
            <div className="shrink-0 pt-1 sm:pt-0">
              <Button
                asChild
                data-testid="resume-banner-button"
                className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-primary-container px-6 font-label-primary text-label-primary font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary sm:w-auto"
              >
                <Link href={`/student/exams/${session.examRoundId ?? session.sessionId}/take`}>
                  <span>Tiếp tục bài thi</span>
                  <MaterialIcon name="arrow_forward" size={20} className="ml-2" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* 3. My Exam Rounds Section: Danh sách kỳ thi của tôi */}
      <section data-testid="my-rounds" className="space-y-4">
        <div className="flex items-center justify-between pb-1">
          <h2 className="font-headline-md text-headline-md font-bold text-on-surface">
            Kỳ thi của tôi
          </h2>
          <span className="font-label-tag text-label-tag font-medium text-on-surface-variant">
            {rounds.length} đợt khảo thí
          </span>
        </div>

        {roundsQuery.isError ? (
          <ErrorBlock error={roundsQuery.error} onRetry={() => roundsQuery.refetch()} />
        ) : rounds.length === 0 ? (
          <div className="rounded-xl border border-dashed border-outline-variant/60 bg-surface-container-lowest p-8 text-center text-on-surface-variant">
            <MaterialIcon name="layers" size={32} className="mx-auto mb-2 text-outline" />
            <p className="font-body-default text-body-default font-medium text-on-surface">
              Bạn chưa được phân công vào đợt thi nào.
            </p>
            <p className="mt-1 font-body-sm text-body-sm text-outline">
              Vui lòng liên hệ quản trị viên hoặc phòng đào tạo nếu bạn cần tham gia khảo sát.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {rounds.map((round, idx) => {
              const isOpen = round.effectiveStatus === "OPEN";
              const isScheduled = round.effectiveStatus === "SCHEDULED";
              const isCompleted = round.sessionStatus === "COMPLETED";
              const isInProgress = round.sessionStatus === "IN_PROGRESS";
              const isExpiredSessionRound =
                isInProgress &&
                isSessionExpired &&
                (session?.examRoundId
                  ? round.id === session.examRoundId
                  : Boolean(round.sessionId && round.sessionId === session?.sessionId));

              return (
                <article
                  key={round.id}
                  data-testid={`round-card-${idx + 1}`}
                  className={cn(
                    "rounded-xl border bg-surface-container-lowest p-5 transition-all sm:p-6",
                    isOpen && !isCompleted
                      ? "border-outline-variant/30 shadow-[0_1px_3px_0_rgba(15,23,42,0.05)] hover:shadow-[0_4px_6px_-1px_rgba(37,99,235,0.08)]"
                      : "border-outline-variant/20 shadow-[0_1px_2px_0_rgba(15,23,42,0.03)]",
                    isScheduled && "opacity-85",
                  )}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        {isCompleted ? (
                          <span className="inline-flex h-6 items-center rounded-full bg-primary-fixed px-2.5 font-label-tag text-label-tag font-semibold text-primary-container">
                            Đã thi{" "}
                            {round.scoreCefr
                              ? `• CEFR ${(vi.cefrLevel as Record<string, string>)[round.scoreCefr] ?? round.scoreCefr}`
                              : ""}
                          </span>
                        ) : isExpiredSessionRound ? (
                          <span className="inline-flex h-6 items-center rounded-full bg-amber-100 px-2.5 font-label-tag text-label-tag font-semibold text-amber-800">
                            Hết giờ • Đang cập nhật
                          </span>
                        ) : isInProgress ? (
                          <span className="inline-flex h-6 items-center rounded-full bg-amber-100 px-2.5 font-label-tag text-label-tag font-semibold text-amber-800">
                            Đang làm dở
                          </span>
                        ) : isOpen ? (
                          <span
                            data-testid="round-status-badge"
                            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-3 font-label-primary text-label-tag font-bold text-emerald-800"
                          >
                            <span className="h-2 w-2 rounded-full bg-emerald-600" />
                            {vi.exam.roundStatus.open}
                          </span>
                        ) : isScheduled ? (
                          <span
                            data-testid="round-status-badge"
                            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-3 font-label-primary text-label-tag font-bold text-amber-800"
                          >
                            <span className="h-2 w-2 rounded-full bg-amber-500" />
                            {vi.exam.roundStatus.upcoming}
                          </span>
                        ) : (
                          <span
                            data-testid="round-status-badge"
                            className="inline-flex h-7 items-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 px-3 font-label-primary text-label-tag font-bold text-slate-700"
                          >
                            <span className="h-2 w-2 rounded-full bg-slate-500" />
                            {vi.exam.roundStatus.closed}
                          </span>
                        )}
                        <span className="font-label-tag text-label-tag text-on-surface-variant">
                          CAT · Rasch Model
                        </span>
                      </div>

                      <h3 className="font-headline-md text-title-question font-bold tracking-tight text-on-surface">
                        {round.title}
                      </h3>

                      <p className="flex items-center gap-1.5 font-body-sm text-body-sm text-on-surface-variant">
                        <MaterialIcon
                          name={isCompleted ? "check_circle" : isScheduled ? "event" : "schedule"}
                          size={16}
                          className="shrink-0 text-outline"
                        />
                        <span>
                          {new Date(round.opensAt).toLocaleTimeString("vi-VN", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          –{" "}
                          {new Date(round.closesAt).toLocaleTimeString("vi-VN", {
                            hour: "2-digit",
                            minute: "2-digit",
                            day: "2-digit",
                            month: "2-digit",
                          })}{" "}
                          · {round.durationMinutes} phút · tối đa 25 câu
                        </span>
                      </p>
                    </div>

                    <div className="shrink-0 pt-2 sm:pt-0">
                      {isCompleted && round.sessionId ? (
                        <Button
                          asChild
                          variant="outline"
                          data-testid="view-result"
                          className="inline-flex h-12 w-full items-center justify-center rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-5 font-label-primary text-label-primary text-on-surface transition-colors hover:bg-surface-container-low sm:w-auto"
                        >
                          <Link href={`/student/results/${round.sessionId}`}>
                            <span>Chi tiết</span>
                          </Link>
                        </Button>
                      ) : isExpiredSessionRound ? (
                        <Button
                          disabled
                          variant="ghost"
                          data-testid="session-expired-pending"
                          className="inline-flex h-12 w-full cursor-not-allowed items-center justify-center rounded-lg bg-surface-container-high px-6 font-label-primary text-label-primary font-medium text-on-surface-variant/60 sm:w-auto"
                        >
                          Hết giờ · Đang cập nhật kết quả
                        </Button>
                      ) : isInProgress ? (
                        <Button
                          asChild
                          data-testid="resume-exam"
                          className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-primary-container px-6 font-label-primary text-label-primary font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary sm:w-auto"
                        >
                          <Link href={`/student/exams/${round.id}/take`}>
                            <span>Tiếp tục làm bài</span>
                            <MaterialIcon name="play_arrow" size={20} className="ml-1.5" />
                          </Link>
                        </Button>
                      ) : isOpen ? (
                        <Button
                          asChild
                          data-testid="start-exam"
                          className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-primary-container px-6 font-label-primary text-label-primary font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary sm:w-auto"
                        >
                          <Link href={`/student/exams/${round.id}`}>
                            <span>Bắt đầu bài thi</span>
                            <MaterialIcon name="arrow_forward" size={20} className="ml-2" />
                          </Link>
                        </Button>
                      ) : (
                        <Button
                          disabled
                          variant="ghost"
                          className="inline-flex h-12 w-full cursor-not-allowed items-center justify-center rounded-lg bg-surface-container-high px-6 font-label-primary text-label-primary font-medium text-on-surface-variant/60 sm:w-auto"
                        >
                          {isScheduled ? "Chưa đến giờ" : "Đã kết thúc"}
                        </Button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Latest Result Section (Stitch S02) */}
      {latestCompleted && latestCompleted.cefrLevel && latestSwatch && (
        <section className="space-y-3" data-testid="latest-result">
          <div className="flex items-center justify-between pb-1">
            <h2 className="font-headline-md text-headline-md font-bold text-on-surface">
              Kết quả gần nhất
            </h2>
            <Link
              href="/student/history"
              className="inline-flex items-center font-label-primary text-body-sm font-semibold text-primary-container transition-colors hover:text-primary"
            >
              <span>Lịch sử bài thi</span>
              <MaterialIcon name="arrow_forward" size={16} className="ml-1" />
            </Link>
          </div>

          <div className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-6 shadow-[0_1px_3px_0_rgba(15,23,42,0.05)]">
            <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-5">
                <div
                  className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl shadow-sm"
                  style={{ backgroundColor: latestSwatch.bg, color: latestSwatch.fg }}
                >
                  <span className="font-headline-xl text-headline-lg leading-none font-bold">
                    {vi.cefrLevel[latestCompleted.cefrLevel]}
                  </span>
                  <span className="mt-0.5 font-label-tag text-[10px] font-bold tracking-wider uppercase">
                    CEFR
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-label-tag text-label-tag font-semibold text-teal">
                      {CEFR_SUB_LABELS[latestCompleted.cefrLevel] ?? latestCompleted.cefrLevel}
                    </span>
                    {latestCompleted.theta !== null && latestCompleted.theta !== undefined && (
                      <>
                        <span className="text-[12px] text-outline-variant">•</span>
                        <span className="font-label-tag text-label-tag text-on-surface-variant">
                          Theta ước lượng:{" "}
                          {latestCompleted.theta >= 0
                            ? `+${latestCompleted.theta.toFixed(2)}`
                            : latestCompleted.theta.toFixed(2)}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="font-headline-md text-body-reading font-semibold text-on-surface">
                    {latestCompleted.examRoundTitle ?? "Kỳ thi xếp lớp tiếng Anh"}
                  </p>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    {latestCompleted.completedAt
                      ? `Ngày ${new Date(latestCompleted.completedAt).toLocaleDateString("vi-VN")} · `
                      : ""}
                    {latestCompleted.itemsAdministered} câu
                  </p>
                </div>
              </div>

              <div className="flex w-full items-center justify-end border-t border-outline-variant/20 pt-4 sm:w-auto sm:border-t-0 sm:pt-0">
                <Link
                  href={`/student/results/${latestCompleted.sessionId}`}
                  className="group inline-flex items-center font-label-primary text-label-primary font-semibold text-primary-container transition-colors hover:text-primary"
                >
                  <span>Xem kết quả</span>
                  <MaterialIcon
                    name="arrow_forward"
                    size={18}
                    className="ml-1 transition-transform group-hover:translate-x-1"
                  />
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 5. Footer Academic Context Note */}
      <footer className="flex flex-col items-center justify-between gap-2 border-t border-outline-variant/20 pt-4 font-body-sm text-body-sm text-on-surface-variant sm:flex-row">
        <div className="flex items-center gap-2">
          <MaterialIcon name="verified" size={16} className="text-outline" />
          <span>Hệ thống khảo thí CAT thích ứng dựa trên mô hình đo lường Rasch</span>
        </div>
        <span className="text-[12px]">Chuẩn CEFR 2026</span>
      </footer>
    </div>
  );
}
