"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLogo } from "@/components/ui/brand-logo";
import { MaterialIcon } from "@/components/ui/material-icon";
import { ChangePasswordDialog } from "@/features/auth/change-password-dialog";
import { getSystemOverview } from "@/lib/api/endpoints";
import type { CurrentUser } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { vi } from "@/messages/vi";
import { LogoutButton } from "./logout-button";

interface NavItem {
  href: string;
  label: string;
  /** Tên biểu tượng Material Symbols (theo Stitch). */
  icon: string;
  /** Đường dẫn khớp để tô sáng mục (mặc định là chính `href`). */
  match?: string;
  /** Chấm vàng "lô cần xử lý". */
  dot?: boolean;
}

const MAIN: NavItem[] = [
  { href: "/admin/dashboard", label: vi.adminNav.dashboard, icon: "dashboard" },
  { href: "/admin/item-bank", label: vi.adminNav.itemBank, icon: "database" },
  { href: "/admin/item-batches", label: vi.adminNav.itemBatches, icon: "layers", dot: true },
  { href: "/admin/exam-rounds", label: vi.adminNav.examRounds, icon: "calendar_month" },
  {
    href: "/admin/users/students",
    label: vi.adminNav.accounts,
    icon: "group",
    match: "/admin/users",
  },
];

// Báo cáo thống kê và hồ sơ sinh viên: dùng chung thành phần với giảng viên (R-2) nhưng nằm trong khung Admin
const SHARED: NavItem[] = [
  { href: "/admin/reports", label: vi.adminNav.reports, icon: "bar_chart" },
  { href: "/admin/students", label: vi.adminNav.students, icon: "person_search" },
];

function isActive(pathname: string, item: NavItem): boolean {
  const base = item.match ?? item.href;
  return pathname === base || pathname.startsWith(`${base}/`);
}

function NavLink({
  item,
  pathname,
  showDot,
}: {
  item: NavItem;
  pathname: string;
  showDot: boolean;
}) {
  const active = isActive(pathname, item);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-[14.5px] leading-5 font-medium whitespace-nowrap transition-all duration-150",
        active
          ? "bg-primary-container text-primary-foreground shadow-sm"
          : "text-slate-600 hover:bg-slate-100/90 hover:text-slate-900",
      )}
    >
      <span className="flex items-center gap-3">
        <MaterialIcon
          name={item.icon}
          size={20}
          className={cn(
            "transition-colors",
            active ? "text-primary-foreground" : "text-slate-500 group-hover:text-slate-800",
          )}
        />
        {item.label}
      </span>
      {showDot && (
        <span
          data-testid="batches-dot"
          title={vi.overview.statBatches}
          className="flex size-2.5 rounded-full bg-amber-500 ring-4 ring-amber-100"
        />
      )}
    </Link>
  );
}

/**
 * Thanh bên khu Admin (L-SIDEBAR): cố định 288 px (w-72) ở màn rộng; ở màn hẹp thu thành dải điều hướng cuộn ngang.
 * Chấm vàng cạnh "Lô câu hỏi" khi còn lô cần Admin xử lý (dùng chung cache với trang Tổng quan).
 */
export function AdminSidebar({ user }: { user: CurrentUser }) {
  const pathname = usePathname();
  const overview = useQuery({
    queryKey: ["overview", null],
    queryFn: ({ signal }) => getSystemOverview(undefined, signal),
  });
  const hasBatches = (overview.data?.batchesNeedingAction ?? 0) > 0;

  return (
    <aside
      aria-label={vi.adminNav.label}
      className="z-50 flex flex-col justify-between border-b border-slate-200/80 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.04)] md:fixed md:top-0 md:left-0 md:h-full md:w-72 md:border-r md:border-b-0"
    >
      <div className="flex flex-col overflow-y-auto">
        <div className="flex h-20 items-center justify-center border-b border-slate-100 px-5 py-3">
          <Link href="/admin/dashboard" className="flex items-center justify-center">
            <BrandLogo className="h-14" />
          </Link>
        </div>
        <nav
          aria-label={vi.adminNav.label}
          className="flex gap-1.5 overflow-x-auto px-4 py-4 md:flex-col md:overflow-visible"
        >
          <p className="mb-1.5 hidden px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase md:block">
            {vi.adminNav.label}
          </p>
          {MAIN.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              pathname={pathname}
              showDot={Boolean(item.dot) && hasBatches}
            />
          ))}
          <div className="mx-2 my-3 hidden border-t border-slate-100 md:block" />
          <p className="mb-1.5 hidden px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase md:block">
            Báo cáo &amp; Tra cứu
          </p>
          {SHARED.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} showDot={false} />
          ))}
        </nav>
      </div>
      <div className="border-t border-slate-100 bg-slate-50/70 p-4">
        <div className="mb-3 flex min-w-0 items-center gap-3 rounded-xl bg-white p-2.5 shadow-xs ring-1 ring-slate-200/70">
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs"
          >
            <MaterialIcon name="person" size={20} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold text-slate-800" data-testid="user-name">
              {user.fullName}
            </span>
            <span className="mt-0.5 inline-flex w-fit items-center rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
              {vi.adminNav.adminBadge}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <ChangePasswordDialog
            trigger={
              <button
                type="button"
                title={vi.adminNav.changePassword}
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
