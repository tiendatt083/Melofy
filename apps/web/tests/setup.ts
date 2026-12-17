import { cleanup, configure } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach } from 'vitest';
import i18n from '../src/shared/i18n/i18n.js';

configure({ asyncUtilTimeout: 3000 });

beforeEach(() => {
  void i18n.changeLanguage('en');
});
import { apiClient } from '../src/shared/services/index.js';
import {
  clearMockFaultRules,
  contractMockAdapter,
  resetMockApiState,
} from './helpers/mocks/index.js';

if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

if (typeof HTMLMediaElement !== 'undefined') {
  Object.defineProperty(HTMLMediaElement.prototype, 'play', {
    configurable: true,
    writable: true,
    value: () => Promise.resolve(),
  });
  Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
    configurable: true,
    writable: true,
    value: () => undefined,
  });
  Object.defineProperty(HTMLMediaElement.prototype, 'load', {
    configurable: true,
    writable: true,
    value: () => undefined,
  });
}

beforeEach(() => {
  apiClient.defaults.adapter = contractMockAdapter;
});

afterEach(() => {
  cleanup();
  clearMockFaultRules();
  resetMockApiState();
});
