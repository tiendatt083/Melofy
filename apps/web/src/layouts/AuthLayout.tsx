import { AudioLines } from 'lucide-react';
import { Suspense, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Outlet } from 'react-router-dom';
import { RouteSkeleton } from '../shared/components/Skeleton.js';

export interface AuthLayoutProps {
  children?: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  return (
    <div className="grid min-h-dvh grid-cols-1 bg-[var(--melofy-bg)] text-[var(--melofy-text)] lg:grid-cols-2">
      <section
        aria-label="Melofy introduction"
        className="hidden flex-col justify-between bg-gradient-to-br from-[#3b0764] via-[#5b21b6] to-[#7c3aed] p-12 text-white lg:flex"
      >
        <Link to="/" className="flex items-center gap-3 font-semibold tracking-tight">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15">
            <AudioLines className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-xl">melofy.</span>
        </Link>

        <div className="max-w-md space-y-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-200">
            {isVi ? 'Melofy / Không gian âm nhạc' : 'Melofy / Music Space'}
          </p>
          <h1 className="text-4xl font-bold leading-tight">
            {isVi ? (
              <>
                Nhạc của bạn.
                <br />
                Cảm xúc của bạn.
              </>
            ) : (
              <>
                Your music.
                <br />
                Your mood.
              </>
            )}
          </h1>
          <p className="text-sm text-violet-100/90">
            {isVi
              ? 'Khám phá, phát trực tuyến và sắp xếp thư viện nhạc cá nhân theo cách của bạn.'
              : 'Discover, stream, and organize your personal music library.'}
          </p>
        </div>

        <p className="text-xs text-violet-200/80">
          {isVi
            ? 'Duyệt và phát danh mục công khai với tư cách Khách hoặc đăng nhập bằng Google.'
            : 'Browse and stream the public catalog as a guest or sign in with Google.'}
        </p>
      </section>

      <main className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Link to="/" className="flex items-center gap-2 font-semibold">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--melofy-primary)] text-white">
                <AudioLines className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-lg">melofy.</span>
            </Link>
            <Link
              to="/"
              className="text-xs font-medium text-[var(--melofy-accent)] hover:underline"
            >
              {isVi ? 'Về trang chủ' : 'Back home'}
            </Link>
          </div>

          <Suspense fallback={<RouteSkeleton />}>{children ?? <Outlet />}</Suspense>
        </div>
      </main>
    </div>
  );
}
