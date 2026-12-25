"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MaterialIcon } from "@/components/ui/material-icon";
import { ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { ApiError } from "@/lib/api/errors";
import { downloadStudentProfilePdf, getStudentProfile } from "@/lib/api/endpoints";
import { saveBlob } from "@/lib/download";
import { CEFR_COLORS } from "@/lib/ui/badge-colors";
import { ResultCard } from "@/features/result/result-card";
import { AcademicAdviceDialog } from "@/features/reports/academic-advice-dialog";
import { vi } from "@/messages/vi";

interface StudentProfileViewProps {
  studentId: string;
  basePath?: string;
}

export function StudentProfileView({
  studentId,
  basePath = "/teacher/students",
}: StudentProfileViewProps) {
  const [adviceOpen, setAdviceOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const q = useQuery({
    queryKey: ["profile", studentId],
    queryFn: ({ signal }) => getStudentProfile(studentId, signal),
    retry: false,
  });

  const notFound =
    q.error instanceof ApiError && (q.error.status === 404 || q.error.status === 403);

  if (q.isLoading) {
    return (
      <div className="mx-auto max-w-[1120px] space-y-6 py-4">
        <div className="flex items-center gap-2">
          <Link
            href={basePath}
            className="inline-flex items-center gap-1.5 font-label-primary text-label-primary font-semibold text-primary hover:underline"
          >
            <MaterialIcon name="arrow_back" size={20} />
            <span>{vi.students.backToLookup}</span>
          </Link>
        </div>
        <LoadingBlock rows={6} />
      </div>
    );
  }

  if (q.isError) {
    return (
      <div className="mx-auto max-w-[1120px] space-y-6 py-4">
        <div className="flex items-center gap-2">
          <Link
            href={basePath}
            className="inline-flex items-center gap-1.5 font-label-primary text-label-primary font-semibold text-primary hover:underline"
          >
            <MaterialIcon name="arrow_back" size={20} />
            <span>{vi.students.backToLookup}</span>
          </Link>
        </div>
        {notFound ? (
          <Alert variant="destructive" className="rounded-xl border shadow-sm">
            <MaterialIcon name="warning" size={18} />
            <AlertDescription className="text-body-default font-medium">
              {vi.students.notFoundStudent} ({studentId})
            </AlertDescription>
          </Alert>
        ) : (
          <ErrorBlock error={q.error} onRetry={() => q.refetch()} />
        )}
      </div>
    );
  }

  const { student, latest, history } = q.data!;
  const initials =
    student.fullName
      .split(" ")
      .filter(Boolean)
      .slice(-2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "SV";

  // Chỉ hiển thị dữ liệu có thật từ hồ sơ mới nhất, thiếu thì ghi "Chưa có".
  const latestCefr = latest?.cefrLevel ?? null;
  const latestTheta = latest?.ability?.theta ?? null;
  const latestCefrLabel = latestCefr ? vi.cefrLevel[latestCefr] : "Chưa có";
  const latestThetaLabel =
    latestTheta == null ? "Chưa có" : `${latestTheta >= 0 ? "+" : ""}${latestTheta.toFixed(2)}`;
  const hasEmail = Boolean(student.email);

  const handleExportPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const targetCode = student.studentCode || studentId;
      const { blob, filename } = await downloadStudentProfilePdf(targetCode);
      saveBlob(blob, filename);
      toast.success(`Đã xuất phiếu hồ sơ năng lực (${filename})`);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Không thể xuất phiếu PDF hồ sơ năng lực. Vui lòng thử lại.",
      );
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-space-lg pb-space-2xl">
      {/* Top Action Bar & Navigation Breadcrumb */}
      <div className="flex flex-col justify-between gap-space-md sm:flex-row sm:items-center">
        <Link
          href={basePath}
          data-testid="back-to-lookup"
          className="inline-flex w-fit items-center gap-space-xs font-label-primary text-label-primary font-semibold text-primary transition-colors hover:text-on-primary-fixed-variant"
        >
          <MaterialIcon name="arrow_back" size={20} />
          <span>{vi.students.backToLookup}</span>
        </Link>

        <div className="flex items-center gap-space-sm self-end sm:self-auto">
          <button
            onClick={() => void handleExportPdf()}
            disabled={exportingPdf}
            data-testid="export-profile-pdf"
            className="inline-flex h-10 cursor-pointer items-center gap-space-xs rounded-xl bg-surface-container-lowest px-space-md font-label-primary text-label-primary text-on-surface shadow-sm transition-colors hover:bg-surface-container-high disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
          >
            <MaterialIcon name="picture_as_pdf" size={20} className="text-primary" />
            <span>{exportingPdf ? "Đang tạo PDF..." : "Xuất phiếu PDF"}</span>
          </button>
          <button
            className="inline-flex h-10 cursor-pointer items-center gap-space-xs rounded-xl bg-primary-container px-space-md font-label-primary text-label-primary font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
            data-testid="send-advice"
            disabled={!hasEmail}
            title={
              hasEmail
                ? "Soạn và gửi email tư vấn học thuật trực tiếp trong hệ thống"
                : "Sinh viên chưa có email nên không thể gửi tư vấn học thuật."
            }
            onClick={() => {
              if (hasEmail) setAdviceOpen(true);
            }}
          >
            <MaterialIcon name="mail" size={20} className="text-on-primary" />
            <span>Gửi tư vấn học thuật</span>
          </button>
        </div>
      </div>

      {hasEmail && (
        <AcademicAdviceDialog
          open={adviceOpen}
          onOpenChange={setAdviceOpen}
          student={student}
          latest={latest}
        />
      )}

      {/* Student Profile Header Card (chỉ hiển thị dữ liệu thật từ DB) */}
      <div className="flex flex-col items-start justify-between gap-space-lg rounded-xl bg-surface-container-lowest p-space-lg shadow-sm lg:flex-row lg:items-center">
        <div className="flex items-start gap-space-md sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-surface-container-high font-headline-lg text-headline-lg font-bold text-primary shadow-inner">
            {initials}
          </div>
          <div className="flex flex-col gap-space-xs">
            <h1
              className="font-headline-lg text-headline-lg font-bold tracking-tight text-on-surface"
              data-testid="student-profile-name"
            >
              {student.fullName}
            </h1>
            <div className="flex flex-wrap items-center gap-x-space-md gap-y-1 font-body-sm text-body-sm text-on-surface-variant">
              <span>
                MSSV:{" "}
                <strong className="font-mono font-semibold text-on-surface">
                  {student.studentCode}
                </strong>
              </span>
              {student.email && (
                <>
                  <span className="text-outline-variant">•</span>
                  <span>{student.email}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Quick Metrics Summary on Profile */}
        <div className="flex w-full items-center justify-between gap-space-lg rounded-lg bg-surface-container-low p-space-md lg:w-auto lg:justify-end lg:bg-transparent lg:p-0">
          <div className="flex flex-col">
            <span className="font-label-tag text-label-tag text-on-surface-variant">
              {vi.students.evaluationHistory}
            </span>
            <span className="font-title-question text-title-question text-primary">
              {vi.students.catSessionsCount(history.length)}
            </span>
          </div>
          <div className="hidden h-8 w-px bg-surface-variant lg:block" />
          <div className="flex flex-col text-right lg:text-left">
            <span className="font-label-tag text-label-tag text-on-surface-variant">
              {vi.students.latestLevel}
            </span>
            <span
              className="font-title-question text-title-question font-semibold text-teal"
              data-testid="latest-cefr-metric"
            >
              {latestCefrLabel}
              {latestTheta != null && (
                <span className="ml-2 font-mono text-body-sm font-medium text-on-surface-variant">
                  θ {latestThetaLabel}
                </span>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex flex-col gap-space-lg">
        {latest ? (
          /* Section 1: CEFR Placement & Rasch Theta Metric Panel (Full 1120px width) */
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-space-xs font-headline-md text-headline-md text-on-surface">
                <MaterialIcon name="school" size={20} className="text-primary" />
                <span>Kết quả khảo thí gần nhất</span>
              </h2>
              {latest.completedAt && (
                <span className="font-mono text-body-sm text-on-surface-variant">
                  {new Date(latest.completedAt).toLocaleString("vi-VN")}
                </span>
              )}
            </div>
            <ResultCard result={latest} fullWidth showFooter={false} showBackHome={false} />
          </div>
        ) : (
          <Alert
            data-testid="no-profile-alert"
            className="rounded-xl border bg-surface-container-lowest"
          >
            <MaterialIcon name="person" size={18} />
            <AlertDescription className="text-body-default font-medium">
              {vi.students.noProfile}
            </AlertDescription>
          </Alert>
        )}

        {/* Section 2: History of CAT Assessment Sessions — luôn hiển thị, kể cả khi chưa có hồ sơ mới nhất */}
        <div
          className="flex flex-col rounded-xl bg-surface-container-lowest p-space-lg shadow-sm"
          data-testid="history-table"
        >
          <div className="mb-space-md flex items-center justify-between pb-space-xs">
            <div className="flex items-center gap-space-xs">
              <MaterialIcon name="history" size={20} className="text-primary" />
              <h3 className="font-headline-md text-headline-md text-on-surface">
                {vi.students.catHistory}
              </h3>
            </div>
            <span className="font-label-tag text-label-tag font-medium text-on-surface-variant">
              Tổng số: {history.length} phiên thi
            </span>
          </div>

          {history.length > 0 ? (
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-surface-container-low font-label-tag text-label-tag text-on-surface-variant">
                    <th className="rounded-l-lg px-space-md py-2.5">Ngày thi</th>
                    <th className="px-space-md py-2.5">Kỳ thi / Mục đích</th>
                    <th className="px-space-md py-2.5 text-center">Số câu CAT</th>
                    <th className="px-space-md py-2.5 text-center">Trình độ CEFR</th>
                    <th className="px-space-md py-2.5 text-center">Năng lực (Rasch θ ± SE)</th>
                    <th className="rounded-r-lg px-space-md py-2.5 text-center">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container font-body-sm text-body-sm">
                  {history.map((row) => {
                    const cefrSwatch = row.cefrLevel ? CEFR_COLORS[row.cefrLevel] : null;
                    const isCompleted = !row.status || row.status === "COMPLETED";
                    return (
                      <tr
                        key={row.sessionId}
                        className="transition-colors hover:bg-surface-container-low"
                      >
                        <td className="px-space-md py-3 font-medium whitespace-nowrap text-on-surface">
                          {row.completedAt
                            ? new Date(row.completedAt).toLocaleDateString("vi-VN")
                            : "—"}
                        </td>
                        <td className="px-space-md py-3 font-semibold text-on-surface">
                          {(row as { examRoundName?: string }).examRoundName ||
                            row.examRoundTitle ||
                            "Kỳ thi Xếp lớp Tiếng Anh"}
                        </td>
                        <td className="px-space-md py-3 text-center font-mono whitespace-nowrap text-on-surface">
                          {row.itemsAdministered} câu
                        </td>
                        <td className="px-space-md py-3 text-center whitespace-nowrap">
                          {row.cefrLevel && cefrSwatch ? (
                            <span
                              className="inline-flex min-w-[48px] items-center justify-center rounded-full px-2.5 py-0.5 font-label-tag text-label-tag font-bold"
                              style={{
                                backgroundColor: cefrSwatch.bg,
                                color: cefrSwatch.fg,
                              }}
                            >
                              {vi.cefrLevel[row.cefrLevel] || row.cefrLevel}
                            </span>
                          ) : (
                            <span className="text-outline">—</span>
                          )}
                        </td>
                        <td className="px-space-md py-3 text-center font-mono text-xs whitespace-nowrap text-on-surface">
                          {row.theta !== undefined && row.theta !== null
                            ? `${row.theta >= 0 ? "+" : ""}${row.theta.toFixed(2)}${
                                row.standardError != null
                                  ? ` (±${row.standardError.toFixed(2)})`
                                  : ""
                              }`
                            : "—"}
                        </td>
                        <td className="px-space-md py-3 text-center whitespace-nowrap">
                          <span
                            className={
                              isCompleted
                                ? "inline-flex items-center gap-1 rounded-full bg-secondary-container/40 px-2.5 py-0.5 font-label-tag text-label-tag font-semibold text-on-secondary-container"
                                : "inline-flex items-center gap-1 rounded-full bg-surface-container px-2.5 py-0.5 font-label-tag text-label-tag font-medium text-on-surface-variant"
                            }
                          >
                            {isCompleted && <MaterialIcon name="check_circle" size={14} />}
                            {row.status ? vi.sessionStatus[row.status] || row.status : "Hoàn thành"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="py-4 text-center font-body-default text-body-default text-on-surface-variant">
              Chưa có lịch sử làm bài thi nào.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
