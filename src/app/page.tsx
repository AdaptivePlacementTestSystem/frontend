import { redirect } from "next/navigation";
import { homeFor } from "@/lib/auth/roles";
import { getSessionState } from "@/lib/auth/session";

export default async function RootRedirectPage() {
  const state = await getSessionState();
  if (state.status === "unavailable") {
    throw new Error("Không thể kết nối máy chủ xác thực. Vui lòng thử lại.");
  }
  if (state.status === "unauthenticated") {
    if (!state.hasCookie) redirect("/login");
    redirect("/api/auth/session-expired");
  }
  const { user } = state;
  if (user.mustChangePassword) redirect("/change-password?first=1");
  redirect(homeFor(user.role));
}
