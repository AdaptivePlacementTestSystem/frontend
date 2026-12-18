export const MAX_BULK_STUDENT_CODES = 200;
export const MAX_STUDENT_CODE_LENGTH = 50;

/** Tách chuỗi MSSV ngăn cách bởi dấu phẩy hoặc xuống dòng, loại bỏ phần tử rỗng và khử trùng theo thứ tự đầu tiên. */
export function parseStudentCodes(raw: string): string[] {
  const seen = new Set<string>();
  const codes: string[] = [];
  for (const part of raw.split(/[,\r\n]+/)) {
    const code = part.trim();
    if (code && !seen.has(code)) {
      seen.add(code);
      codes.push(code);
    }
  }
  return codes;
}
