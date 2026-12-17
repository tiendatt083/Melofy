import { DEMO_TRACKS } from '@melofy/shared';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { resetAutoplayCatalogCache } from '../src/features/player/index.js';
import { clearMockFaultRules, resetMockApiState } from './helpers/mocks/index.js';

function renderConnectedApp(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe('A14B Real <audio> PlayerRuntime, PlayerBar, NowPlayingPanel & MobileMiniPlayer', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    resetAutoplayCatalogCache();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders a hidden <audio> element with preload="metadata" and idle controls disabled', async () => {
    const { container } = renderConnectedApp('/');

    expect(
      await screen.findByRole('heading', { name: 'Music for every mood.' }),
    ).toBeInTheDocument();

    const audio = container.querySelector('audio');
    expect(audio).not.toBeNull();
    expect(audio).toHaveAttribute('preload', 'metadata');
    expect(audio?.getAttribute('src')).toBeNull();

    const playerBar = screen.getByRole('contentinfo', { name: 'Player bar' });
    expect(within(playerBar).getByText('Melofy Audio Player')).toBeInTheDocument();
    expect(within(playerBar).getByText('Select a track to start listening')).toBeInTheDocument();
    expect(within(playerBar).queryByText('Audio Ready')).not.toBeInTheDocument();
    expect(within(playerBar).queryByRole('link', { name: 'View queue' })).not.toBeInTheDocument();
    expect(within(playerBar).getByRole('button', { name: 'Play' })).toBeDisabled();
    expect(within(playerBar).getByRole('button', { name: 'Previous track' })).toBeDisabled();
    expect(within(playerBar).getByRole('button', { name: 'Next track' })).toBeDisabled();
    expect(within(playerBar).getByRole('button', { name: 'Enable shuffle' })).toBeDisabled();
    expect(within(playerBar).getByRole('button', { name: 'Repeat mode: off' })).toBeDisabled();
    expect(
      within(playerBar).getByRole('slider', { name: 'Seek playback position' }),
    ).toBeDisabled();

    const nowPlayingPanel = screen.getByRole('complementary', { name: 'Now Playing panel' });
    expect(within(nowPlayingPanel).getByText('No track selected')).toBeInTheDocument();
    expect(within(nowPlayingPanel).getByText('No tracks in your queue yet.')).toBeInTheDocument();
    expect(within(nowPlayingPanel).getByRole('link', { name: 'Open queue' })).toHaveAttribute(
      'href',
      '/queue',
    );

    const miniPlayer = screen.getByTestId('mini-player-slot');
    expect(within(miniPlayer).getByText('Audio player idle')).toBeInTheDocument();
    expect(within(miniPlayer).getByText('Select a track to play')).toBeInTheDocument();
    expect(within(miniPlayer).getByRole('button', { name: 'Play' })).toBeDisabled();
  });

  it('plays an album via HTML5 <audio>, updates PlayerBar & NowPlayingPanel, syncs volume/seek/ended/error, and persists across routes', async () => {
    const user = userEvent.setup();
    const { container } = renderConnectedApp('/album/demo-album-001');

    const audio = container.querySelector('audio') as HTMLAudioElement;
    expect(audio).not.toBeNull();

    const playSpy = vi.fn().mockResolvedValue(undefined);
    const pauseSpy = vi.fn();
    Object.defineProperty(audio, 'play', { value: playSpy, configurable: true });
    Object.defineProperty(audio, 'pause', { value: pauseSpy, configurable: true });

    const playAlbumButton = await screen.findByRole('button', { name: 'Play album' });
    await user.click(playAlbumButton);

    expect(audio.getAttribute('src')).toBe('/api/v1/media/seed/demo-track-001.mp3');
    expect(playSpy).toHaveBeenCalled();

    const playerBar = screen.getByRole('contentinfo', { name: 'Player bar' });
    const nowPlayingPanel = screen.getByRole('complementary', { name: 'Now Playing panel' });

    expect(within(playerBar).getByRole('link', { name: 'Midnight Dreams' })).toBeInTheDocument();
    expect(
      within(nowPlayingPanel).getByRole('link', { name: 'Midnight Dreams' }),
    ).toBeInTheDocument();
    expect(within(nowPlayingPanel).getByText(/1,480 plays/)).toBeInTheDocument();
    expect(within(nowPlayingPanel).getByTestId('now-playing-disc')).toHaveAttribute(
      'data-playing',
      'true',
    );
    expect(within(playerBar).getByRole('button', { name: 'Pause' })).toBeEnabled();

    // Pause then resume
    await user.click(within(playerBar).getByRole('button', { name: 'Pause' }));
    expect(pauseSpy).toHaveBeenCalled();
    expect(within(nowPlayingPanel).getByTestId('now-playing-disc')).toHaveAttribute(
      'data-playing',
      'false',
    );
    expect(within(playerBar).getByRole('button', { name: 'Play' })).toBeInTheDocument();
    await user.click(within(playerBar).getByRole('button', { name: 'Play' }));
    expect(within(nowPlayingPanel).getByTestId('now-playing-disc')).toHaveAttribute(
      'data-playing',
      'true',
    );
    expect(within(playerBar).getByRole('button', { name: 'Pause' })).toBeInTheDocument();

    // <audio> timeupdate & ended events advance track
    Object.defineProperty(audio, 'currentTime', {
      value: 15,
      writable: true,
      configurable: true,
    });
    fireEvent.timeUpdate(audio);
    expect(within(playerBar).getByTestId('player-position-time')).toHaveTextContent('0:15');

    fireEvent.ended(audio);
    expect(within(playerBar).queryByRole('link', { name: 'Midnight Dreams' })).toBeNull();
    expect(audio.getAttribute('src')).toBe('/api/v1/media/seed/demo-track-002.mp3');

    // Previous track returns to Midnight Dreams
    await user.click(within(playerBar).getByRole('button', { name: 'Previous track' }));
    expect(within(playerBar).getByRole('link', { name: 'Midnight Dreams' })).toBeInTheDocument();

    // Seekbar scrubbing syncs audio.currentTime
    const seekSlider = within(playerBar).getByRole('slider', { name: 'Seek playback position' });
    fireEvent.change(seekSlider, { target: { value: '60000' } });
    expect(within(playerBar).getByTestId('player-position-time')).toHaveTextContent('1:00');
    expect(audio.currentTime).toBe(60);

    // Volume mute & unmute syncs audio.volume
    await user.click(within(playerBar).getByRole('button', { name: 'Mute audio' }));
    expect(within(playerBar).getByRole('slider', { name: 'Audio volume' })).toHaveValue('0');
    expect(audio.volume).toBe(0);
    await user.click(within(playerBar).getByRole('button', { name: 'Unmute audio' }));
    expect(audio.volume).toBeGreaterThan(0);

    // Shuffle & Repeat
    await user.click(within(playerBar).getByRole('button', { name: 'Enable shuffle' }));
    expect(within(playerBar).getByRole('button', { name: 'Disable shuffle' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(playerBar).getByRole('button', { name: 'Repeat mode: off' }));
    expect(within(playerBar).getByRole('button', { name: 'Repeat mode: all' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Audio error pauses playback cleanly
    fireEvent.error(audio);
    expect(within(playerBar).getByRole('button', { name: 'Play' })).toBeInTheDocument();

    // Resume and verify Up Next + route persistence
    await user.click(within(playerBar).getByRole('button', { name: 'Play' }));
    const upNextButtons = within(nowPlayingPanel).getAllByRole('button');
    expect(upNextButtons[0]).toBeDefined();
    await user.click(upNextButtons[0]!);

    await user.click(within(nowPlayingPanel).getByRole('link', { name: 'Open queue' }));
    expect(await screen.findByRole('heading', { name: 'Play queue' })).toBeInTheDocument();
    expect(within(playerBar).getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('starts audio playback from Home AlbumCard play button', async () => {
    const user = userEvent.setup();
    renderConnectedApp('/');

    const albumPlayBtn = await screen.findByRole('button', { name: 'Play Velvet Nights' });
    await user.click(albumPlayBtn);

    const playerBar = screen.getByRole('contentinfo', { name: 'Player bar' });
    expect(await within(playerBar).findByRole('link', { name: 'Midnight Dreams' })).toBeVisible();
  });

  it('opens MobileMiniPlayer Expanded Player Sheet and restores focus on Escape dismissal', async () => {
    const user = userEvent.setup();
    renderConnectedApp('/album/demo-album-001');

    await user.click(await screen.findByRole('button', { name: 'Play album' }));

    const miniPlayer = screen.getByTestId('mini-player-slot');
    const expandButton = within(miniPlayer).getByRole('button', {
      name: 'Expand player for Midnight Dreams',
    });
    await user.click(expandButton);

    const expandedSheet = screen.getByRole('dialog', { name: 'Expanded audio player' });
    expect(expandedSheet).toBeInTheDocument();
    expect(within(expandedSheet).getByText('Now Playing')).toBeInTheDocument();
    expect(
      within(expandedSheet).getByRole('slider', { name: 'Seek playback position' }),
    ).toBeEnabled();
    expect(within(expandedSheet).getByRole('slider', { name: 'Audio volume' })).toBeEnabled();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Expanded audio player' })).not.toBeInTheDocument();
    expect(expandButton).toHaveFocus();
  });

  it('autoplays a random new track at queue end on ended and manual Next click', async () => {
    const user = userEvent.setup();
    const onlyTrack = DEMO_TRACKS[0]!;
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppProviders
          initialPlayerState={{
            queue: [{ queueId: 'only-item-1', track: onlyTrack }],
            canonicalOrder: [{ queueId: 'only-item-1', track: onlyTrack }],
            activeQueueId: 'only-item-1',
            activeIndex: 0,
            isPlaying: true,
            repeatMode: 'off',
            durationMs: onlyTrack.durationMs,
            playbackSessionId: '00000000-0000-4000-8000-000000000099',
          }}
        >
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    const audio = container.querySelector('audio') as HTMLAudioElement;
    expect(audio).not.toBeNull();
    Object.defineProperty(audio, 'play', {
      value: vi.fn().mockResolvedValue(undefined),
      configurable: true,
    });

    // 1. Natural track end at queue tail picks & starts a random different track
    fireEvent.ended(audio);

    const playerBar = screen.getByRole('contentinfo', { name: 'Player bar' });
    await waitFor(() => {
      expect(audio.getAttribute('src')).toBeTruthy();
      expect(audio.getAttribute('src')).not.toBe(onlyTrack.audioUrl);
    });
    const firstAutoplaySrc = audio.getAttribute('src');
    expect(within(playerBar).getByRole('button', { name: 'Pause' })).toBeInTheDocument();

    // 2. Clicking Next track at queue tail picks another random track smoothly
    await user.click(within(playerBar).getByRole('button', { name: 'Next track' }));
    await waitFor(() => {
      expect(audio.getAttribute('src')).toBeTruthy();
      expect(audio.getAttribute('src')).not.toBe(firstAutoplaySrc);
    });
    expect(within(playerBar).getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('persists active track, queue, and playback position across reload and resumes cleanly on Play', async () => {
    const user = userEvent.setup();
    const firstRender = renderConnectedApp('/album/demo-album-001');

    const firstAudio = firstRender.container.querySelector('audio') as HTMLAudioElement;
    Object.defineProperty(firstAudio, 'play', {
      value: vi.fn().mockResolvedValue(undefined),
      configurable: true,
    });

    await user.click(await screen.findByRole('button', { name: 'Play album' }));
    const firstPlayerBar = screen.getByRole('contentinfo', { name: 'Player bar' });
    expect(
      within(firstPlayerBar).getByRole('link', { name: 'Midnight Dreams' }),
    ).toBeInTheDocument();

    const seekSlider = within(firstPlayerBar).getByRole('slider', {
      name: 'Seek playback position',
    });
    fireEvent.change(seekSlider, { target: { value: '45000' } });
    expect(within(firstPlayerBar).getByTestId('player-position-time')).toHaveTextContent('0:45');

    // Simulate full page reload by unmounting and remounting AppProviders
    firstRender.unmount();
    const reloadedRender = renderConnectedApp('/');

    const reloadedPlayerBar = await screen.findByRole('contentinfo', { name: 'Player bar' });
    expect(
      await within(reloadedPlayerBar).findByRole('link', { name: 'Midnight Dreams' }),
    ).toBeInTheDocument();
    const reloadedNowPlaying = screen.getByRole('complementary', { name: 'Now Playing panel' });
    const reloadedAudio = reloadedRender.container.querySelector('audio') as HTMLAudioElement;

    expect(within(reloadedPlayerBar).getByTestId('player-position-time')).toHaveTextContent('0:45');
    expect(within(reloadedPlayerBar).getByRole('button', { name: 'Play' })).toBeEnabled();
    expect(within(reloadedNowPlaying).getByTestId('now-playing-disc')).toHaveAttribute(
      'data-playing',
      'false',
    );
    expect(within(reloadedNowPlaying).getByText('5 tracks')).toBeInTheDocument();
    expect(within(reloadedNowPlaying).getByText('Quiet Signals')).toBeInTheDocument();
    expect(reloadedAudio.getAttribute('src')).toBe('/api/v1/media/seed/demo-track-001.mp3');

    // Simulate metadata finishing load -> seeks restored currentTime to 45s
    Object.defineProperty(reloadedAudio, 'duration', { value: 214, configurable: true });
    fireEvent.loadedMetadata(reloadedAudio);
    expect(reloadedAudio.currentTime).toBe(45);

    const resumePlaySpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(reloadedAudio, 'play', { value: resumePlaySpy, configurable: true });

    await user.click(within(reloadedPlayerBar).getByRole('button', { name: 'Play' }));
    expect(resumePlaySpy).toHaveBeenCalled();
    expect(within(reloadedPlayerBar).getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    expect(within(reloadedNowPlaying).getByTestId('now-playing-disc')).toHaveAttribute(
      'data-playing',
      'true',
    );
    expect(within(reloadedPlayerBar).getByTestId('player-position-time')).toHaveTextContent('0:45');
  });
});
