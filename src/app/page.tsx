import { redirect } from "next/navigation";
import { homeFor } from "@/lib/auth/roles";
import { getSessionUser } from "@/lib/auth/session";

export default async function RootRedirectPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.mustChangePassword) redirect("/change-password?first=1");
  redirect(homeFor(user.role));
}
