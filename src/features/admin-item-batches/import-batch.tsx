"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Download, FileSpreadsheet, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiDownload, apiRequest, apiUpload } from "@/lib/api/client";
import type { paths } from "@/lib/api/schema";

type Grid =
  paths["/api/v1/item-batches/import/grid"]["get"]["responses"][200]["content"]["application/json"];
type Upload =
  paths["/api/v1/item-batches/import/upload"]["post"]["responses"][201]["content"]["application/json"];
type GridState = Pick<Grid, "rows" | "operationId"> & { expired?: boolean };

export function ImportBatch() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [grid, setGrid] = useState<GridState>({ rows: [], operationId: null });
  const [notice, setNotice] = useState<string[]>([]);
  const [busy, setBusy] = useState(true);
  const [created, setCreated] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    apiRequest<Grid>("/item-batches/import/grid")
      .then((result) => {
        if (active) {
          setGrid(result);
          if (result.expired) setNotice(["Lưới đã hết hạn, vui lòng tải lại tệp."]);
        }
      })
      .catch((error) => {
        if (active) setNotice([error instanceof Error ? error.message : "Không tải được lưới"]);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const messages: string[] = [];
    try {
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.set("file", file);
        const result = await apiUpload<Upload>("/item-batches/import/upload", form);
        setGrid(result);
        if (result.duplicates)
          messages.push(`${file.name}: ${result.duplicates} câu đã có trong lưới.`);
        messages.push(
          ...result.rejected.map(
            (entry) => `${file.name}, dòng ${entry.row}: ${entry.reasons.join(", ")}`,
          ),
        );
      }
      setNotice(messages);
    } catch (error) {
      setNotice([error instanceof Error ? error.message : "Không đọc được tệp"]);
    } finally {
      setBusy(false);
    }
  }
  async function remove(rowKey?: string) {
    setBusy(true);
    try {
      setGrid(
        await apiRequest<Grid>(`/item-batches/import/grid${rowKey ? `/${rowKey}` : ""}`, {
          method: "DELETE",
        }),
      );
      setNotice([]);
    } catch (error) {
      setNotice([error instanceof Error ? error.message : "Không cập nhật được lưới"]);
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!grid.operationId || !window.confirm(`Lưu ${grid.rows.length} câu vào lô?`)) return;
    setBusy(true);
    setNotice([]);
    try {
      const result = await apiRequest<
        paths["/api/v1/item-batches/import/save"]["post"]["responses"][201]["content"]["application/json"]
      >("/item-batches/import/save", {
        method: "POST",
        body: { name, operationId: grid.operationId },
        timeoutMs: 60000,
      });
      const ids = result.batchIds ?? [result.batchId];
      if (ids.length === 1) {
        toast.success("Đã tạo lô câu hỏi.");
        router.push(`/admin/item-batches/${result.batchId}`);
      } else {
        setGrid({ rows: [], operationId: null });
        setCreated(ids);
      }
    } catch (error) {
      setNotice([error instanceof Error ? error.message : "Không thể lưu lô. Hãy thử lại."]);
    } finally {
      setBusy(false);
    }
  }
  async function downloadTemplate() {
    try {
      const result = await apiDownload("/item-batches/import/template");
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = result.filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setNotice([error instanceof Error ? error.message : "Không tải được mẫu Excel"]);
    }
  }
  return (
    <main className="mx-auto max-w-4xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Nhập lô câu hỏi từ Excel
          </h1>
          <p className="text-sm text-slate-600">
            Các cột: Skill, CEFR, Topic, Câu hỏi, A, B, C, D, Đáp án, Giải thích, Độ khó. Dòng đầu
            là tiêu đề.
          </p>
          <p className="text-xs text-slate-500">
            Danh sách trên 50 câu sẽ được chia thành nhiều lô; mỗi lô có tối đa 250 lượt gọi AI.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void downloadTemplate()}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-700 shadow-2xs transition-all hover:border-emerald-300 hover:bg-emerald-100 active:scale-[0.98]"
        >
          <Download className="size-4" />
          Tải mẫu Excel (.xlsx)
        </button>
      </div>
      {created.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <p className="font-semibold">Đã tạo {created.length} lô:</p>
          <ul className="mt-1 list-disc pl-5">
            {created.map((id, index) => (
              <li key={id}>
                <Link
                  className="font-medium text-blue-700 underline"
                  href={`/admin/item-batches/${id}`}
                >
                  Lô {index + 1}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
          <span>Tên lô</span>
          <input
            maxLength={100}
            placeholder="Ví dụ: Ngân hàng câu hỏi đầu vào HK1"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="block h-10 w-full max-w-md rounded-xl border border-slate-200 bg-white px-3.5 text-sm shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <FileSpreadsheet className="size-4 text-slate-500" />
            Chọn tệp .xlsx
          </span>
          <input
            type="file"
            accept=".xlsx"
            multiple
            disabled={busy}
            className="block w-full max-w-md cursor-pointer rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
            onChange={(e) => {
              void upload(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
      </section>
      {notice.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <ul className="list-disc space-y-1 pl-5">
            {notice.map((message, i) => (
              <li key={i}>{message}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-slate-700">{grid.rows.length} câu trong lưới tạm</p>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={busy || !grid.rows.length}
            onClick={() => void remove()}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-white px-4 text-sm font-medium text-red-600 shadow-2xs transition-all hover:bg-red-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Trash2 className="size-4" />
            Xóa lưới
          </button>
          <button
            type="button"
            disabled={busy || !grid.rows.length}
            onClick={save}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="size-4" />
            {busy ? "Đang xử lý..." : "Lưu lô"}
          </button>
        </div>
      </div>
      <div className="space-y-2.5">
        {grid.rows.map((row) => (
          <div
            key={row.rowKey}
            className="flex items-start justify-between gap-4 rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs"
          >
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-900">{row.candidate.content}</p>
              <p className="text-xs text-slate-500">
                {row.candidate.skill} · {row.candidate.cefrTarget}
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              className="shrink-0 cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-50"
              onClick={() => void remove(row.rowKey)}
            >
              Bỏ dòng
            </button>
          </div>
        ))}
      </div>
    </main>
  );
}
