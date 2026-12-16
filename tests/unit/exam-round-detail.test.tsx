import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExamRoundDetailView } from "@/features/admin-exam-rounds/exam-round-detail-view";

const getExamRound = vi.fn();
const listExamRounds = vi.fn();
const listParticipants = vi.fn();
const addParticipant = vi.fn();
const addParticipantsBulk = vi.fn();
const closeExamRound = vi.fn();
const publishExamRound = vi.fn();
vi.mock("@/features/admin-exam-rounds/api", () => ({
  addParticipant: (...args: unknown[]) => addParticipant(...args),
  addParticipantsBulk: (...args: unknown[]) => addParticipantsBulk(...args),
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
    addParticipantsBulk.mockReset().mockResolvedValue({
      added: [
        {
          studentId: "student-2",
          studentCode: "22110002",
          fullName: "Bình",
          note: "Bổ sung",
          addedAt: "2026-12-10T10:00:00Z",
        },
      ],
      alreadyInRound: [],
      notFound: [],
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

  it("cho phép thêm lẻ một sinh viên theo MSSV khi kỳ thi ở trạng thái Bản nháp", async () => {
    getExamRound.mockResolvedValueOnce({
      id: "round-1",
      title: "Kỳ thi nháp",
      opensAt: "2099-12-20T01:00:00Z",
      closesAt: "2099-12-20T03:00:00Z",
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
    await waitFor(() =>
      expect(addParticipantsBulk).toHaveBeenCalledWith("round-1", {
        studentCodes: ["22110002"],
        note: "Bổ sung",
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("cho phép thêm nhiều MSSV ngăn cách bởi dấu phẩy và hiển thị chi tiết khi thành công một phần", async () => {
    addParticipantsBulk.mockResolvedValueOnce({
      added: [
        {
          studentId: "student-2",
          studentCode: "SV002",
          fullName: "Trần Thị B",
          note: null,
          addedAt: "2026-12-16T10:00:00Z",
        },
      ],
      alreadyInRound: [{ studentCode: "SV001", fullName: "Nguyễn Văn A" }],
      notFound: ["SV999"],
    });
    const user = userEvent.setup();
    renderView();
    await screen.findByText("SV01");
    await user.click(screen.getByRole("button", { name: "Thêm thí sinh" }));
    const dialog = screen.getByRole("dialog");
    const textarea = within(dialog).getByLabelText(/Mã số sinh viên/i);
    await user.type(textarea, " SV001, SV002 , SV001, , SV999 ");
    expect(within(dialog).getByText("Đã nhận diện 3 MSSV")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Thêm thí sinh" }));
    await waitFor(() =>
      expect(addParticipantsBulk).toHaveBeenCalledWith("round-1", {
        studentCodes: ["SV001", "SV002", "SV999"],
      }),
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(within(dialog).getByText("Đã thêm (1):")).toBeInTheDocument();
    expect(within(dialog).getByText("Đã có trong kỳ (1):")).toBeInTheDocument();
    expect(within(dialog).getByText("Không tìm thấy MSSV (1):")).toBeInTheDocument();
    expect(textarea).toHaveValue("SV999");
  });

  it("giữ hộp thoại mở và báo chi tiết khi không thêm được sinh viên nào", async () => {
    addParticipantsBulk.mockResolvedValueOnce({
      added: [],
      alreadyInRound: [{ studentCode: "SV001", fullName: "Nguyễn Văn A" }],
      notFound: [],
    });
    const user = userEvent.setup();
    renderView();
    await screen.findByText("SV01");
    await user.click(screen.getByRole("button", { name: "Thêm thí sinh" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Mã số sinh viên/i), "SV001");
    await user.click(within(dialog).getByRole("button", { name: "Thêm thí sinh" }));
    expect(await within(dialog).findByText("Đã có trong kỳ (1):")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("chặn gửi khi vượt quá 200 MSSV hoặc mã dài hơn 50 ký tự", async () => {
    const user = userEvent.setup();
    renderView();
    await screen.findByText("SV01");
    await user.click(screen.getByRole("button", { name: "Thêm thí sinh" }));
    const dialog = screen.getByRole("dialog");
    const textarea = within(dialog).getByLabelText(/Mã số sinh viên/i);
    const submitBtn = within(dialog).getByRole("button", { name: "Thêm thí sinh" });

    fireEvent.change(textarea, {
      target: { value: Array.from({ length: 201 }, (_, idx) => `SV${idx}`).join(", ") },
    });
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/Tối đa 200 MSSV/);
    expect(submitBtn).toBeDisabled();

    fireEvent.change(textarea, { target: { value: "x".repeat(51) } });
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/vượt quá 50 ký tự/);
    expect(submitBtn).toBeDisabled();
  });

  it("xác nhận mở ngay khi công bố kỳ nháp đã qua thời gian mở nhưng chưa đóng", async () => {
    getExamRound.mockResolvedValueOnce({
      id: "round-1",
      title: "Kỳ thi nháp mở ngay",
      opensAt: "2020-01-01T01:00:00Z",
      closesAt: "2099-12-20T03:00:00Z",
      durationMinutes: 45,
      status: "DRAFT",
      effectiveStatus: "DRAFT",
    });
    publishExamRound.mockResolvedValueOnce({ status: "OPEN" });
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(true);
    const user = userEvent.setup();
    renderView();
    expect(await screen.findByRole("heading", { name: "Kỳ thi nháp mở ngay" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Công bố" }));
    expect(confirm).toHaveBeenCalledWith(
      "Thời gian mở đã qua. Công bố sẽ mở kỳ thi ngay lập tức. Tiếp tục?",
    );
    await waitFor(() => expect(publishExamRound).toHaveBeenCalledWith("round-1"));
    confirm.mockRestore();
  });

  it("hiển thị nhắc nhở sửa kỳ khi kỳ nháp đã quá thời gian đóng", async () => {
    getExamRound.mockResolvedValueOnce({
      id: "round-1",
      title: "Kỳ thi quá hạn đóng",
      opensAt: "2020-01-01T01:00:00Z",
      closesAt: "2020-01-02T03:00:00Z",
      durationMinutes: 45,
      status: "DRAFT",
      effectiveStatus: "DRAFT",
    });
    renderView();
    expect(await screen.findByText(/Thời gian đóng kỳ thi đã qua/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "sửa kỳ thi" })).toHaveAttribute(
      "href",
      "/admin/exam-rounds/round-1/edit",
    );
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
