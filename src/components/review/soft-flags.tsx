"use client";

import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  DuplicateCompareModal,
  type ComparableItem,
} from "@/components/review/duplicate-compare-modal";
import { MaterialIcon } from "@/components/ui/material-icon";
import type { ItemFlag } from "@/lib/api/types";

interface SoftFlagsProps {
  flags?: ItemFlag[];
  currentItem?: ComparableItem | null;
}

const REASON_LABELS: Record<string, string> = {
  DUPLICATE_SUSPECTED: "Gần giống một câu trong ngân hàng",
  DUPLICATE_EXACT: "Trùng khớp hoàn toàn với câu hỏi đã có trong ngân hàng",
  DUPLICATE_NEAR: "Gần trùng với câu hỏi đã có trong ngân hàng (T2)",
  DUPLICATE_NEAR_SUSPECT: "Nghi ngờ gần giống một câu trong ngân hàng (T2)",
  DUPLICATE_SEMANTIC_SUSPECT: "Nghi ngờ trùng ngữ nghĩa với câu đã có trong ngân hàng (T3)",
  INDEPENDENT_ANSWER_MISMATCH: "AI giải độc lập (G5) cho đáp án khác với đáp án gốc",
  INDEPENDENT_ANSWER_CHECKED: "AI giải độc lập (G5) trùng khớp đáp án",
  DISTRACTOR_HOMOGENEITY: "Các phương án nhiễu có độ dài hoặc ngữ nghĩa chưa đồng đều",
  WORD_COUNT_OUT_OF_RANGE: "Độ dài câu hỏi vượt phạm vi tiêu chuẩn",
  EXPLANATION_TOO_BRIEF: "Giải thích đáp án còn quá ngắn",
  CEFR_TARGET_MISMATCH: "Độ khó câu hỏi có thể lệch so với mức CEFR mục tiêu",
};

export interface DeduplicatedReason {
  code: string;
  suspectedDuplicateId?: string | null;
}

/** Lọc bỏ cờ PASS/HARD và dấu kiểm tra độc lập (G5 đạt) trước khi hiển thị cảnh báo mềm. */
export function extractDisplaySoftFlags(flags?: ItemFlag[]): DeduplicatedReason[] {
  if (!flags || flags.length === 0) return [];

  // Khử trùng lặp các mã cảnh báo từ nhiều lần kiểm tra trước khi hiển thị
  const seen = new Set<string>();
  const uniqueReasons: DeduplicatedReason[] = [];
  for (const flag of flags) {
    if (flag.level === "PASS" || flag.level === "HARD") continue;
    for (const code of flag.reasonCodes) {
      if (code === "INDEPENDENT_ANSWER_CHECKED") continue;
      const dupId = code.startsWith("DUPLICATE_") ? (flag.suspectedDuplicateId ?? "") : "";
      const key = `${code}::${dupId}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueReasons.push({
          code,
          suspectedDuplicateId: flag.suspectedDuplicateId,
        });
      }
    }
  }
  return uniqueReasons;
}

export function SoftFlags({ flags, currentItem }: SoftFlagsProps) {
  const [compareDuplicateId, setCompareDuplicateId] = useState<string | null>(null);
  const uniqueReasons = extractDisplaySoftFlags(flags);

  if (uniqueReasons.length === 0) return null;

  return (
    <div className="mb-2" data-testid="review-flags">
      <Alert
        variant="default"
        className="rounded-xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-amber-900 shadow-xs"
      >
        <div className="flex items-start gap-2.5">
          <MaterialIcon name="warning" size={20} className="mt-0.5 shrink-0 text-amber-600" />
          <div className="min-w-0 flex-1 space-y-1">
            <AlertTitle className="text-body-sm font-semibold text-amber-900">
              Cảnh báo mềm (Gợi ý kiểm tra — {uniqueReasons.length} lưu ý)
            </AlertTitle>
            <AlertDescription className="space-y-1 text-body-sm text-amber-800">
              {uniqueReasons.map((item) => (
                <div
                  key={`${item.code}-${item.suspectedDuplicateId ?? ""}`}
                  className="flex flex-wrap items-center gap-1.5"
                >
                  <span>• {REASON_LABELS[item.code] || item.code}</span>
                  {item.suspectedDuplicateId &&
                    item.code.startsWith("DUPLICATE_") &&
                    (currentItem ? (
                      <button
                        type="button"
                        onClick={() => setCompareDuplicateId(item.suspectedDuplicateId!)}
                        className="inline-flex cursor-pointer items-center rounded border border-amber-400 bg-white/90 px-1.5 py-0.5 font-mono text-[11px] font-medium text-amber-900 underline decoration-amber-400 underline-offset-2 transition-colors hover:bg-amber-100"
                        title="Bấm để so sánh 2 câu hỏi"
                      >
                        Mã câu nghi trùng: {item.suspectedDuplicateId}
                      </button>
                    ) : (
                      <Badge
                        variant="outline"
                        className="border-amber-400 bg-white/70 px-1.5 py-0 text-[11px] font-medium text-amber-800"
                      >
                        Mã câu nghi trùng: {item.suspectedDuplicateId.slice(0, 8)}...
                      </Badge>
                    ))}
                </div>
              ))}
            </AlertDescription>
          </div>
        </div>
      </Alert>
      {currentItem && (
        <DuplicateCompareModal
          open={Boolean(compareDuplicateId)}
          onOpenChange={(open) => {
            if (!open) setCompareDuplicateId(null);
          }}
          currentItem={currentItem}
          suspectedDuplicateId={compareDuplicateId}
        />
      )}
    </div>
  );
}
