import { DEMO_TRACKS } from '@melofy/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { QueuePage } from '../src/features/queue/index.js';

function renderQueue(initialTracks = DEMO_TRACKS.slice(0, 3)) {
  const initialQueue = initialTracks.map((track, idx) => ({
    queueId: `${track.id}::${idx + 1}`,
    track,
  }));

  return render(
    <MemoryRouter>
      <AppProviders
        initialPlayerState={
          initialQueue.length > 0
            ? {
                queue: initialQueue,
                canonicalOrder: initialQueue,
                activeQueueId: initialQueue[0]!.queueId,
                activeIndex: 0,
                durationMs: initialQueue[0]!.track.durationMs,
                isPlaying: false,
                playbackSessionId: '00000000-0000-4000-8000-000000000001',
              }
            : undefined
        }
      >
        <QueuePage />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe('A12 Queue page and shuffle UI', () => {
  it('renders empty queue without sample button, adds catalog track from API, reorders via Up/Down, and removes current cleanly', async () => {
    const user = userEvent.setup();
    const emptyRender = renderQueue([]);

    expect(screen.getByRole('heading', { name: 'Nothing queued yet' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore catalog' })).toHaveAttribute(
      'href',
      '/search',
    );
    expect(screen.queryByRole('button', { name: 'Load sample queue' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add track to queue' }));
    await user.click(await screen.findByRole('menuitem', { name: /Midnight Dreams/i }));
    expect(await screen.findByRole('heading', { name: 'Now playing' })).toBeInTheDocument();
    emptyRender.unmount();

    renderQueue(DEMO_TRACKS.slice(0, 4));
    expect(screen.getByRole('heading', { name: 'Now playing' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Up next' })).toBeInTheDocument();
    expect(screen.getByText('3 tracks')).toBeInTheDocument();

    // Add duplicate track Midnight Dreams via dropdown
    await user.click(screen.getByRole('button', { name: 'Add track to queue' }));
    await user.click(await screen.findByRole('menuitem', { name: /Midnight Dreams/i }));
    expect(screen.getByText('4 tracks')).toBeInTheDocument();

    // Verify first upcoming Move Up is disabled, last upcoming Move Down is disabled
    const upNextSection = screen.getByRole('region', { name: 'Up next' });
    expect(
      within(upNextSection).getByRole('button', { name: /Move .* up from position 2/i }),
    ).toBeDisabled();
    expect(
      within(upNextSection).getByRole('button', { name: /Move .* down from position 5/i }),
    ).toBeDisabled();

    // Move item at position 3 up to position 2
    const rowsBefore = upNextSection.querySelectorAll('[data-queue-id]');
    expect(rowsBefore).toHaveLength(4);
    const thirdQueueId = rowsBefore[1]?.getAttribute('data-queue-id');
    await user.click(
      within(upNextSection).getByRole('button', { name: /Move .* up from position 3/i }),
    );
    const rowsAfter = upNextSection.querySelectorAll('[data-queue-id]');
    expect(rowsAfter[0]?.getAttribute('data-queue-id')).toBe(thirdQueueId);

    // Remove current active track -> advances to next item cleanly
    const nowPlayingSection = screen.getByRole('region', { name: 'Now playing' });
    await user.click(
      within(nowPlayingSection).getByRole('button', {
        name: /Remove Midnight Dreams at position 1/i,
      }),
    );
    expect(within(upNextSection).getByText('3 tracks')).toBeInTheDocument();
  });

  it('supports shuffle toggle, repeat all cycle, clear upcoming, and confirmed clear all', async () => {
    const user = userEvent.setup();
    renderQueue(DEMO_TRACKS.slice(0, 4));

    const shuffleBtn = screen.getByRole('button', { name: /Shuffle: Off/i });
    await user.click(shuffleBtn);
    expect(screen.getByRole('button', { name: /Shuffle: On/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: /Repeat: Off/i }));
    expect(screen.getByRole('button', { name: /Repeat: All/i })).toBeInTheDocument();

    // Clear upcoming preserves Now playing
    await user.click(screen.getByRole('button', { name: 'Clear upcoming' }));
    expect(screen.getByText('0 tracks')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Now playing' })).toBeInTheDocument();

    // Clear all requires confirmation dialog; Cancel preserves active item
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Clear entire play queue?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('region', { name: 'Now playing' })).toBeInTheDocument();

    // Confirm Clear all empties queue completely
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    const confirmDialog = screen.getByRole('alertdialog', { name: 'Clear entire play queue?' });
    await user.click(within(confirmDialog).getByRole('button', { name: 'Clear all' }));
    expect(screen.getByRole('heading', { name: 'Nothing queued yet' })).toBeInTheDocument();
  });
});
