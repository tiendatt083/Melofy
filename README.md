# Melofy

Nền tảng nghe nhạc trực tuyến và xuất bản âm nhạc tự lưu trữ (self-hosted), xây dựng theo kiến trúc Monorepo TypeScript (`React + Vite + Express + Prisma + PostgreSQL`) với trình phát HTML5 `<audio>` (`Range 206`), chế độ tự động phối Automix Crossfade và phân quyền 4 vai trò (`Guest` / `USER` / `CREATOR` / `ADMIN`).

## Kiến trúc Monorepo

- `packages/shared` (`@melofy/shared`): Kiểu dữ liệu DTO, enum, schema validation (Zod) và các hằng số dùng chung.
- `apps/api` (`@melofy/api`): Backend REST API sử dụng Express 5, Prisma ORM 7, PostgreSQL, Google OAuth 2.0 (PKCE) và lưu trữ media.
- `apps/web` (`@melofy/web`): Frontend SPA sử dụng React 19, Vite 8, Tailwind CSS v4, React Router 7 và i18next (`VI` / `EN`).

## Yêu cầu môi trường

- **Node.js:** `>= 24.18.0` (khuyến nghị `24.18.0` theo [`.nvmrc`](.nvmrc))
- **npm:** `>= 11.0.0`
- **PostgreSQL** đang chạy cục bộ

## Hướng dẫn cài đặt và build dự án

```bash
# 1. Cài đặt thư viện cho toàn bộ workspace
npm install

# 2. Tạo file cấu hình môi trường từ file mẫu và cập nhật DATABASE_URL
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# 3. Khởi tạo cấu trúc bảng cơ sở dữ liệu
npm run db:migrate

# 4. Build toàn bộ dự án (shared -> api -> web)
npm run build
```

## Chạy dự án ở môi trường phát triển

```bash
# Chạy đồng thời API (http://127.0.0.1:3001) và Web (http://127.0.0.1:5173)
npm run dev

# Hoặc chạy riêng từng dịch vụ ở 2 terminal:
npm run dev:api
npm run dev:web
```
