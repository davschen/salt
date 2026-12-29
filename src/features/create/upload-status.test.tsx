/// <reference types="jest" />

import { fireEvent, render as rtlRender, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { FINE } from '@/data';

import { PreparingSkeleton, UploadBar } from './upload-status';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const render = (ui: ReactElement) =>
  rtlRender(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

describe('PreparingSkeleton', () => {
  it('shows a progressbar named "Preparing your video"', async () => {
    await render(<PreparingSkeleton under={100} />);
    expect(screen.getByRole('progressbar', { name: 'Preparing your video' })).toBeOnTheScreen();
    expect(screen.queryByText(/./)).toBeNull();
  });
});

describe('UploadBar', () => {
  it('renders nothing without an upload', async () => {
    await render(<UploadBar upload={null} onRetry={jest.fn()} />);
    expect(screen.queryByText(/./)).toBeNull();
  });

  it('shows nothing while uploading (it runs in the background)', async () => {
    await render(
      <UploadBar
        upload={{ progress: 0.42, id: null, failed: false, line: FINE }}
        onRetry={jest.fn()}
      />,
    );
    expect(screen.queryByText(/Uploading video/)).toBeNull();
  });

  it('renders nothing once the upload has an id', async () => {
    await render(
      <UploadBar
        upload={{ progress: 1, id: 'sample-upload-1', failed: false, line: FINE }}
        onRetry={jest.fn()}
      />,
    );
    expect(screen.queryByText(/./)).toBeNull();
  });

  it('shows a retry message when upload failed and calls onRetry when pressed', async () => {
    const onRetry = jest.fn();
    await render(
      <UploadBar
        upload={{ progress: 0.42, id: null, failed: true, line: FINE }}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText('Upload failed. Tap to try again')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Upload failed. Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('says when the connection is too weak, and that Salt is full without a way to retry', async () => {
    const onRetry = jest.fn();
    const upload = { progress: 0.42, id: null, failed: true };
    const stopped = { ...FINE, is: 'stopped' as const };
    await render(<UploadBar upload={{ ...upload, line: stopped }} onRetry={onRetry} />);
    await fireEvent.press(screen.getByRole('button', { name: /^Your connection is too weak/ }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    await screen.unmount();
    const full = { ...FINE, is: 'full' as const };
    await render(<UploadBar upload={{ ...upload, line: full }} onRetry={onRetry} />);
    expect(screen.getByText(/^Salt can’t take new videos/)).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
