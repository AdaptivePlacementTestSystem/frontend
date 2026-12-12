# Adaptive Placement Test — Frontend

Giao diện web cho hệ thống kiểm tra xếp lớp tiếng Anh thích ứng (CAT–Rasch). Next.js (App Router) + TypeScript, Tailwind CSS + shadcn/ui.

> Frontend **chỉ hiển thị và thu thập dữ liệu**; mọi tính toán CAT (EAP, chọn câu, điều kiện dừng, CEFR) nằm ở Backend.
> Tài liệu tham chiếu: [`CODING_CONVENTION.md`](./CODING_CONVENTION.md), [`TECH_DEBT.md`](./TECH_DEBT.md).

## Yêu cầu

- Node.js ≥ 22 (đang dùng 24), npm.
- Backend NestJS chạy tại `API_BASE_URL` (hoặc chạy chế độ giả lập MSW với `MOCK_API=1`).

## Chạy thử

```bash
npm install
cp .env.example .env.local     # rồi sửa API_BASE_URL nếu cần
npm run dev                    # http://localhost:3000
```

## Biến môi trường

| Biến                   | Bắt buộc | Mô tả                                                                             |
| ---------------------- | -------- | --------------------------------------------------------------------------------- |
| `API_BASE_URL`         | Có       | URL gốc Backend kèm prefix (vd. `http://localhost:3001/api/v1`). Chỉ server dùng. |
| `NEXT_PUBLIC_APP_NAME` | Không    | Tên hiển thị. Là biến công khai — **không** đặt bí mật vào biến `NEXT_PUBLIC_*`.  |

Thiếu/sai biến ⇒ `npm run dev|build|start` báo lỗi ngay (kiểm tra bằng zod, `src/lib/env-schema.ts`).
Repo này **công khai**: không commit `.env*` (trừ `.env.example`), token, dữ liệu sinh viên hay nội dung câu hỏi chưa rõ giấy phép.

## Lệnh

| Lệnh                                          | Việc                                                            |
| --------------------------------------------- | --------------------------------------------------------------- |
| `npm run dev` / `build` / `start`             | Chạy dev / build / chạy bản build                               |
| `npm run lint` · `typecheck` · `format:check` | ESLint · TypeScript · Prettier                                  |
| `npm test` · `test:cov`                       | Vitest (+ độ phủ, cần đo thật mới ghi số)                       |
| `npm run test:e2e`                            | Playwright (cài trình duyệt: `npx playwright install chromium`) |

## CI/CD

Pipeline GitHub Actions `.github/workflows/pipeline.yml` gồm các job:

1. **`build-test`:** `npm ci` → đối chiếu `schema.d.ts` (`gen:api` + `check-api-types.cjs`) → `lint` → `dup` (jscpd ≤ 3%) → `typecheck` → `format:check` → `test:cov` → `build` → (SonarCloud nếu có `SONAR_TOKEN`).
2. **`e2e`:** Chạy Playwright (`npm run test:e2e:mock`, `MOCK_API=1`) trên Chromium song song với `build-test`.
3. **`security`:** Quét secret toàn lịch sử bằng Gitleaks, `npm audit --omit=dev --audit-level=high`, `dependency-review` (trên PR).
4. **`package`:** Đóng gói Docker image (`Dockerfile`), đẩy lên GHCR gắn thẻ theo commit SHA và nhánh (chỉ chạy sau `build-test`, `security`, `e2e` khi `push` hoặc `workflow_dispatch` trên `develop` / `main`).
5. **`deploy-staging`:** SSH triển khai lên staging (`deploy.sh staging frontend`) khi kích hoạt thủ công (`workflow_dispatch`) trên nhánh `develop`.
6. **`deploy-production`:** SSH triển khai lên production (`deploy.sh production frontend`) khi `push` vào nhánh `main`.

Ngoài ra, workflow `.github/workflows/codeql.yml` chạy job **`analyze`** (GitHub CodeQL cho `javascript-typescript`), và `.github/workflows/rollback.yml` phục vụ rollback. Health: `GET /api/health` (sâu, 503 nếu backend không sẵn sàng), `GET /api/health/live`. Secrets lưu trong GitHub Environment `staging` và `production`.

Tài liệu liên quan: [`CODING_CONVENTION.md`](./CODING_CONVENTION.md), [`TECH_DEBT.md`](./TECH_DEBT.md).

## Cấu trúc thư mục

```
src/
  app/                  # App Router; api/proxy/[...path] = BFF
  components/ui/        # shadcn/ui (sinh tự động, không sửa tay nếu không cần)
  features/             # auth, exam, result, history, items, reports, admin-*
  lib/                  # api/ (client, endpoints, errors, schema.d.ts), auth/, env
  messages/vi.ts        # mọi chuỗi hiển thị (chỉ tiếng Việt)
  mocks/                # MSW + fixtures (dữ liệu giả, gắn nhãn mock)
tests/{unit,e2e}/
```

## Chạy bằng backend giả (khi Backend chưa sẵn sàng)

```bash
MOCK_API=1 API_BASE_URL=http://localhost:3001/api/v1 npm run dev
```

`src/instrumentation.ts` bật MSW phía server và trả dữ liệu mẫu tự soạn (`src/mocks/`; **không phải dữ liệu thật**). Tài khoản mẫu, mật khẩu `password123`: `sv001@example.test` / `sv002@example.test` (sinh viên), `gv001@example.test` (giảng viên), `admin@example.test`, `locked@example.test` (bị khóa). Số câu mỗi bài mock đặt bằng `MOCK_MAX_ITEMS` (mặc định 6). Không bao giờ đặt `MOCK_API` ở môi trường thật. `npm run test:e2e` tự bật chế độ này.

## Lưu ý

- Token đăng nhập nằm trong cookie `httpOnly` do lớp BFF đặt; **không** dùng `localStorage`.
- `src/proxy.ts` (Next 16 thay `middleware.ts`) chặn route theo vai trò chỉ để UX đúng — **không phải lớp bảo mật**; Backend mới là nơi kiểm quyền.
- Enum, reason codes và `ErrorCode` dùng chung từ `@apt/shared-types` (`git+https://github.com/AdaptivePlacementTestSystem/shared-types.git#v3.1.0`); kiểu DTO API được sinh từ `openapi.json` qua `openapi-typescript` (`npm run gen:api`) vào `src/lib/api/schema.d.ts`.
