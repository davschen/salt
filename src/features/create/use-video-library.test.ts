/// <reference types="jest" />

import { loadVideos } from './use-video-library';

// What the iOS library returns: ids are already Photos addresses, durations in milliseconds.
jest.mock('expo-media-library', () => {
  class Query {
    eq() {
      return this;
    }
    orderBy() {
      return this;
    }
    limit() {
      return this;
    }
    async exeForMetadata() {
      return [
        { id: 'ph://A1B2/L0/001', duration: 66_695 },
        { id: 'ph://C3D4/L0/001', duration: undefined },
      ];
    }
  }
  return { Query, AssetField: {}, MediaType: {}, Asset: class {} };
});

describe('loadVideos (iOS)', () => {
  it('uses the Photos address as is and turns milliseconds into seconds', async () => {
    const videos = await loadVideos();
    expect(videos[0]).toEqual({
      id: 'ph://A1B2/L0/001',
      duration: 66.695,
      thumb: 'ph://A1B2/L0/001',
    });
    expect(videos[1].duration).toBe(0);
  });
});
