export { QuickSearchBar } from './components/QuickSearchBar.js';
export { SearchPage, type SearchPageProps } from './pages/SearchPage.js';
export {
  SearchResultsSection,
  type SearchResultsSectionProps,
} from './components/SearchResultsSection.js';
export {
  addSearchHistory,
  clearSearchHistory,
  getSearchHistoryStorageKey,
  loadSearchHistory,
  removeSearchHistoryItem,
} from './services/searchHistory.js';
export {
  useSearchCatalog,
  validateSearchQuery,
  type GroupLoadMoreState,
  type SearchGroupKey,
  type SearchValidationHint,
} from './hooks/useSearchCatalog.js';
export {
  searchCatalog,
  DEFAULT_SEARCH_PAGE_LIMIT,
  type SearchCatalogParams,
} from './services/searchApi.js';
