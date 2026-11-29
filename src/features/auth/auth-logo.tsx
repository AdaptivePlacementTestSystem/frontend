import { BrandLogo } from "@/components/ui/brand-logo";
import { cn } from "@/lib/utils";

/** Logo dùng ở các màn hình xác thực (Đăng nhập, Quên/Đặt lại/Đổi mật khẩu). */
export function AuthLogo({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center justify-center", className)}>
      <BrandLogo className={compact ? "h-11" : "h-16"} />
    </div>
  );
}
