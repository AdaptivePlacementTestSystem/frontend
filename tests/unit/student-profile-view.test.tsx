import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StudentProfileView } from "@/features/reports/student-profile-view";
import { ApiError } from "@/lib/api/errors";

const api = vi.hoisted(() => ({
  getStudentProfile: vi.fn(),
  downloadStudentProfilePdf: vi.fn(),
  sendStudentAcademicAdvice: vi.fn(),
}));
vi.mock("@/lib/api/endpoints", () => api);
const saveBlob = vi.hoisted(() => vi.fn());
vi.mock("@/lib/download", () => ({ saveBlob }));

const mockProfile = {
  student: {
    studentCode: "SV20260012",
    fullName: "Nguyễn Minh Anh",
    email: "minhanh.nguyen@truong.edu.vn",
  },
  latest: {
    sessionId: "sess-1",
    completedAt: "2026-11-18T10:00:00.000Z",
    cefrLevel: "B1",
    cefrConfidence: "HIGH",
    ability: {
      theta: 0.42,
      standardError: 0.31,
      confidenceInterval95: [-0.19, 1.03],
    },
    meta: {
      stoppingReason: "SE_THRESHOLD",
      totalItems: 25,
    },
    skillProfiles: [
      {
        skill: "VOCABULARY",
        theta: 0.5,
        standardError: 0.35,
        itemsAdministered: 13,
        correctCount: 9,
        accuracyRate: 0.69,
      },
      {
        skill: "GRAMMAR",
        theta: 0.3,
        standardError: 0.38,
        itemsAdministered: 12,
        correctCount: 7,
        accuracyRate: 0.58,
      },
    ],
    errorPatterns: [],
    aiRecommendations: [],
  },
  history: [
    {
      sessionId: "sess-1",
      completedAt: "2026-11-18T10:00:00.000Z",
      cefrLevel: "B1",
      theta: 0.42,
      standardError: 0.31,
      itemsAdministered: 25,
      status: "COMPLETED",
      examRoundName: "Kỳ thi Xếp lớp K2026",
    },
    {
      sessionId: "sess-0",
      completedAt: "2026-05-15T09:00:00.000Z",
      cefrLevel: "A2",
      theta: -0.35,
      standardError: 0.32,
      itemsAdministered: 21,
      status: "COMPLETED",
      examRoundName: "Khảo sát đầu vào",
    },
  ],
};

function renderView(studentId = "SV20260012") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <StudentProfileView studentId={studentId} />
    </QueryClientProvider>,
  );
}

describe("S14 - StudentProfileView Component", () => {
  beforeEach(() => {
    api.getStudentProfile.mockReset();
    api.downloadStudentProfilePdf.mockReset();
    api.sendStudentAcademicAdvice.mockReset();
    saveBlob.mockReset();
  });

  it("hiển thị đầy đủ thông tin sinh viên, thẻ CEFR và bảng lịch sử thi", async () => {
    api.getStudentProfile.mockResolvedValue(mockProfile);

    renderView();

    expect(await screen.findByTestId("student-profile-name")).toHaveTextContent("Nguyễn Minh Anh");
    expect(screen.getByText("SV20260012")).toBeInTheDocument();
    expect(screen.getByTestId("back-to-lookup")).toBeInTheDocument();
    expect(screen.getByTestId("history-table")).toBeInTheDocument();
    expect(screen.getByText("2 lần kiểm tra CAT")).toBeInTheDocument();
    // Chỉ hiển thị dữ liệu thật của hồ sơ mới nhất: CEFR + θ, không bịa lộ trình khóa học
    expect(screen.getByTestId("latest-cefr-metric")).toHaveTextContent("B1");
    expect(screen.getByTestId("latest-cefr-metric")).toHaveTextContent("θ +0.42");
    expect(screen.getByTestId("send-advice")).toBeEnabled();
    expect(screen.queryByText(/General English|English Academic|Pre-Intermediate English/i)).toBe(
      null,
    );
    expect(screen.queryByText(/Miễn thi|học bổng|Lộ trình học tập/i)).toBe(null);
    expect(screen.queryByText(/K2026-CNTT/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Công nghệ thông tin/i)).not.toBeInTheDocument();
  });

  it("sinh viên chưa có bài thi nào (latest = null, history rỗng): hiển thị thông báo chưa có hồ sơ", async () => {
    api.getStudentProfile.mockResolvedValue({
      student: mockProfile.student,
      latest: null,
      history: [],
    });

    renderView();

    expect(await screen.findByTestId("no-profile-alert")).toBeVisible();
    expect(screen.getByText("Sinh viên chưa có hồ sơ năng lực.")).toBeInTheDocument();
    expect(screen.getByText("Chưa có lịch sử làm bài thi nào.")).toBeInTheDocument();
  });

  it("latest = null nhưng có lịch sử (IN_PROGRESS/ABANDONED): vẫn hiển thị bảng lịch sử thi", async () => {
    api.getStudentProfile.mockResolvedValue({
      student: mockProfile.student,
      latest: null,
      history: [
        {
          sessionId: "sess-in-progress",
          completedAt: null,
          cefrLevel: null,
          theta: null,
          standardError: null,
          itemsAdministered: 5,
          status: "IN_PROGRESS",
          examRoundTitle: "Kỳ thi Xếp lớp K2026",
        },
        {
          sessionId: "sess-abandoned",
          completedAt: "2026-05-15T09:00:00.000Z",
          cefrLevel: null,
          theta: null,
          standardError: null,
          itemsAdministered: 8,
          status: "ABANDONED",
          examRoundTitle: "Khảo sát đầu vào",
        },
      ],
    });

    renderView();

    expect(await screen.findByTestId("no-profile-alert")).toBeVisible();
    const table = screen.getByTestId("history-table");
    expect(table).toBeInTheDocument();
    expect(table).toHaveTextContent("Kỳ thi Xếp lớp K2026");
    expect(table).toHaveTextContent("Khảo sát đầu vào");
    expect(screen.getByText("Đang làm bài")).toBeInTheDocument();
    expect(screen.getByText("Đã bỏ dở")).toBeInTheDocument();
  });

  it("sinh viên chưa có email: nút 'Gửi tư vấn học thuật' bị vô hiệu hóa kèm lý do", async () => {
    api.getStudentProfile.mockResolvedValue({
      ...mockProfile,
      student: {
        studentCode: "SV20260013",
        fullName: "Trần Văn Bình",
      },
    });

    renderView();

    const button = await screen.findByTestId("send-advice");
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", expect.stringContaining("chưa có email"));
  });

  it("không tìm thấy sinh viên (404): hiển thị cảnh báo lỗi và nút quay lại", async () => {
    api.getStudentProfile.mockRejectedValue(
      new ApiError(404, "NOT_FOUND", "Không tìm thấy sinh viên"),
    );

    renderView("SV_INVALID");

    expect(await screen.findByText(/Không tìm thấy sinh viên/i)).toBeInTheDocument();
    expect(screen.getByText("Quay lại tra cứu")).toBeInTheDocument();
  });

  it("bấm nút 'Xuất phiếu PDF' gọi downloadStudentProfilePdf và lưu file", async () => {
    const user = userEvent.setup();
    api.getStudentProfile.mockResolvedValue(mockProfile);
    api.downloadStudentProfilePdf.mockResolvedValue({
      blob: new Blob(["%PDF-1.3"], { type: "application/pdf" }),
      filename: "phieu-ho-so-nang-luc-SV20260012-20261225-1900.pdf",
    });

    renderView();

    const pdfBtn = await screen.findByTestId("export-profile-pdf");
    await user.click(pdfBtn);

    await waitFor(() => {
      expect(api.downloadStudentProfilePdf).toHaveBeenCalledWith("SV20260012");
      expect(saveBlob).toHaveBeenCalledWith(
        expect.any(Blob),
        "phieu-ho-so-nang-luc-SV20260012-20261225-1900.pdf",
      );
    });
  });

  it("bấm 'Gửi tư vấn học thuật' mở hộp thoại soạn sẵn gợi ý và gửi trực tiếp qua hệ thống", async () => {
    const user = userEvent.setup();
    api.getStudentProfile.mockResolvedValue(mockProfile);
    api.sendStudentAcademicAdvice.mockResolvedValue({
      sent: true,
      to: "minhanh.nguyen@truong.edu.vn",
      sentAt: "2026-12-25T12:00:00.000Z",
    });

    renderView();

    const adviceBtn = await screen.findByTestId("send-advice");
    await user.click(adviceBtn);

    const subjectInput = await screen.findByTestId("advice-subject-input");
    const messageInput = screen.getByTestId("advice-message-input");
    expect((subjectInput as HTMLInputElement).value).toContain("B1");
    expect((messageInput as HTMLTextAreaElement).value).toContain("Nguyễn Minh Anh");

    await user.click(screen.getByTestId("advice-submit-btn"));

    await waitFor(() => {
      expect(api.sendStudentAcademicAdvice).toHaveBeenCalledWith("SV20260012", {
        subject: (subjectInput as HTMLInputElement).value.trim(),
        message: (messageInput as HTMLTextAreaElement).value.trim(),
      });
    });
  });

  it("email mẫu tư vấn định dạng topicTag qua formatTopicLabel thay vì chèn mã thô", async () => {
    const user = userEvent.setup();
    api.getStudentProfile.mockResolvedValue({
      ...mockProfile,
      latest: {
        ...mockProfile.latest,
        errorPatterns: [
          {
            topicTag: "relative_clauses",
            skill: "GRAMMAR",
            itemsAttempted: 4,
            correctCount: 1,
            accuracyRate: 0.25,
          },
        ],
      },
    });

    renderView();

    const adviceBtn = await screen.findByTestId("send-advice");
    await user.click(adviceBtn);

    const messageInput = (await screen.findByTestId("advice-message-input")) as HTMLTextAreaElement;
    expect(messageInput.value).not.toContain("relative_clauses");
    expect(messageInput.value).toContain("Mệnh đề quan hệ");
  });
});
