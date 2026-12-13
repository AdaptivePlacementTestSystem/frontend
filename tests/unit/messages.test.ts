import {
  CEFR_CONFIDENCES,
  CEFR_LEVELS,
  ITEM_BATCH_SOURCES,
  ITEM_STATUSES,
  SESSION_STATUSES,
  SKILLS,
  STOPPING_REASONS,
  USER_ROLES,
} from "@apt/shared-types";
import { vi } from "@/messages/vi";

const cases = [
  ["userRole", USER_ROLES],
  ["sessionStatus", SESSION_STATUSES],
  ["stoppingReason", STOPPING_REASONS],
  ["cefrLevel", CEFR_LEVELS],
  ["cefrConfidence", CEFR_CONFIDENCES],
  ["skill", SKILLS],
  ["itemStatus", ITEM_STATUSES],
  ["itemSource", ITEM_BATCH_SOURCES],
] as const;

describe("messages/vi — nhãn cho enum", () => {
  it.each(cases)("%s có nhãn không rỗng cho mọi giá trị enum", (key, values) => {
    const labels = vi[key] as Record<string, string>;
    for (const v of values) {
      expect(labels[v], `${key}.${v}`).toBeTruthy();
    }
    expect(Object.keys(labels).sort()).toEqual([...values].sort());
  });
});

describe("messages/vi — không lộ mã nội bộ ra giao diện", () => {
  it("copy của Giảng viên không chứa mã enum hay mã kỹ thuật thô", () => {
    const teacherCopy = JSON.stringify({ tasks: vi.tasks, items: vi.items });
    expect(teacherCopy).not.toMatch(/SECOND_APPROVED|REJECTED|C-DIFF|C-PROGRESS|Import \/ AI/);
  });

  it("bỏ câu hướng dẫn sao chép lỗi thời cho câu hỏi đã duyệt", () => {
    expect(vi.items.approvedNotice).not.toContain("Muốn sửa, hãy sao chép");
    expect(vi.items.approvedNotice).toContain("bất biến");
  });
});
