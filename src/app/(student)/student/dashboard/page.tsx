import { StudentHome } from "@/features/exam/student-home";
import { requireUser } from "@/lib/auth/session";

export default async function StudentDashboardPage() {
  const user = await requireUser("student");
  return <StudentHome userFullName={user.fullName} studentCode={user.studentCode} />;
}
