"use client";

import { MaterialIcon } from "@/components/ui/material-icon";
import { vi } from "@/messages/vi";

interface DueBadgeProps {
  dueAt: string | Date | null | undefined;
  showDate?: boolean;
}

export function DueBadge({ dueAt, showDate = true }: DueBadgeProps) {
  if (!dueAt) return null;

  const dueDate = new Date(dueAt);
  if (isNaN(dueDate.getTime())) return null;

  const now = new Date();
  const diffMs = dueDate.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  const formattedDate = new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dueDate);

  const pillClass =
    diffMs < 0
      ? "bg-error-container text-error"
      : diffHours <= 24
        ? "bg-amber-100 text-amber-800"
        : "bg-surface-container-high text-primary";

  const statusText =
    diffMs < 0 ? vi.tasks.overdue : diffHours <= 24 ? "Hạn trong 24h" : `Còn ${diffDays} ngày`;

  return (
    <div className="flex shrink-0 flex-col items-start gap-1 md:items-end" data-testid="due-badge">
      <div
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-label-tag text-label-tag font-semibold ${pillClass}`}
      >
        <MaterialIcon name="schedule" size={16} />
        <span>{statusText}</span>
      </div>
      {showDate && (
        <span className="font-body-sm text-body-sm text-on-surface-variant">
          {vi.tasks.dueAtLabel} {formattedDate}
        </span>
      )}
    </div>
  );
}
