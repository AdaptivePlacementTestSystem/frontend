export const checkpointLabels: Record<string, string> = {
  C1: "Kiểm tra sau sinh AI",
  C2: "Kiểm tra sau import",
  C3: "Kiểm tra cuối trước khi vào ngân hàng",
};

export const checkReasonLabels: Record<string, string> = {
  INDEPENDENT_ANSWER_CHECKED: "AI đã kiểm tra đáp án độc lập (đạt)",
  INDEPENDENT_ANSWER_MISMATCH: "AI nghi ngờ đáp án hoặc lời giải chưa khớp",
  DUPLICATE_EXACT: "Trùng hoàn toàn với câu hỏi đã có",
  DUPLICATE_NEAR: "Trùng gần như hoàn toàn với câu hỏi đã có (loại tự động)",
  DUPLICATE_NEAR_SUSPECT: "Nghi trùng nội dung với câu hỏi khác",
  DUPLICATE_SEMANTIC_SUSPECT: "Nghi trùng ngữ nghĩa với câu hỏi khác",
  DUPLICATE_IN_BATCH: "Trùng với câu hỏi khác trong cùng lô",
  DUPLICATE_IN_FILE: "Trùng với câu hỏi khác trong cùng tệp import",
  CONTENT_REQUIRED: "Thiếu nội dung câu hỏi",
  EXPLANATION_REQUIRED: "Thiếu lời giải thích",
  OPTIONS_INVALID: "Thiếu hoặc sai định dạng 4 phương án A–D",
  OPTIONS_DUPLICATE: "Có phương án A–D bị trùng nhau",
  ANSWER_INVALID: "Đáp án đúng không hợp lệ (chỉ nhận A, B, C hoặc D)",
  SKILL_INVALID: "Kỹ năng không hợp lệ",
  SKILL_MISMATCH: "Kỹ năng không khớp với lô",
  CEFR_INVALID: "Mức CEFR không hợp lệ",
  CEFR_MISMATCH: "Mức CEFR không khớp với lô",
  TOPIC_INVALID: "Chủ đề không hợp lệ hoặc vượt quá 50 ký tự",
  IRT_B_INVALID: "Độ khó IRT ngoài khoảng [-4, +4]",
  CANDIDATE_INVALID: "Dữ liệu câu hỏi không đúng cấu trúc",
};

export interface FormattedCheckItem {
  key: string;
  checkpointLabel: string;
  reasonText: string;
  suspectedDuplicateId?: string | null;
  level: string;
}

/** Chuyển kết quả kiểm tra sang tiếng Việt dễ hiểu và gộp bỏ các dòng lặp giống nhau. */
export function formatCheckResults(
  checkResults:
    | Array<{
        checkpoint: string;
        level: string;
        reasonCodes: string[];
        suspectedDuplicateId?: string | null;
      }>
    | undefined,
): FormattedCheckItem[] {
  if (!checkResults?.length) return [];
  const seen = new Set<string>();
  const formatted: FormattedCheckItem[] = [];
  for (const check of checkResults) {
    const filteredCodes = check.reasonCodes.includes("INDEPENDENT_ANSWER_MISMATCH")
      ? check.reasonCodes.filter((code) => code !== "INDEPENDENT_ANSWER_CHECKED")
      : check.reasonCodes;
    const reasonText = filteredCodes.map((code) => checkReasonLabels[code] ?? code).join("; ");
    const checkpointLabel = checkpointLabels[check.checkpoint] ?? check.checkpoint;
    const dedupKey = `${check.checkpoint}|${check.level}|${reasonText}|${check.suspectedDuplicateId ?? ""}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    formatted.push({
      key: dedupKey,
      checkpointLabel,
      reasonText,
      suspectedDuplicateId: check.suspectedDuplicateId,
      level: check.level,
    });
  }
  return formatted;
}
