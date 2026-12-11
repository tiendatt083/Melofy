import type { HomeHeroDto } from '@melofy/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export interface HomeHeroProps {
  hero: HomeHeroDto;
}

export function HomeHero({ hero }: HomeHeroProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const eyebrow =
    isVi && hero.eyebrow === 'Find your frequency' ? t('home.heroEyebrow') : hero.eyebrow;
  const title = isVi && hero.title === 'Music for every mood.' ? t('home.heroTitle') : hero.title;
  const subtitle =
    isVi && hero.subtitle === 'Curate your own sound space.'
      ? t('home.heroSubtitle')
      : hero.subtitle;
  const ctaLabel =
    isVi && hero.ctaLabel === 'Explore collections' ? t('home.heroCta') : hero.ctaLabel;
  return (
    <section
      aria-label="Featured frequency"
      className="relative overflow-hidden rounded-[var(--melofy-radius-lg)] bg-gradient-to-r from-[#3b0764] via-[#5b21b6] to-[#7c3aed] p-6 text-white shadow-lg sm:p-8"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 320 320"
        className="pointer-events-none absolute -top-10 -right-10 h-64 w-64 opacity-35 sm:h-80 sm:w-80"
      >
        <circle cx="180" cy="160" r="136" fill="none" stroke="#C4B5FD" strokeWidth="1.5" />
        <circle cx="180" cy="160" r="106" fill="none" stroke="#DDD6FE" strokeWidth="1.5" />
        <circle cx="180" cy="160" r="76" fill="none" stroke="#EDE9FE" strokeWidth="1.5" />
        <circle cx="180" cy="160" r="46" fill="#0F0F14" fillOpacity="0.65" />
        <circle cx="180" cy="160" r="18" fill="#A78BFA" />
      </svg>

      <div className="relative z-10 max-w-xl">
        <p className="text-xs font-semibold uppercase tracking-widest text-violet-200">{eyebrow}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-violet-100/90 sm:text-base">{subtitle}</p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            to={hero.ctaHref}
            className="inline-flex min-h-11 items-center rounded-[var(--melofy-radius-sm)] bg-white px-5 py-2.5 text-sm font-semibold text-[#222236] transition-opacity hover:opacity-90"
          >
            {ctaLabel}
          </Link>
          <Link
            to={`/album/${encodeURIComponent(hero.featuredAlbumId)}?source=demo`}
            className="inline-flex min-h-11 items-center rounded-[var(--melofy-radius-sm)] border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/20"
          >
            {t('home.featuredAlbum')}
          </Link>
        </div>
      </div>
    </section>
  );
}
