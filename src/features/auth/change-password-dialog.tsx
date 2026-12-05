"use client";

import { useState, type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { vi } from "@/messages/vi";
import { ChangePasswordForm } from "./change-password-form";

/** Popup đổi mật khẩu ngay trong bố cục hiện tại, giữ nguyên trang & thanh điều hướng. */
export function ChangePasswordDialog({
  trigger,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: {
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (!isControlled) setUncontrolledOpen(next);
    controlledOnOpenChange?.(next);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">{vi.auth.change.title}</DialogTitle>
          <DialogDescription>
            Cập nhật mật khẩu mới cho tài khoản đang đăng nhập mà không rời khỏi trang hiện tại.
          </DialogDescription>
        </DialogHeader>
        <ChangePasswordForm
          forced={false}
          inModal
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
