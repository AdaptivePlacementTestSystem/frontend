# OpenAPI snapshot

`openapi.json` là bản sao của backend tại nhánh `feat/admin-export-advice-pdf` (commit `935287e`, `97` thao tác). Sinh kiểu bằng `npm run gen:api`; CI đối chiếu snapshot và kiểu đã commit. Sau khi PR backend được merge vào `develop`, đối chiếu và ghim lại SHA được duyệt.

Hiện còn `30` lời gọi dùng kiểu viết tay trong `scripts/api-type-debt.json` chưa chuyển sang kiểu sinh tự động và đang được theo dõi giảm dần.

Rule `check-api-types.cjs` ngăn tăng số lời gọi kiểu tay trực tiếp qua `apiRequest`/`apiUpload` so với baseline, nhưng không bao quát mọi alias, fetch riêng hoặc phép ép kiểu. Workflow kiểm tra chéo theo SHA và workflow cảnh báo drift không thay thế review hay kiểm thử runtime.
