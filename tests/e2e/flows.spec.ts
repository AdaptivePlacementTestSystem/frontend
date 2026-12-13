import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "password123";

async function login(page: Page, identifier: string) {
  await page.goto("/login");
  await page.getByTestId("login-id").fill(identifier);
  await page.getByTestId("login-password").fill(PASSWORD);
  await page.getByTestId("login-submit").click();
  await expect(page.getByTestId("user-name")).toBeVisible(); // đã vào trang đích, tránh đua với chuyển hướng
}

test.describe("đăng nhập và phân quyền", () => {
  test("chưa đăng nhập ⇒ chuyển về /login", async ({ page }) => {
    await page.goto("/teacher/items");
    await expect(page).toHaveURL(/\/login/);
  });

  test("sai mật khẩu hiện lỗi, không lộ ô nào sai", async ({ page }) => {
    await page.goto("/login");
    await page.getByTestId("login-id").fill("sv001@example.test");
    await page.getByTestId("login-password").fill("sai-mat-khau");
    await page.getByTestId("login-submit").click();
    await expect(page.getByTestId("login-error")).toContainText("không chính xác");
  });

  test("sinh viên vào khu giảng viên ⇒ 403", async ({ page }) => {
    await login(page, "sv001@example.test");
    await expect(page.getByTestId("user-name")).toBeVisible();
    await page.goto("/teacher/items");
    await expect(page.getByTestId("forbidden")).toBeVisible();
  });
});

test("sinh viên: làm bài đến khi có kết quả rồi xem lại đáp án", async ({ page }) => {
  await login(page, "sv002@example.test");
  await page.getByTestId("start-exam").click();
  await expect(page).toHaveURL(/\/student\/exams\//);
  await page.getByTestId("confirm-start").click();
  await expect(page).toHaveURL(/\/student\/exams\/.*\/take/);
  // Khi thi không có thanh điều hướng
  await expect(page.getByTestId("logout")).toHaveCount(0);

  for (let i = 0; i < 30; i++) {
    if (/\/student\/results\//.test(page.url())) break;
    const submit = page.getByTestId("submit-answer");
    await expect(submit.or(page.getByTestId("cefr-level"))).toBeVisible();
    if (!(await submit.isVisible())) break;
    const before = await page.getByTestId("question-content").textContent();
    if (i === 0) await expect(submit).toBeDisabled(); // chưa chọn đáp án thì không nộp được
    await page.getByTestId("option-B").click();
    await submit.click();
    // chờ sang câu khác hoặc sang trang kết quả
    await expect(
      page
        .getByTestId("question-content")
        .filter({ hasNotText: before ?? "" })
        .or(page.getByTestId("cefr-level")),
    ).toBeVisible();
  }

  await expect(page.getByTestId("cefr-level")).toBeVisible();
  await page.getByTestId("open-review").click();
  await expect(page).toHaveURL(/\/student\/results\/.*\/review/);
  await expect(page.locator('[data-testid^="review-item-"]').first()).toBeVisible();
});

test("giảng viên: xem ngân hàng câu hỏi chỉ đọc và duyệt câu trong hộp việc", async ({ page }) => {
  await login(page, "gv001@example.test");
  await expect(page).toHaveURL(/\/teacher\/items/);

  // Ngân hàng câu hỏi chỉ đọc (DC-32): không có nút tạo/sửa/xóa/sao chép
  await expect(page.getByTestId("create-item")).toHaveCount(0);
  await page.getByTestId("filter-status").selectOption("FINAL_APPROVED");
  await expect(page.getByTestId("item-row").first()).toBeVisible();
  await page.getByTestId("item-row").first().getByRole("link").click();
  await expect(page).toHaveURL(/\/teacher\/items\/.+/);
  await expect(page.getByTestId("approved-notice")).toBeVisible();
  await expect(page.getByTestId("edit-item")).toHaveCount(0);
  await expect(page.getByTestId("delete-item")).toHaveCount(0);
  await expect(page.getByTestId("clone-item")).toHaveCount(0);

  // Hộp việc duyệt câu hỏi (/teacher/tasks/reviews)
  await page.goto("/teacher/tasks/reviews");
  await expect(page.getByTestId("inbox-review-list")).toBeVisible();
  await page.locator('[data-testid^="open-batch-"]').first().click();
  await expect(page).toHaveURL(/\/teacher\/tasks\/reviews\/.+/);
  await expect(page.getByTestId("review-meta")).toBeVisible();
  await expect(page.getByTestId("review-approve")).toBeVisible();
  await page.getByTestId("review-approve").click();
  await expect(page.getByTestId("review-progress")).toBeVisible();
});

test("giảng viên: báo cáo và tra cứu đúng MSSV", async ({ page }) => {
  await login(page, "gv001@example.test");
  await page.goto("/teacher/reports");
  await expect(page.getByTestId("report-total")).toBeVisible();

  await page.goto("/teacher/students");
  await page.getByTestId("student-code-input").fill("SV9999999"); // không tồn tại ⇒ 404
  await page.getByTestId("student-search").click();
  await expect(page.getByTestId("student-not-found")).toBeVisible();

  await page.getByTestId("student-code-input").fill("SV2026001");
  await page.getByTestId("student-search").click();
  await expect(page.getByTestId("student-name")).toContainText("Nguyễn Văn An");
  await expect(page.getByText("MSSV: SV2026001")).toBeVisible();
});
