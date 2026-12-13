import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth/session";

/** Bố cục tập trung khi thi: KHÔNG có thanh điều hướng/đăng xuất để tránh rời bài giữa chừng. */
export default async function ExamLayout({ children }: { children: ReactNode }) {
  await requireUser("student");
  return <main className="w-full flex-1 bg-surface px-4 py-6 sm:px-6 sm:py-10">{children}</main>;
}
