import type { CefrLevelValue as CefrLevel } from "@apt/shared-types";
import { vi } from "@/messages/vi";

/**
 * Nhãn phụ tiếng Việt cho 6 mức CEFR — nguồn duy nhất dùng chung cho mọi màn
 * Student/Teacher (SRS 4.6). Không tự đặt nhãn riêng ở từng component.
 */
export const CEFR_SUB_LABELS: Record<CefrLevel, string> = {
  PRE_A1: "Vỡ lòng",
  A1: "Sơ cấp",
  A2: "Tiền trung cấp",
  B1: "Trung cấp",
  B2: "Trung cao cấp",
  C1_PLUS: "Cao cấp",
};

/**
 * Khoảng θ → CEFR đúng theo SRS v3.0 Mục 4.6 (giá trị đã chốt, không suy diễn thêm).
 * Dùng cho ghi chú báo cáo của Giảng viên; `vùng biên` là các mức ngoài phổ Item Bank.
 */
export const CEFR_THETA_RANGES: Record<CefrLevel, string> = {
  PRE_A1: "θ < -2,0 (vùng biên)",
  A1: "-2,0 ≤ θ < -1,0",
  A2: "-1,0 ≤ θ < 0,0",
  B1: "0,0 ≤ θ < 1,0",
  B2: "1,0 ≤ θ < 2,0",
  C1_PLUS: "θ ≥ 2,0 (vùng biên)",
};

/** Nhãn hiển thị đầy đủ, ví dụ `B1 - Trung cấp`. */
export function formatCefrLabel(level: CefrLevel): string {
  return `${vi.cefrLevel[level]} - ${CEFR_SUB_LABELS[level]}`;
}
