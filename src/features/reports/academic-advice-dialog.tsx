"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MaterialIcon } from "@/components/ui/material-icon";
import { sendStudentAcademicAdvice } from "@/lib/api/endpoints";
import type { SessionResult } from "@/lib/api/types";
import { formatTopicLabel } from "@/lib/ui/topic-labels";
import { vi } from "@/messages/vi";

interface AcademicAdviceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: {
    studentCode: string;
    fullName: string;
    email?: string | null;
  };
  latest: SessionResult | null;
}

function buildDefaultSubject(
  student: AcademicAdviceDialogProps["student"],
  latest: SessionResult | null,
): string {
  const level = latest?.cefrLevel ? vi.cefrLevel[latest.cefrLevel] || latest.cefrLevel : null;
  return level
    ? `Tư vấn lộ trình học tập tiếng Anh (Trình độ ${level}) - ${student.fullName}`
    : `Tư vấn học thuật kỳ thi xếp lớp tiếng Anh - ${student.fullName}`;
}

function buildDefaultMessage(
  student: AcademicAdviceDialogProps["student"],
  latest: SessionResult | null,
): string {
  if (!latest) {
    return [
      `Chào em ${student.fullName},`,
      "",
      "Hệ thống ghi nhận em chưa hoàn thành bài thi đánh giá năng lực tiếng Anh thích ứng (CAT).",
      "Em vui lòng kiểm tra lịch thi và tham gia đúng thời gian quy định để nhà trường sắp xếp lớp học phù hợp.",
      "",
      "Nếu gặp khó khăn khi đăng nhập hoặc làm bài, em hãy phản hồi trực tiếp email này để được hỗ trợ.",
    ].join("\n");
  }

  const level = latest.cefrLevel
    ? vi.cefrLevel[latest.cefrLevel] || latest.cefrLevel
    : "Chưa xác định";
  const theta = latest.ability?.theta;
  const thetaText =
    theta != null ? ` (năng lực ước lượng θ = ${theta >= 0 ? "+" : ""}${theta.toFixed(2)})` : "";

  const weakTopics = (latest.errorPatterns ?? [])
    .slice(0, 3)
    .map((e) => formatTopicLabel(e.topicTag))
    .filter(Boolean);

  return [
    `Chào em ${student.fullName},`,
    "",
    `Qua kết quả đánh giá năng lực tiếng Anh gần nhất, em đạt trình độ ${level}${thetaText}.`,
    ...(weakTopics.length > 0
      ? [
          `Để cải thiện nhanh trong giai đoạn tới, em nên tập trung ôn luyện các chủ đề còn hay sai: ${weakTopics.join(", ")}.`,
        ]
      : [
          "Em nên duy trì luyện tập đều cả hai kỹ năng Từ vựng (Vocabulary) và Ngữ pháp (Grammar) theo lộ trình lớp được xếp.",
        ]),
    "",
    "Nếu em cần trao đổi thêm về kế hoạch học tập hoặc tài liệu ôn luyện phù hợp, hãy phản hồi trực tiếp email này nhé.",
  ].join("\n");
}

export function AcademicAdviceDialog({
  open,
  onOpenChange,
  student,
  latest,
}: AcademicAdviceDialogProps) {
  const [subject, setSubject] = useState(() => buildDefaultSubject(student, latest));
  const [message, setMessage] = useState(() => buildDefaultMessage(student, latest));
  const [formError, setFormError] = useState<string | null>(null);

  const sendMutation = useMutation({
    mutationFn: () =>
      sendStudentAcademicAdvice(student.studentCode, {
        subject: subject.trim(),
        message: message.trim(),
      }),
    onSuccess: (res) => {
      toast.success(`Đã gửi email tư vấn học thuật tới ${res.to}`);
      setFormError(null);
      onOpenChange(false);
    },
    onError: (err) => {
      const msg =
        err instanceof Error
          ? err.message
          : "Không thể gửi email tư vấn học thuật. Vui lòng thử lại.";
      setFormError(msg);
      toast.error(msg);
    },
  });

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setSubject(buildDefaultSubject(student, latest));
      setMessage(buildDefaultMessage(student, latest));
      setFormError(null);
    }
    if (!sendMutation.isPending) {
      onOpenChange(nextOpen);
    }
  };

  const handleResetTemplate = () => {
    setSubject(buildDefaultSubject(student, latest));
    setMessage(buildDefaultMessage(student, latest));
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) {
      setFormError("Vui lòng nhập tiêu đề email.");
      return;
    }
    if (!message.trim()) {
      setFormError("Vui lòng nhập nội dung tư vấn học thuật.");
      return;
    }
    setFormError(null);
    sendMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MaterialIcon name="mail" size={20} className="text-primary" />
            <span>Gửi tư vấn học thuật</span>
          </DialogTitle>
          <DialogDescription>
            Soạn và gửi email trực tiếp từ hệ thống tới sinh viên{" "}
            <strong className="text-on-surface">{student.fullName}</strong> (MSSV:{" "}
            <span className="font-mono">{student.studentCode}</span>).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-lg bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface-variant">
            <span className="font-medium text-on-surface">Người nhận:</span>{" "}
            <span className="font-mono">{student.email}</span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="advice-subject">Tiêu đề email</Label>
              <span className="text-xs text-on-surface-variant">{subject.length}/160</span>
            </div>
            <Input
              id="advice-subject"
              data-testid="advice-subject-input"
              maxLength={160}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              disabled={sendMutation.isPending}
              placeholder="Nhập tiêu đề thư tư vấn..."
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="advice-message">Nội dung tư vấn</Label>
              <button
                type="button"
                onClick={handleResetTemplate}
                disabled={sendMutation.isPending}
                className="cursor-pointer text-xs font-medium text-primary hover:underline disabled:opacity-50"
              >
                Điền lại mẫu gợi ý
              </button>
            </div>
            <Textarea
              id="advice-message"
              data-testid="advice-message-input"
              rows={8}
              maxLength={4000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={sendMutation.isPending}
              placeholder="Nhập nhận xét, lộ trình ôn tập hoặc lời khuyên học thuật..."
            />
            <div className="flex items-center justify-between text-xs text-on-surface-variant">
              <span>
                Hệ thống sẽ tự động đính kèm khung tóm tắt kết quả CEFR/θ và Reply-To email của bạn.
              </span>
              <span>{message.length}/4000</span>
            </div>
          </div>

          {formError && (
            <p className="rounded-lg bg-error-container/30 px-3 py-2 text-sm font-medium text-error">
              {formError}
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={sendMutation.isPending}
            >
              Hủy
            </Button>
            <Button type="submit" data-testid="advice-submit-btn" disabled={sendMutation.isPending}>
              <MaterialIcon name="send" size={16} />
              <span>{sendMutation.isPending ? "Đang gửi..." : "Gửi email ngay"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
