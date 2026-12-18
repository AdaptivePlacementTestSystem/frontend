"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Lock,
  Pencil,
  Rocket,
  Search,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { Button } from "@/components/ui/button";
import { notifyError } from "@/lib/api/notify-error";
import {
  addParticipantsBulk,
  closeExamRound,
  getExamRound,
  listExamRounds,
  listParticipants,
  publishExamRound,
  removeParticipant,
  exportParticipants,
  type AddParticipantsBulkResult,
} from "./api";
import {
  MAX_BULK_STUDENT_CODES,
  MAX_STUDENT_CODE_LENGTH,
  parseStudentCodes,
} from "./parse-student-codes";

const labels: Record<string, string> = {
  DRAFT: "Bản nháp",
  SCHEDULED: "Đã lên lịch",
  OPEN: "Đang mở",
  CLOSED: "Đã đóng",
};
const sessionLabels: Record<string, string> = {
  NOT_STARTED: "Chưa thi",
  IN_PROGRESS: "Đang thi",
  COMPLETED: "Hoàn thành",
  ABANDONED: "Bỏ thi",
};
const date = (value: string) =>
  new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(
    new Date(value),
  );

export function ExamRoundDetailView({ roundId }: { roundId: string }) {
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState<
    "" | "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "ABANDONED"
  >("");
  const [addOpen, setAddOpen] = useState(false);
  const [studentCode, setStudentCode] = useState("");
  const [note, setNote] = useState("");
  const [bulkResult, setBulkResult] = useState<AddParticipantsBulkResult | null>(null);
  const [mountedNow] = useState(() => Date.now());
  const query = useQuery({
    queryKey: ["exam-round", roundId],
    queryFn: ({ signal }) => getExamRound(roundId, signal),
  });
  const rounds = useQuery({
    queryKey: ["exam-rounds"],
    queryFn: ({ signal }) => listExamRounds(signal),
  });
  const participants = useQuery({
    queryKey: ["round-participants", roundId, page, term, status],
    queryFn: ({ signal }) =>
      listParticipants(
        roundId,
        { page, pageSize: 20, q: term || undefined, status: status || undefined },
        signal,
      ),
    enabled: !!query.data,
  });
  const action = useMutation({
    mutationFn: (kind: "publish" | "close") =>
      kind === "publish" ? publishExamRound(roundId) : closeExamRound(roundId),
    onSuccess: async (updated, kind) => {
      if (kind === "publish") {
        toast.success(
          updated?.status === "OPEN" ? "Đã công bố và mở kỳ thi." : "Đã công bố kỳ thi.",
        );
      } else {
        toast.success(
          query.data?.effectiveStatus === "DRAFT" ? "Đã hủy kỳ thi nháp." : "Đã đóng kỳ thi.",
        );
      }
      await Promise.all([
        client.invalidateQueries({ queryKey: ["exam-round", roundId] }),
        client.invalidateQueries({ queryKey: ["exam-rounds"] }),
        client.invalidateQueries({ queryKey: ["overview"] }),
      ]);
    },
    onError: notifyError,
  });
  const remove = useMutation({
    mutationFn: (studentId: string) => removeParticipant(roundId, studentId),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["round-participants", roundId] }),
        client.invalidateQueries({ queryKey: ["exam-rounds"] }),
      ]);
    },
    onError: notifyError,
  });
  const add = useMutation({
    mutationFn: (body: { studentCodes: string[]; note?: string }) =>
      addParticipantsBulk(roundId, body),
    onSuccess: async (result) => {
      const hasSkipped = result.alreadyInRound.length > 0 || result.notFound.length > 0;
      if (result.added.length > 0) {
        await Promise.all([
          client.invalidateQueries({ queryKey: ["round-participants", roundId] }),
          client.invalidateQueries({ queryKey: ["exam-rounds"] }),
          client.invalidateQueries({ queryKey: ["overview"] }),
        ]);
      }
      if (result.added.length > 0 && !hasSkipped) {
        const single = result.added[0];
        if (result.added.length === 1 && single) {
          toast.success(`Đã thêm thí sinh ${single.fullName} (${single.studentCode})`);
        } else {
          toast.success(`Đã thêm ${result.added.length} thí sinh vào kỳ thi.`);
        }
        setStudentCode("");
        setNote("");
        setBulkResult(null);
        setAddOpen(false);
        return;
      }
      setBulkResult(result);
      setStudentCode(result.notFound.join(", "));
      if (result.added.length > 0) {
        const skippedCount = result.alreadyInRound.length + result.notFound.length;
        toast.success(`Đã thêm ${result.added.length} thí sinh; ${skippedCount} MSSV bị bỏ qua.`);
      } else {
        toast.error("Không thêm được thí sinh nào. Kiểm tra chi tiết trong hộp thoại.");
      }
    },
    onError: notifyError,
  });
  const download = async (format: "csv" | "xlsx") => {
    try {
      const { blob, filename } = await exportParticipants(roundId, format, {
        q: term || undefined,
        status: status || undefined,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      notifyError(error);
    }
  };
  if (query.isPending) return <LoadingBlock />;
  if (query.isError) return <ErrorBlock error={query.error} onRetry={() => query.refetch()} />;
  const round = query.data;
  const count = rounds.data?.find((item) => item.id === roundId)?.participantCount;
  const parsedCodes = parseStudentCodes(studentCode);
  const tooManyCodes = parsedCodes.length > MAX_BULK_STUDENT_CODES;
  const overLengthCode = parsedCodes.find((code) => code.length > MAX_STUDENT_CODE_LENGTH);
  const codesValidationError = tooManyCodes
    ? `Tối đa ${MAX_BULK_STUDENT_CODES} MSSV mỗi lần (hiện tại ${parsedCodes.length}).`
    : overLengthCode
      ? `MSSV "${overLengthCode}" vượt quá ${MAX_STUDENT_CODE_LENGTH} ký tự.`
      : null;
  const closeAddDialog = () => {
    if (add.isPending) return;
    setAddOpen(false);
    setBulkResult(null);
  };
  const changeState = (kind: "publish" | "close") => {
    const nowMs = Date.now();
    const message =
      kind === "publish"
        ? new Date(round.opensAt).getTime() <= nowMs && new Date(round.closesAt).getTime() > nowMs
          ? "Thời gian mở đã qua. Công bố sẽ mở kỳ thi ngay lập tức. Tiếp tục?"
          : "Công bố kỳ thi này?"
        : round.effectiveStatus === "DRAFT"
          ? "Hủy kỳ thi nháp này?"
          : "Đóng kỳ thi? Phiên đang làm vẫn tiếp tục đến hạn đã cấp.";
    if (window.confirm(message)) action.mutate(kind);
  };
  return (
    <div className="space-y-6">
      <Link
        href="/admin/exam-rounds"
        className="inline-flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-2xs transition-all hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700 active:scale-[0.98]"
      >
        <ArrowLeft className="size-4" />
        Danh sách kỳ thi
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">{round.title}</h1>
        <div className="flex flex-wrap items-center gap-2.5">
          {round.effectiveStatus !== "CLOSED" && (
            <Link
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-2xs transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
              href={`/admin/exam-rounds/${roundId}/edit`}
            >
              <Pencil className="size-4 text-slate-500" />
              Sửa kỳ thi
            </Link>
          )}
          {round.effectiveStatus !== "CLOSED" && (
            <Button
              type="button"
              variant="outline"
              className="h-10 cursor-pointer gap-2 rounded-xl border-emerald-200 bg-emerald-50/70 px-4 text-sm font-medium text-emerald-700 shadow-2xs transition-all hover:border-emerald-300 hover:bg-emerald-100/80 hover:text-emerald-800 active:scale-[0.98]"
              onClick={() => {
                setBulkResult(null);
                setAddOpen(true);
              }}
            >
              <UserPlus className="size-4" />
              Thêm thí sinh
            </Button>
          )}
          {round.effectiveStatus !== "CLOSED" && (
            <Link
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 text-sm font-medium text-blue-700 shadow-2xs transition-all hover:border-blue-300 hover:bg-blue-100/80 active:scale-[0.98]"
              href={`/admin/exam-rounds/${roundId}/import`}
            >
              <Upload className="size-4" />
              Nhập danh sách thi
            </Link>
          )}
          {round.effectiveStatus === "DRAFT" && (
            <Button
              className="h-10 cursor-pointer gap-2 rounded-xl px-4 font-semibold shadow-sm transition-all hover:shadow-md active:scale-[0.98]"
              disabled={action.isPending || count === undefined || count < 1}
              onClick={() => changeState("publish")}
            >
              <Rocket className="size-4" />
              Công bố
            </Button>
          )}
          {(round.effectiveStatus === "DRAFT" || round.effectiveStatus === "OPEN") && (
            <Button
              variant="outline"
              className="h-10 cursor-pointer gap-2 rounded-xl border-red-200 bg-white px-4 font-medium text-red-600 shadow-2xs transition-all hover:border-red-300 hover:bg-red-50 hover:text-red-700 active:scale-[0.98]"
              disabled={action.isPending}
              onClick={() => changeState("close")}
            >
              <Lock className="size-4" />
              {round.effectiveStatus === "DRAFT" ? "Hủy kỳ" : "Đóng kỳ"}
            </Button>
          )}
        </div>
      </div>
      {round.effectiveStatus === "DRAFT" && count === 0 && (
        <p>Hãy thêm ít nhất một thí sinh trước khi công bố.</p>
      )}
      {round.effectiveStatus === "DRAFT" && new Date(round.closesAt).getTime() <= mountedNow && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-sm text-amber-800">
          Thời gian đóng kỳ thi đã qua. Vui lòng{" "}
          <Link href={`/admin/exam-rounds/${roundId}/edit`} className="font-semibold underline">
            sửa kỳ thi
          </Link>{" "}
          để cập nhật khung thời gian trước khi công bố.
        </p>
      )}
      {round.effectiveStatus === "DRAFT" && rounds.isError && (
        <p role="alert">
          Không tải được số thí sinh.{" "}
          <button className="underline" onClick={() => rounds.refetch()}>
            Thử lại
          </button>
        </p>
      )}
      <dl className="grid gap-4 rounded-xl border bg-white p-6 sm:grid-cols-2">
        <div>
          <dt>Trạng thái</dt>
          <dd className="font-semibold">
            {labels[round.effectiveStatus] ?? round.effectiveStatus}
          </dd>
        </div>
        <div>
          <dt>Thời lượng</dt>
          <dd className="font-semibold">{round.durationMinutes} phút</dd>
        </div>
        <div>
          <dt>Thời gian mở</dt>
          <dd className="font-semibold">{date(round.opensAt)}</dd>
        </div>
        <div>
          <dt>Thời gian đóng</dt>
          <dd className="font-semibold">{date(round.closesAt)}</dd>
        </div>
      </dl>
      {
        <section className="space-y-4" aria-label="Theo dõi thí sinh">
          <h2 className="text-xl font-semibold">Theo dõi thí sinh</h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              className="h-9 cursor-pointer gap-2 rounded-lg border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-2xs transition-all hover:bg-slate-50 active:scale-[0.98]"
              onClick={() => void download("csv")}
            >
              <Download className="size-4 text-slate-500" />
              Xuất CSV
            </Button>
            <Button
              variant="outline"
              className="h-9 cursor-pointer gap-2 rounded-lg border-emerald-200 bg-white px-3.5 text-sm font-medium text-emerald-700 shadow-2xs transition-all hover:bg-emerald-50 active:scale-[0.98]"
              onClick={() => void download("xlsx")}
            >
              <FileSpreadsheet className="size-4 text-emerald-600" />
              Xuất Excel
            </Button>
          </div>
          <form
            className="flex flex-wrap items-center gap-2.5"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setTerm(search.trim());
            }}
          >
            <input
              aria-label="Tìm MSSV hoặc họ tên"
              placeholder="Tìm MSSV hoặc họ tên..."
              className="h-10 min-w-60 rounded-xl border border-slate-200 bg-white px-3.5 text-sm shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Button
              type="submit"
              variant="default"
              className="h-10 cursor-pointer gap-1.5 rounded-xl px-4 font-medium shadow-2xs transition-all hover:shadow-sm active:scale-[0.98]"
            >
              <Search className="size-4" />
              Tìm
            </Button>
            <select
              aria-label="Trạng thái dự thi"
              className="h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={status}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value as typeof status);
              }}
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(sessionLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </form>
          {participants.isPending ? (
            <LoadingBlock />
          ) : participants.isError ? (
            <ErrorBlock error={participants.error} onRetry={() => participants.refetch()} />
          ) : (
            <>
              <p>
                Chưa thi: {participants.data.summary.notStarted} · Đang thi:{" "}
                {participants.data.summary.inProgress} · Hoàn thành:{" "}
                {participants.data.summary.completed} · Bỏ thi:{" "}
                {participants.data.summary.abandoned}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr>
                      <th>MSSV</th>
                      <th>Họ tên</th>
                      <th>Trạng thái</th>
                      <th>Bắt đầu</th>
                      <th>Hoàn thành</th>
                      <th>CEFR</th>
                      {round.effectiveStatus !== "CLOSED" && <th>Thao tác</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {participants.data.data.map((row) => (
                      <tr key={row.studentId} className="border-t">
                        <td className="py-2">{row.studentCode ?? "—"}</td>
                        <td>{row.fullName}</td>
                        <td>
                          {sessionLabels[row.status] ?? row.status}
                          {row.overdue ? " (quá hạn, chờ xử lý)" : ""}
                        </td>
                        <td>{row.startedAt ? date(row.startedAt) : "—"}</td>
                        <td>{row.completedAt ? date(row.completedAt) : "—"}</td>
                        <td>{row.cefrLevel ?? "—"}</td>
                        {round.effectiveStatus !== "CLOSED" && (
                          <td>
                            <Button
                              variant="outline"
                              disabled={remove.isPending || row.status !== "NOT_STARTED"}
                              onClick={() => {
                                if (window.confirm(`Gỡ ${row.fullName} khỏi kỳ thi?`))
                                  remove.mutate(row.studentId);
                              }}
                            >
                              Gỡ
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {participants.data.data.length === 0 && <p>Không có thí sinh phù hợp.</p>}
              <div className="flex items-center gap-3">
                <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  Trước
                </Button>
                <span>
                  Trang {page} · {participants.data.total} thí sinh
                </span>
                <Button
                  variant="outline"
                  disabled={page * 20 >= participants.data.total}
                  onClick={() => setPage(page + 1)}
                >
                  Sau
                </Button>
              </div>
            </>
          )}
        </section>
      }
      {addOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-participant-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={closeAddDialog}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Đóng hộp thoại"
              disabled={add.isPending}
              onClick={closeAddDialog}
              className="absolute right-4 top-4 cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            >
              <X className="size-4" />
            </button>
            <h2 id="add-participant-title" className="text-lg font-semibold text-slate-900">
              Thêm thí sinh vào kỳ thi
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Nhập một hoặc nhiều MSSV đã có tài khoản trong hệ thống, ngăn cách bởi dấu phẩy (,)
              hoặc xuống dòng. Tối đa {MAX_BULK_STUDENT_CODES} MSSV mỗi lần.
            </p>
            <form
              className="mt-4 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (!parsedCodes.length || codesValidationError) return;
                const trimmedNote = note.trim();
                add.mutate({
                  studentCodes: parsedCodes,
                  ...(trimmedNote ? { note: trimmedNote } : {}),
                });
              }}
            >
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Mã số sinh viên (MSSV) <span className="text-red-600">*</span>
                  <textarea
                    required
                    rows={3}
                    autoFocus
                    placeholder="Ví dụ: SV001, SV002, SV003"
                    className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal text-slate-900 shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    value={studentCode}
                    onChange={(event) => setStudentCode(event.target.value)}
                  />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Ngăn cách nhiều MSSV bằng dấu phẩy (,).</span>
                  {parsedCodes.length > 0 && (
                    <span className="font-medium text-slate-700">
                      Đã nhận diện {parsedCodes.length} MSSV
                    </span>
                  )}
                </div>
                {codesValidationError && (
                  <p role="alert" className="text-sm text-red-600">
                    {codesValidationError}
                  </p>
                )}
              </div>
              <label className="block text-sm font-medium text-slate-700">
                Ghi chú (không bắt buộc)
                <input
                  maxLength={255}
                  placeholder="Ví dụ: Bổ sung danh sách đợt 2"
                  className="mt-1.5 block h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-normal text-slate-900 shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
              {bulkResult && (
                <div
                  className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm"
                  aria-live="polite"
                >
                  {bulkResult.added.length > 0 && (
                    <div className="text-emerald-700">
                      <p className="font-semibold">Đã thêm ({bulkResult.added.length}):</p>
                      <p className="mt-0.5 text-xs">
                        {bulkResult.added
                          .map((item) => `${item.studentCode} (${item.fullName})`)
                          .join(", ")}
                      </p>
                    </div>
                  )}
                  {bulkResult.alreadyInRound.length > 0 && (
                    <div className="text-amber-700">
                      <p className="font-semibold">
                        Đã có trong kỳ ({bulkResult.alreadyInRound.length}):
                      </p>
                      <p className="mt-0.5 text-xs">
                        {bulkResult.alreadyInRound
                          .map((item) => `${item.studentCode} (${item.fullName})`)
                          .join(", ")}
                      </p>
                    </div>
                  )}
                  {bulkResult.notFound.length > 0 && (
                    <div className="text-red-600">
                      <p className="font-semibold">
                        Không tìm thấy MSSV ({bulkResult.notFound.length}):
                      </p>
                      <p className="mt-0.5 text-xs">{bulkResult.notFound.join(", ")}</p>
                    </div>
                  )}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={add.isPending}
                  onClick={closeAddDialog}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  disabled={
                    add.isPending || parsedCodes.length === 0 || Boolean(codesValidationError)
                  }
                  className="cursor-pointer gap-1.5"
                >
                  <UserPlus className="size-4" />
                  {add.isPending ? "Đang thêm..." : "Thêm thí sinh"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
