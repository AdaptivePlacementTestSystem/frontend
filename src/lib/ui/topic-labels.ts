export const TOPIC_LABELS: Record<string, string> = {
  // Từ vựng (Vocabulary)
  academic_vocabulary: "Từ vựng học thuật (Academic Vocabulary)",
  sustainable_vocab: "Từ vựng chủ đề môi trường (Sustainable Vocab)",
  phrasal_verbs: "Cụm động từ (Phrasal Verbs)",
  collocations: "Cụm từ cố định (Collocations)",
  idioms: "Thành ngữ (Idioms)",
  word_formation: "Cấu tạo từ (Word Formation)",
  word_forms: "Từ loại / Cấu tạo từ (Word Forms)",

  // Ngữ pháp (Grammar)
  to_be_present: "Động từ To Be ở hiện tại",
  present_simple: "Thì hiện tại đơn (Present Simple)",
  past_simple: "Thì quá khứ đơn (Past Simple)",
  present_perfect: "Thì hiện tại hoàn thành (Present Perfect)",
  comparative: "Câu so sánh (Comparatives)",
  comparatives: "Câu so sánh (Comparatives)",
  modal_verbs: "Động từ khuyết thiếu (Modal Verbs)",
  passive_voice: "Câu bị động (Passive Voice)",
  conditionals: "Câu điều kiện (Conditionals)",
  first_conditional: "Câu điều kiện loại 1 (First Conditional)",
  second_conditional: "Câu điều kiện loại 2 (Second Conditional)",
  third_conditional: "Câu điều kiện loại 3 (Third Conditional)",
  mixed_conditionals: "Câu điều kiện hỗn hợp (Mixed Conditionals)",
  relative_clauses: "Mệnh đề quan hệ (Relative Clauses)",
  participle_clauses: "Mệnh đề phân từ (Participle Clauses)",
  inversion: "Đảo ngữ (Inversion)",
  subjunctive_mood: "Thể giả định (Subjunctive Mood)",
  cleft_sentences: "Câu chẻ (Cleft Sentences)",
  prepositions: "Giới từ (Prepositions)",
  transport_prepositions: "Giới từ chỉ phương tiện (Transport Prepositions)",
  "Past Tenses & Conditionals": "Past Tenses & Conditionals",
};

const VOCAB_TOPIC_KEYWORDS = [
  "vocab",
  "collocation",
  "phrasal_verb",
  "idiom",
  "word_form",
  "lexic",
  "synonym",
  "antonym",
] as const;

const GRAMMAR_TOPIC_KEYWORDS = [
  "past_simple",
  "present_simple",
  "present_perfect",
  "to_be",
  "preposition",
  "tense",
  "conditional",
  "passive",
  "clause",
  "modal",
  "comparative",
  "inversion",
  "subjunctive",
  "cleft",
  "grammar",
  "gerund",
  "infinitive",
  "article",
  "pronoun",
  "conjunction",
] as const;

/** Định dạng mã chủ đề (topicTag) sang nhãn tiếng Việt dễ hiểu, có fallback Title Case. */
export function formatTopicLabel(tag?: string | null): string {
  if (!tag) return "";
  const trimmed = tag.trim();
  if (!trimmed) return "";

  const mapped = TOPIC_LABELS[trimmed] ?? TOPIC_LABELS[trimmed.toLowerCase()];
  if (mapped) return mapped;

  return trimmed
    .split(/[_-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** Định dạng kỹ năng của mẫu lỗi sai, suy luận từ topicTag khi skill bị thiếu và không ép mặc định về Ngữ pháp. */
export function formatErrorSkill(skill?: string | null, topicTag?: string | null): string {
  const normalizedSkill = skill?.trim().toUpperCase();
  if (normalizedSkill === "VOCABULARY") return "Từ vựng";
  if (normalizedSkill === "GRAMMAR") return "Ngữ pháp";

  const normalizedTag = topicTag?.trim().toLowerCase() ?? "";
  if (!normalizedTag) return "Tổng hợp";

  if (VOCAB_TOPIC_KEYWORDS.some((kw) => normalizedTag.includes(kw))) {
    return "Từ vựng";
  }

  if (GRAMMAR_TOPIC_KEYWORDS.some((kw) => normalizedTag.includes(kw))) {
    return "Ngữ pháp";
  }

  return "Tổng hợp";
}
