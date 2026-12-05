import type { ReactNode } from "react";
import { TeacherSidebar } from "@/components/layout/teacher-sidebar";
import { TeacherTopbar } from "@/components/layout/teacher-topbar";
import { requireUser } from "@/lib/auth/session";

/** Khu Giảng viên (L-SIDEBAR theo Stitch & đồng bộ Admin): thanh bên 240 px + thanh trên 64 px. */
export default async function TeacherLayout({ children }: { children: ReactNode }) {
  const user = await requireUser("staff");

  return (
    <div className="min-h-screen flex-1 bg-surface text-on-surface">
      <TeacherSidebar user={user} />
      <div className="md:pl-[240px]">
        <TeacherTopbar />
        <main className="px-4 py-6 md:px-8 md:py-8 md:pt-24">{children}</main>
      </div>
    </div>
  );
}
