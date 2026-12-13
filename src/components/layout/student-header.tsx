"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { BrandLogo } from "@/components/ui/brand-logo";
import { MaterialIcon } from "@/components/ui/material-icon";
import { ChangePasswordDialog } from "@/features/auth/change-password-dialog";
import { bffRequest } from "@/lib/api/client";
import type { CurrentUser } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { vi } from "@/messages/vi";

interface NavItem {
  href: string;
  label: string;
  match: (pathname: string) => boolean;
}

const STUDENT_NAV: NavItem[] = [
  {
    href: "/student/dashboard",
    label: vi.nav.home,
    match: (p) =>
      p === "/student/dashboard" ||
      p.startsWith("/student/exams") ||
      p.startsWith("/student/results"),
  },
  {
    href: "/student/history",
    label: vi.nav.history,
    match: (p) => p === "/student/history" || p.startsWith("/student/history/"),
  },
];

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SV";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

/**
 * Thanh đầu trang khu Sinh viên (L-STUDENT theo Stitch):
 * cố định 64 px, nền trắng #FFFFFF, 2 tab có gạch chân xanh 2 px, menu avatar có Đổi mật khẩu & Đăng xuất.
 */
export function StudentHeader({ user }: { user: CurrentUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await bffRequest("/api/auth/logout", { method: "POST" });
    } finally {
      queryClient.clear();
      router.replace("/login");
      router.refresh();
    }
  };

  const initials = getInitials(user.fullName);

  return (
    <header className="fixed top-0 right-0 left-0 z-50 border-b border-outline-variant/30 bg-surface-container-lowest shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-margin-mobile md:px-margin">
        {/* Brand */}
        <Link href="/student/dashboard" className="flex items-center gap-space-sm">
          <BrandLogo className="h-9" />
          <div className="hidden flex-col sm:flex">
            <span className="font-headline-md text-body-sm leading-tight font-semibold text-on-surface">
              {vi.common.appName}
            </span>
            <span className="font-label-tag text-label-tag leading-tight text-on-surface-variant">
              Cổng Thông Tin Sinh Viên
            </span>
          </div>
        </Link>

        {/* Desktop Nav Tabs */}
        <nav
          aria-label="Điều hướng sinh viên"
          className="hidden h-full items-center gap-space-lg md:flex"
        >
          {STUDENT_NAV.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full items-center border-b-2 px-space-xs font-label-primary text-label-primary transition-colors",
                  active
                    ? "border-primary-container font-semibold text-primary-container"
                    : "border-transparent text-on-surface-variant hover:text-on-surface",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right User Menu */}
        <div className="flex items-center gap-space-sm" ref={menuRef}>
          <div className="relative">
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              data-testid="student-user-menu"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="flex cursor-pointer items-center gap-space-sm rounded-full p-space-xs transition-colors hover:bg-surface-container-low focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-container"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-fixed font-label-tag text-label-tag font-bold text-primary-container">
                {initials}
              </div>
              <span
                data-testid="user-name"
                className="hidden max-w-[160px] truncate font-label-primary text-label-primary font-medium text-on-surface lg:inline-block"
              >
                {user.fullName}
              </span>
              <MaterialIcon
                name="expand_more"
                size={20}
                className={cn(
                  "text-on-surface-variant transition-transform duration-150",
                  menuOpen && "rotate-180",
                )}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-space-xs w-52 rounded-xl border border-outline-variant/30 bg-surface-container-lowest py-space-xs shadow-[0_10px_15px_-3px_rgba(15,23,42,0.08)]"
              >
                <div className="border-b border-outline-variant/20 px-space-md py-space-sm">
                  <p className="font-label-tag text-label-tag text-on-surface-variant">
                    Tài khoản sinh viên
                  </p>
                  <p className="truncate font-label-primary text-label-primary font-semibold text-on-surface">
                    {user.fullName}
                  </p>
                  {user.studentCode && (
                    <p className="mt-0.5 font-mono text-[11px] text-on-surface-variant">
                      {user.studentCode}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  role="menuitem"
                  data-testid="student-change-password"
                  onClick={() => {
                    setMenuOpen(false);
                    setPasswordOpen(true);
                  }}
                  className="flex w-full cursor-pointer items-center px-space-md py-space-sm font-body-sm text-body-sm text-on-surface transition-colors hover:bg-surface-container-low"
                >
                  <MaterialIcon
                    name="lock_reset"
                    size={18}
                    className="mr-space-sm text-on-surface-variant"
                  />
                  <span>{vi.auth.change.title}</span>
                </button>

                <div className="my-space-xs border-t border-outline-variant/20" />

                <button
                  type="button"
                  role="menuitem"
                  disabled={loggingOut}
                  data-testid="logout"
                  onClick={handleLogout}
                  className="flex w-full cursor-pointer items-center px-space-md py-space-sm font-body-sm text-body-sm text-error transition-colors hover:bg-error-container/30 disabled:opacity-60"
                >
                  <MaterialIcon name="logout" size={18} className="mr-space-sm text-error" />
                  <span>{vi.nav.logout}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Nav Strip (< 768px) */}
      <nav
        aria-label="Điều hướng sinh viên (di động)"
        className="flex border-t border-outline-variant/20 bg-surface-container-lowest px-margin-mobile md:hidden"
      >
        {STUDENT_NAV.map((item) => {
          const active = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-1 items-center justify-center border-b-2 py-2.5 font-label-primary text-body-sm transition-colors",
                active
                  ? "border-primary-container font-semibold text-primary-container"
                  : "border-transparent text-on-surface-variant hover:text-on-surface",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Dialog Đổi mật khẩu (luôn mount sẵn để không mất trạng thái khi đóng dropdown) */}
      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
    </header>
  );
}
