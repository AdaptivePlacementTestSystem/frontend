# OpenAPI snapshot

`openapi.json` là bản sao của backend tại nhánh `feat/admin-export-advice-pdf` (commit `935287e`, `97` thao tác). Sinh kiểu bằng `npm run gen:api`; CI đối chiếu snapshot và kiểu đã commit. Sau khi PR backend được merge vào `develop`, đối chiếu và ghim lại SHA được duyệt.

PR này chuyển hạ tầng lên nền develop; 34 lời gọi dùng kiểu viết tay còn trong `scripts/api-type-debt.json`, gồm `Paged<ItemRow>`. Chúng chưa được bảo vệ bằng kiểu sinh và cần chuyển dần sau khi đối chiếu runtime. Endpoint GET/POST quản trị kỳ thi chưa có trong spec backend nền develop; bổ sung cùng tính năng. GET `/items` hiện trả mảng ở backend nền, còn phân trang phải đồng bộ khi nhánh teacher-review được tích hợp.

Rule `check-api-types.cjs` ngăn tăng số lời gọi kiểu tay trực tiếp qua `apiRequest`/`apiUpload` so với baseline, nhưng không bao quát mọi alias, fetch riêng hoặc phép ép kiểu. Workflow kiểm tra chéo theo SHA và workflow cảnh báo drift không thay thế review hay kiểm thử runtime.
