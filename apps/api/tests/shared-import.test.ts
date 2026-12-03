import { describe, expect, it } from 'vitest';
import { getApiSharedSmokeSummary } from '../src/shared-smoke.js';

describe('@melofy/api shared workspace integration', () => {
  it('imports canonical catalog and limits from @melofy/shared', () => {
    const summary = getApiSharedSmokeSummary();
    expect(summary.source).toBe('demo');
    expect(summary.albumCount).toBeGreaterThanOrEqual(8);
    expect(summary.trackCount).toBeGreaterThanOrEqual(24);
    expect(summary.firstAlbum?.id).toBe('demo-album-001');
    expect(summary.csrfHeader).toBe('X-CSRF-Token');
  });
});
