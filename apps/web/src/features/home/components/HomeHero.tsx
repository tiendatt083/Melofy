import type { AlbumDto, HomeHeroDto } from '@melofy/shared';
import { ChevronLeft, ChevronRight, Disc3, Play, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { cn } from '../../../shared/utils/cn.js';

export interface HomeHeroProps {
  hero: HomeHeroDto;
  albums?: readonly AlbumDto[];
  onPlayAlbum?: (album: AlbumDto) => void;
}

export function HomeHero({ hero, albums = [], onPlayAlbum }: HomeHeroProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  const eyebrow =
    isVi && hero.eyebrow === 'Find your frequency' ? t('home.heroEyebrow') : hero.eyebrow;
  const title = isVi && hero.title === 'Music for every mood.' ? t('home.heroTitle') : hero.title;
  const subtitle =
    isVi && hero.subtitle === 'Curate your own sound space.'
      ? t('home.heroSubtitle')
      : hero.subtitle;
  const ctaLabel =
    isVi && hero.ctaLabel === 'Explore collections' ? t('home.heroCta') : hero.ctaLabel;

  const spotlightAlbums = useMemo(() => {
    if (albums.length === 0) return [];
    const featured = albums.find((album) => album.id === hero.featuredAlbumId);
    const others = albums.filter((album) => album.id !== hero.featuredAlbumId);
    return (featured ? [featured, ...others] : others).slice(0, 4);
  }, [albums, hero.featuredAlbumId]);

  const safeIndex = spotlightAlbums.length > 0 ? activeSlideIndex % spotlightAlbums.length : 0;
  const activeAlbum = spotlightAlbums[safeIndex] ?? null;
  const targetAlbumId = activeAlbum?.id ?? hero.featuredAlbumId;

  const handleCycleSlide = (delta: -1 | 1) => {
    if (spotlightAlbums.length <= 1) return;
    setActiveSlideIndex((prev) => (prev + delta + spotlightAlbums.length) % spotlightAlbums.length);
  };

  return (
    <section
      aria-label="Featured frequency"
      className="relative overflow-hidden rounded-[var(--melofy-radius-lg)] bg-gradient-to-br from-[#2e1065] via-[#5b21b6] to-[#7c3aed] p-5 text-white shadow-xl sm:p-7"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 320 320"
        className="pointer-events-none -right-12 -top-12 absolute h-72 w-72 opacity-25 sm:h-80 sm:w-80"
      >
        <circle cx="180" cy="160" r="136" fill="none" stroke="#C4B5FD" strokeWidth="1.5" />
        <circle cx="180" cy="160" r="106" fill="none" stroke="#DDD6FE" strokeWidth="1.5" />
        <circle cx="180" cy="160" r="76" fill="none" stroke="#EDE9FE" strokeWidth="1.5" />
        <circle cx="180" cy="160" r="46" fill="#0F0F14" fillOpacity="0.65" />
        <circle cx="180" cy="160" r="18" fill="#A78BFA" />
      </svg>

      <div className="relative z-10 grid items-center gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-violet-100">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{eyebrow}</span>
          </p>

          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-2 max-w-xl text-sm text-violet-100/90 sm:text-base">{subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={hero.ctaHref}
              className="inline-flex min-h-11 items-center rounded-[var(--melofy-radius-sm)] bg-white px-5 py-2.5 text-sm font-semibold text-[#222236] transition-opacity hover:opacity-90"
            >
              {ctaLabel}
            </Link>
            <Link
              to={`/album/${encodeURIComponent(targetAlbumId)}?source=demo`}
              className="inline-flex min-h-11 items-center rounded-[var(--melofy-radius-sm)] border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/20"
            >
              {t('home.featuredAlbum')}
            </Link>
          </div>
        </div>

        {activeAlbum && (
          <div className="flex flex-col gap-3 lg:col-span-5">
            <div
              key={activeAlbum.id}
              className="melofy-page-enter flex items-center gap-4 rounded-[var(--melofy-radius-md)] border border-white/20 bg-black/25 p-3 backdrop-blur-md transition-all duration-300"
            >
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-[var(--melofy-radius-sm)] bg-white/10 shadow-md sm:h-28 sm:w-28">
                {activeAlbum.coverUrl ? (
                  <img
                    src={activeAlbum.coverUrl}
                    alt={activeAlbum.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-violet-200">
                    <Disc3 className="h-8 w-8" aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-200">
                  {t('home.featuredAlbum')}
                </p>
                <p className="truncate text-base font-bold text-white">{activeAlbum.title}</p>
                <p className="truncate text-xs text-violet-100/85">
                  {activeAlbum.artistNames.join(', ')}
                </p>
                {onPlayAlbum && (
                  <button
                    type="button"
                    aria-label={
                      isVi
                        ? `Phát album nổi bật ${activeAlbum.title}`
                        : `Play spotlight album ${activeAlbum.title}`
                    }
                    onClick={() => onPlayAlbum(activeAlbum)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#222236] transition-opacity hover:opacity-90"
                  >
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    <span>{isVi ? 'Nghe ngay' : 'Listen now'}</span>
                  </button>
                )}
              </div>
            </div>

            {spotlightAlbums.length > 1 && (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {spotlightAlbums.map((album, idx) => (
                    <button
                      key={album.id}
                      type="button"
                      onClick={() => setActiveSlideIndex(idx)}
                      aria-label={
                        isVi ? `Chọn album nổi bật ${album.title}` : `Spotlight ${album.title}`
                      }
                      aria-pressed={idx === safeIndex}
                      className={cn(
                        'h-9 w-9 overflow-hidden rounded border transition-all',
                        idx === safeIndex
                          ? 'scale-105 border-white ring-2 ring-white/50'
                          : 'border-white/25 opacity-65 hover:opacity-100',
                      )}
                    >
                      {album.coverUrl ? (
                        <img src={album.coverUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center bg-white/10">
                          <Disc3 className="h-4 w-4" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleCycleSlide(-1)}
                    aria-label={isVi ? 'Album nổi bật trước' : 'Previous spotlight album'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCycleSlide(1)}
                    aria-label={isVi ? 'Album nổi bật tiếp theo' : 'Next spotlight album'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
