import type { AlbumDto, ArtistDto, TrackDto } from '@melofy/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MoreHorizontal, Plus } from 'lucide-react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import {
  AlbumCard,
  AlbumCardSkeleton,
  ArtistCard,
  Badge,
  Button,
  ConfirmDialog,
  Dropdown,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Modal,
  SearchInput,
  SectionHeader,
  Skeleton,
  Tabs,
  TrackRow,
  TrackRowSkeleton,
} from '../src/shared/components/index.js';
import { formatDuration, formatReleaseYear } from '../src/shared/utils/format.js';

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const SAMPLE_ALBUM: AlbumDto = {
  id: 'demo-album-001',
  source: 'demo',
  title: 'Velvet Nights',
  artistIds: ['demo-artist-001'],
  artistNames: ['Luna Collective'],
  coverUrl: '/assets/covers/melofy-01.svg',
  releaseDate: '2026-03-15',
  totalTracks: 6,
  externalUrl: null,
};

const SAMPLE_ARTIST: ArtistDto = {
  id: 'demo-artist-001',
  source: 'demo',
  name: 'Luna Collective',
  coverUrl: null,
  externalUrl: null,
};

const SAMPLE_DEMO_TRACK: TrackDto = {
  id: 'demo-track-001',
  source: 'demo',
  title: 'Midnight Dreams',
  artistIds: ['demo-artist-001'],
  artistNames: ['Luna Collective'],
  albumId: 'demo-album-001',
  albumTitle: 'Velvet Nights',
  durationMs: 222_000,
  coverUrl: '/assets/covers/melofy-01.svg',
  externalUrl: null,
};

const SAMPLE_SPOTIFY_TRACK: TrackDto = {
  id: 'sp-track-1',
  source: 'spotify',
  title: 'External Track',
  artistIds: ['sp-artist-1'],
  artistNames: ['External Artist'],
  albumId: 'sp-album-1',
  albumTitle: 'External Album',
  durationMs: 185_000,
  coverUrl: null,
  externalUrl: 'https://open.spotify.com/track/sp-track-1',
};

describe('A02 Design system & reusable components', () => {
  it('meets WCAG AA contrast ratios for dark, light, and primary button tokens', () => {
    // Dark tokens
    expect(contrastRatio('#F4F3FA', '#0F0F14')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#F4F3FA', '#18181F')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#A1A1B3', '#0F0F14')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#A1A1B3', '#18181F')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#A78BFA', '#18181F')).toBeGreaterThanOrEqual(4.5);

    // Light tokens
    expect(contrastRatio('#222236', '#F8FAFC')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#222236', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#606176', '#F8FAFC')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#606176', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#6D28D9', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);

    // Primary button white text on #7C3AED
    expect(contrastRatio('#FFFFFF', '#7C3AED')).toBeGreaterThanOrEqual(4.5);
  });

  it('handles Button and IconButton disabled and loading states', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    const { rerender } = render(
      <div>
        <Button onClick={onClick} isLoading loadingText="Saving...">
          Save
        </Button>
        <IconButton label="Add item" icon={<Plus />} disabled onClick={onClick} />
      </div>,
    );

    const saveBtn = screen.getByRole('button', { name: 'Saving...' });
    expect(saveBtn).toBeDisabled();
    expect(saveBtn).toHaveAttribute('aria-busy', 'true');

    const iconBtn = screen.getByRole('button', { name: 'Add item' });
    expect(iconBtn).toBeDisabled();

    await user.click(saveBtn);
    await user.click(iconBtn);
    expect(onClick).not.toHaveBeenCalled();

    rerender(<Button onClick={onClick}>Save</Button>);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('validates Input error state and SearchInput clear + Escape keyboard behavior', async () => {
    const user = userEvent.setup();

    function ControlledSearch() {
      const [query, setQuery] = useState('midnight');
      return (
        <div>
          <Input label="Playlist name" error="Name is required" />
          <SearchInput value={query} onChange={setQuery} />
        </div>
      );
    }

    render(<ControlledSearch />);

    const nameInput = screen.getByLabelText('Playlist name');
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Name is required');

    const search = screen.getByRole('searchbox', { name: 'Search catalog' });
    expect(search).toHaveValue('midnight');

    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(search).toHaveValue('');
    expect(search).toHaveFocus();

    await user.type(search, 'nova');
    expect(search).toHaveValue('nova');
    await user.keyboard('{Escape}');
    expect(search).toHaveValue('');
  });

  it('supports keyboard navigation across Tabs and skips disabled tabs', async () => {
    const user = userEvent.setup();

    function ControlledTabs() {
      const [tab, setTab] = useState<'all' | 'tracks' | 'artists' | 'albums'>('all');
      return (
        <Tabs
          ariaLabel="Search filter"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'all', label: 'All' },
            { value: 'tracks', label: 'Tracks' },
            { value: 'artists', label: 'Artists', disabled: true },
            { value: 'albums', label: 'Albums' },
          ]}
        />
      );
    }

    render(<ControlledTabs />);

    const allTab = screen.getByRole('tab', { name: 'All' });
    allTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Tracks' })).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Albums' })).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Home}');
    expect(allTab).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Albums' })).toHaveAttribute('aria-selected', 'true');
  });

  it('traps focus inside Modal and restores focus to trigger on Escape', async () => {
    const user = userEvent.setup();

    function ModalHarness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <Button onClick={() => setOpen(true)}>Open modal</Button>
          <Modal
            open={open}
            onClose={() => setOpen(false)}
            title="Edit playlist"
            description="Rename your playlist"
            footer={
              <>
                <Button variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={() => setOpen(false)}>Save</Button>
              </>
            }
          >
            <Input label="Title" />
          </Modal>
        </div>
      );
    }

    render(<ModalHarness />);

    const trigger = screen.getByRole('button', { name: 'Open modal' });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Edit playlist' });
    expect(dialog).toBeInTheDocument();

    const closeBtn = screen.getByRole('button', { name: 'Close dialog' });
    const titleInput = screen.getByLabelText('Title');
    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    const saveBtn = screen.getByRole('button', { name: 'Save' });

    expect(closeBtn).toHaveFocus();
    await user.tab({ shift: true });
    expect(saveBtn).toHaveFocus();
    await user.tab();
    expect(closeBtn).toHaveFocus();
    await user.tab();
    expect(titleInput).toHaveFocus();
    await user.tab();
    expect(cancelBtn).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('prevents closing ConfirmDialog while isConfirming is true', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onConfirm = vi.fn();

    render(
      <ConfirmDialog
        open
        isConfirming
        tone="danger"
        title="Delete playlist"
        description="This action cannot be undone."
        confirmLabel="Delete"
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();

    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('supports keyboard menu navigation and Escape focus restoration in Dropdown', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const onDelete = vi.fn();

    render(
      <Dropdown
        triggerLabel="Playlist options"
        triggerIcon={<MoreHorizontal />}
        items={[
          { id: 'add', label: 'Add to queue', onSelect: onAdd },
          {
            id: 'disabled',
            label: 'Spotify unavailable',
            onSelect: vi.fn(),
            disabled: true,
            disabledReason: 'Demo only',
          },
          { id: 'delete', label: 'Delete', tone: 'danger', onSelect: onDelete },
        ]}
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Playlist options' });
    await user.click(trigger);

    const addItem = screen.getByRole('menuitem', { name: 'Add to queue' });
    const deleteItem = screen.getByRole('menuitem', { name: 'Delete' });
    expect(addItem).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(deleteItem).toHaveFocus();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    await user.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('renders Skeleton aria-busy, EmptyState, ErrorState retry, and SectionHeader', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <div>
        <SectionHeader
          title="Discover"
          eyebrow="Demo"
          subtitle="Curated albums"
          action={<Badge tone="demo">Demo</Badge>}
        />
        <Skeleton className="h-4 w-24" />
        <AlbumCardSkeleton />
        <TrackRowSkeleton />
        <EmptyState title="No playlists" description="Create your first playlist." />
        <ErrorState message="Network timeout" code="UPSTREAM_ERROR" onRetry={onRetry} />
      </div>,
    );

    expect(
      screen.getAllByRole('status').every((el) => el.getAttribute('aria-busy') === 'true'),
    ).toBe(true);
    expect(screen.getByText('No playlists')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Network timeout');
    expect(screen.getByText('Code: UPSTREAM_ERROR')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders AlbumCard, ArtistCard, TrackRow, and duration formatting boundaries', async () => {
    const user = userEvent.setup();
    const onPlayTrack = vi.fn();
    const onToggleLike = vi.fn();

    expect(formatDuration(222_000)).toBe('3:42');
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(-100)).toBe('0:00');
    expect(formatDuration(Number.NaN)).toBe('0:00');
    expect(formatReleaseYear('2026-03-15')).toBe('2026');
    expect(formatReleaseYear(null)).toBeNull();

    render(
      <MemoryRouter>
        <AlbumCard album={SAMPLE_ALBUM} onPlay={vi.fn()} />
        <ArtistCard artist={SAMPLE_ARTIST} showSourceBadge />
        <TrackRow
          track={SAMPLE_DEMO_TRACK}
          index={0}
          isActive
          isLiked
          onPlay={onPlayTrack}
          onToggleLike={onToggleLike}
        />
        <TrackRow
          track={SAMPLE_SPOTIFY_TRACK}
          index={1}
          onPlay={onPlayTrack}
          onToggleLike={onToggleLike}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'Velvet Nights' })).toHaveAttribute(
      'href',
      '/album/demo-album-001?source=demo',
    );
    expect(screen.getByRole('link', { name: 'Luna Collective' })).toHaveAttribute(
      'href',
      '/artist/demo-artist-001?source=demo',
    );

    const artistImg = screen.getByAltText('Luna Collective');
    expect(artistImg).toHaveAttribute('src', '/assets/covers/melofy-placeholder.svg');

    await user.click(screen.getByRole('button', { name: 'Play Midnight Dreams' }));
    expect(onPlayTrack).toHaveBeenCalledWith(SAMPLE_DEMO_TRACK);

    const unlikeBtn = screen.getByRole('button', {
      name: 'Remove Midnight Dreams from liked songs',
    });
    expect(unlikeBtn).toHaveAttribute('aria-pressed', 'true');
    await user.click(unlikeBtn);
    expect(onToggleLike).toHaveBeenCalledWith(SAMPLE_DEMO_TRACK);

    // Spotify track shows external link only, never demo play/like buttons
    expect(screen.getByRole('link', { name: 'Open External Track in Spotify' })).toHaveAttribute(
      'href',
      'https://open.spotify.com/track/sp-track-1',
    );
    expect(screen.queryByRole('button', { name: 'Play External Track' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Like External Track/i })).not.toBeInTheDocument();
  });
});
