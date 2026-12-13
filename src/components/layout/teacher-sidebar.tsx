"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLogo } from "@/components/ui/brand-logo";
import { MaterialIcon } from "@/components/ui/material-icon";
import { ChangePasswordDialog } from "@/features/auth/change-password-dialog";
import { getTeacherReviewTasks } from "@/lib/api/endpoints";
import type { CurrentUser } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { vi } from "@/messages/vi";
import { LogoutButton } from "./logout-button";

interface NavItem {
  href: string;
  label: string;
  icon: string;
  match?: string;
  badgeCount?: number;
}

function isActive(pathname: string, item: NavItem): boolean {
  const base = item.match ?? item.href;
  return pathname === base || pathname.startsWith(`${base}/`);
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GV";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 font-label-primary text-[14.5px] leading-5 font-medium whitespace-nowrap transition-all duration-150",
        active
          ? "bg-primary-container text-on-primary shadow-sm"
          : "text-slate-600 hover:bg-surface-container-high/60 hover:text-on-surface",
      )}
    >
      <span className="flex items-center gap-3">
        <MaterialIcon
          name={item.icon}
          size={20}
          className={cn(
            "transition-colors",
            active ? "text-on-primary" : "text-slate-500 group-hover:text-on-surface",
          )}
        />
        {item.label}
      </span>
      {typeof item.badgeCount === "number" && item.badgeCount > 0 && (
        <span
          data-testid="tasks-badge"
          className="rounded-full bg-error px-2 py-0.5 font-label-tag text-label-tag text-on-error"
        >
          {item.badgeCount}
        </span>
      )}
    </Link>
  );
}

/**
 * Thanh bên khu Giảng viên (L-SIDEBAR theo Stitch & đồng bộ AdminSidebar):
 * cố định 240 px ở màn rộng; ở màn hẹp thu thành dải điều hướng cuộn ngang.
 * Hiển thị badge đỏ tổng số việc chờ xử lý trên mục "Hộp việc" (dùng chung cache với S33).
 */
export function TeacherSidebar({ user }: { user: CurrentUser }) {
  const pathname = usePathname();
  const isTeacher = user.role === "TEACHER";

  const tasksQuery = useQuery({
    queryKey: ["teacher", "tasks", "reviews"],
    queryFn: ({ signal }) => getTeacherReviewTasks(signal),
    enabled: isTeacher,
    staleTime: 30_000,
  });

  const pendingTotal =
    (tasksQuery.data?.stats.pendingReviews ?? 0) + (tasksQuery.data?.stats.pendingConfirms ?? 0);

  const navItems: NavItem[] = [
    ...(isTeacher
      ? [
          {
            href: "/teacher/tasks/reviews",
            label: vi.tasks.title,
            icon: "inbox",
            match: "/teacher/tasks",
            badgeCount: pendingTotal,
          },
        ]
      : []),
    {
      href: "/teacher/items",
      label: vi.nav.items,
      icon: "database",
    },
    {
      href: "/teacher/reports",
      label: "Báo cáo kết quả",
      icon: "insights",
    },
    {
      href: "/teacher/students",
      label: "Hồ sơ sinh viên",
      icon: "person_search",
    },
  ];

  const initials = getInitials(user.fullName);

  return (
    <aside
      aria-label="Điều hướng giảng viên"
      className="z-50 flex flex-col justify-between border-b border-slate-200/80 bg-surface-container-lowest shadow-[0_1px_8px_rgba(0,0,0,0.04)] md:fixed md:top-0 md:left-0 md:h-full md:w-[240px] md:border-r md:border-b-0"
    >
      <div className="flex flex-col overflow-y-auto">
        <div className="flex h-16 items-center justify-center border-b border-slate-100 px-4">
          <Link
            href={isTeacher ? "/teacher/tasks/reviews" : "/teacher/reports"}
            className="flex items-center justify-center"
          >
            <BrandLogo className="h-10" />
          </Link>
        </div>

        <nav
          aria-label="Điều hướng giảng viên"
          className="flex gap-1.5 overflow-x-auto p-3 md:flex-col md:overflow-visible"
        >
          <p className="mb-1 hidden px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase md:block">
            Cổng giảng viên
          </p>
          {navItems.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} />
          ))}
        </nav>
      </div>

      {/* Footer user info & actions */}
      <div className="border-t border-slate-100 bg-slate-50/70 p-3.5">
        <div className="mb-3 flex min-w-0 items-center gap-2.5 rounded-xl bg-white p-2.5 shadow-xs ring-1 ring-slate-200/70">
          <span
            aria-hidden
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-fixed text-sm font-bold tracking-wide text-primary"
          >
            {initials}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span
              className="truncate text-sm font-semibold text-on-surface"
              data-testid="user-name"
            >
              {user.fullName}
            </span>
            <span className="mt-0.5 inline-flex w-fit items-center rounded-md bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-700">
              {vi.userRole[user.role]}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <ChangePasswordDialog
            trigger={
              <button
                type="button"
                data-testid="teacher-change-password"
                title={vi.auth.change.title}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[13px] font-medium text-slate-700 shadow-2xs transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
              >
                <MaterialIcon name="key" size={16} />
                {vi.adminNav.changePassword}
              </button>
            }
          />
          <LogoutButton variant="admin" />
        </div>
      </div>
    </aside>
  );
}
