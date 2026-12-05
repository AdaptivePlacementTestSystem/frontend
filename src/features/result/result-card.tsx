import Link from "next/link";
import type { CefrLevelValue as CefrLevel } from "@apt/shared-types";
import { Button } from "@/components/ui/button";
import { MaterialIcon } from "@/components/ui/material-icon";
import type { ErrorPattern, SessionResult } from "@/lib/api/types";
import { CEFR_COLORS } from "@/lib/ui/badge-colors";
import { cn } from "@/lib/utils";
import { vi } from "@/messages/vi";

const CEFR_LEVELS: readonly CefrLevel[] = ["PRE_A1", "A1", "A2", "B1", "B2", "C1_PLUS"] as const;

const TOPIC_NAMES: Record<string, string> = {
  academic_vocabulary: "Từ vựng học thuật (Academic Vocabulary)",
  sustainable_vocab: "Từ vựng chủ đề môi trường (Sustainable Vocab)",
  to_be_present: "Động từ To Be ở hiện tại",
  present_simple: "Thì hiện tại đơn (Present Simple)",
  past_simple: "Thì quá khứ đơn (Past Simple)",
  comparative: "Câu so sánh (Comparatives)",
  present_perfect: "Thì hiện tại hoàn thành (Present Perfect)",
  modal_verbs: "Động từ khuyết thiếu (Modal Verbs)",
  passive_voice: "Câu bị động (Passive Voice)",
  first_conditional: "Câu điều kiện loại 1 (First Conditional)",
  second_conditional: "Câu điều kiện loại 2 (Second Conditional)",
  relative_clauses: "Mệnh đề quan hệ (Relative Clauses)",
  inversion: "Đảo ngữ (Inversion)",
  mixed_conditionals: "Câu điều kiện hỗn hợp (Mixed Conditionals)",
  subjunctive_mood: "Thể giả định (Subjunctive Mood)",
  cleft_sentences: "Câu chẻ (Cleft Sentences)",
  participle_clauses: "Mệnh đề phân từ (Participle Clauses)",
  "Past Tenses & Conditionals": "Past Tenses & Conditionals",
};

function formatTopic(topic: string): string {
  if (TOPIC_NAMES[topic]) return TOPIC_NAMES[topic];
  return topic
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

const CEFR_DESCRIPTIONS: Record<CefrLevel, { title: string; desc: string }> = {
  PRE_A1: {
    title: "Pre-A1 - Beginner",
    desc: "Trình độ vỡ lòng. Có khả năng nhận biết và sử dụng một số từ ngữ cơ bản trong tình huống rất quen thuộc.",
  },
  A1: {
    title: "A1 - Elementary",
    desc: "Trình độ sơ cấp. Có khả năng hiểu và sử dụng các cấu trúc quen thuộc hàng ngày và các từ ngữ rất cơ bản.",
  },
  A2: {
    title: "A2 - Pre-Intermediate",
    desc: "Trình độ tiền trung cấp. Có khả năng hiểu các câu và cấu trúc thông dụng liên quan đến các lĩnh vực cơ bản.",
  },
  B1: {
    title: "B1 - Intermediate",
    desc: "Trình độ trung cấp độc lập. Có khả năng giao tiếp tự tin trong các ngữ cảnh quen thuộc và xử lý cấu trúc câu phức vừa phải.",
  },
  B2: {
    title: "B2 - Upper-Intermediate",
    desc: "Trình độ trung cao cấp. Có khả năng giao tiếp lưu loát, tự nhiên và hiểu các nội dung chuyên ngành phức tạp.",
  },
  C1_PLUS: {
    title: "C1+ - Advanced / Proficient",
    desc: "Trình độ cao cấp và thành thạo. Có khả năng sử dụng ngôn ngữ linh hoạt, chuẩn xác trong các tình huống học thuật và nghề nghiệp.",
  },
};

export function ResultCard({
  result,
  showFooter = true,
  onOpenReview,
  showBackHome = true,
  fullWidth = false,
}: {
  result?: SessionResult | null;
  showFooter?: boolean;
  onOpenReview?: (sessionId: string) => void;
  showBackHome?: boolean;
  fullWidth?: boolean;
}) {
  if (!result) {
    return (
      <div
        className={cn(
          "w-full p-6 text-center text-body-default text-on-surface-variant",
          !fullWidth && "mx-auto max-w-[720px]",
        )}
      >
        Không có dữ liệu kết quả bài thi.
      </div>
    );
  }

  type ExtendedResult = SessionResult & {
    thetaFinal?: number;
    theta?: number;
    seFinal?: number;
    standardError?: number;
    confidenceInterval95?: [number, number];
    totalItems?: number;
    itemsAdministered?: number;
    durationSeconds?: number;
    stoppingReason?: string;
    confidenceLevel?: string;
  };
  const rawRes = result as ExtendedResult;

  const abilityObj = result.ability as
    | (SessionResult["ability"] & {
        confidenceInterval95?: [number, number] | null;
        ci95?: [number, number] | null;
      })
    | undefined;
  const rawCi = abilityObj?.confidenceInterval95 ??
    abilityObj?.ci95 ??
    rawRes.confidenceInterval95 ?? [0, 0];
  const ability = {
    theta: result.ability?.theta ?? rawRes.thetaFinal ?? rawRes.theta ?? 0,
    standardError: result.ability?.standardError ?? rawRes.seFinal ?? rawRes.standardError ?? 0.35,
    ci95: rawCi,
  };
  const meta = result.meta ?? {
    itemsAdministered: rawRes.totalItems ?? rawRes.itemsAdministered ?? 0,
    durationSeconds: rawRes.durationSeconds ?? 0,
    stoppingReason:
      (rawRes.stoppingReason as SessionResult["meta"]["stoppingReason"]) ?? "SE_REACHED",
  };
  const cefrKey: CefrLevel =
    result.cefrLevel && result.cefrLevel in CEFR_DESCRIPTIONS ? result.cefrLevel : "B1";
  const cefrInfo = CEFR_DESCRIPTIONS[cefrKey];
  const cefrSwatch = CEFR_COLORS[cefrKey];
  const cefrConfidenceMap = vi.cefrConfidence as Record<string, string>;
  const confidenceDisplay =
    cefrConfidenceMap[result.cefrConfidence] ??
    (rawRes.confidenceLevel ? cefrConfidenceMap[rawRes.confidenceLevel] : undefined) ??
    result.cefrConfidence ??
    "Cao";

  // Stopping reason label
  const stopReason: string = String(meta?.stoppingReason ?? rawRes.stoppingReason ?? "SE_REACHED");
  const isSeStop = stopReason === "SE_REACHED" || stopReason === "SE_THRESHOLD";
  const isMaxItemsStop = stopReason === "MAX_ITEMS" || stopReason === "MAX_ITEMS_REACHED";
  const isBoundaryStop = stopReason === "BOUNDARY" || stopReason === "ITEM_BANK_BOUNDARY";
  const isTimeoutStop = stopReason === "TIMEOUT";
  const stoppingReasonMap = vi.stoppingReason as Record<string, string>;
  const stopReasonText =
    stoppingReasonMap[stopReason] ??
    (isSeStop
      ? "Đạt ngưỡng tin cậy (SE < 0.45)"
      : isMaxItemsStop
        ? "Đã hoàn thành tối đa 25 câu hỏi"
        : isTimeoutStop
          ? "Hết thời gian làm bài"
          : "Đã hoàn tất quy trình khảo thí thích ứng");

  const rawSkills: Array<
    SessionResult["skillProfiles"][number] & { questionsCount?: number; total?: number }
  > = Array.isArray(result.skillProfiles)
    ? result.skillProfiles
    : Object.values(result.skillProfiles ?? {});
  const vocabProfile = rawSkills.find((s) => s?.skill === "VOCABULARY");
  const grammarProfile = rawSkills.find((s) => s?.skill === "GRAMMAR");

  type ExtendedProfile = {
    questionsCount?: number;
    total?: number;
  };
  const vocabExt = vocabProfile as ExtendedProfile | undefined;
  const vocabTotal =
    vocabProfile?.itemsAdministered ?? vocabExt?.questionsCount ?? vocabExt?.total ?? 0;
  const vocabCorrect = vocabProfile?.correctCount ?? 0;

  const grammarExt = grammarProfile as ExtendedProfile | undefined;
  const grammarTotal =
    grammarProfile?.itemsAdministered ?? grammarExt?.questionsCount ?? grammarExt?.total ?? 0;
  const grammarCorrect = grammarProfile?.correctCount ?? 0;

  // Position on CEFR scale bar (0% to 100%)
  const levelIndex = CEFR_LEVELS.indexOf(cefrKey);
  const scalePercent =
    levelIndex >= 0
      ? Math.min(95, Math.max(5, ((levelIndex + 0.5) / CEFR_LEVELS.length) * 100))
      : 58;

  type ExtendedErrorPattern = ErrorPattern & {
    topic?: string;
    total?: number;
    count?: number;
  };
  // Chuẩn hóa và chống lỗi NaN / undefined ở bảng Error Patterns
  const errorPatterns = (result.errorPatterns ?? []).map((rawItem, idx: number) => {
    const e = rawItem as ExtendedErrorPattern;
    const rawTag = String(e.topicTag ?? e.topic ?? `Chủ điểm ${idx + 1}`);
    const topicTitle = formatTopic(rawTag);
    const correct = typeof e.correctCount === "number" ? e.correctCount : 0;
    const attempted =
      typeof e.itemsAttempted === "number"
        ? e.itemsAttempted
        : typeof e.total === "number"
          ? e.total
          : typeof e.count === "number"
            ? e.count + correct
            : 1;
    const accuracy =
      typeof e.accuracyRate === "number" ? e.accuracyRate : attempted > 0 ? correct / attempted : 0;
    const errorPct = Math.max(0, Math.min(100, Math.round((1 - accuracy) * 100)));
    const severity = String(
      e.severity ?? (accuracy < 0.4 ? "HIGH" : accuracy < 0.7 ? "MEDIUM" : "LOW"),
    );
    return {
      key: `${rawTag}-${idx}`,
      rawTag,
      topicTitle,
      skill: e.skill === "VOCABULARY" ? "Từ vựng" : "Ngữ pháp",
      attempted,
      correct,
      errorPct,
      severity,
    };
  });

  const recommendations = result.aiRecommendations ?? [];

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-space-lg",
        !fullWidth && "mx-auto max-w-[720px] px-margin-mobile py-space-xl md:px-margin",
      )}
      data-testid="result-card"
    >
      {/* Top Status Banner: Cảnh báo Hiệu ứng biên (Boundary Effect) */}
      {result.boundaryEffect && (
        <div
          data-testid="boundary-effect-warning"
          className="flex items-start gap-space-sm rounded-xl border border-amber-300 bg-amber-100/60 p-space-md text-body-sm text-amber-800 shadow-sm"
        >
          <MaterialIcon name="warning" size={20} className="mt-0.5 shrink-0 text-amber-800" />
          <div>
            <p className="text-[14px] font-semibold text-on-surface">Lưu ý kết quả vùng biên</p>
            <p className="mt-0.5 text-[13px] text-on-surface-variant">
              Kết quả nằm ở vùng biên của thang đo. Mức này có thể chưa phản ánh chính xác năng lực
              của bạn, hãy trao đổi với giáo viên khi xếp lớp.
            </p>
          </div>
        </div>
      )}

      {/* KHỐI 1: TÓM TẮT KẾT QUẢ THEO CHUẨN STITCH UI */}
      <section
        className="relative flex flex-col items-center overflow-hidden rounded-xl bg-surface-container-lowest p-space-lg text-center shadow-sm"
        data-testid="cefr-badge"
      >
        <div className="mb-space-md flex w-full flex-wrap items-center justify-between gap-2">
          <span className="font-label-tag text-label-tag font-semibold tracking-wider text-on-surface-variant uppercase">
            Kết quả kiểm tra xếp lớp CAT
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-secondary-container/40 px-3 py-1 font-label-tag text-label-tag font-bold text-on-secondary-container">
              <span className="h-2 w-2 animate-pulse rounded-full bg-teal" />
              Độ tin cậy: {confidenceDisplay}
            </div>
            <span className="text-[11px] font-medium text-on-surface-variant">
              (dựa trên sai số chuẩn SE)
            </span>
          </div>
        </div>

        {/* CEFR Pill Badge (6-tier palette per DESIGN.md) */}
        <div className="my-space-sm flex flex-col items-center">
          <div
            className="flex items-center justify-center rounded-full px-8 py-3 shadow-md transition-transform duration-200 hover:scale-105"
            style={{ backgroundColor: cefrSwatch.bg, color: cefrSwatch.fg }}
          >
            <span
              data-testid="cefr-level"
              className="font-headline-xl text-[36px] leading-none font-extrabold tracking-tight"
            >
              {vi.cefrLevel[cefrKey]}
            </span>
          </div>
          <h1 className="mt-space-md font-headline-lg text-headline-lg font-bold tracking-tight text-on-surface">
            CEFR: {cefrInfo.title}
          </h1>
          <p className="mt-space-xs max-w-lg font-body-default text-body-default text-on-surface-variant">
            {cefrInfo.desc}
          </p>
        </div>

        {/* Lý do kết thúc bài thi */}
        <div className="mt-space-md flex w-full flex-col items-center gap-space-xs border-t border-outline-variant/30 pt-space-md">
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-body-sm font-medium text-on-surface">
            <MaterialIcon name="verified" size={18} className="text-primary" />
            <span>Lý do kết thúc bài thi:</span>
            <span data-testid="stopping-reason" className="font-semibold text-primary">
              {stopReasonText}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-on-surface-variant">
            <span
              className={`rounded-full px-2.5 py-0.5 ${
                isSeStop
                  ? "bg-primary/10 font-semibold text-primary"
                  : "bg-surface-container text-on-surface-variant"
              }`}
            >
              Đạt SE &lt; 0.45 {isSeStop ? "(Hiện tại)" : ""}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 ${
                isMaxItemsStop
                  ? "bg-primary/10 font-semibold text-primary"
                  : "bg-surface-container text-on-surface-variant"
              }`}
            >
              Đủ 25 câu {isMaxItemsStop ? "(Hiện tại)" : ""}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 ${
                isBoundaryStop
                  ? "bg-primary/10 font-semibold text-primary"
                  : "bg-surface-container text-on-surface-variant"
              }`}
            >
              Kết thúc sớm do năng lực ngoài vùng đo {isBoundaryStop ? "(Hiện tại)" : ""}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 ${
                isTimeoutStop
                  ? "bg-primary/10 font-semibold text-primary"
                  : "bg-surface-container text-on-surface-variant"
              }`}
            >
              Hết thời gian làm bài {isTimeoutStop ? "(Hiện tại)" : ""}
            </span>
          </div>
        </div>
      </section>

      {/* KHỐI 2: ĐIỂM SỐ NĂNG LỰC RASCH (Rasch Theta) */}
      <section
        className="flex flex-col gap-space-md rounded-xl bg-surface-container-lowest p-space-lg shadow-sm"
        data-testid="theta-value"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-space-sm">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-fixed text-primary">
              <MaterialIcon name="analytics" size={20} />
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">
                Ước Lượng Thích Ứng (Rasch Theta)
              </h2>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Phân bố năng lực chuẩn hóa đối chuẩn khung CEFR
              </p>
            </div>
          </div>
        </div>

        {/* Thang đo dải ngang 6 nấc CEFR */}
        <div className="px-space-xs pt-space-md pb-space-sm">
          <div className="relative w-full">
            {/* Track: 6 bậc màu CEFR chuẩn DESIGN.md */}
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-container">
              {CEFR_LEVELS.map((lvl) => (
                <div
                  key={lvl}
                  className="h-full w-1/6"
                  style={{ backgroundColor: CEFR_COLORS[lvl].bg }}
                  title={vi.cefrLevel[lvl]}
                />
              ))}
            </div>
            {/* Position Marker */}
            <div
              className="absolute -top-3.5 flex -translate-x-1/2 flex-col items-center transition-all duration-300"
              style={{ left: `${scalePercent}%` }}
            >
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary shadow-md ring-4 ring-white">
                <div className="h-2 w-2 rounded-full bg-white" />
              </div>
              <div
                data-testid="cefr-position-marker"
                className="mt-1 rounded bg-primary px-2 py-0.5 font-label-tag text-[10px] font-bold whitespace-nowrap text-on-primary shadow-sm"
              >
                Bạn ở đây
              </div>
            </div>
          </div>
          {/* Labels */}
          <div className="mt-6 grid grid-cols-6 text-center font-label-tag text-label-tag font-medium text-on-surface-variant">
            {CEFR_LEVELS.map((lvl) => (
              <span key={lvl} className={cefrKey === lvl ? "font-bold text-primary" : ""}>
                {vi.cefrLevel[lvl]}
              </span>
            ))}
          </div>
        </div>

        {/* 3 Chỉ số đo lường khoa học (S05 đặc tả: θ, SE, CI 95%) */}
        <div className="grid grid-cols-1 gap-3 border-t border-outline-variant/20 pt-space-md sm:grid-cols-3">
          <div className="flex flex-col rounded-lg bg-surface p-3">
            <span className="text-[11px] font-semibold text-on-surface-variant uppercase">
              Điểm năng lực θ
            </span>
            <span className="mt-0.5 font-mono text-base font-bold text-primary">
              {ability.theta == null
                ? "Chưa có"
                : ability.theta >= 0
                  ? `+${ability.theta.toFixed(2)}`
                  : ability.theta.toFixed(2)}
            </span>
            <span className="text-[11px] text-on-surface-variant">Thước đo logit Rasch 1PL</span>
          </div>
          <div className="flex flex-col rounded-lg bg-surface p-3">
            <span className="text-[11px] font-semibold text-on-surface-variant uppercase">
              Sai số chuẩn SE
            </span>
            <span
              data-testid="se-value"
              className="mt-0.5 font-mono text-base font-bold text-on-surface"
            >
              {ability.standardError == null ? "Chưa có" : `± ${ability.standardError.toFixed(2)}`}
            </span>
            <span className="text-[11px] text-on-surface-variant">Độ hội tụ thuật toán</span>
          </div>
          <div className="flex flex-col rounded-lg bg-surface p-3">
            <span className="text-[11px] font-semibold text-on-surface-variant uppercase">
              Khoảng tin cậy 95%
            </span>
            <span
              data-testid="ci-value"
              className="mt-0.5 font-mono text-base font-bold text-on-surface"
            >
              {ability.ci95 == null
                ? "Chưa có"
                : `[${ability.ci95[0].toFixed(2)} ; ${ability.ci95[1].toFixed(2)}]`}
            </span>
            <span className="text-[11px] text-on-surface-variant">Khoảng dao động tin cậy</span>
          </div>
        </div>
      </section>

      {/* KHỐI 3: PHÂN TÍCH THEO 2 KỸ NĂNG CỐT LÕI (Chuẩn Phương án 1 Q-D / BR-30) */}
      <section className="flex flex-col gap-space-md rounded-xl bg-surface-container-lowest p-space-lg shadow-sm">
        <div className="flex items-center gap-space-sm">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container text-on-surface">
            <MaterialIcon name="equalizer" size={20} />
          </div>
          <div>
            <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">
              Năng Lực Theo Hợp Phần Ngôn Ngữ
            </h2>
          </div>
        </div>

        <div
          className={cn(
            "pt-space-xs",
            fullWidth
              ? "grid grid-cols-1 gap-space-md md:grid-cols-2"
              : "flex flex-col gap-space-md",
          )}
        >
          {/* Từ vựng */}
          <div
            className={cn(
              "flex flex-col gap-space-xs",
              fullWidth && "rounded-xl bg-surface-container-low p-space-md",
            )}
            data-testid="skill-vocab"
          >
            <div className="flex items-center justify-between py-space-xs font-body-default text-body-default">
              <div className="flex items-center gap-2">
                <MaterialIcon name="menu_book" size={20} className="text-primary-container" />
                <span className="font-semibold text-on-surface">Từ vựng (Vocabulary):</span>
              </div>
              <span className="text-[16px] font-bold text-on-surface">
                {vocabProfile ? `${vocabCorrect}/${vocabTotal} câu` : "—"}
              </span>
            </div>
          </div>

          {/* Ngữ pháp */}
          <div
            className={cn(
              "flex flex-col gap-space-xs",
              fullWidth && "rounded-xl bg-surface-container-low p-space-md",
            )}
            data-testid="skill-grammar"
          >
            <div
              className={cn(
                "flex items-center justify-between py-space-xs font-body-default text-body-default",
                !fullWidth && "border-t border-outline-variant/20",
              )}
            >
              <div className="flex items-center gap-2">
                <MaterialIcon name="spellcheck" size={20} className="text-teal" />
                <span className="font-semibold text-on-surface">Ngữ pháp (Grammar):</span>
              </div>
              <span className="text-[16px] font-bold text-on-surface">
                {grammarProfile ? `${grammarCorrect}/${grammarTotal} câu` : "—"}
              </span>
            </div>
          </div>
        </div>

        <p className="border-t border-outline-variant/15 pt-2 text-body-sm text-outline italic">
          * Ghi chú: Mô hình Rasch 1PL đơn chiều đo năng lực tổng thể; số câu từng kỹ năng chỉ thống
          kê số lượng câu đúng/sai, không gán nhãn CEFR độc lập.
        </p>
      </section>

      {/* KHỐI 4: CHỦ ĐỀ CẦN CẢI THIỆN */}
      <section
        className="flex flex-col gap-space-md rounded-xl bg-surface-container-lowest p-space-lg shadow-sm"
        data-testid="error-patterns"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-space-sm">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-error-container/60 text-error">
              <MaterialIcon name="troubleshoot" size={20} />
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">
                Chủ Đề Cần Cải Thiện
              </h2>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Phân tích lỗi sai thích ứng định vị lỗ hổng kiến thức
              </p>
            </div>
          </div>
        </div>

        {/* Error Pattern List */}
        <div className="overflow-hidden rounded-lg bg-surface">
          <div className="flex flex-col gap-space-md p-space-md">
            {errorPatterns.length === 0 ? (
              <p className="py-3 text-center text-body-default text-on-surface-variant italic">
                Bạn không có chủ đề sai lặp lại nào trong đợt làm bài này.
              </p>
            ) : (
              errorPatterns.map((e) => {
                const isHigh = e.severity === "HIGH";
                const isMedium = e.severity === "MEDIUM";
                return (
                  <div
                    key={e.key}
                    className="flex flex-col justify-between gap-space-sm rounded-lg bg-surface-container-lowest p-space-md shadow-xs sm:flex-row sm:items-center"
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-label-primary text-label-primary font-semibold text-on-surface">
                          {e.topicTitle}
                        </span>
                        <span className="rounded-full bg-surface-container px-2 py-0.5 font-label-tag text-[11px] text-on-surface-variant">
                          {e.skill}
                        </span>
                      </div>
                      <p className="font-body-sm text-body-sm text-on-surface-variant">
                        Làm đúng:{" "}
                        <span className="font-bold text-on-surface">
                          {e.correct}/{e.attempted} câu
                        </span>{" "}
                        (Tỉ lệ sai {e.errorPct}%)
                      </p>
                    </div>

                    <div className="flex items-center self-start sm:self-center">
                      {isHigh ? (
                        <span className="flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 font-label-tag text-label-tag font-bold text-rose-700">
                          <MaterialIcon name="priority_high" size={16} />
                          Nghiêm trọng
                        </span>
                      ) : isMedium ? (
                        <span className="flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 font-label-tag text-label-tag font-bold text-amber-800">
                          <MaterialIcon name="warning" size={16} />
                          Trung bình
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 rounded-full bg-secondary-container/40 px-3 py-1 font-label-tag text-label-tag font-bold text-on-secondary-container">
                          <MaterialIcon name="info" size={16} />
                          Nhẹ
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* KHỐI 5: GỢI Ý HỌC TẬP TỪ AI */}
      {recommendations.length > 0 && (
        <section
          className="flex flex-col gap-space-md rounded-xl bg-surface-container-lowest p-space-lg shadow-sm"
          data-testid="recommendations"
        >
          <div className="flex items-center gap-space-sm">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-fixed text-primary">
              <MaterialIcon name="psychology" size={20} />
            </div>
            <div>
              <h2 className="font-headline-md text-headline-md font-semibold text-on-surface">
                Gợi Ý Lộ Trình Cải Thiện Từ AI
              </h2>
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Đề xuất cá nhân hóa dựa trên phân tích lỗi làm bài
              </p>
            </div>
          </div>

          <div className="rounded-lg bg-surface p-space-md">
            <ul className="flex flex-col gap-space-sm font-body-default text-body-default text-on-surface">
              {recommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-space-sm">
                  <MaterialIcon
                    name="check_circle"
                    size={18}
                    className="mt-0.5 shrink-0 text-primary-container"
                  />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* KHỐI 6: CHÂN TRANG ĐIỀU HƯỚNG */}
      {showFooter && (
        <div className="flex flex-col items-center gap-space-md pt-space-xs pb-space-2xl">
          {onOpenReview ? (
            <Button
              type="button"
              data-testid="open-review"
              onClick={() => onOpenReview(result.sessionId)}
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary-container font-label-primary text-label-primary font-semibold text-on-primary shadow-sm transition-all hover:bg-primary active:scale-[0.99]"
            >
              <MaterialIcon name="assignment" size={20} />
              <span>Xem giải thích chi tiết đáp án</span>
            </Button>
          ) : (
            <Button
              asChild
              data-testid="open-review"
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary-container font-label-primary text-label-primary font-semibold text-on-primary shadow-sm transition-all hover:bg-primary active:scale-[0.99]"
            >
              <Link href={`/student/results/${result.sessionId}/review`}>
                <MaterialIcon name="assignment" size={20} />
                <span>Xem giải thích chi tiết đáp án</span>
              </Link>
            </Button>
          )}

          {showBackHome && (
            <Button
              asChild
              variant="ghost"
              data-testid="back-home"
              className="flex items-center gap-1.5 py-space-xs font-label-primary text-label-primary font-medium text-on-surface-variant transition-colors hover:text-primary"
            >
              <Link href="/student/dashboard">
                <MaterialIcon name="arrow_back" size={18} />
                <span>Về trang chủ sinh viên</span>
              </Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
