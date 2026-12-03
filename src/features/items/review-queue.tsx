"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { listItems } from "@/lib/api/endpoints";
import type { ItemRow } from "@/lib/api/types";
import { vi } from "@/messages/vi";

export function ReviewQueue() {
  // DC-32 / Q1–Q8: duyệt và xác nhận thực hiện tại Hộp việc GV (/teacher/tasks/reviews & /teacher/tasks/confirms); màn này chỉ xem danh sách tham khảo.
  const q = useQuery({
    queryKey: ["items", "queue"],
    queryFn: ({ signal }) => listItems({ status: "FIRST_APPROVED", page: 1, limit: 50 }, signal),
  });
  const queueItems: ItemRow[] = Array.isArray(q.data)
    ? (q.data as unknown as ItemRow[])
    : Array.isArray(q.data?.data)
      ? q.data.data
      : [];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">{vi.items.queueTitle}</h1>
      {q.isPending ? (
        <LoadingBlock />
      ) : q.isError ? (
        <ErrorBlock error={q.error} onRetry={() => q.refetch()} />
      ) : queueItems.length === 0 ? (
        <EmptyBlock text={vi.items.queueEmpty} />
      ) : (
        <ul className="space-y-3" data-testid="queue-list">
          {queueItems.map((it) => (
            <li key={it.id}>
              <Card>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{it.content}</p>
                    <p className="mt-1 flex gap-2 text-xs text-muted-foreground">
                      <Badge variant="secondary">{vi.skill[it.skill]}</Badge>
                      <span>{it.cefrTarget}</span>
                      <span>
                        {vi.items.b} = {it.irtB.toFixed(1)}
                      </span>
                      <Link className="underline" href={`/teacher/items/${it.id}`}>
                        {vi.items.view}
                      </Link>
                    </p>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
