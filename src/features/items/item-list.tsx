"use client";

import Link from "next/link";
import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MaterialIcon } from "@/components/ui/material-icon";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { NativeSelect } from "@/components/layout/native-select";
import { listItems } from "@/lib/api/endpoints";
import type { CefrTarget, ItemFilters, ItemRow } from "@/lib/api/types";
import { CEFR_COLORS, ITEM_STATUS_COLORS } from "@/lib/ui/badge-colors";
import {
  CEFR_LEVELS,
  ITEM_BATCH_SOURCES,
  ITEM_STATUSES,
  SKILLS,
  type ItemBatchSourceValue as ItemBatchSource,
  type ItemStatusValue as ItemStatus,
  type SkillValue as Skill,
} from "@apt/shared-types";
import { vi } from "@/messages/vi";

const PAGE_SIZE = 10;
const CEFR_TARGETS: readonly CefrTarget[] = CEFR_LEVELS;
/** `AI_REJECTED` chỉ Admin thấy (SRS 9b.16, 15.3) — không đưa vào bộ lọc của Giảng viên. */
const TEACHER_STATUSES: readonly ItemStatus[] = ITEM_STATUSES.filter((s) => s !== "AI_REJECTED");

export function ItemList() {
  const [filters, setFilters] = useState<ItemFilters>({ page: 1, limit: PAGE_SIZE });
  const [search, setSearch] = useState("");
  const q = useQuery({
    queryKey: ["items", filters],
    queryFn: ({ signal }) => listItems(filters, signal),
    placeholderData: keepPreviousData,
  });

  // Đổi bộ lọc ⇒ về trang 1
  const set = (patch: Partial<ItemFilters>) => setFilters((f) => ({ ...f, ...patch, page: 1 }));
  const page = filters.page ?? 1;
  const items: ItemRow[] = Array.isArray(q.data)
    ? (q.data as unknown as ItemRow[])
    : Array.isArray(q.data?.data)
      ? q.data.data
      : [];
  const total = Array.isArray(q.data)
    ? (q.data as unknown as ItemRow[]).length
    : (q.data?.total ?? items.length);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-space-lg pb-space-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-headline-lg text-headline-lg font-bold tracking-tight text-on-surface">
            {vi.items.title}
          </h1>
          <p className="mt-1 font-body-default text-body-default text-on-surface-variant">
            Tra cứu danh mục câu hỏi khảo thí thích ứng CAT theo kỹ năng, mức CEFR và trạng thái
            duyệt.
          </p>
        </div>
        <span className="rounded-xl bg-surface-container-lowest px-4 py-2 font-body-sm text-body-sm font-medium text-on-surface-variant shadow-sm">
          Tổng số: <strong className="text-on-surface">{total}</strong> câu hỏi
        </span>
      </div>

      {/* Bộ lọc */}
      <form
        className="grid gap-3 rounded-xl bg-surface-container-lowest p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-6"
        onSubmit={(e) => {
          e.preventDefault();
          set({ q: search.trim() || undefined });
        }}
      >
        <div className="space-y-1.5 lg:col-span-2">
          <Label htmlFor="f-q" className="font-label-tag text-label-tag text-on-surface-variant">
            {vi.items.search}
          </Label>
          <Input
            id="f-q"
            value={search}
            placeholder="Nhập từ khóa nội dung câu hỏi..."
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 rounded-lg bg-surface-container-low"
            data-testid="filter-q"
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="f-skill"
            className="font-label-tag text-label-tag text-on-surface-variant"
          >
            {vi.items.skill}
          </Label>
          <NativeSelect
            id="f-skill"
            value={filters.skill ?? ""}
            onChange={(e) => set({ skill: (e.target.value || undefined) as Skill | undefined })}
          >
            <option value="">{vi.items.all}</option>
            {SKILLS.map((s) => (
              <option key={s} value={s}>
                {vi.skill[s]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="f-cefr" className="font-label-tag text-label-tag text-on-surface-variant">
            CEFR
          </Label>
          <NativeSelect
            id="f-cefr"
            value={filters.cefr ?? ""}
            onChange={(e) => set({ cefr: (e.target.value || undefined) as CefrTarget | undefined })}
          >
            <option value="">{vi.items.all}</option>
            {CEFR_TARGETS.map((c) => (
              <option key={c} value={c}>
                {vi.cefrLevel[c]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="f-status"
            className="font-label-tag text-label-tag text-on-surface-variant"
          >
            {vi.items.status}
          </Label>
          <NativeSelect
            id="f-status"
            data-testid="filter-status"
            value={filters.status ?? ""}
            onChange={(e) =>
              set({ status: (e.target.value || undefined) as ItemStatus | undefined })
            }
          >
            <option value="">{vi.items.all}</option>
            {TEACHER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {vi.itemStatus[s]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="f-source"
            className="font-label-tag text-label-tag text-on-surface-variant"
          >
            {vi.items.source}
          </Label>
          <div className="flex gap-2">
            <NativeSelect
              id="f-source"
              value={filters.source ?? ""}
              onChange={(e) =>
                set({ source: (e.target.value || undefined) as ItemBatchSource | undefined })
              }
            >
              <option value="">{vi.items.all}</option>
              {ITEM_BATCH_SOURCES.map((s) => (
                <option key={s} value={s}>
                  {vi.itemSource[s]}
                </option>
              ))}
            </NativeSelect>
            <Button
              type="submit"
              className="h-10 shrink-0 cursor-pointer rounded-lg bg-primary-container px-4 font-semibold text-on-primary hover:bg-primary"
            >
              <MaterialIcon name="search" size={18} />
              <span className="sr-only">{vi.students.search}</span>
            </Button>
          </div>
        </div>
      </form>

      {/* Bảng dữ liệu */}
      {q.isPending ? (
        <LoadingBlock rows={5} />
      ) : q.isError ? (
        <ErrorBlock error={q.error} onRetry={() => q.refetch()} />
      ) : items.length === 0 ? (
        <div className="rounded-xl bg-surface-container-lowest p-space-xl shadow-sm">
          <EmptyBlock text={vi.items.empty} />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-surface-container-lowest shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left" data-testid="items-table">
              <thead>
                <tr className="h-12 bg-surface-container-low/70 font-label-tag text-label-tag tracking-wider text-on-surface-variant uppercase">
                  <th className="px-space-md">{vi.items.content}</th>
                  <th className="px-space-sm">{vi.items.skill}</th>
                  <th className="px-space-sm text-center">CEFR</th>
                  <th className="px-space-sm">{vi.items.status}</th>
                  <th className="px-space-sm">{vi.items.source}</th>
                  <th className="px-space-sm text-right">{vi.items.b}</th>
                  <th className="px-space-md text-right">
                    <span className="sr-only">{vi.items.view}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20 font-body-sm text-body-sm">
                {items.map((it) => {
                  const cefrSwatch = CEFR_COLORS[it.cefrTarget];
                  const statusSwatch = ITEM_STATUS_COLORS[it.status];
                  return (
                    <tr
                      key={it.id}
                      data-testid="item-row"
                      className="h-14 transition-colors hover:bg-surface-container-low/50"
                    >
                      <td className="max-w-xs truncate px-space-md py-3 font-medium text-on-surface">
                        {it.content}
                      </td>
                      <td className="px-space-sm py-3 whitespace-nowrap text-on-surface-variant">
                        {vi.skill[it.skill]}
                      </td>
                      <td className="px-space-sm py-3 text-center whitespace-nowrap">
                        <span
                          className="inline-flex min-w-[44px] items-center justify-center rounded-full px-2.5 py-0.5 font-label-tag text-label-tag font-bold"
                          style={{ backgroundColor: cefrSwatch.bg, color: cefrSwatch.fg }}
                        >
                          {vi.cefrLevel[it.cefrTarget]}
                        </span>
                      </td>
                      <td className="px-space-sm py-3 whitespace-nowrap">
                        <span
                          className="inline-flex items-center rounded-full px-2.5 py-0.5 font-label-tag text-label-tag font-semibold"
                          style={{ backgroundColor: statusSwatch.bg, color: statusSwatch.fg }}
                        >
                          {vi.itemStatus[it.status]}
                        </span>
                      </td>
                      <td className="px-space-sm py-3 whitespace-nowrap text-on-surface-variant">
                        {(it.source && vi.itemSource[it.source]) ?? it.source ?? "—"}
                      </td>
                      <td className="px-space-sm py-3 text-right font-mono whitespace-nowrap text-on-surface">
                        {typeof it.irtB === "number" ? it.irtB.toFixed(1) : (it.irtB ?? "—")}
                      </td>
                      <td className="px-space-md py-3 text-right whitespace-nowrap">
                        <Link
                          className="inline-flex items-center gap-1 font-label-primary text-body-sm font-semibold text-primary-container hover:text-primary hover:underline"
                          href={`/teacher/items/${it.id}`}
                        >
                          <span>{vi.items.view}</span>
                          <MaterialIcon name="arrow_forward" size={16} />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-outline-variant/15 bg-surface-container-low/40 px-space-md py-3 text-body-sm">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setFilters((f) => ({ ...f, page: page - 1 }))}
              className="h-9 rounded-lg px-3"
            >
              <MaterialIcon name="chevron_left" size={16} className="mr-1" />
              {vi.items.prev}
            </Button>
            <span data-testid="page-info" className="font-medium text-on-surface-variant">
              Trang <strong className="text-on-surface">{page}</strong> / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setFilters((f) => ({ ...f, page: page + 1 }))}
              className="h-9 rounded-lg px-3"
            >
              {vi.items.next}
              <MaterialIcon name="chevron_right" size={16} className="ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
