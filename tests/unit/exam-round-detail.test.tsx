import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExamRoundDetailView } from "@/features/admin-exam-rounds/exam-round-detail-view";

const getExamRound = vi.fn();
const listExamRounds = vi.fn();
const listParticipants = vi.fn();
const addParticipant = vi.fn();
const closeExamRound = vi.fn();
const publishExamRound = vi.fn();
vi.mock("@/features/admin-exam-rounds/api", () => ({
  addParticipant: (...args: unknown[]) => addParticipant(...args),
  getExamRound: (...args: unknown[]) => getExamRound(...args),
  listExamRounds: (...args: unknown[]) => listExamRounds(...args),
  listParticipants: (...args: unknown[]) => listParticipants(...args),
  closeExamRound: (...args: unknown[]) => closeExamRound(...args),
  publishExamRound: (...args: unknown[]) => publishExamRound(...args),
}));

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ExamRoundDetailView roundId="round-1" />
    </QueryClientProvider>,
  );
}

describe("chi tiết kỳ thi", () => {
  beforeEach(() => {
    getExamRound.mockReset();
    listExamRounds.mockReset().mockResolvedValue([{ id: "round-1", participantCount: 1 }]);
    listParticipants.mockReset().mockResolvedValue({
      data: [
        {
          studentId: "student-1",
          studentCode: "SV01",
          fullName: "An",
          status: "IN_PROGRESS",
          overdue: true,
          startedAt: null,
          completedAt: null,
          cefrLevel: null,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
      summary: { notStarted: 0, inProgress: 1, completed: 0, abandoned: 0 },
    });
    addParticipant.mockReset().mockResolvedValue({
      studentId: "student-2",
      studentCode: "22110002",
      fullName: "Bình",
      note: "Bổ sung",
      addedAt: "2026-12-10T10:00:00Z",
    });
    closeExamRound.mockReset().mockResolvedValue({});
    publishExamRound.mockReset().mockResolvedValue({});
    getExamRound.mockResolvedValue({
      id: "round-1",
      title: "Kỳ thi kiểm thử",
      opensAt: "2026-11-27T01:00:00Z",
      closesAt: "2026-11-27T03:00:00Z",
      durationMinutes: 45,
      status: "SCHEDULED",
      effectiveStatus: "OPEN",
    });
  });

  it("hiển thị dữ liệu và trạng thái hiệu lực từ API", async () => {
    renderView();
    expect(await screen.findByRole("heading", { name: "Kỳ thi kiểm thử" })).toBeInTheDocument();
    expect(screen.getByText("Đang mở")).toBeInTheDocument();
    expect(screen.getByText("45 phút")).toBeInTheDocument();
    expect(getExamRound).toHaveBeenCalledWith("round-1", expect.anything());
    expect(await screen.findByText("SV01")).toBeInTheDocument();
    expect(screen.getByText(/quá hạn, chờ xử lý/)).toBeInTheDocument();
  });

  it("chỉ đóng kỳ sau khi xác nhận", async () => {
    const user = userEvent.setup();
    const confirm = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    renderView();
    await screen.findByText("SV01");
    await user.click(screen.getByRole("button", { name: "Đóng kỳ" }));
    expect(closeExamRound).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Đóng kỳ" }));
    expect(closeExamRound).toHaveBeenCalledWith("round-1");
    confirm.mockRestore();
  });

  it("hiển thị lỗi và cho phép thử lại", async () => {
    getExamRound.mockRejectedValueOnce(new Error("Lỗi"));
    const user = userEvent.setup();
    renderView();
    expect(await screen.findByTestId("error-state")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("heading", { name: "Kỳ thi kiểm thử" })).toBeInTheDocument();
  });

  it("cho phép thêm lẻ từng sinh viên theo MSSV khi kỳ thi ở trạng thái Bản nháp", async () => {
    getExamRound.mockResolvedValueOnce({
      id: "round-1",
      title: "Kỳ thi nháp",
      opensAt: "2026-12-20T01:00:00Z",
      closesAt: "2026-12-20T03:00:00Z",
      durationMinutes: 45,
      status: "DRAFT",
      effectiveStatus: "DRAFT",
    });
    const user = userEvent.setup();
    renderView();
    expect(await screen.findByRole("heading", { name: "Kỳ thi nháp" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Thêm thí sinh" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Mã số sinh viên/i), " 22110002 ");
    await user.type(screen.getByLabelText(/Ghi chú/i), " Bổ sung ");
    await user.click(within(dialog).getByRole("button", { name: "Thêm thí sinh" }));
    expect(addParticipant).toHaveBeenCalledWith("round-1", {
      studentCode: "22110002",
      note: "Bổ sung",
    });
  });

  it("ẩn nút Thêm thí sinh khi kỳ thi đã đóng", async () => {
    getExamRound.mockResolvedValueOnce({
      id: "round-1",
      title: "Kỳ thi đã đóng",
      opensAt: "2026-11-01T01:00:00Z",
      closesAt: "2026-11-01T03:00:00Z",
      durationMinutes: 45,
      status: "CLOSED",
      effectiveStatus: "CLOSED",
    });
    renderView();
    expect(await screen.findByRole("heading", { name: "Kỳ thi đã đóng" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Thêm thí sinh" })).not.toBeInTheDocument();
  });
});
