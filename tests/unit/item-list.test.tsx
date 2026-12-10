import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ItemList } from "@/features/items/item-list";

const api = vi.hoisted(() => ({
  listItems: vi.fn(),
}));
vi.mock("@/lib/api/endpoints", () => api);

const mockItems = [
  {
    id: "item-pre-a1",
    content: "Pre-A1 question",
    skill: "VOCABULARY",
    cefrTarget: "PRE_A1",
    topicTag: null,
    status: "FINAL_APPROVED",
    source: "IMPORTED",
    irtB: -2.2,
    updatedAt: "2026-11-14T08:00:00.000Z",
  },
  {
    id: "item-c1",
    content: "C1+ question",
    skill: "GRAMMAR",
    cefrTarget: "C1_PLUS",
    topicTag: null,
    status: "FINAL_APPROVED",
    source: "AI_GENERATED",
    irtB: 2.1,
    updatedAt: "2026-11-14T08:00:00.000Z",
  },
];

function renderList() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ItemList />
    </QueryClientProvider>,
  );
}

describe("ItemList (Giảng viên) — 6 mức CEFR & bộ lọc trạng thái", () => {
  beforeEach(() => {
    api.listItems.mockReset();
    api.listItems.mockResolvedValue({ data: mockItems, total: mockItems.length });
  });

  it("bộ lọc CEFR có đủ 6 mức và hiển thị nhãn tiếng Việt qua vi.cefrLevel", async () => {
    renderList();
    await screen.findByTestId("items-table");

    const cefrSelect = screen.getByLabelText("CEFR") as HTMLSelectElement;
    const values = Array.from(cefrSelect.options).map((o) => o.value);
    expect(values).toEqual(["", "PRE_A1", "A1", "A2", "B1", "B2", "C1_PLUS"]);

    const labels = Array.from(cefrSelect.options).map((o) => o.textContent);
    expect(labels).toEqual(["Tất cả", "Pre-A1", "A1", "A2", "B1", "B2", "C1+"]);
  });

  it("bảng hiển thị CEFR bằng nhãn tiếng Việt cho cả mức biên PRE_A1 và C1_PLUS", async () => {
    renderList();
    const table = await screen.findByTestId("items-table");

    expect(table).toHaveTextContent("Pre-A1");
    expect(table).toHaveTextContent("C1+");
  });

  it("loại AI_REJECTED khỏi bộ lọc trạng thái của Giảng viên (chỉ Admin thấy)", async () => {
    renderList();
    await screen.findByTestId("items-table");

    const statusSelect = screen.getByTestId("filter-status") as HTMLSelectElement;
    const values = Array.from(statusSelect.options).map((o) => o.value);
    expect(values).not.toContain("AI_REJECTED");

    const labels = Array.from(statusSelect.options).map((o) => o.textContent);
    expect(labels).not.toContain("AI đã loại");
    // Các trạng thái nghiệp vụ còn lại vẫn đủ
    expect(values).toContain("DRAFT");
    expect(values).toContain("FINAL_APPROVED");
    expect(values).toContain("REJECTED");
  });
});
