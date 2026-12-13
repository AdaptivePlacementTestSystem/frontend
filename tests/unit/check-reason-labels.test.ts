import { describe, expect, it } from "vitest";
import { formatCheckResults } from "@/features/admin-item-batches/check-reason-labels";

describe("formatCheckResults", () => {
  it("dịch mã kiểm tra sang tiếng Việt và gộp bỏ các dòng trùng lặp", () => {
    const result = formatCheckResults([
      { checkpoint: "C1", level: "PASS", reasonCodes: ["INDEPENDENT_ANSWER_CHECKED"] },
      { checkpoint: "C1", level: "PASS", reasonCodes: ["INDEPENDENT_ANSWER_CHECKED"] },
      {
        checkpoint: "C1",
        level: "SOFT",
        reasonCodes: ["DUPLICATE_NEAR_SUSPECT"],
        suspectedDuplicateId: "item-123",
      },
      {
        checkpoint: "C3",
        level: "SOFT",
        reasonCodes: ["INDEPENDENT_ANSWER_CHECKED", "INDEPENDENT_ANSWER_MISMATCH"],
      },
    ]);
    expect(result).toHaveLength(3);
    expect(result[0]).toMatchObject({
      checkpointLabel: "Kiểm tra sau sinh AI",
      reasonText: "AI đã kiểm tra đáp án độc lập (đạt)",
      level: "PASS",
    });
    expect(result[1]).toMatchObject({
      checkpointLabel: "Kiểm tra sau sinh AI",
      reasonText: "Nghi trùng nội dung với câu hỏi khác",
      suspectedDuplicateId: "item-123",
      level: "SOFT",
    });
    expect(result[2]).toMatchObject({
      checkpointLabel: "Kiểm tra cuối trước khi vào ngân hàng",
      reasonText: "AI nghi ngờ đáp án hoặc lời giải chưa khớp",
      level: "SOFT",
    });
  });
});
