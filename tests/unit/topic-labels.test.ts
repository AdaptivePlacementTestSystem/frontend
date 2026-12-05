import { describe, expect, it } from "vitest";
import { normalizeSessionResult } from "@/lib/api/normalize";
import { formatErrorSkill, formatTopicLabel } from "@/lib/ui/topic-labels";

describe("topic-labels helpers", () => {
  describe("formatTopicLabel", () => {
    it("ánh xạ chính xác các tag chuẩn như sustainable_vocab và transport_prepositions", () => {
      expect(formatTopicLabel("sustainable_vocab")).toBe(
        "Từ vựng chủ đề môi trường (Sustainable Vocab)",
      );
      expect(formatTopicLabel("transport_prepositions")).toBe(
        "Giới từ chỉ phương tiện (Transport Prepositions)",
      );
      expect(formatTopicLabel("academic_vocabulary")).toBe(
        "Từ vựng học thuật (Academic Vocabulary)",
      );
      expect(formatTopicLabel("past_simple")).toBe("Thì quá khứ đơn (Past Simple)");
    });

    it("fallback sang Title Case bỏ dấu _ / - đối với tag lạ và xử lý chuỗi rỗng an toàn", () => {
      expect(formatTopicLabel("advanced_listening_comprehension")).toBe(
        "Advanced Listening Comprehension",
      );
      expect(formatTopicLabel("custom-topic-tag")).toBe("Custom Topic Tag");
      expect(formatTopicLabel("")).toBe("");
      expect(formatTopicLabel(null)).toBe("");
      expect(formatTopicLabel(undefined)).toBe("");
    });
  });

  describe("formatErrorSkill", () => {
    it("ưu tiên skill tường minh VOCABULARY và GRAMMAR", () => {
      expect(formatErrorSkill("VOCABULARY", "sustainable_vocab")).toBe("Từ vựng");
      expect(formatErrorSkill("GRAMMAR", "sustainable_vocab")).toBe("Ngữ pháp");
      expect(formatErrorSkill("VOCABULARY", "past_simple")).toBe("Từ vựng");
    });

    it("suy luận Từ vựng cho sustainable_vocab và các chủ đề từ vựng khi skill thiếu/undefined", () => {
      expect(formatErrorSkill(undefined, "sustainable_vocab")).toBe("Từ vựng");
      expect(formatErrorSkill(null, "sustainable_vocab")).toBe("Từ vựng");
      expect(formatErrorSkill("", "academic_vocabulary")).toBe("Từ vựng");
      expect(formatErrorSkill(undefined, "collocations")).toBe("Từ vựng");
      expect(formatErrorSkill(undefined, "phrasal_verbs")).toBe("Từ vựng");
      expect(formatErrorSkill(undefined, "idioms")).toBe("Từ vựng");
      expect(formatErrorSkill(undefined, "word_formation")).toBe("Từ vựng");
      expect(formatErrorSkill(undefined, "business_vocab_b2")).toBe("Từ vựng");
    });

    it("suy luận Ngữ pháp cho transport_prepositions và các chủ đề ngữ pháp rõ ràng khi skill thiếu", () => {
      expect(formatErrorSkill(undefined, "transport_prepositions")).toBe("Ngữ pháp");
      expect(formatErrorSkill(undefined, "past_simple")).toBe("Ngữ pháp");
      expect(formatErrorSkill(undefined, "present_simple")).toBe("Ngữ pháp");
      expect(formatErrorSkill(undefined, "first_conditional")).toBe("Ngữ pháp");
      expect(formatErrorSkill(undefined, "passive_voice")).toBe("Ngữ pháp");
      expect(formatErrorSkill(undefined, "relative_clauses")).toBe("Ngữ pháp");
      expect(formatErrorSkill(undefined, "modal_verbs")).toBe("Ngữ pháp");
      expect(formatErrorSkill(undefined, "comparatives")).toBe("Ngữ pháp");
      expect(formatErrorSkill(undefined, "inversion")).toBe("Ngữ pháp");
      expect(formatErrorSkill(undefined, "subjunctive_mood")).toBe("Ngữ pháp");
      expect(formatErrorSkill(undefined, "cleft_sentences")).toBe("Ngữ pháp");
    });

    it("trả về Tổng hợp cho tag lạ khi thiếu skill, tuyệt đối không ép mặc định về Ngữ pháp", () => {
      expect(formatErrorSkill(undefined, "everyday_communication")).toBe("Tổng hợp");
      expect(formatErrorSkill(null, "unknown_tag")).toBe("Tổng hợp");
      expect(formatErrorSkill(undefined, undefined)).toBe("Tổng hợp");
    });
  });

  describe("normalizeSessionResult errorPatterns skill preservation", () => {
    it("không ép skill bị thiếu của sustainable_vocab thành GRAMMAR", () => {
      const normalized = normalizeSessionResult({
        sessionId: "sess-vocab-1",
        cefrLevel: "B1",
        errorPatterns: [
          {
            topicTag: "sustainable_vocab",
            itemsAttempted: 4,
            correctCount: 1,
            accuracyRate: 0.25,
          },
        ],
      });

      expect(normalized.errorPatterns[0]?.skill).toBeUndefined();
      expect(
        formatErrorSkill(normalized.errorPatterns[0]?.skill, normalized.errorPatterns[0]?.topicTag),
      ).toBe("Từ vựng");
    });
  });
});
