"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { getItem } from "@/lib/api/endpoints";
import { OPTION_KEYS, type OptionKey, type RawExplanation } from "@/lib/api/types";
import { parseExplanation } from "@/lib/explanation";

export interface ComparableItem {
  id: string;
  content: string;
  options?: Partial<Record<OptionKey, string>> | Record<string, string> | null;
  correctAnswer: string;
  skill?: string | null;
  cefrTarget?: string | null;
  topicTag?: string | null;
  irtB?: number | null;
  status?: string | null;
  explanation?: RawExplanation;
}

interface DuplicateCompareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentItem: ComparableItem | null;
  suspectedDuplicateId: string | null;
}

const ITEM_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Chờ duyệt vòng 1",
  FIRST_APPROVED: "Đã duyệt vòng 1",
  SECOND_APPROVED: "Đã xác nhận vòng 2",
  FINAL_APPROVED: "Đã vào ngân hàng",
  REJECTED: "Giảng viên đã loại",
  AI_REJECTED: "AI đã loại",
};

const SKILL_LABELS: Record<string, string> = {
  VOCABULARY: "Từ vựng",
  GRAMMAR: "Ngữ pháp",
};

function ItemComparisonCard({
  title,
  badgeClassName,
  item,
}: {
  title: string;
  badgeClassName: string;
  item: ComparableItem;
}) {
  const parsedExplanation = parseExplanation(item.explanation);
  const options = item.options ?? {};

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <Badge variant="outline" className={badgeClassName}>
          {title}
        </Badge>
        {item.status && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {ITEM_STATUS_LABELS[item.status] ?? item.status}
          </span>
        )}
      </div>

      <div className="text-xs text-slate-500">
        <span className="font-medium text-slate-600">Mã câu:</span>{" "}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800 break-all">
          {item.id}
        </code>
      </div>

      <div className="flex flex-wrap gap-2 text-xs text-slate-600">
        {item.skill && (
          <span className="rounded bg-slate-50 px-2 py-0.5 border border-slate-200">
            {SKILL_LABELS[item.skill] ?? item.skill}
          </span>
        )}
        {item.cefrTarget && (
          <span className="rounded bg-slate-50 px-2 py-0.5 border border-slate-200">
            CEFR: {item.cefrTarget}
          </span>
        )}
        {typeof item.irtB === "number" && (
          <span className="rounded bg-slate-50 px-2 py-0.5 border border-slate-200">
            b = {item.irtB.toFixed(2)}
          </span>
        )}
        {item.topicTag && (
          <span className="rounded bg-slate-50 px-2 py-0.5 border border-slate-200">
            Chủ đề: {item.topicTag}
          </span>
        )}
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nội dung</p>
        <p className="mt-1 whitespace-pre-wrap text-sm font-medium text-slate-900">
          {item.content}
        </p>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Phương án</p>
        <ul className="mt-1.5 space-y-1.5">
          {OPTION_KEYS.map((key: OptionKey) => {
            const value = options[key];
            if (value === undefined) return null;
            const isCorrect = key === item.correctAnswer;
            return (
              <li
                key={key}
                className={`rounded-lg border px-2.5 py-1.5 text-sm ${
                  isCorrect
                    ? "border-emerald-300 bg-emerald-50 font-medium text-emerald-950"
                    : "border-slate-200 bg-slate-50/50 text-slate-700"
                }`}
              >
                <span className="font-semibold">{key}.</span> {value}
                {isCorrect && (
                  <span className="ml-2 text-xs font-semibold text-emerald-700">✓ Đáp án</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Giải thích</p>
        {parsedExplanation?.general ? (
          <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
            {parsedExplanation.general}
          </p>
        ) : (
          <p className="mt-1 text-xs italic text-slate-400">Chưa có giải thích.</p>
        )}
      </div>
    </div>
  );
}

export function DuplicateCompareModal({
  open,
  onOpenChange,
  currentItem,
  suspectedDuplicateId,
}: DuplicateCompareModalProps) {
  const duplicateQuery = useQuery({
    queryKey: ["item-compare", suspectedDuplicateId],
    queryFn: ({ signal }) => getItem(suspectedDuplicateId!, signal),
    enabled: open && Boolean(suspectedDuplicateId),
    retry: false,
  });

  const duplicateItem: ComparableItem | null = duplicateQuery.data
    ? {
        id: duplicateQuery.data.id,
        content: duplicateQuery.data.content,
        options: duplicateQuery.data.options,
        correctAnswer: duplicateQuery.data.correctAnswer,
        skill: duplicateQuery.data.skill,
        cefrTarget: duplicateQuery.data.cefrTarget,
        topicTag: duplicateQuery.data.topicTag,
        irtB: duplicateQuery.data.irtB,
        status: duplicateQuery.data.status,
        explanation: duplicateQuery.data.explanation,
      }
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] w-full max-w-4xl overflow-y-auto bg-slate-50 p-5 sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>So sánh 2 câu hỏi nghi trùng</DialogTitle>
          <DialogDescription>
            Đối chiếu trực tiếp nội dung, phương án, đáp án và lời giải giữa câu hiện tại với câu bị
            nghi trùng.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {currentItem ? (
            <ItemComparisonCard
              title="Câu hiện tại"
              badgeClassName="border-blue-300 bg-blue-50 text-blue-800"
              item={currentItem}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
              Không có dữ liệu câu hiện tại.
            </div>
          )}

          {duplicateQuery.isPending ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="mb-3 text-xs font-medium text-slate-500">
                Đang tải câu nghi trùng ({suspectedDuplicateId})...
              </p>
              <LoadingBlock rows={5} />
            </div>
          ) : duplicateQuery.isError ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <ErrorBlock
                error={duplicateQuery.error}
                onRetry={() => void duplicateQuery.refetch()}
              />
            </div>
          ) : duplicateItem ? (
            <ItemComparisonCard
              title="Câu nghi trùng"
              badgeClassName="border-amber-300 bg-amber-50 text-amber-800"
              item={duplicateItem}
            />
          ) : null}
        </div>

        <DialogFooter className="mt-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Đóng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
