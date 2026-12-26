import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BatchReassign } from "@/features/admin-item-batches/batch-reassign";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiRequest: request }));

describe("giao lại câu chưa duyệt", () => {
  it("gửi GV A cũ và mới, không cho chọn GV B và không hiển thị chữ DRAFT (ADM_025)", async () => {
    request.mockImplementation((path: string) =>
      path === "/teachers"
        ? Promise.resolve({
            total: 3,
            items: [
              { id: "a", fullName: "GV A", role: "TEACHER", isActive: true },
              { id: "b", fullName: "GV B", role: "TEACHER", isActive: true },
              { id: "c", fullName: "GV C", role: "TEACHER", isActive: true },
            ],
          })
        : Promise.resolve({ reassigned: 2 }),
    );
    const saved = vi.fn();
    render(<BatchReassign batchId="batch" confirmerId="b" onSaved={saved} />);
    await screen.findAllByRole("option", { name: "GV C" });
    fireEvent.change(screen.getByLabelText("GV A hiện tại"), { target: { value: "a" } });
    const destination = screen.getByLabelText("GV A thay thế");
    expect(destination).not.toHaveTextContent("GV B");
    fireEvent.change(destination, { target: { value: "c" } });
    fireEvent.change(screen.getByLabelText("Lý do giao lại"), { target: { value: "Thay người" } });
    fireEvent.click(screen.getByRole("button", { name: "Giao lại câu chưa duyệt" }));
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith("/item-batches/batch/reassign", {
        method: "POST",
        body: { fromAssigneeId: "a", toAssigneeId: "c", reason: "Thay người" },
      }),
    );
    expect(await screen.findByText("Đã giao lại 2 câu chưa duyệt.")).toBeInTheDocument();
    expect(saved).toHaveBeenCalledOnce();
  });

  it("ADM_025: cho phép bấm nút khi trống lý do để hiện cảnh báo hướng dẫn", async () => {
    request.mockReset();
    request.mockResolvedValue({
      total: 3,
      items: [
        { id: "a", fullName: "GV A", role: "TEACHER", isActive: true },
        { id: "b", fullName: "GV B", role: "TEACHER", isActive: true },
        { id: "c", fullName: "GV C", role: "TEACHER", isActive: true },
      ],
    });
    const saved = vi.fn();
    render(<BatchReassign batchId="batch" confirmerId="b" onSaved={saved} />);
    await screen.findAllByRole("option", { name: "GV C" });
    fireEvent.change(screen.getByLabelText("GV A hiện tại"), { target: { value: "a" } });
    fireEvent.change(screen.getByLabelText("GV A thay thế"), { target: { value: "c" } });
    const btn = screen.getByRole("button", { name: "Giao lại câu chưa duyệt" });
    expect(btn).not.toBeDisabled();
    fireEvent.click(btn);
    expect(
      await screen.findByText("Chọn hai giảng viên khác nhau và nhập lý do."),
    ).toBeInTheDocument();
    expect(saved).not.toHaveBeenCalled();
  });

  it("ADM_025: hiển thị kèm email trong dropdown để phân biệt giảng viên trùng tên", async () => {
    request.mockReset();
    request.mockResolvedValue({
      total: 2,
      items: [
        {
          id: "a",
          fullName: "Nguyễn Văn B",
          email: "teacher1@example.test",
          role: "TEACHER",
          isActive: true,
        },
        {
          id: "c",
          fullName: "Nguyễn Văn B",
          email: "teacher2@example.test",
          role: "TEACHER",
          isActive: true,
        },
      ],
    });
    render(<BatchReassign batchId="batch" confirmerId="b" onSaved={vi.fn()} />);
    expect(
      await screen.findAllByRole("option", { name: "Nguyễn Văn B (teacher1@example.test)" }),
    ).toHaveLength(3);
    expect(
      screen.getAllByRole("option", { name: "Nguyễn Văn B (teacher2@example.test)" }),
    ).toHaveLength(3);
  });
});
