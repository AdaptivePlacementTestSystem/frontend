"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api/client";
import type { paths } from "@/lib/api/schema";

type Teachers = paths["/api/v1/teachers"]["get"]["responses"][200]["content"]["application/json"];
type Teacher = Teachers["items"][number];

function teacherOptionLabel(teacher: Teacher): string {
  return teacher.email ? `${teacher.fullName} (${teacher.email})` : teacher.fullName;
}

export function BatchReassign({
  batchId,
  confirmerId,
  onSaved,
  mode = "all",
}: {
  batchId: string;
  confirmerId?: string | null;
  onSaved: () => void;
  mode?: "all" | "reassignA" | "changeB";
}) {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [newConfirmer, setNewConfirmer] = useState("");
  const [confirmerReason, setConfirmerReason] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      try {
        const first = await apiRequest<Teachers>("/teachers", {
          query: { page: 1, pageSize: 100 },
          signal: abort.signal,
        });
        const pages = await Promise.all(
          Array.from({ length: Math.max(0, Math.ceil(first.total / 100) - 1) }, (_, i) =>
            apiRequest<Teachers>("/teachers", {
              query: { page: i + 2, pageSize: 100 },
              signal: abort.signal,
            }),
          ),
        );
        setTeachers(
          [first, ...pages]
            .flatMap((page) => page.items)
            .filter((teacher) => teacher.role === "TEACHER"),
        );
      } catch (error) {
        if (!abort.signal.aborted)
          setMessage(error instanceof Error ? error.message : "Không tải được giảng viên.");
      }
    }
    void load();
    return () => abort.abort();
  }, []);
  async function submit() {
    if (!from || !to || from === to || !reason.trim()) {
      setMessage("Chọn hai giảng viên khác nhau và nhập lý do.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const result = await apiRequest<
        paths["/api/v1/item-batches/{id}/reassign"]["post"]["responses"][201]["content"]["application/json"]
      >(`/item-batches/${batchId}/reassign`, {
        method: "POST",
        body: { fromAssigneeId: from, toAssigneeId: to, reason: reason.trim() },
      });
      setMessage(`Đã giao lại ${result.reassigned} câu chưa duyệt.`);
      onSaved();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể giao lại.");
    } finally {
      setBusy(false);
    }
  }
  async function changeConfirmer() {
    if (
      !newConfirmer ||
      !confirmerReason.trim() ||
      !window.confirm("Đổi giảng viên xác nhận cho lô này?")
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      await apiRequest<
        paths["/api/v1/item-batches/{id}/reassign-confirmer"]["post"]["responses"][201]["content"]["application/json"]
      >(`/item-batches/${batchId}/reassign-confirmer`, {
        method: "POST",
        body: { toConfirmerId: newConfirmer, reason: confirmerReason.trim() },
      });
      setMessage("Đã đổi giảng viên B; thông báo đang chờ gửi.");
      setNewConfirmer("");
      setConfirmerReason("");
      onSaved();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không thể đổi giảng viên B.");
    } finally {
      setBusy(false);
    }
  }
  const showReassignA = mode === "all" || mode === "reassignA";
  const showChangeB = mode === "all" || mode === "changeB";
  return (
    <section className="space-y-3 rounded-xl bg-white p-4">
      {showReassignA && (
        <>
          <h2 className="font-semibold">Giao lại câu chưa duyệt</h2>
          <p className="text-sm text-slate-600">
            Chuyển toàn bộ câu chưa duyệt vòng 1 của GV A được chọn trong lô; hạn và GV B giữ
            nguyên. Đổi hạn riêng nếu cần.
          </p>
          <div className="flex flex-wrap gap-4">
            <label className="text-sm">
              GV A hiện tại{" "}
              <select
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                className="mt-1 block rounded-lg border border-slate-200 p-2"
              >
                <option value="">Chọn giảng viên</option>
                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacherOptionLabel(teacher)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              GV A thay thế{" "}
              <select
                value={to}
                onChange={(event) => setTo(event.target.value)}
                className="mt-1 block rounded-lg border border-slate-200 p-2"
              >
                <option value="">Chọn giảng viên</option>
                {teachers
                  .filter(
                    (teacher) =>
                      teacher.isActive && teacher.id !== confirmerId && teacher.id !== from,
                  )
                  .map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacherOptionLabel(teacher)}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <label className="block text-sm">
            Lý do giao lại{" "}
            <textarea
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-200 p-2"
            />
          </label>
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Giao lại câu chưa duyệt
          </button>
        </>
      )}
      {showChangeB && (
        <>
          <h3 className="font-semibold">Đổi giảng viên xác nhận B</h3>
          <p className="text-sm text-slate-600">
            Giảng viên B mới phải khác mọi giảng viên A trong lô; hạn và kết quả đã duyệt được giữ
            nguyên.
          </p>
          <label className="block text-sm">
            GV B mới{" "}
            <select
              value={newConfirmer}
              onChange={(event) => setNewConfirmer(event.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-200 p-2"
            >
              <option value="">Chọn giảng viên</option>
              {teachers
                .filter((teacher) => teacher.isActive && teacher.id !== confirmerId)
                .map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacherOptionLabel(teacher)}
                  </option>
                ))}
            </select>
          </label>
          <label className="block text-sm">
            Lý do đổi B{" "}
            <textarea
              maxLength={500}
              value={confirmerReason}
              onChange={(event) => setConfirmerReason(event.target.value)}
              className="mt-1 block w-full rounded-lg border border-slate-200 p-2"
            />
          </label>
          <button
            type="button"
            disabled={busy || !newConfirmer || !confirmerReason.trim()}
            onClick={() => void changeConfirmer()}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Đổi giảng viên B
          </button>
        </>
      )}
      {message && (
        <p role="status" className="text-sm text-slate-700">
          {message}
        </p>
      )}
    </section>
  );
}
