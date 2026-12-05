"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MaterialIcon } from "@/components/ui/material-icon";
import { ErrorBlock, LoadingBlock } from "@/components/layout/states";
import { ApiError } from "@/lib/api/errors";
import { getStudentProfile } from "@/lib/api/endpoints";
import { ResultCard } from "@/features/result/result-card";
import { vi } from "@/messages/vi";

export function StudentLookup({ basePath = "/teacher/students" }: { basePath?: string }) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["profile", code],
    queryFn: ({ signal }) => getStudentProfile(code!, signal),
    enabled: !!code,
    retry: false,
  });

  const notFound =
    q.error instanceof ApiError && (q.error.status === 404 || q.error.status === 403);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) {
      setValidationError(vi.students.requiredCode);
      setCode(null);
      return;
    }
    setValidationError(null);
    setCode(trimmed); // Tra cứu đúng MSSV (DC-O6)
  };

  return (
    <div className="mx-auto w-full max-w-[1120px] space-y-6 pb-space-2xl">
      <div className="w-full space-y-5 rounded-xl bg-surface-container-lowest p-6 shadow-sm sm:p-8">
        <div className="space-y-1">
          <h1 className="font-headline-lg text-headline-lg font-bold tracking-tight text-on-surface">
            {vi.students.title}
          </h1>
          <p className="font-body-default text-body-default text-on-surface-variant">
            Nhập chính xác mã số sinh viên (MSSV) để xem hồ sơ năng lực và lịch sử kiểm tra CAT.
          </p>
        </div>

        <form className="space-y-2" onSubmit={handleSearch}>
          <Label
            htmlFor="student-code-input"
            className="font-label-primary text-label-primary font-medium text-on-surface"
          >
            {vi.students.codeLabel}
          </Label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Input
                id="student-code-input"
                name="studentCode"
                value={input}
                placeholder={vi.students.codePlaceholder}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                className="h-12 rounded-lg bg-surface-container-low pr-10 font-mono text-base"
                data-testid="student-code-input"
                autoFocus
              />
              <MaterialIcon
                name="search"
                size={20}
                className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-on-surface-variant"
              />
            </div>
            <Button
              type="submit"
              className="h-12 shrink-0 cursor-pointer gap-2 rounded-lg bg-primary-container px-7 font-label-primary text-label-primary font-semibold text-on-primary shadow-sm transition-all hover:bg-primary active:scale-[0.98]"
              data-testid="student-search"
              disabled={q.isFetching}
            >
              <MaterialIcon name="search" size={20} />
              <span>{q.isFetching ? vi.common.loading : vi.students.searchBtn}</span>
            </Button>
          </div>
          {validationError && (
            <p className="flex items-center gap-1 font-body-sm text-body-sm font-medium text-error">
              <MaterialIcon name="error" size={16} />
              <span>{validationError}</span>
            </p>
          )}
        </form>
      </div>

      {/* Loading Block */}
      {code && q.isFetching && <LoadingBlock rows={3} />}

      {/* Error & Not Found Alert */}
      {code &&
        q.isError &&
        !q.isFetching &&
        (notFound ? (
          <Alert
            variant="destructive"
            data-testid="student-not-found"
            className="rounded-xl border shadow-sm"
          >
            <MaterialIcon name="person_off" size={18} />
            <AlertDescription className="font-medium">{vi.students.notFound}</AlertDescription>
          </Alert>
        ) : (
          <ErrorBlock error={q.error} onRetry={() => q.refetch()} />
        ))}

      {/* Found Student Result Summary Card */}
      {q.data && !q.isFetching && (
        <div className="space-y-6 rounded-xl bg-surface-container-lowest p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-outline-variant/20 pb-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-container-high font-headline-md text-lg font-bold text-primary">
                {q.data.student.fullName
                  .split(" ")
                  .filter(Boolean)
                  .slice(-2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase() || "SV"}
              </div>
              <div>
                <p
                  className="font-title-question text-title-question font-semibold text-on-surface"
                  data-testid="student-name"
                >
                  {q.data.student.fullName}
                </p>
                <p className="font-mono text-body-sm text-on-surface-variant">
                  MSSV: {q.data.student.studentCode}
                </p>
              </div>
            </div>

            <Button
              variant="default"
              className="h-11 cursor-pointer gap-2 self-start rounded-lg bg-primary-container px-5 font-label-primary text-label-primary font-semibold text-on-primary shadow-sm transition-all hover:bg-primary sm:self-auto"
              onClick={() =>
                router.push(`${basePath}/${encodeURIComponent(q.data.student.studentCode)}`)
              }
            >
              <span>Xem chi tiết hồ sơ</span>
              <MaterialIcon name="arrow_forward" size={18} />
            </Button>
          </div>

          {/* Quick Preview of Latest Result */}
          {q.data.latest ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-label-primary text-label-primary font-medium text-on-surface-variant">
                  {vi.students.latest}
                </span>
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  {q.data.latest.completedAt
                    ? new Date(q.data.latest.completedAt).toLocaleDateString("vi-VN")
                    : ""}
                </span>
              </div>
              <ResultCard
                result={q.data.latest}
                fullWidth
                showFooter={false}
                showBackHome={false}
              />
            </div>
          ) : (
            <Alert className="rounded-xl border">
              <MaterialIcon name="person" size={18} />
              <AlertDescription>{vi.students.noProfile}</AlertDescription>
            </Alert>
          )}

          {/* Direct link button */}
          <div className="pt-2 text-center">
            <Link
              href={`${basePath}/${encodeURIComponent(q.data.student.studentCode)}`}
              className="inline-flex items-center gap-1.5 font-label-primary text-label-primary font-semibold text-primary-container hover:underline"
            >
              <span>Chuyển đến trang hồ sơ năng lực độc lập &amp; lịch sử làm bài</span>
              <MaterialIcon name="arrow_forward" size={16} />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
