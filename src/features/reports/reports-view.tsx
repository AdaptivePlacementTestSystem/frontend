"use client";

import { CEFR_LEVELS, type CefrLevelValue as CefrLevel } from "@apt/shared-types";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { MaterialIcon } from "@/components/ui/material-icon";
import {
  downloadCsv,
  getClassDistribution,
  getClassErrorPatterns,
  listExamRounds,
} from "@/lib/api/endpoints";
import { ApiError } from "@/lib/api/errors";
import { notifyError } from "@/lib/api/notify-error";
import type { ExportType } from "@/lib/api/types";
import { CEFR_COLORS } from "@/lib/ui/badge-colors";
import { vi } from "@/messages/vi";

const CEFR_SHORT_LABELS: Record<CefrLevel, string> = {
  PRE_A1: "Dưới chuẩn cơ sở",
  A1: "Beginner",
  A2: "Elementary",
  B1: "Intermediate",
  B2: "Upper-Intermediate",
  C1_PLUS: "Advanced",
};

const CEFR_DESCRIPTIONS: Record<CefrLevel, string> = {
  PRE_A1: "Cần học lại chương trình dự bị tăng cường",
  A1: "Xếp vào lớp General English 1",
  A2: "Xếp vào lớp General English 2",
  B1: "Nhóm chuẩn đầu vào học kỳ chuyên ngành",
  B2: "Miễn thi 2 học phần cơ sở",
  C1_PLUS: "Đạt chuẩn đầu ra chuẩn bị xét học bổng",
};

const TOPIC_LABELS: Record<string, string> = {
  past_simple: "Thì quá khứ đơn (Past Simple)",
  present_simple: "Thì hiện tại đơn (Present Simple)",
  present_perfect: "Thì hiện tại hoàn thành (Present Perfect)",
  to_be_present: "Động từ To Be ở hiện tại",
  comparative: "Câu so sánh (Comparatives)",
  modal_verbs: "Động từ khuyết thiếu (Modal Verbs)",
  conditionals: "Câu điều kiện (Conditionals)",
  first_conditional: "Câu điều kiện loại 1 (First Conditional)",
  second_conditional: "Câu điều kiện loại 2 (Second Conditional)",
  mixed_conditionals: "Câu điều kiện hỗn hợp (Mixed Conditionals)",
  relative_clauses: "Mệnh đề quan hệ (Relative Clauses)",
  passive_voice: "Câu bị động (Passive Voice)",
  inversion: "Đảo ngữ (Inversion)",
  subjunctive_mood: "Thể giả định (Subjunctive Mood)",
  cleft_sentences: "Câu chẻ (Cleft Sentences)",
  participle_clauses: "Mệnh đề phân từ (Participle Clauses)",
  phrasal_verbs: "Cụm động từ (Phrasal Verbs)",
  collocations: "Cụm từ cố định (Collocations)",
  idioms: "Thành ngữ (Idioms)",
  word_formation: "Cấu tạo từ (Word Formation)",
  academic_vocabulary: "Từ vựng học thuật (Academic Vocabulary)",
  sustainable_vocab: "Từ vựng chủ đề môi trường (Sustainable Vocab)",
};

function formatTopicLabel(tag: string): string {
  if (TOPIC_LABELS[tag]) return TOPIC_LABELS[tag];
  return tag
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function ReportsView() {
  const [selectedRoundId, setSelectedRoundId] = useState<string>("");
  const [distViewMode, setDistViewMode] = useState<"chart" | "table">("chart");
  const [busy, setBusy] = useState<ExportType | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Danh sách các kỳ thi để nạp vào filter-round
  const roundsQuery = useQuery({
    queryKey: ["exam-rounds", "list"],
    queryFn: ({ signal }) => listExamRounds(signal),
    staleTime: 60_000,
  });

  // Phân phối CEFR toàn trường / theo kỳ (UCGV07, BR-13)
  const dist = useQuery({
    queryKey: ["report", "distribution", selectedRoundId],
    queryFn: ({ signal }) => getClassDistribution(selectedRoundId || undefined, signal),
  });

  // Error patterns thống kê (UCGV07)
  const errs = useQuery({
    queryKey: ["report", "errors", selectedRoundId],
    queryFn: async ({ signal }) => {
      try {
        return await getClassErrorPatterns(selectedRoundId || undefined, signal);
      } catch (e) {
        if (e instanceof ApiError && e.status === 404) return [];
        throw e;
      }
    },
  });

  const exportCsv = async (type: ExportType) => {
    setBusy(type);
    setShowExportMenu(false);
    try {
      const { blob, filename } = await downloadCsv(type, selectedRoundId || undefined);
      saveBlob(blob, filename);
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(null);
    }
  };

  const totalStudents = dist.data?.totalStudents ?? 0;

  // Tìm mức CEFR phổ biến nhất
  let dominantLevel: CefrLevel = "B1";
  let maxCount = -1;
  if (dist.data?.cefrDistribution) {
    for (const lvl of CEFR_LEVELS) {
      const c = dist.data.cefrDistribution[lvl] ?? 0;
      if (c > maxCount) {
        maxCount = c;
        dominantLevel = lvl;
      }
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-space-lg pb-space-2xl">
      {/* Page Header & Action Bar (Stitch S12) */}
      <div className="flex flex-col justify-between gap-space-md md:flex-row md:items-center">
        <div>
          <div className="mb-1 flex items-center gap-space-xs font-body-sm text-body-sm text-on-surface-variant">
            <span>Hội đồng khảo thí</span>
            <MaterialIcon name="chevron_right" size={14} />
            <span>Phân tích kết quả</span>
          </div>
          <h1 className="font-headline-lg text-headline-lg font-bold tracking-tight text-on-surface">
            Báo cáo năng lực lớp học
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-space-sm">
          {/* Chip lọc Kỳ thi (filter-round) - BR-13 */}
          <div className="relative min-w-[260px]">
            <select
              aria-label="Chọn kỳ thi để lọc báo cáo"
              className="h-12 w-full cursor-pointer appearance-none rounded-xl bg-surface-container-lowest pr-10 pl-space-md font-label-primary text-label-primary text-on-surface shadow-sm outline-none transition-all focus:ring-2 focus:ring-primary-container"
              data-testid="filter-round"
              value={selectedRoundId}
              onChange={(e) => setSelectedRoundId(e.target.value)}
            >
              <option value="">Tất cả kỳ thi (Toàn hệ thống)</option>
              {roundsQuery.data?.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <MaterialIcon
              name="expand_more"
              size={20}
              className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-on-surface-variant"
            />
          </div>

          {/* Nút Xuất CSV (export-csv) - UCGV08 */}
          <div className="relative">
            <button
              className="flex h-12 cursor-pointer items-center gap-space-xs rounded-xl bg-surface-container-lowest px-space-lg font-label-primary text-label-primary text-on-surface shadow-sm transition-all hover:bg-surface-container disabled:opacity-50"
              data-testid="export-csv"
              disabled={busy !== null}
              type="button"
              onClick={() => setShowExportMenu(!showExportMenu)}
            >
              <MaterialIcon name="download" size={18} className="text-primary" />
              <span>{busy ? "Đang xuất..." : "Xuất CSV"}</span>
              <MaterialIcon name="expand_more" size={18} className="text-on-surface-variant" />
            </button>

            {showExportMenu && (
              <div className="absolute right-0 z-20 mt-1.5 w-60 rounded-xl border border-outline-variant/30 bg-surface-container-lowest py-1 font-body-sm text-body-sm shadow-lg">
                <button
                  className="flex w-full cursor-pointer items-center justify-between px-4 py-2.5 text-left text-on-surface transition-colors hover:bg-surface-container-low"
                  data-testid="export-profiles"
                  type="button"
                  onClick={() => exportCsv("profiles")}
                >
                  <span>Hồ sơ từng sinh viên</span>
                  <span className="font-mono text-xs text-on-surface-variant">.csv</span>
                </button>
                <button
                  className="flex w-full cursor-pointer items-center justify-between border-t border-outline-variant/20 px-4 py-2.5 text-left text-on-surface transition-colors hover:bg-surface-container-low"
                  data-testid="export-distribution"
                  type="button"
                  onClick={() => exportCsv("distribution")}
                >
                  <span>Phân phối mức CEFR</span>
                  <span className="font-mono text-xs text-on-surface-variant">.csv</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {dist.isPending ? (
        <LoadingBlock rows={4} />
      ) : dist.isError ? (
        <ErrorBlock error={dist.error} onRetry={() => dist.refetch()} />
      ) : totalStudents === 0 ? (
        <div className="rounded-xl bg-surface-container-lowest p-space-xl text-center shadow-sm">
          <EmptyBlock text="Chưa có sinh viên nào hoàn thành bài thi trong kỳ này." />
        </div>
      ) : (
        <>
          {/* Key Psychometric Metrics Cards (3 Cards) */}
          <div className="grid grid-cols-1 gap-space-md md:grid-cols-3">
            {/* Stat 1: Completed Students */}
            <div
              className="flex flex-col justify-between rounded-xl bg-surface-container-lowest p-space-lg shadow-sm"
              data-testid="stat-completed"
            >
              <div className="flex items-center justify-between">
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Sinh viên đã hoàn thành
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-high text-primary">
                  <MaterialIcon name="task_alt" size={20} />
                </span>
              </div>
              <div className="mt-space-md">
                <div className="flex items-baseline gap-space-xs">
                  <span
                    className="font-headline-xl text-headline-xl text-on-surface"
                    data-testid="report-total"
                  >
                    {totalStudents}
                  </span>
                  <span className="font-body-default text-body-default text-on-surface-variant">
                    thí sinh
                  </span>
                </div>
                <p className="mt-space-sm font-body-sm text-body-sm text-on-surface-variant">
                  Đã hoàn tất bài thi và có kết quả xếp lớp CEFR
                </p>
              </div>
            </div>

            {/* Stat 2: Dominant CEFR Level */}
            <div className="flex flex-col justify-between rounded-xl bg-surface-container-lowest p-space-lg shadow-sm">
              <div className="flex items-center justify-between">
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Trình độ phổ biến nhất
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-fixed text-primary">
                  <MaterialIcon name="psychology" size={20} />
                </span>
              </div>
              <div className="mt-space-md">
                <div className="flex items-baseline gap-space-sm">
                  <span className="font-headline-xl text-headline-xl text-primary">
                    {vi.cefrLevel[dominantLevel]}
                  </span>
                  <span className="rounded-md bg-surface-container px-2 py-0.5 font-label-tag text-label-tag text-on-surface-variant">
                    {CEFR_SHORT_LABELS[dominantLevel]}
                  </span>
                </div>
                <p className="mt-space-sm font-body-sm text-body-sm text-on-surface-variant">
                  {maxCount} thí sinh · chiếm{" "}
                  {totalStudents > 0 ? ((maxCount / totalStudents) * 100).toFixed(1) : 0}% quy mô
                  khảo thí
                </p>
              </div>
            </div>

            {/* Stat 3: Average Theta Ability Score */}
            <div className="flex flex-col justify-between rounded-xl bg-surface-container-lowest p-space-lg shadow-sm">
              <div className="flex items-center justify-between">
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Điểm năng lực Rasch θ trung bình
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-highest text-primary">
                  <MaterialIcon name="dynamic_form" size={20} />
                </span>
              </div>
              <div className="mt-space-md">
                <div className="flex items-baseline gap-space-xs">
                  <span className="font-headline-xl text-headline-xl text-on-surface">
                    {dist.data.averageTheta >= 0 ? "+" : ""}
                    {dist.data.averageTheta.toFixed(2)}
                  </span>
                  <span className="font-title-question text-title-question font-normal text-on-surface-variant">
                    logit
                  </span>
                </div>
                <p className="mt-space-sm font-body-sm text-body-sm text-on-surface-variant">
                  Thang đo chuẩn hóa IRT Rasch [-4.0, +4.0]
                </p>
              </div>
            </div>
          </div>

          {/* Section: CEFR Level Distribution Card */}
          <section
            className="rounded-xl bg-surface-container-lowest p-space-lg shadow-sm"
            data-testid="cefr-distribution"
          >
            <div className="flex flex-col justify-between gap-space-md pb-space-lg sm:flex-row sm:items-center">
              <div>
                <h2 className="font-headline-md text-headline-md text-on-surface">
                  Phân phối trình độ CEFR
                </h2>
                <p className="mt-0.5 font-body-sm text-body-sm text-on-surface-variant">
                  Tỷ lệ học viên theo 6 bậc đo lường chuẩn hóa Châu Âu
                </p>
              </div>

              {/* View switcher: Biểu đồ | Bảng */}
              <div className="flex items-center self-start rounded-lg bg-surface-container-high p-1 sm:self-auto">
                <button
                  className={`flex cursor-pointer items-center gap-1.5 rounded-md px-space-md py-1.5 font-label-primary text-label-primary transition-all ${
                    distViewMode === "chart"
                      ? "bg-surface-container-lowest font-semibold text-primary shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                  id="btn-chart-view"
                  data-testid="view-chart"
                  type="button"
                  onClick={() => setDistViewMode("chart")}
                >
                  <MaterialIcon name="bar_chart" size={16} />
                  <span>Biểu đồ</span>
                </button>
                <button
                  className={`flex cursor-pointer items-center gap-1.5 rounded-md px-space-md py-1.5 font-label-primary text-label-primary transition-all ${
                    distViewMode === "table"
                      ? "bg-surface-container-lowest font-semibold text-primary shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                  id="btn-table-view"
                  data-testid="view-table"
                  type="button"
                  onClick={() => setDistViewMode("table")}
                >
                  <MaterialIcon name="table_rows" size={16} />
                  <span>Bảng số liệu</span>
                </button>
              </div>
            </div>

            {/* Visual View */}
            {distViewMode === "chart" ? (
              <div className="space-y-space-md">
                {/* Multi-segment preview bar */}
                <div className="flex h-8 w-full overflow-hidden rounded-lg bg-surface-container shadow-inner">
                  {CEFR_LEVELS.map((lvl) => {
                    const count = dist.data.cefrDistribution[lvl] ?? 0;
                    const pct = totalStudents > 0 ? (count / totalStudents) * 100 : 0;
                    if (pct === 0) return null;
                    return (
                      <div
                        key={lvl}
                        className="relative h-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: CEFR_COLORS[lvl].bg,
                        }}
                        title={`${vi.cefrLevel[lvl]}: ${pct.toFixed(1)}% (${count} SV)`}
                      />
                    );
                  })}
                </div>

                {/* Individual Level Progress Bars Grid */}
                <div className="grid grid-cols-1 gap-x-space-xl gap-y-space-md pt-space-xs md:grid-cols-2">
                  {CEFR_LEVELS.map((lvl) => {
                    const count = dist.data.cefrDistribution[lvl] ?? 0;
                    const pct = totalStudents > 0 ? (count / totalStudents) * 100 : 0;
                    const isDominant = lvl === dominantLevel && count > 0;
                    return (
                      <div
                        key={lvl}
                        className={
                          isDominant
                            ? "-m-space-xs flex flex-col gap-1.5 rounded-lg bg-surface-container-high/40 p-space-xs"
                            : "flex flex-col gap-1.5"
                        }
                      >
                        <div className="flex items-center justify-between font-body-sm text-body-sm">
                          <div className="flex flex-wrap items-center gap-space-xs">
                            <span
                              className="h-3 w-3 shrink-0 rounded-sm"
                              style={{ backgroundColor: CEFR_COLORS[lvl].bg }}
                            />
                            <span
                              className={
                                isDominant
                                  ? "font-semibold text-primary"
                                  : "font-semibold text-on-surface"
                              }
                            >
                              {vi.cefrLevel[lvl]}
                            </span>
                            <span
                              className={
                                isDominant ? "font-medium text-primary" : "text-on-surface-variant"
                              }
                            >
                              ({CEFR_SHORT_LABELS[lvl]})
                            </span>
                            {isDominant && (
                              <span className="ml-1 rounded bg-primary px-1.5 py-0.5 font-label-tag text-[11px] text-on-primary">
                                Cao nhất
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-space-sm font-label-primary text-body-sm">
                            <span
                              className={
                                isDominant
                                  ? "font-bold text-primary"
                                  : "font-semibold text-on-surface"
                              }
                            >
                              {count} sinh viên
                            </span>
                            <span
                              className={
                                isDominant
                                  ? "font-semibold text-primary"
                                  : "font-normal text-on-surface-variant"
                              }
                            >
                              {pct.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: CEFR_COLORS[lvl].bg,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Data Table View */
              <div className="overflow-x-auto">
                <table className="w-full text-left font-body-default text-body-default">
                  <thead>
                    <tr className="bg-surface-container font-label-tag text-label-tag text-on-surface-variant">
                      <th className="rounded-l-lg px-space-md py-3">CẤP ĐỘ CEFR</th>
                      <th className="px-space-md py-3">SỐ LƯỢNG SINH VIÊN</th>
                      <th className="px-space-md py-3">TỈ LỆ CHIẾM</th>
                      <th className="rounded-r-lg px-space-md py-3">GHI CHÚ HỌC THUẬT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container">
                    {CEFR_LEVELS.map((lvl) => {
                      const count = dist.data.cefrDistribution[lvl] ?? 0;
                      const pct =
                        totalStudents > 0 ? ((count / totalStudents) * 100).toFixed(1) : "0.0";
                      const isDominant = lvl === dominantLevel && count > 0;
                      return (
                        <tr
                          key={lvl}
                          className={
                            isDominant
                              ? "bg-surface-container-high/40 transition-colors hover:bg-surface-container-high/60"
                              : "transition-colors hover:bg-surface-container-low"
                          }
                        >
                          <td className="flex items-center gap-2 px-space-md py-3">
                            <span
                              className="h-3 w-3 shrink-0 rounded-sm"
                              style={{ backgroundColor: CEFR_COLORS[lvl].bg }}
                            />
                            <span
                              className={
                                isDominant
                                  ? "font-bold text-primary"
                                  : "font-semibold text-on-surface"
                              }
                            >
                              {vi.cefrLevel[lvl]}
                            </span>
                          </td>
                          <td
                            className={
                              isDominant
                                ? "px-space-md py-3 font-bold text-primary"
                                : "px-space-md py-3 font-semibold text-on-surface"
                            }
                          >
                            {count}
                          </td>
                          <td
                            className={
                              isDominant
                                ? "px-space-md py-3 font-semibold text-primary"
                                : "px-space-md py-3 text-on-surface"
                            }
                          >
                            {pct}%
                          </td>
                          <td
                            className={
                              isDominant
                                ? "px-space-md py-3 font-medium text-primary"
                                : "px-space-md py-3 text-on-surface-variant"
                            }
                          >
                            {CEFR_DESCRIPTIONS[lvl]}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Section: Error Patterns Table (Full 12 cols — không chèn khuyến nghị hardcode giả) */}
          <section
            className="rounded-xl bg-surface-container-lowest p-space-lg shadow-sm"
            data-testid="error-pattern-table"
          >
            <div className="flex items-center justify-between pb-space-md">
              <div>
                <h2 className="font-headline-md text-headline-md text-on-surface">
                  Phân tích chủ đề sai nhiều nhất
                </h2>
                <p className="mt-0.5 font-body-sm text-body-sm text-on-surface-variant">
                  Xác định các lỗ hổng kiến thức cốt lõi dựa trên tỉ lệ phản hồi không chính xác
                </p>
              </div>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-container text-on-surface-variant">
                <MaterialIcon name="warning" size={18} />
              </span>
            </div>

            {errs.isPending ? (
              <LoadingBlock rows={3} />
            ) : errs.isError ? (
              <ErrorBlock error={errs.error} onRetry={() => errs.refetch()} />
            ) : !errs.data || errs.data.length === 0 ? (
              <div className="py-8 text-center font-body-default text-body-default text-on-surface-variant">
                Chưa ghi nhận lỗi sai phổ biến nào cho phạm vi này.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table
                  className="w-full border-collapse text-left font-body-default text-body-default"
                  data-testid="error-patterns"
                >
                  <thead>
                    <tr className="bg-surface-container-low font-label-tag text-label-tag text-on-surface-variant">
                      <th className="rounded-l-lg px-space-md py-3">CHỦ ĐỀ KIẾN THỨC</th>
                      <th className="px-space-sm py-3">PHÂN LOẠI</th>
                      <th className="px-space-sm py-3 text-center">TỈ LỆ SAI</th>
                      <th className="px-space-sm py-3 text-center">SỐ LƯỢNG</th>
                      <th className="rounded-r-lg px-space-md py-3 text-right">MỨC ĐỘ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container font-body-sm text-body-sm">
                    {errs.data.map((item) => {
                      const isSevere = item.errorRate >= 60;
                      const isMedium = item.errorRate >= 35 && item.errorRate < 60;
                      return (
                        <tr
                          key={item.topicTag}
                          className="transition-colors hover:bg-surface-container-low"
                        >
                          <td className="px-space-md py-3.5 font-semibold text-on-surface">
                            {formatTopicLabel(item.topicTag)}
                          </td>
                          <td className="px-space-sm py-3.5">
                            <span className="rounded bg-surface-container px-2 py-0.5 font-label-tag text-label-tag text-on-surface-variant">
                              {item.skill === "VOCABULARY" ? "Từ vựng" : "Ngữ pháp"}
                            </span>
                          </td>
                          <td
                            className={`px-space-sm py-3.5 text-center font-bold ${
                              isSevere ? "text-error" : isMedium ? "text-amber-700" : "text-teal"
                            }`}
                          >
                            {item.errorRate}%
                          </td>
                          <td className="px-space-sm py-3.5 text-center text-on-surface">
                            {item.studentCount} SV
                          </td>
                          <td className="px-space-md py-3.5 text-right">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label-tag text-label-tag ${
                                isSevere
                                  ? "bg-error-container text-on-error-container"
                                  : isMedium
                                    ? "bg-amber-100 text-amber-900"
                                    : "bg-secondary-container text-on-secondary-container"
                              }`}
                            >
                              {isSevere ? "Nghiêm trọng" : isMedium ? "Trung bình" : "Nhẹ"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
