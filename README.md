# Melofy — Your music. Your mood.

Ứng dụng web khám phá và quản lý âm nhạc cá nhân theo hướng **Demo-first** (catalog giả lập gốc, trình phát mô phỏng không phát audio thật; tích hợp Spotify và Google OAuth ở chế độ tùy chọn/gated).

> **Trạng thái hiện tại (trên nhánh `tienda_fe`):** Đã hoàn thành nền tảng chung (`S00`–`S02`) và Frontend `A01`–`A05` (scaffold, design system, responsive app shell, theme Dark/Light/System, Axios HTTP client + contract mock API). Phần Backend (`apps/api`, `B01`–`B21`) và các trang tính năng tiếp theo (`A06`–`A24`) đang được phát triển theo từng task.

---

## 1. Kiến trúc & Công nghệ

- **Monorepo:** `npm workspaces` (`packages/shared`, `apps/web`, `apps/api`), Node.js `24.18.0` (`.nvmrc`)
- **Frontend (`apps/web`):** React 19, Vite 8, TypeScript strict, Tailwind CSS v4, React Router DOM 7, Context API + `useReducer`, Axios, Lucide React, Sonner, Vitest + React Testing Library, Playwright
- **Backend (`apps/api` — thuộc lộ trình `B01`–`B21`):** Node.js LTS, Express, TypeScript strict, Prisma ORM, PostgreSQL, Zod, Helmet, Supertest
- **Shared (`packages/shared`):** Hợp đồng DTO v1.0.0, enum chuẩn, Zod validation schemas, giới hạn nghiệp vụ, và catalog demo gốc (`6` artists, `8` albums, `28` tracks)

### Cấu trúc thư mục chính

```text
Melofy/
  apps/
    web/          # Frontend React + Vite (Member A)
    api/          # Backend Express + Prisma (Member B)
  packages/
    shared/       # @melofy/shared DTOs, Zod schemas, demo catalog
  docs/           # Kế hoạch, đặc tả API/OpenAPI, database design, bằng chứng task (S*/A*/B*)
  .github/        # CI workflow (.github/workflows/ci.yml)
```

---

## 2. Hướng dẫn cài đặt & chạy nhanh (Local)

### Yêu cầu môi trường

- **Node.js:** `24.18.0` (xem `.nvmrc`)
- **npm:** `11.x`
- **Docker Desktop:** Chưa cần cho Frontend hiện tại; cần bật trước khi chạy Backend PostgreSQL (`B02`+).

### Các bước chạy Frontend ngay

```powershell
# 1. Cài dependencies từ lockfile
npm ci

# 2. Build gói dùng chung (@melofy/shared)
npm run build -w @melofy/shared

# 3. Chạy Frontend dev server tại http://127.0.0.1:5173
npm run dev:web
```

Mở trình duyệt tới `http://127.0.0.1:5173` để xem giao diện (chuyển trang trong App Shell, tìm kiếm nhanh ở Topbar, đổi theme Dark/Light/System).

---

## 3. Các lệnh kiểm tra chất lượng

```powershell
npm run lint           # Kiểm tra ESLint toàn repo
npm run format:check   # Kiểm tra format Prettier
npm run typecheck      # Kiểm tra TypeScript strict trên tất cả workspaces
npm run build          # Build @melofy/shared và bundle Vite production
npm test               # Chạy Vitest + React Testing Library
npm run test:e2e       # Chạy Playwright E2E trên Chromium thực tế
```

_(Lưu ý trên Windows: nếu mới cài repo lần đầu, chạy `npx playwright install chromium` trước khi chạy `npm run test:e2e`.)_

---

## 4. Quy tắc sản phẩm & bảo mật cốt lõi

- **Demo Mode là mặc định:** Dữ liệu catalog gốc trong `@melofy/shared`, trình phát mô phỏng im lặng (`SIMULATION · NO AUDIO`), không streaming audio, không tải MP3.
- **Spotify tích hợp có kiểm soát (gated):** Tắt mặc định (`ENABLE_SPOTIFY_AUTH=false`, `ENABLE_SPOTIFY_CATALOG=false`); chỉ hiển thị metadata + liên kết mở ngoài trên Spotify, không mô phỏng phát hay lưu catalog Spotify vào PostgreSQL.
- **Không commit bí mật:** Không đưa `.env`, token, hoặc OAuth client secret vào Git hay các biến `VITE_*`.

---

## 5. Tài liệu liên quan

- [Kế hoạch triển khai](./docs/implementation-plan.md)
- [Quyết định kỹ thuật & Contract](./docs/team-decisions.md)
- [Đặc tả REST API](./docs/api-specification.md) & [OpenAPI 3.0.3](./docs/openapi.yaml)
- [Thiết kế cơ sở dữ liệu](./docs/database-design.md)
- [Hướng dẫn thiết lập chi tiết](./docs/setup.md)
