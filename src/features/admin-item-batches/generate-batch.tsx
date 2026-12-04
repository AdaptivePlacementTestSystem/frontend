"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Sparkles } from "lucide-react";
import { apiRequest } from "@/lib/api/client";
import type { paths } from "@/lib/api/schema";

const SKILL_OPTIONS = [
  { value: "GRAMMAR", label: "Ngữ pháp" },
  { value: "VOCABULARY", label: "Từ vựng" },
] as const;

const CEFR_OPTIONS = [
  { value: "PRE_A1", label: "Pre-A1" },
  { value: "A1", label: "A1" },
  { value: "A2", label: "A2" },
  { value: "B1", label: "B1" },
  { value: "B2", label: "B2" },
  { value: "C1_PLUS", label: "C1+" },
] as const;

export function GenerateBatch() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [skills, setSkills] = useState<string[]>(["GRAMMAR"]);
  const [cefrTargets, setCefrTargets] = useState<string[]>(["A2"]);
  const [topicTag, setTopic] = useState("");
  const [count, setCount] = useState(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const operation = useRef<{ input: string; id: string } | null>(null);

  function toggleValue(list: string[], value: string, setter: (next: string[]) => void) {
    if (list.includes(value)) {
      if (list.length === 1) return;
      setter(list.filter((item) => item !== value));
    } else {
      setter([...list, value]);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const payload = {
        name,
        skill: skills[0],
        skills,
        cefrTarget: cefrTargets[0],
        cefrTargets,
        topicTag,
        count,
      };
      const input = JSON.stringify(payload);
      const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
      const fingerprint = Array.from(new Uint8Array(bytes), (value) =>
        value.toString(16).padStart(2, "0"),
      ).join("");
      try {
        const saved = JSON.parse(sessionStorage.getItem("apt:generate-operation") ?? "null") as {
          input: string;
          id: string;
        } | null;
        if (saved?.input === fingerprint && typeof saved.id === "string") operation.current = saved;
      } catch {
        /* storage can be unavailable */
      }
      if (!operation.current || operation.current.input !== fingerprint)
        operation.current = { input: fingerprint, id: crypto.randomUUID() };
      try {
        sessionStorage.setItem("apt:generate-operation", JSON.stringify(operation.current));
      } catch {
        /* retry remains available while this page stays open */
      }
      const result = await apiRequest<
        paths["/api/v1/item-batches/generate"]["post"]["responses"][201]["content"]["application/json"]
      >("/item-batches/generate", {
        method: "POST",
        body: { ...payload, operationId: operation.current.id },
        timeoutMs: 110000,
      });
      try {
        sessionStorage.removeItem("apt:generate-operation");
      } catch {
        /* no action needed */
      }
      router.push(`/admin/item-batches/${result.batchId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể tạo lô");
    } finally {
      setBusy(false);
    }
  }

  const comboCount = skills.length * cefrTargets.length;

  return (
    <form
      onSubmit={submit}
      className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="space-y-1.5 border-b border-slate-100 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tạo lô câu hỏi bằng AI</h1>
        <p className="text-sm text-slate-600">
          Nhập thông tin lô. Câu hỏi cần qua kiểm tra trước khi giao giảng viên.
        </p>
      </div>
      <label className="block space-y-1.5 text-sm font-medium text-slate-700">
        <span>Tên lô</span>
        <input
          className="block h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-base shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          maxLength={100}
          placeholder="Ví dụ: Đợt sinh đề Ngữ pháp A2 tháng 11"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-slate-700">
          Kỹ năng <span className="font-normal text-slate-500">(chọn 1 hoặc nhiều)</span>
        </legend>
        <div className="flex flex-wrap gap-2.5">
          {SKILL_OPTIONS.map((opt) => {
            const active = skills.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => toggleValue(skills, opt.value, setSkills)}
                className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-all ${
                  active
                    ? "border-blue-600 bg-blue-50 text-blue-700 shadow-2xs"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                {active && <Check className="size-4" />}
                {opt.label}
              </button>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-slate-700">
          Mức CEFR <span className="font-normal text-slate-500">(chọn 1 hoặc nhiều)</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {CEFR_OPTIONS.map((opt) => {
            const active = cefrTargets.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => toggleValue(cefrTargets, opt.value, setCefrTargets)}
                className={`inline-flex h-10 min-w-[4.25rem] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium transition-all ${
                  active
                    ? "border-blue-600 bg-blue-50 text-blue-700 shadow-2xs"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                {active && <Check className="size-3.5" />}
                {opt.label}
              </button>
            );
          })}
        </div>
        {comboCount > 1 && (
          <p className="text-xs text-slate-500">
            Hệ thống sẽ chia đều {count} câu cho {comboCount} tổ hợp Kỹ năng × CEFR đã chọn.
          </p>
        )}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
          <span>Chủ đề (không bắt buộc)</span>
          <input
            className="block h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-base shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            maxLength={50}
            placeholder="Ví dụ: grammar_tense, Du lịch, Mệnh đề quan hệ..."
            value={topicTag}
            onChange={(e) => setTopic(e.target.value)}
          />
        </label>
        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
          <span>Số câu</span>
          <input
            className="block h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-base shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            type="number"
            min={1}
            max={50}
            required
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
          />
        </label>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}
        </p>
      )}
      <div className="pt-2">
        <button
          disabled={busy}
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-base font-semibold text-white shadow-sm transition-all hover:bg-blue-700 hover:shadow-md active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sparkles className="size-4" />
          {busy ? "Đang tạo lô..." : "Tạo lô"}
        </button>
      </div>
    </form>
  );
}
