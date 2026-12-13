"use client";

import { useQuery } from "@tanstack/react-query";
import { ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { MaterialIcon } from "@/components/ui/material-icon";
import { getResult } from "@/lib/api/endpoints";
import { ApiError } from "@/lib/api/errors";
import { vi } from "@/messages/vi";
import { ResultCard } from "./result-card";

export function ResultView({ sessionId }: { sessionId: string }) {
  const q = useQuery({
    queryKey: ["result", sessionId],
    queryFn: ({ signal }) => getResult(sessionId, signal),
    retry: false,
    refetchInterval: (query) =>
      query.state.error instanceof ApiError && query.state.error.code === "PROFILE_PENDING"
        ? 2000
        : false,
  });

  if (q.isPending) return <LoadingBlock rows={5} />;
  if (q.isError) {
    if (q.error instanceof ApiError && q.error.code === "PROFILE_PENDING") {
      return (
        <div
          data-testid="result-pending"
          className="flex flex-col items-center justify-center space-y-3 py-16 text-center"
        >
          <MaterialIcon name="progress_activity" size={32} className="animate-spin text-primary" />
          <p className="text-base font-medium text-on-surface">{vi.result.pending}</p>
          <p className="text-body-sm text-on-surface-variant">
            Hệ thống đang tổng hợp dữ liệu và sinh phân tích năng lực từ thuật toán CAT...
          </p>
        </div>
      );
    }
    return <ErrorBlock error={q.error} onRetry={() => q.refetch()} />;
  }

  return <ResultCard result={q.data} />;
}
