import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { LANGUAGE_STORAGE_KEY, setAppLanguage } from '../src/shared/i18n/i18n.js';
import { setMockAuthenticatedUser } from './helpers/mocks/index.js';

describe('i18n language switching (English & Vietnamese)', () => {
  afterEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('switches UI copy between English and Vietnamese from Settings and persists melofy_lang', async () => {
    const user = userEvent.setup();
    setMockAuthenticatedUser({
      id: '550e8400-e29b-41d4-a716-446655440000',
      displayName: 'Melofy User',
      role: 'USER',
      csrfToken: 'csrf_i18n_test',
    });

    render(
      <MemoryRouter initialEntries={['/settings']}>
        <AppProviders>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Settings' }, { timeout: 3500 }),
    ).toBeInTheDocument();

    const viTab = screen.getByRole('tab', { name: 'Tiếng Việt' });
    await user.click(viTab);

    expect(await screen.findByRole('heading', { name: 'Cài đặt' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ngôn ngữ' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Đăng ký làm Creator' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gửi đơn đăng ký Creator' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa tài khoản' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Trang chủ' }).length).toBeGreaterThanOrEqual(1);
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('vi');
    expect(document.documentElement.lang).toBe('vi');

    await user.click(screen.getByRole('tab', { name: 'English' }));
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('renders Vietnamese labels across Home, Search, Queue, and 403 RoleGuard when melofy_lang=vi', async () => {
    await setAppLanguage('vi');
    setMockAuthenticatedUser({
      id: '550e8400-e29b-41d4-a716-446655440000',
      displayName: 'Melofy User',
      role: 'USER',
      csrfToken: 'csrf_i18n_test',
    });

    const homeRender = render(
      <MemoryRouter initialEntries={['/']}>
        <AppProviders>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Âm nhạc cho mọi tâm trạng.' }, { timeout: 3500 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Album nổi bật' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Khám phá album' })).toBeInTheDocument();
    expect(screen.getAllByLabelText(/lượt nghe/).length).toBeGreaterThanOrEqual(1);
    homeRender.unmount();

    const searchRender = render(
      <MemoryRouter initialEntries={['/search']}>
        <AppProviders>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Tìm kiếm' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Tất cả' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Nghệ sĩ' })).toBeInTheDocument();
    searchRender.unmount();

    const queueRender = render(
      <MemoryRouter initialEntries={['/queue']}>
        <AppProviders>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Hàng chờ phát nhạc' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trộn bài: Tắt' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hàng chờ đang trống' })).toBeInTheDocument();
    queueRender.unmount();

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AppProviders>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole('heading', { name: 'Không có quyền truy cập' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Về trang chủ' })).toBeInTheDocument();
  });
});
