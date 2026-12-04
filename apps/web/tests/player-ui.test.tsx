import { DEMO_TRACKS, type AlbumDto, type TrackDto } from '@melofy/shared';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { useDiscoveryPlayback, usePlayerState } from '../src/features/player/index.js';
import { clearMockFaultRules, resetMockApiState } from '../src/mocks/index.js';
import { setMockApiEnabled } from '../src/shared/config/env.js';

function renderConnectedApp(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
}

function SpotifyGuardHarness() {
  const { playDemoTrack, playDemoAlbum } = useDiscoveryPlayback();
  const { activeTrack, queue } = usePlayerState();

  const baseTrack = DEMO_TRACKS[0];
  if (!baseTrack) {
    throw new Error('Expected DEMO_TRACKS[0] in shared demo catalog');
  }

  const spotifyTrack: TrackDto = {
    ...baseTrack,
    id: 'sp-track-001',
    source: 'spotify',
    title: 'Spotify External Track',
  };

  const spotifyAlbum: AlbumDto = {
    id: 'sp-album-001',
    source: 'spotify',
    title: 'Spotify External Album',
    artistIds: ['sp-artist-001'],
    artistNames: ['Spotify Artist'],
    coverUrl: null,
    releaseDate: null,
    totalTracks: 8,
    externalUrl: 'https://open.spotify.com/album/sp-album-001',
  };

  return (
    <div>
      <button type="button" onClick={() => playDemoTrack(spotifyTrack)}>
        Attempt Spotify track
      </button>
      <button type="button" onClick={() => void playDemoAlbum(spotifyAlbum)}>
        Attempt Spotify album
      </button>
      <output data-testid="guard-state">
        {activeTrack ? `${activeTrack.id}:${queue.length}` : 'idle'}
      </output>
    </div>
  );
}

describe('A13 PlayerBar, NowPlayingPanel, MobileMiniPlayer & discovery wiring', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    setMockApiEnabled(true);
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setMockApiEnabled(null);
  });

  it('renders idle simulation controls disabled with explicit no-audio labels and zero audio elements', async () => {
    renderConnectedApp('/');

    expect(
      await screen.findByRole('heading', { name: 'Music for every mood.' }),
    ).toBeInTheDocument();
    expect(document.querySelectorAll('audio')).toHaveLength(0);

    const playerBar = screen.getByRole('contentinfo', { name: 'Player bar' });
    expect(within(playerBar).getByText('Melofy Simulation Player')).toBeInTheDocument();
    expect(within(playerBar).getByText('Demo simulation — no audio')).toBeInTheDocument();
    expect(within(playerBar).getByText('SIMULATION · NO AUDIO')).toBeInTheDocument();
    expect(within(playerBar).getByRole('button', { name: 'Play' })).toBeDisabled();
    expect(within(playerBar).getByRole('button', { name: 'Previous track' })).toBeDisabled();
    expect(within(playerBar).getByRole('button', { name: 'Next track' })).toBeDisabled();
    expect(within(playerBar).getByRole('button', { name: 'Enable shuffle' })).toBeDisabled();
    expect(within(playerBar).getByRole('button', { name: 'Repeat mode: off' })).toBeDisabled();
    expect(
      within(playerBar).getByRole('slider', { name: 'Seek playback position' }),
    ).toBeDisabled();

    const nowPlayingPanel = screen.getByRole('complementary', { name: 'Now Playing panel' });
    expect(within(nowPlayingPanel).getByText('No demo track selected')).toBeInTheDocument();
    expect(
      within(nowPlayingPanel).getByText('Your demo queue stays with you as you browse.'),
    ).toBeInTheDocument();
    expect(within(nowPlayingPanel).getByRole('link', { name: 'Open queue' })).toHaveAttribute(
      'href',
      '/queue',
    );

    const miniPlayer = screen.getByTestId('mini-player-slot');
    expect(within(miniPlayer).getByText('Demo player idle')).toBeInTheDocument();
    expect(within(miniPlayer).getByText('Simulation · No audio')).toBeInTheDocument();
    expect(within(miniPlayer).getByRole('button', { name: 'Play' })).toBeDisabled();
  });

  it('plays a demo album, updates PlayerBar & NowPlayingPanel, controls transport/seek/volume/shuffle/repeat, and persists across routes', async () => {
    const user = userEvent.setup();
    renderConnectedApp('/album/demo-album-001?source=demo');

    const playAlbumButton = await screen.findByRole('button', { name: 'Play demo' });
    await user.click(playAlbumButton);

    const playerBar = screen.getByRole('contentinfo', { name: 'Player bar' });
    const nowPlayingPanel = screen.getByRole('complementary', { name: 'Now Playing panel' });

    expect(within(playerBar).getByRole('link', { name: 'Midnight Dreams' })).toBeInTheDocument();
    expect(
      within(nowPlayingPanel).getByRole('link', { name: 'Midnight Dreams' }),
    ).toBeInTheDocument();
    expect(within(playerBar).getByRole('button', { name: 'Pause' })).toBeEnabled();

    // Pause then resume
    await user.click(within(playerBar).getByRole('button', { name: 'Pause' }));
    expect(within(playerBar).getByRole('button', { name: 'Play' })).toBeInTheDocument();
    await user.click(within(playerBar).getByRole('button', { name: 'Play' }));
    expect(within(playerBar).getByRole('button', { name: 'Pause' })).toBeInTheDocument();

    // Next then Previous
    await user.click(within(playerBar).getByRole('button', { name: 'Next track' }));
    expect(within(playerBar).queryByRole('link', { name: 'Midnight Dreams' })).toBeNull();
    await user.click(within(playerBar).getByRole('button', { name: 'Previous track' }));
    expect(within(playerBar).getByRole('link', { name: 'Midnight Dreams' })).toBeInTheDocument();

    // Seekbar scrubbing
    const seekSlider = within(playerBar).getByRole('slider', { name: 'Seek playback position' });
    fireEvent.change(seekSlider, { target: { value: '60000' } });
    expect(within(playerBar).getByTestId('player-position-time')).toHaveTextContent('1:00');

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

    // Simulated mute & unmute
    await user.click(within(playerBar).getByRole('button', { name: 'Mute simulated volume' }));
    expect(within(playerBar).getByRole('slider', { name: 'Simulated volume' })).toHaveValue('0');
    await user.click(within(playerBar).getByRole('button', { name: 'Unmute simulated volume' }));
    expect(within(playerBar).getByRole('slider', { name: 'Simulated volume' })).not.toHaveValue(
      '0',
    );

    // Clicking an Up next item in NowPlayingPanel switches active track
    const upNextButtons = within(nowPlayingPanel).getAllByRole('button');
    const firstUpNext = upNextButtons[0];
    expect(firstUpNext).toBeDefined();
    if (!firstUpNext) {
      throw new Error('Expected at least one Up next track button');
    }
    await user.click(firstUpNext);

    // Route persistence: navigate via Queue link in PlayerBar and inspect /queue
    await user.click(within(playerBar).getByRole('link', { name: 'View queue' }));
    expect(await screen.findByRole('heading', { name: 'Play queue' })).toBeInTheDocument();
    expect(within(playerBar).getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    expect(document.querySelectorAll('audio')).toHaveLength(0);
  });

  it('starts demo playback from Home AlbumCard play button', async () => {
    const user = userEvent.setup();
    renderConnectedApp('/');

    const albumPlayBtn = await screen.findByRole('button', { name: 'Play Velvet Nights' });
    await user.click(albumPlayBtn);

    const playerBar = screen.getByRole('contentinfo', { name: 'Player bar' });
    expect(await within(playerBar).findByRole('link', { name: 'Midnight Dreams' })).toBeVisible();
  });

  it('opens MobileMiniPlayer Expanded Player Sheet and restores focus on Escape dismissal', async () => {
    const user = userEvent.setup();
    renderConnectedApp('/album/demo-album-001?source=demo');

    await user.click(await screen.findByRole('button', { name: 'Play demo' }));

    const miniPlayer = screen.getByTestId('mini-player-slot');
    const expandButton = within(miniPlayer).getByRole('button', {
      name: 'Expand player for Midnight Dreams',
    });
    await user.click(expandButton);

    const expandedSheet = screen.getByRole('dialog', { name: 'Expanded demo player' });
    expect(expandedSheet).toBeInTheDocument();
    expect(within(expandedSheet).getByText('SIMULATION · NO AUDIO')).toBeInTheDocument();
    expect(
      within(expandedSheet).getByRole('slider', { name: 'Seek playback position' }),
    ).toBeEnabled();
    expect(within(expandedSheet).getByRole('slider', { name: 'Simulated volume' })).toBeEnabled();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Expanded demo player' })).not.toBeInTheDocument();
    expect(expandButton).toHaveFocus();
  });

  it('never starts simulated playback for Spotify-sourced tracks or albums', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AppProviders>
          <SpotifyGuardHarness />
        </AppProviders>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Attempt Spotify track' }));
    await user.click(screen.getByRole('button', { name: 'Attempt Spotify album' }));

    expect(screen.getByTestId('guard-state')).toHaveTextContent('idle');
  });
});
