"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { MaterialIcon } from "@/components/ui/material-icon";
import { bffRequest } from "@/lib/api/client";
import { vi } from "@/messages/vi";

export function LogoutButton({ variant = "outline" }: { variant?: "outline" | "admin" }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const onClick = async () => {
    setBusy(true);
    try {
      await bffRequest("/api/auth/logout", { method: "POST" });
    } finally {
      queryClient.clear();
      router.replace("/login");
      router.refresh();
    }
  };
  if (variant === "admin") {
    // Kiểu của Stitch: chữ đỏ nhỏ trong thanh bên Admin
    return (
      <button
        type="button"
        disabled={busy}
        data-testid="logout"
        title={vi.nav.logout}
        onClick={onClick}
        className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-red-200/90 bg-white px-2.5 py-2 text-[13px] font-medium text-red-600 shadow-2xs transition-all hover:border-red-300 hover:bg-red-50 active:scale-[0.98] disabled:opacity-60"
      >
        <MaterialIcon name="logout" size={16} />
        {vi.adminNav.logout}
      </button>
    );
  }
  return (
    <Button variant="outline" size="sm" disabled={busy} data-testid="logout" onClick={onClick}>
      {vi.nav.logout}
    </Button>
  );
}
