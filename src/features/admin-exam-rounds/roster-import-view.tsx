"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Save,
  Trash2,
  Upload as UploadIcon,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { notifyError } from "@/lib/api/notify-error";
import { saveBlob } from "@/lib/download";
import {
  clearRosterGrid,
  downloadRosterTemplate,
  getRosterGrid,
  removeRosterRow,
  saveRosterGrid,
  uploadRoster,
} from "./api";

type Upload = Awaited<ReturnType<typeof uploadRoster>>;
export function RosterImportView({ roundId }: { roundId: string }) {
  const client = useQueryClient();
  const key = ["roster-grid", roundId];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<Upload | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const [downloading, setDownloading] = useState(false);
  const grid = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getRosterGrid(roundId, signal),
    retry: false,
  });
  const upload = useMutation({
    mutationFn: (value: File) => uploadRoster(roundId, value),
    onSuccess: (data) => {
      client.setQueryData(key, { grid: data.grid, operationId: data.operationId });
      setUploadResult(data);
      setSaved(null);
      setFile(null);
      setFileError(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (data.added > 0) {
        toast.success(`Đã nạp ${data.added} thí sinh vào lưới tạm.`);
      } else {
        toast.info("Không có thí sinh mới nào được thêm vào lưới tạm.");
      }
    },
    onError: notifyError,
  });
  const remove = useMutation({
    mutationFn: (studentId: string) => removeRosterRow(roundId, studentId),
    onSuccess: (data) => client.setQueryData(key, data),
    onError: notifyError,
  });
  const clear = useMutation({
    mutationFn: () => clearRosterGrid(roundId),
    onSuccess: () => {
      client.setQueryData(key, { grid: [], operationId: null });
      setUploadResult(null);
      setSaved(null);
      toast.success("Đã xóa toàn bộ lưới tạm.");
    },
    onError: notifyError,
  });
  const save = useMutation({
    mutationFn: (operationId: string) => saveRosterGrid(roundId, operationId),
    onSuccess: async (data) => {
      client.setQueryData(key, { grid: [], operationId: null });
      setSaved(data.added);
      setUploadResult(null);
      toast.success(`Đã lưu ${data.added} thí sinh vào kỳ thi.`);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["exam-rounds"] }),
        client.invalidateQueries({ queryKey: ["exam-round", roundId] }),
        client.invalidateQueries({ queryKey: ["round-participants", roundId] }),
      ]);
    },
    onError: notifyError,
  });
  const busy = upload.isPending || remove.isPending || clear.isPending || save.isPending;
  const expired = grid.error instanceof ApiError && grid.error.code === "IMPORT_GRID_EXPIRED";
  const rows = grid.data?.grid ?? [];
  const handleUpload = () => {
    if (!file) {
      const msg = "Vui lòng chọn file .xlsx trước khi tải lên.";
      setFileError(msg);
      toast.error(msg);
      fileInputRef.current?.focus();
      return;
    }
    setFileError(null);
    upload.mutate(file);
  };
  return (
    <div className="space-y-6">
      <Link
        href={`/admin/exam-rounds/${roundId}`}
        className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-2xs transition-all hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 active:scale-[0.98]"
      >
        <ArrowLeft className="size-4" />
        Chi tiết kỳ thi
      </Link>
      <div className="space-y-1">
        <h1 className="text-3xl font-bold">Nhập danh sách thí sinh</h1>
        <p className="text-sm text-slate-600">
          Tải file .xlsx có cột MSSV và Ghi chú (tùy chọn). Bước 1: chọn file và bấm Tải lên; Bước
          2: kiểm tra lưới tạm và bấm Lưu danh sách.
        </p>
      </div>
      <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-slate-700">Tệp danh sách thí sinh (.xlsx)</p>
          <Button
            type="button"
            variant="outline"
            className="h-9 cursor-pointer gap-2 rounded-xl border-emerald-200 bg-emerald-50/70 px-3.5 text-sm font-medium text-emerald-700 hover:border-emerald-300 hover:bg-emerald-100/80"
            disabled={downloading}
            onClick={async () => {
              setDownloading(true);
              try {
                const result = await downloadRosterTemplate(roundId);
                saveBlob(result.blob, result.filename);
              } catch (error) {
                notifyError(error);
              } finally {
                setDownloading(false);
              }
            }}
          >
            <Download className="size-4" />
            {downloading ? "Đang tải mẫu..." : "Tải file mẫu"}
          </Button>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block flex-1 min-w-64 space-y-1.5 text-sm font-medium text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <FileSpreadsheet className="size-4 text-slate-500" />
              File Excel
            </span>
            <input
              ref={fileInputRef}
              className="block w-full max-w-md cursor-pointer rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-700 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-blue-50 file:px-3.5 file:py-1.5 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={busy}
              onChange={(event) => {
                const next = event.target.files?.[0] ?? null;
                setFile(next);
                if (next) setFileError(null);
              }}
            />
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={handleUpload}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UploadIcon className="size-4" />
            {upload.isPending ? "Đang tải..." : "Tải lên"}
          </button>
        </div>
        {file && !upload.isPending && (
          <p className="text-sm text-blue-700">
            Đã chọn: <span className="font-medium">{file.name}</span> — nhấn &ldquo;Tải lên&rdquo;
            để đưa vào lưới tạm.
          </p>
        )}
        {fileError && (
          <p role="alert" className="text-sm font-medium text-red-600">
            {fileError}
          </p>
        )}
      </section>
      {uploadResult && (
        <div
          role="status"
          className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800 shadow-2xs"
        >
          <p>
            Đã thêm {uploadResult.added} dòng; bỏ qua {uploadResult.ignoredDuplicates} dòng đã có
            trong lưới.
          </p>
          {uploadResult.rejected.length > 0 && (
            <>
              <p className="mt-2 font-medium text-amber-800">Các dòng không được thêm:</p>
              <ul className="list-disc pl-5 text-amber-900">
                {uploadResult.rejected.map((row, index) => (
                  <li key={`${row.row}-${index}`}>
                    Dòng {row.row}: {row.studentCode || "(trống)"} — {row.reason}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {saved !== null && (
        <p
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800"
        >
          Đã lưu {saved} thí sinh vào kỳ thi.
        </p>
      )}
      {grid.isPending ? (
        <LoadingBlock />
      ) : grid.isError ? (
        <div className="space-y-3">
          <ErrorBlock error={grid.error} onRetry={() => grid.refetch()} />
          {expired && (
            <Button variant="outline" disabled={busy} onClick={() => clear.mutate()}>
              Xóa lưới hết hạn
            </Button>
          )}
        </div>
      ) : (
        <>
          <h2 className="text-xl font-semibold">Lưới tạm ({rows.length})</h2>
          {rows.length === 0 ? (
            <p className="text-sm text-slate-600">Chưa có thí sinh trong lưới.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-2xs">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="p-3">MSSV</th>
                    <th className="p-3">Ghi chú</th>
                    <th className="p-3 text-right">
                      <span className="sr-only">Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.studentId} className="border-t border-slate-100">
                      <td className="p-3 font-medium">{row.studentCode}</td>
                      <td className="p-3 text-slate-600">{row.note || "—"}</td>
                      <td className="p-3 text-right">
                        <Button
                          variant="outline"
                          disabled={busy}
                          onClick={() => remove.mutate(row.studentId)}
                        >
                          Xóa {row.studentCode}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!rows.length || !grid.data?.operationId || busy}
              title={
                !rows.length ? "Chọn file .xlsx và bấm Tải lên trước khi lưu danh sách." : undefined
              }
              onClick={() => {
                if (
                  grid.data?.operationId &&
                  window.confirm(`Lưu ${rows.length} thí sinh vào kỳ thi?`)
                )
                  save.mutate(grid.data.operationId);
              }}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="size-4" />
              {save.isPending ? "Đang lưu..." : "Lưu danh sách"}
            </button>
            <button
              type="button"
              disabled={!rows.length || busy}
              title={!rows.length ? "Lưới tạm đang trống." : undefined}
              onClick={() => {
                if (window.confirm("Xóa toàn bộ lưới tạm?")) clear.mutate();
              }}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 text-sm font-medium text-red-600 shadow-2xs transition-all hover:bg-red-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 className="size-4" />
              Xóa lưới
            </button>
            {rows.length === 0 && (
              <span className="text-xs text-slate-500">
                Chọn file .xlsx và bấm Tải lên để kích hoạt nút Lưu danh sách.
              </span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
