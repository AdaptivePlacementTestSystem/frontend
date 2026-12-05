import type {
  CefrLevelValue as CefrLevel,
  ItemStatusValue as ItemStatus,
  SkillValue as Skill,
} from "@apt/shared-types";
import type { ReviewItemDetail } from "@/lib/api/types";
import { CEFR_COLORS, ITEM_STATUS_COLORS } from "@/lib/ui/badge-colors";
import { formatTopicLabel } from "@/lib/ui/topic-labels";
import { vi } from "@/messages/vi";

const CEFR_LABEL_MAP: Record<string, string> = {
  PRE_A1: "Pre-A1 - Beginner",
  A1: "A1 - Elementary",
  A2: "A2 - Pre-Intermediate",
  B1: "B1 - Intermediate",
  B2: "B2 - Upper-Intermediate",
  C1_PLUS: "C1+ - Advanced",
};

interface ReviewItemMetaBarProps {
  index: number;
  total: number;
  item: ReviewItemDetail;
  showIrtB?: boolean;
  reviewerName?: string;
  testId?: string;
}

/** Thanh siêu dữ liệu tâm trắc học dùng chung cho màn S11 (Duyệt) và S35 (Thẩm định). */
export function ReviewItemMetaBar({
  index,
  total,
  item,
  showIrtB = false,
  reviewerName,
  testId,
}: ReviewItemMetaBarProps) {
  const skillLabel = vi.skill[item.skill as Skill] ?? item.skill;
  const cefrSwatch = CEFR_COLORS[item.cefrTarget as CefrLevel] ?? CEFR_COLORS.B1;
  const statusLabel = vi.itemStatus[item.status as ItemStatus] ?? item.status;
  const statusSwatch = ITEM_STATUS_COLORS[item.status as ItemStatus] ?? ITEM_STATUS_COLORS.DRAFT;
  const topicLabel = formatTopicLabel(item.topicTag);

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-space-md rounded-xl bg-surface-container-low p-space-md"
      data-testid={testId}
    >
      <div className="flex flex-wrap items-center gap-x-space-md gap-y-2">
        <div className="flex items-center gap-1.5">
          <span className="font-body-sm text-body-sm text-on-surface-variant">Câu:</span>
          <span className="font-label-primary text-label-primary font-bold text-on-surface">
            #{index + 1} / {total}
          </span>
        </div>
        <span className="h-3 w-px bg-outline-variant/60" />
        <div className="flex items-center gap-1.5">
          <span className="font-body-sm text-body-sm text-on-surface-variant">Kỹ năng:</span>
          <span className="font-label-primary text-label-primary font-semibold text-on-surface">
            {skillLabel}
          </span>
        </div>
        <span className="h-3 w-px bg-outline-variant/60" />
        <div className="flex items-center gap-1.5">
          <span className="font-body-sm text-body-sm text-on-surface-variant">Khung CEFR:</span>
          <span
            className="rounded-full px-2.5 py-0.5 font-label-tag text-label-tag font-bold"
            style={{ backgroundColor: cefrSwatch.bg, color: cefrSwatch.fg }}
          >
            {CEFR_LABEL_MAP[item.cefrTarget] ?? item.cefrTarget}
          </span>
        </div>
        {showIrtB && (
          <>
            <span className="h-3 w-px bg-outline-variant/60" />
            <div className="flex items-center gap-1.5">
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                Độ khó IRT (b):
              </span>
              <span className="font-mono text-body-sm font-semibold text-on-surface">
                {item.irtB?.toFixed(2)}
              </span>
            </div>
          </>
        )}
        {reviewerName && (
          <>
            <span className="h-3 w-px bg-outline-variant/60" />
            <div className="flex items-center gap-1.5">
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                GV duyệt (vòng 1):
              </span>
              <span className="font-body-sm text-body-sm font-semibold text-on-surface">
                {reviewerName}
              </span>
            </div>
          </>
        )}
        {topicLabel && (
          <>
            <span className="h-3 w-px bg-outline-variant/60" />
            <div className="flex items-center gap-1.5">
              <span className="font-body-sm text-body-sm text-on-surface-variant">Chủ đề:</span>
              <span className="font-body-sm text-body-sm font-medium text-on-surface">
                {topicLabel}
              </span>
            </div>
          </>
        )}
      </div>

      <span
        className="rounded-full px-2.5 py-0.5 font-label-tag text-label-tag font-semibold"
        style={{ backgroundColor: statusSwatch.bg, color: statusSwatch.fg }}
      >
        {statusLabel}
      </span>
    </div>
  );
}
