import { describe, expect, it } from 'vitest';
import { getWebSharedSmokeSummary } from '../src/shared-smoke.js';

describe('@melofy/web shared workspace integration', () => {
  it('imports canonical catalog and limits from @melofy/shared', () => {
    const summary = getWebSharedSmokeSummary();
    expect(summary.source).toBe('demo');
    expect(summary.trackCount).toBeGreaterThanOrEqual(24);
    expect(summary.firstTrack?.id).toBe('demo-track-001');
    expect(summary.apiPrefix).toBe('/api/v1');
  });
});
