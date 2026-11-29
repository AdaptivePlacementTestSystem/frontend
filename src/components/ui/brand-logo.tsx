import { cn } from "@/lib/utils";

/** Logo thương hiệu dùng chung toàn hệ thống (chỉ hiển thị hình ảnh, không kèm text phụ). */
export function BrandLogo({ className }: { className?: string }) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element -- ảnh logo tĩnh nhẹ, tương thích cả unit test jsdom & Docker standalone */
    <img
      src="/images/apt-logo.png"
      alt="Adaptive Placement Test System"
      className={cn("block h-11 w-auto max-w-full object-contain select-none", className)}
    />
  );
}
