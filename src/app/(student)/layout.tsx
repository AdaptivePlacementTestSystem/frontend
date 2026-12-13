import type { ReactNode } from "react";
import { StudentHeader } from "@/components/layout/student-header";
import { requireUser } from "@/lib/auth/session";

/** Khu Sinh viên (S02–S07 trừ S04): thanh đầu trang cố định 64 px (L-STUDENT). */
export default async function StudentLayout({ children }: { children: ReactNode }) {
  const user = await requireUser("student");

  return (
    <div className="flex min-h-screen flex-1 flex-col bg-surface text-on-surface">
      <StudentHeader user={user} />
      <main className="w-full flex-1 pt-[108px] md:pt-16">{children}</main>
    </div>
  );
}
