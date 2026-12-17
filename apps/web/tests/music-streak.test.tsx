import { DEMO_TRACKS, type AuthMeDto } from '@melofy/shared';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { usePlayerActions } from '../src/features/player/index.js';
import {
  DAILY_STREAK_TARGET_SECONDS,
  STREAK_BADGES,
  applyListeningSeconds,
  createEmptyStreakData,
  diffCalendarDays,
  getCurrentWeekDays,
  getLocalDateKey,
  getPlaybackLeaseStorageKey,
  getStreakStorageKey,
  parseStoredStreakData,
  reconcileStreakForDate,
  useMusicStreak,
} from '../src/features/streak/index.js';
import { setAppLanguage } from '../src/shared/i18n/i18n.js';

function makeAuthUser(id: string, displayName: string): AuthMeDto {
  return {
    id,
    displayName,
    avatarUrl: null,
    role: 'USER',
    creatorRequestStatus: null,
    providers: ['GOOGLE'],
    connected: { google: true },
    csrfToken: `csrf_${id}`,
    preferences: { theme: 'DARK' },
    lastAuthenticatedAt: '2026-12-04T00:00:00.000Z',
    reauthRequiredForDelete: false,
  };
}

function PlayerTestHarness() {
  const actions = usePlayerActions();
  const { streak, activeAccountKey } = useMusicStreak();

  return (
    <div>
      <output data-testid="active-streak-key">{activeAccountKey ?? 'none'}</output>
      <output data-testid="daily-seconds">{streak.dailyListeningSeconds}</output>
      <output data-testid="current-streak-val">{streak.currentStreak}</output>
      <button
        type="button"
        onClick={() => actions.playTrack(DEMO_TRACKS[0]!, [DEMO_TRACKS[0]!, DEMO_TRACKS[1]!])}
      >
        Start Track 1
      </button>
      <button type="button" onClick={() => actions.pause()}>
        Pause Track
      </button>
      <button type="button" onClick={() => actions.play()}>
        Resume Track
      </button>
      <button type="button" onClick={() => actions.next(true)}>
        Switch Track 2
      </button>
      <button type="button" onClick={() => actions.seek(45_000)}>
        Seek Forward
      </button>
    </div>
  );
}

describe('Music Streak engine & UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('tracks daily 60s threshold, increments once per day, resets on missed day, and keeps longestStreak & unlockedBadges', () => {
    const day1 = '2026-12-07'; // Monday
    const day2 = '2026-12-08'; // Tuesday
    const day3 = '2026-12-09'; // Wednesday
    const day5 = '2026-12-11'; // Friday (skipped Thursday)

    const initial = createEmptyStreakData(day1);

    // 59s -> not completed yet
    const res59 = applyListeningSeconds(initial, 59, day1);
    expect(res59.completedTodayNow).toBe(false);
    expect(res59.data.dailyListeningSeconds).toBe(59);
    expect(res59.data.currentStreak).toBe(0);
    expect(res59.newlyUnlockedBadges).toHaveLength(0);

    // +1s -> reaches 60s -> streak becomes 1 & unlocks streak_1
    const res60 = applyListeningSeconds(res59.data, 1, day1);
    expect(res60.completedTodayNow).toBe(true);
    expect(res60.data.currentStreak).toBe(1);
    expect(res60.data.longestStreak).toBe(1);
    expect(res60.data.lastListenedDate).toBe(day1);
    expect(res60.data.unlockedBadges).toEqual(['streak_1']);
    expect(res60.newlyUnlockedBadges.map((b) => b.id)).toEqual(['streak_1']);

    // More seconds same day -> streak stays 1 (only increments once per day)
    const resExtraSameDay = applyListeningSeconds(res60.data, 120, day1);
    expect(resExtraSameDay.completedTodayNow).toBe(false);
    expect(resExtraSameDay.data.currentStreak).toBe(1);
    expect(resExtraSameDay.data.dailyListeningSeconds).toBe(180);

    // Day 2 & Day 3 consecutive -> streak reaches 3 & unlocks streak_3
    const resDay2 = applyListeningSeconds(resExtraSameDay.data, 60, day2);
    expect(resDay2.data.currentStreak).toBe(2);
    expect(resDay2.data.longestStreak).toBe(2);

    const resDay3 = applyListeningSeconds(resDay2.data, 60, day3);
    expect(resDay3.data.currentStreak).toBe(3);
    expect(resDay3.data.longestStreak).toBe(3);
    expect(resDay3.data.unlockedBadges).toEqual(['streak_1', 'streak_3']);
    expect(resDay3.newlyUnlockedBadges.map((b) => b.id)).toEqual(['streak_3']);

    // Skipped Day 4 -> opening app on Day 5 resets currentStreak to 0, keeps longestStreak & unlockedBadges
    const reconciled = reconcileStreakForDate(resDay3.data, day5);
    expect(reconciled.changed).toBe(true);
    expect(reconciled.data.currentStreak).toBe(0);
    expect(reconciled.data.longestStreak).toBe(3);
    expect(reconciled.data.dailyListeningSeconds).toBe(0);
    expect(reconciled.data.unlockedBadges).toEqual(['streak_1', 'streak_3']);

    // Completing 60s again on Day 5 starts streak back from 1 without re-unlocking streak_1
    const resRecovered = applyListeningSeconds(reconciled.data, 60, day5);
    expect(resRecovered.completedTodayNow).toBe(true);
    expect(resRecovered.data.currentStreak).toBe(1);
    expect(resRecovered.data.longestStreak).toBe(3);
    expect(resRecovered.newlyUnlockedBadges).toEqual([]);
  });

  it('builds Monday-to-Sunday week calendar and recovers cleanly from malformed localStorage', () => {
    expect(diffCalendarDays('2026-12-07', '2026-12-11')).toBe(4);
    const week = getCurrentWeekDays(['2026-12-07', '2026-12-11'], '2026-12-11');
    expect(week).toHaveLength(7);
    expect(week[0]?.dateKey).toBe('2026-12-07'); // Monday
    expect(week[0]?.completed).toBe(true);
    expect(week[4]?.dateKey).toBe('2026-12-11'); // Friday (today)
    expect(week[4]?.isToday).toBe(true);
    expect(week[6]?.dateKey).toBe('2026-12-13'); // Sunday

    // Corrupted JSON & negative/invalid fields
    const malformed = parseStoredStreakData('{not-valid-json', '2026-12-11');
    expect(malformed.data).toEqual(createEmptyStreakData('2026-12-11'));

    const partial = parseStoredStreakData(
      JSON.stringify({
        currentStreak: -5,
        longestStreak: 12,
        lastListenedDate: 'bad-date',
        listeningDates: ['2026-12-10', 'invalid'],
        dailyListeningSeconds: -10,
        trackingDate: '2026-12-11',
        unlockedBadges: ['streak_1', 'unknown_badge'],
      }),
      '2026-12-11',
    );
    expect(partial.data.currentStreak).toBe(0);
    expect(partial.data.longestStreak).toBe(12);
    expect(partial.data.dailyListeningSeconds).toBe(0);
    expect(partial.data.unlockedBadges).toEqual(['streak_1']);
  });

  it('counts real playback across songs, ignores pause and seek, persists reload, isolates accounts, and avoids cross-tab double counting', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(2026, 11, 11, 10, 0, 0));

    const userA = makeAuthUser('user-alpha-001', 'Alpha Listener');
    const userB = makeAuthUser('user-beta-002', 'Beta Listener');

    const { rerender } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppProviders authState={{ status: 'authenticated', user: userA }} initialTheme="DARK">
          <PlayerTestHarness />
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('active-streak-key')).toHaveTextContent(
      'music_streak_user-alpha-001',
    );
    expect(screen.getByTestId('music-streak-button')).toHaveTextContent('0');

    // Start playing Track 1 -> advance 25s
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start Track 1' }));
      await vi.advanceTimersByTimeAsync(25_000);
    });
    expect(Number(screen.getByTestId('daily-seconds').textContent)).toBe(25);

    // Pause for 15s -> listening seconds MUST stay 25s
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Pause Track' }));
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(Number(screen.getByTestId('daily-seconds').textContent)).toBe(25);

    // Seek forward -> listening seconds MUST stay 25s
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Seek Forward' }));
      await vi.advanceTimersByTimeAsync(2_000);
    });
    expect(Number(screen.getByTestId('daily-seconds').textContent)).toBe(25);

    // Resume and switch to Track 2, advance 35s -> reaches 60s total across multiple tracks!
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Resume Track' }));
      await vi.advanceTimersByTimeAsync(15_000);
      fireEvent.click(screen.getByRole('button', { name: 'Switch Track 2' }));
      await vi.advanceTimersByTimeAsync(20_000);
    });
    expect(Number(screen.getByTestId('daily-seconds').textContent)).toBe(
      DAILY_STREAK_TARGET_SECONDS,
    );
    expect(screen.getByTestId('current-streak-val')).toHaveTextContent('1');
    expect(screen.getByTestId('music-streak-button')).toHaveTextContent('1');

    // Verify per-account localStorage structure
    const storedAlpha = JSON.parse(
      window.localStorage.getItem(getStreakStorageKey(userA.id)) ?? '{}',
    ) as Record<string, unknown>;
    expect(storedAlpha.currentStreak).toBe(1);
    expect(storedAlpha.longestStreak).toBe(1);
    expect(storedAlpha.lastListenedDate).toBe(getLocalDateKey(new Date(2026, 11, 11)));
    expect(storedAlpha.dailyListeningSeconds).toBe(60);
    expect(storedAlpha.unlockedBadges).toEqual(['streak_1']);

    // Switch account to User B -> User B has isolated streak = 0!
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Pause Track' }));
      rerender(
        <MemoryRouter initialEntries={['/']}>
          <AppProviders authState={{ status: 'authenticated', user: userB }} initialTheme="DARK">
            <PlayerTestHarness />
            <AppRoutes />
          </AppProviders>
        </MemoryRouter>,
      );
    });
    expect(screen.getByTestId('active-streak-key')).toHaveTextContent('music_streak_user-beta-002');
    expect(screen.getByTestId('current-streak-val')).toHaveTextContent('0');
    expect(screen.getByTestId('daily-seconds').textContent).toBe('0');

    // Simulate another tab holding a fresh active playback lease for User B -> must NOT double-count
    window.localStorage.setItem(
      getPlaybackLeaseStorageKey(userB.id),
      JSON.stringify({ tabId: 'other-tab-id', updatedAt: Date.now() }),
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start Track 1' }));
      await vi.advanceTimersByTimeAsync(2_500);
      // Other active tab refreshes its heartbeat lease before 3.5s TTL
      window.localStorage.setItem(
        getPlaybackLeaseStorageKey(userB.id),
        JSON.stringify({ tabId: 'other-tab-id', updatedAt: Date.now() }),
      );
      await vi.advanceTimersByTimeAsync(2_500);
    });
    expect(Number(screen.getByTestId('daily-seconds').textContent)).toBe(0);
  });

  it('opens Music Streak modal with Vietnamese badges, 7-day calendar, and progress bars', async () => {
    await setAppLanguage('vi');
    const user = userEvent.setup();
    const todayKey = getLocalDateKey();
    const acc = makeAuthUser('user-modal-001', 'Modal Tester');

    window.localStorage.setItem(
      getStreakStorageKey(acc.id),
      JSON.stringify({
        currentStreak: 3,
        longestStreak: 7,
        lastListenedDate: todayKey,
        listeningDates: [todayKey],
        dailyListeningSeconds: 60,
        trackingDate: todayKey,
        unlockedBadges: ['streak_1', 'streak_3', 'streak_7'],
      }),
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppProviders authState={{ status: 'authenticated', user: acc }} initialTheme="DARK">
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    const streakBtn = await screen.findByTestId('music-streak-button');
    expect(streakBtn).toHaveTextContent('3');

    await user.click(streakBtn);

    const dialog = await screen.findByRole('dialog', { name: 'Chuỗi ngày nghe nhạc' });
    expect(within(dialog).getAllByText('3 ngày').length).toBeGreaterThanOrEqual(2);
    expect(within(dialog).getAllByText('7 ngày').length).toBeGreaterThanOrEqual(2);
    expect(within(dialog).getByText('Khởi đầu âm nhạc')).toBeInTheDocument();
    expect(within(dialog).getByText('Bắt nhịp')).toBeInTheDocument();
    expect(within(dialog).getByText('Tín đồ âm nhạc')).toBeInTheDocument();
    expect(within(dialog).getByText('Đam mê bất tận')).toBeInTheDocument();
    expect(within(dialog).getByText('Bậc thầy âm nhạc')).toBeInTheDocument();
    expect(within(dialog).getByText('Huyền thoại âm nhạc')).toBeInTheDocument();
    expect(within(dialog).getByText('3 / 6')).toBeInTheDocument();
    expect(STREAK_BADGES).toHaveLength(6);
  });

  it('disables Music Streak UI and tracking completely for ADMIN role', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const adminUser: AuthMeDto = {
      ...makeAuthUser('admin-user-001', 'Admin Account'),
      role: 'ADMIN',
    };

    render(
      <MemoryRouter initialEntries={['/']}>
        <AppProviders authState={{ status: 'authenticated', user: adminUser }} initialTheme="DARK">
          <PlayerTestHarness />
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    expect(screen.queryByTestId('music-streak-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('active-streak-key')).toHaveTextContent('none');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Start Track 1' }));
      await vi.advanceTimersByTimeAsync(5_000);
    });

    expect(screen.getByTestId('daily-seconds')).toHaveTextContent('0');
    expect(window.localStorage.getItem(getStreakStorageKey(adminUser.id))).toBeNull();
  });
});
