"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Eye, X } from "lucide-react";
import { apiRequest } from "@/lib/api/client";
import type { paths } from "@/lib/api/schema";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { batchStatusLabels } from "./batch-detail";

type BankItems = paths["/api/v1/items"]["get"]["responses"][200]["content"]["application/json"];
type BankItem = BankItems["data"][number];

const PAGE_SIZE = 20;

/** Dùng hợp đồng GET /items của develop hiện tại ({ data, total }, hỗ trợ phân trang + lọc server). */
export function AdminItemBank() {
  const [status, setStatus] = useState("FINAL_APPROVED");
  const [search, setSearch] = useState("");
  const [skill, setSkill] = useState("");
  const [cefr, setCefr] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<BankItem | null>(null);

  const q = useQuery({
    queryKey: ["admin-bank-items", status, skill, cefr, search.trim(), page],
    queryFn: ({ signal }) =>
      apiRequest<BankItems>("/items", {
        query: {
          status: status || undefined,
          skill: skill || undefined,
          cefr: cefr || undefined,
          q: search.trim() || undefined,
          page,
          limit: PAGE_SIZE,
        },
        signal,
      }),
  });

  const items = useMemo(() => {
    const raw: BankItem[] = Array.isArray(q.data) ? q.data : (q.data?.data ?? []);
    const term = search.trim().toLocaleLowerCase("vi");
    return raw.filter(
      (item) =>
        (!term || `${item.content} ${item.id}`.toLocaleLowerCase("vi").includes(term)) &&
        (!skill || item.skill === skill) &&
        (!cefr || item.cefrTarget === cefr),
    );
  }, [q.data, search, skill, cefr]);

  const total = Array.isArray(q.data) ? items.length : (q.data?.total ?? items.length);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, total);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Ngân hàng câu hỏi</h1>
          <p className="mt-1 text-sm text-slate-600">
            Danh sách câu hỏi theo trạng thái · Bấm vào bất kỳ dòng nào để xem chi tiết
          </p>
        </div>
        {q.data && (
          <p className="text-sm font-medium text-slate-600">
            Tổng cộng: <span className="font-semibold text-slate-900">{total}</span> câu hỏi
          </p>
        )}
      </header>
      <section className="flex flex-wrap gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <label className="flex min-w-64 flex-1 flex-col gap-1 text-sm font-medium text-slate-700">
          Tìm theo nội dung hoặc mã câu
          <input
            value={search}
            placeholder="Nhập từ khóa nội dung hoặc mã câu hỏi..."
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3.5 text-sm font-normal focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Kỹ năng
          <select
            value={skill}
            onChange={(event) => {
              setSkill(event.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-normal"
          >
            <option value="">Tất cả</option>
            <option value="VOCABULARY">Từ vựng</option>
            <option value="GRAMMAR">Ngữ pháp</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          CEFR
          <select
            value={cefr}
            onChange={(event) => {
              setCefr(event.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-normal"
          >
            <option value="">Tất cả</option>
            {["PRE_A1", "A1", "A2", "B1", "B2", "C1_PLUS"].map((level) => (
              <option key={level} value={level}>
                {level === "PRE_A1" ? "Pre-A1" : level === "C1_PLUS" ? "C1+" : level}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Trạng thái
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-normal"
          >
            <option value="FINAL_APPROVED">Đã vào ngân hàng</option>
            <option value="DRAFT">Chờ duyệt vòng 1</option>
            <option value="FIRST_APPROVED">Đã duyệt vòng 1</option>
            <option value="SECOND_APPROVED">Đã xác nhận vòng 2</option>
            <option value="REJECTED">Đã loại</option>
            <option value="AI_REJECTED">AI đã loại</option>
          </select>
        </label>
      </section>
      {q.isLoading ? (
        <LoadingBlock />
      ) : q.error ? (
        <ErrorBlock error={q.error} onRetry={() => q.refetch()} />
      ) : !Array.isArray(q.data) && !Array.isArray(q.data?.data) ? (
        <p role="alert">Dữ liệu ngân hàng câu hỏi không đúng định dạng.</p>
      ) : items.length === 0 ? (
        <EmptyBlock text="Không tìm thấy câu hỏi phù hợp." />
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="p-4">Câu hỏi</th>
                  <th className="p-4">Kỹ năng</th>
                  <th className="p-4">CEFR</th>
                  <th className="p-4">Trạng thái</th>
                  <th className="p-4">Độ khó</th>
                  <th className="p-4 text-center">Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelected(item)}
                    className="cursor-pointer border-t border-slate-100 transition-colors hover:bg-blue-50/50"
                  >
                    <td className="max-w-xl p-4">
                      <span className="block text-xs text-slate-400">{item.id}</span>
                      <span className="font-medium text-slate-900">{item.content}</span>
                    </td>
                    <td className="p-4 text-slate-700">
                      {item.skill === "GRAMMAR"
                        ? "Ngữ pháp"
                        : item.skill === "VOCABULARY"
                          ? "Từ vựng"
                          : item.skill}
                    </td>
                    <td className="p-4">
                      <span className="inline-flex rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {item.cefrTarget === "PRE_A1"
                          ? "Pre-A1"
                          : item.cefrTarget === "C1_PLUS"
                            ? "C1+"
                            : item.cefrTarget}
                      </span>
                    </td>
                    <td className="p-4 text-slate-700">
                      {batchStatusLabels[item.status] || item.status}
                    </td>
                    <td className="p-4 font-mono text-slate-700">
                      {typeof item.irtB === "number" ? item.irtB.toFixed(2) : "Chưa có"}
                    </td>
                    <td className="p-4 text-center">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelected(item);
                        }}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 text-xs font-semibold text-blue-700 transition-all hover:border-blue-300 hover:bg-blue-100"
                      >
                        <Eye className="size-3.5" />
                        Xem
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-sm text-slate-600">
            <span>
              Hiển thị{" "}
              <strong className="text-slate-900">
                {rangeStart}–{rangeEnd}
              </strong>{" "}
              trong <strong className="text-slate-900">{total}</strong> câu hỏi
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-2xs transition-all hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
                Trước
              </button>
              <span className="px-2 font-medium text-slate-700">
                Trang {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-2xs transition-all hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Sau
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        </section>
      )}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          onClick={() => setSelected(null)}
        >
          <section
            role="region"
            aria-label="Chi tiết câu hỏi"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Chi tiết câu hỏi</h2>
                <p className="mt-0.5 font-mono text-xs text-slate-400">{selected.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Đóng"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-blue-700">
                {selected.skill === "GRAMMAR"
                  ? "Ngữ pháp"
                  : selected.skill === "VOCABULARY"
                    ? "Từ vựng"
                    : selected.skill}
              </span>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700">
                CEFR:{" "}
                {selected.cefrTarget === "PRE_A1"
                  ? "Pre-A1"
                  : selected.cefrTarget === "C1_PLUS"
                    ? "C1+"
                    : selected.cefrTarget}
              </span>
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
                {batchStatusLabels[selected.status] || selected.status}
              </span>
              <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-800">
                Độ khó b: {typeof selected.irtB === "number" ? selected.irtB.toFixed(2) : "Chưa có"}
              </span>
            </div>
            <p className="mt-4 rounded-xl bg-slate-50 p-4 text-base font-medium leading-relaxed text-slate-900">
              {selected.content}
            </p>
            <ul className="mt-4 space-y-2">
              {["A", "B", "C", "D"].map((key) => {
                const isCorrect = selected.correctAnswer === key;
                return (
                  <li
                    key={key}
                    className={`rounded-xl border px-4 py-2.5 text-sm ${
                      isCorrect
                        ? "border-emerald-300 bg-emerald-50 font-semibold text-emerald-900"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {key}. {selected.options?.[key] ?? "Chưa có"}
                    {isCorrect ? " — Đáp án" : ""}
                  </li>
                );
              })}
            </ul>
            <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 shadow-2xs transition-all hover:bg-slate-50"
              >
                Đóng
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
