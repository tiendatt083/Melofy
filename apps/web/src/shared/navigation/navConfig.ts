import {
  Clock,
  Compass,
  Heart,
  Home,
  Library,
  ListMusic,
  Search,
  Settings,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  requiresAuth?: boolean;
}

export const WORKSPACE_NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/top', label: 'Top Music', icon: Compass, requiresAuth: true },
];

export const LIBRARY_NAV_ITEMS: readonly NavItem[] = [
  { to: '/library', label: 'Library', icon: Library, requiresAuth: true },
  { to: '/liked', label: 'Liked Songs', shortLabel: 'Liked', icon: Heart, requiresAuth: true },
  { to: '/recently-played', label: 'Recently Played', icon: Clock, requiresAuth: true },
  { to: '/queue', label: 'Queue', icon: ListMusic },
];

export const SETTINGS_NAV_ITEM: NavItem = {
  to: '/settings',
  label: 'Settings',
  icon: Settings,
  requiresAuth: true,
};

export const MOBILE_BOTTOM_NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/liked', label: 'Liked', icon: Heart, requiresAuth: true },
  { to: '/library', label: 'Library', icon: Library, requiresAuth: true },
  { to: '/queue', label: 'Queue', icon: ListMusic },
];
