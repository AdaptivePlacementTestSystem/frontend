import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PasswordChecklist, evaluatePasswordRules } from "@/features/auth/password-checklist";
import { ChangePasswordForm } from "@/features/auth/change-password-form";
import { vi as messages } from "@/messages/vi";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
  }),
}));

describe("I3 - PasswordChecklist", () => {
  it("hiển thị đủ 5 quy tắc và đều ở trạng thái chưa đạt khi mật khẩu rỗng", () => {
    render(<PasswordChecklist value="" />);

    expect(screen.getByTestId("password-checklist")).toHaveAttribute(
      "aria-label",
      messages.auth.passwordChecklist.ariaLabel,
    );
    expect(screen.getByTestId("password-checklist").children).toHaveLength(5);
    for (const key of ["minLength", "lowercase", "uppercase", "digit", "special"]) {
      const item = screen.getByTestId(`password-rule-${key}`);
      expect(item).toHaveAttribute("data-valid", "false");
      expect(item).toHaveClass("text-muted-foreground");
    }
    expect(screen.getByTestId("password-rule-minLength")).toHaveTextContent(
      messages.auth.passwordChecklist.minLength(8),
    );
  });

  it("cập nhật từng quy tắc theo giá trị mật khẩu và chuyển sang màu xanh khi đạt", () => {
    const { rerender } = render(<PasswordChecklist value="abcdefgh" />);
    expect(screen.getByTestId("password-rule-minLength")).toHaveAttribute("data-valid", "true");
    expect(screen.getByTestId("password-rule-lowercase")).toHaveAttribute("data-valid", "true");
    expect(screen.getByTestId("password-rule-uppercase")).toHaveAttribute("data-valid", "false");
    expect(screen.getByTestId("password-rule-digit")).toHaveAttribute("data-valid", "false");
    expect(screen.getByTestId("password-rule-special")).toHaveAttribute("data-valid", "false");
    expect(screen.getByTestId("password-rule-lowercase")).toHaveClass("text-emerald-700");

    rerender(<PasswordChecklist value="Abcdef1!" />);
    for (const key of ["minLength", "lowercase", "uppercase", "digit", "special"]) {
      const item = screen.getByTestId(`password-rule-${key}`);
      expect(item).toHaveAttribute("data-valid", "true");
      expect(item).toHaveClass("text-emerald-700");
    }
  });

  it("evaluatePasswordRules khớp với regex của password-schema", () => {
    const valid = evaluatePasswordRules("Student@123");
    expect(valid.every((r) => r.valid)).toBe(true);
    const missingSpecial = evaluatePasswordRules("Student123");
    expect(missingSpecial.find((r) => r.key === "special")?.valid).toBe(false);
    expect(missingSpecial.find((r) => r.key === "digit")?.valid).toBe(true);
  });

  it("checklist trong ChangePasswordForm cập nhật khi người dùng gõ mật khẩu mới", async () => {
    const user = userEvent.setup();
    render(<ChangePasswordForm forced={false} />);

    expect(screen.getByTestId("password-rule-uppercase")).toHaveAttribute("data-valid", "false");

    await user.type(screen.getByTestId("cp-new"), "Abcdef1!");
    expect(screen.getByTestId("password-rule-minLength")).toHaveAttribute("data-valid", "true");
    expect(screen.getByTestId("password-rule-lowercase")).toHaveAttribute("data-valid", "true");
    expect(screen.getByTestId("password-rule-uppercase")).toHaveAttribute("data-valid", "true");
    expect(screen.getByTestId("password-rule-digit")).toHaveAttribute("data-valid", "true");
    expect(screen.getByTestId("password-rule-special")).toHaveAttribute("data-valid", "true");
  });
});
