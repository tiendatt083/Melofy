import type { UserRole } from '@melofy/shared';
import {
  Clock,
  Compass,
  Disc3,
  Heart,
  Home,
  Library,
  ListMusic,
  Mic2,
  Music,
  Search,
  Settings,
  ShieldCheck,
  Upload,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  labelKey: string;
  shortLabel?: string;
  shortLabelKey?: string;
  icon: LucideIcon;
  requiresAuth?: boolean;
  allowedRoles?: readonly UserRole[];
}

export const WORKSPACE_NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Home', labelKey: 'nav.home', icon: Home },
  { to: '/top', label: 'Top Music', labelKey: 'nav.topMusic', icon: Compass },
];

export const SEARCH_NAV_ITEM: NavItem = {
  to: '/search',
  label: 'Search',
  labelKey: 'nav.search',
  icon: Search,
};

export const LIBRARY_NAV_ITEMS: readonly NavItem[] = [
  { to: '/library', label: 'Library', labelKey: 'nav.library', icon: Library, requiresAuth: true },
  {
    to: '/liked',
    label: 'Liked Songs',
    labelKey: 'nav.likedSongs',
    shortLabel: 'Liked',
    shortLabelKey: 'nav.likedShort',
    icon: Heart,
    requiresAuth: true,
  },
  {
    to: '/recently-played',
    label: 'Recently Played',
    labelKey: 'nav.recentlyPlayed',
    icon: Clock,
    requiresAuth: true,
  },
  { to: '/queue', label: 'Queue', labelKey: 'nav.queue', icon: ListMusic },
];

export const ROLE_NAV_ITEMS: readonly NavItem[] = [
  {
    to: '/studio',
    label: 'Artist Profile',
    labelKey: 'nav.studioArtist',
    icon: Mic2,
    requiresAuth: true,
    allowedRoles: ['CREATOR'],
  },
  {
    to: '/studio/albums',
    label: 'Albums',
    labelKey: 'nav.studioAlbums',
    icon: Disc3,
    requiresAuth: true,
    allowedRoles: ['CREATOR'],
  },
  {
    to: '/studio/upload',
    label: 'Upload Track',
    labelKey: 'nav.studioUpload',
    icon: Upload,
    requiresAuth: true,
    allowedRoles: ['CREATOR'],
  },
  {
    to: '/studio/tracks',
    label: 'My Tracks',
    labelKey: 'nav.studioTracks',
    icon: Music,
    requiresAuth: true,
    allowedRoles: ['CREATOR'],
  },
  {
    to: '/studio',
    label: 'Creator',
    labelKey: 'nav.creator',
    icon: Mic2,
    requiresAuth: true,
    allowedRoles: ['ADMIN'],
  },
  {
    to: '/admin/tracks',
    label: 'Track Moderation',
    labelKey: 'nav.adminTracks',
    icon: Music,
    requiresAuth: true,
    allowedRoles: ['ADMIN'],
  },
  {
    to: '/admin/albums',
    label: 'Album Moderation',
    labelKey: 'nav.adminAlbums',
    icon: Disc3,
    requiresAuth: true,
    allowedRoles: ['ADMIN'],
  },
  {
    to: '/admin/creator-requests',
    label: 'Creator Requests',
    labelKey: 'nav.adminCreatorRequests',
    icon: UserCheck,
    requiresAuth: true,
    allowedRoles: ['ADMIN'],
  },
  {
    to: '/admin/users',
    label: 'Users',
    labelKey: 'nav.adminUsers',
    icon: Users,
    requiresAuth: true,
    allowedRoles: ['ADMIN'],
  },
];

export const SETTINGS_NAV_ITEM: NavItem = {
  to: '/settings',
  label: 'Settings',
  labelKey: 'nav.settings',
  icon: Settings,
  requiresAuth: true,
};

export const MOBILE_BOTTOM_NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Home', labelKey: 'nav.home', icon: Home },
  { to: '/search', label: 'Search', labelKey: 'nav.search', icon: Search },
  {
    to: '/liked',
    label: 'Liked',
    labelKey: 'nav.likedShort',
    icon: Heart,
    requiresAuth: true,
  },
  { to: '/library', label: 'Library', labelKey: 'nav.library', icon: Library, requiresAuth: true },
  { to: '/queue', label: 'Queue', labelKey: 'nav.queue', icon: ListMusic },
];

export const ADMIN_MOBILE_BOTTOM_NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Home', labelKey: 'nav.home', icon: Home },
  { to: '/search', label: 'Search', labelKey: 'nav.search', icon: Search },
  { to: '/top', label: 'Top Music', labelKey: 'nav.topMusic', icon: Compass },
  {
    to: '/studio',
    label: 'Creator',
    labelKey: 'nav.creator',
    icon: Mic2,
    requiresAuth: true,
    allowedRoles: ['CREATOR', 'ADMIN'],
  },
  {
    to: '/admin/tracks',
    label: 'Admin',
    labelKey: 'nav.admin',
    icon: ShieldCheck,
    requiresAuth: true,
    allowedRoles: ['ADMIN'],
  },
];
