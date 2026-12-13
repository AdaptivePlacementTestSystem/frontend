"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MaterialIcon } from "@/components/ui/material-icon";
import { cn } from "@/lib/utils";
import { vi } from "@/messages/vi";

interface TasksTabsProps {
  pendingReviews?: number;
  pendingConfirms?: number;
}

export function TasksTabs({ pendingReviews = 0, pendingConfirms = 0 }: TasksTabsProps) {
  const pathname = usePathname();
  const isReviews = pathname.includes("/teacher/tasks/reviews");
  const isConfirms = pathname.includes("/teacher/tasks/confirms");

  return (
    <div
      className="rounded-xl bg-surface-container-lowest px-space-md pt-space-xs shadow-sm"
      data-testid="tasks-tabs"
    >
      <div className="flex items-center gap-space-lg overflow-x-auto">
        <Link
          href="/teacher/tasks/reviews"
          className={cn(
            "relative flex items-center gap-2 px-space-xs py-space-md font-label-primary text-label-primary whitespace-nowrap transition-colors",
            isReviews
              ? "font-bold text-primary"
              : "font-medium text-on-surface-variant hover:text-on-surface",
          )}
          data-testid="tab-reviews"
        >
          <MaterialIcon name="assignment_turned_in" size={20} />
          <span>{vi.tasks.reviewsTab}</span>
          {pendingReviews > 0 && (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 font-label-tag text-label-tag",
                isReviews
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container-high text-on-surface",
              )}
            >
              {pendingReviews}
            </span>
          )}
          {isReviews && (
            <div className="absolute right-0 bottom-0 left-0 h-[3px] rounded-t-full bg-primary" />
          )}
        </Link>

        <Link
          href="/teacher/tasks/confirms"
          className={cn(
            "relative flex items-center gap-2 px-space-xs py-space-md font-label-primary text-label-primary whitespace-nowrap transition-colors",
            isConfirms
              ? "font-bold text-primary"
              : "font-medium text-on-surface-variant hover:text-on-surface",
          )}
          data-testid="tab-confirms"
        >
          <MaterialIcon name="rate_review" size={20} />
          <span>{vi.tasks.confirmsTab}</span>
          {pendingConfirms > 0 && (
            <span
              className={cn(
                "rounded-full px-2 py-0.5 font-label-tag text-label-tag",
                isConfirms
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container-high text-on-surface",
              )}
            >
              {pendingConfirms}
            </span>
          )}
          {isConfirms && (
            <div className="absolute right-0 bottom-0 left-0 h-[3px] rounded-t-full bg-primary" />
          )}
        </Link>
      </div>
    </div>
  );
}
