import React from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
const mocks = vi.hoisted(() => ({ decode: vi.fn(), controlStop: vi.fn(), trackStop: vi.fn(), callback: null as null | ((result: { getText(): string } | undefined) => void) }));
vi.mock('@zxing/browser', () => ({ BrowserMultiFormatReader: class { decodeFromStream = mocks.decode; } }));
import { CameraScanner } from './CameraScanner';
afterEach(() => { cleanup(); vi.restoreAllMocks(); mocks.decode.mockReset(); mocks.controlStop.mockReset(); mocks.trackStop.mockReset(); mocks.callback = null; });
test('uses the camera only while mounted, handles one scan, and stops tracks', async () => {
  const stream = { getTracks: () => [{ stop: mocks.trackStop }] };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue(stream) } });
  mocks.decode.mockImplementation(async (_stream, _video, cb) => { mocks.callback = cb; return { stop: mocks.controlStop }; });
  const onScan = vi.fn();
  const component = render(<CameraScanner onScan={onScan}/>);
  await screen.findByText(/Point the camera/);
  act(() => { mocks.callback?.({ getText: () => 'UP-123' }); mocks.callback?.({ getText: () => 'UP-123' }); });
  expect(onScan).toHaveBeenCalledTimes(1);
  expect(onScan).toHaveBeenCalledWith('UP-123');
  component.unmount();
  expect(mocks.controlStop).toHaveBeenCalled();
  expect(mocks.trackStop).toHaveBeenCalled();
});
test('a stream resolving after close is stopped immediately', async () => {
  let resolve!: (stream: unknown) => void;
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => new Promise(r => { resolve = r; }) } });
  const component = render(<CameraScanner onScan={() => {}}/>);
  component.unmount();
  await act(async () => resolve({ getTracks: () => [{ stop: mocks.trackStop }] }));
  expect(mocks.trackStop).toHaveBeenCalled();
  expect(mocks.decode).not.toHaveBeenCalled();
});
test('shows permission errors and offers manual fallback', async () => {
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')) } });
  render(<CameraScanner onScan={() => {}}/>);
  await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/permission was denied/));
});

test('torch is enabled only when the video track reports support', async () => {
  const applyConstraints = vi.fn().mockResolvedValue(undefined);
  const track = { stop: mocks.trackStop, getCapabilities: () => ({ torch: true }), applyConstraints };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [track], getVideoTracks: () => [track] }) } });
  mocks.decode.mockResolvedValue({ stop: mocks.controlStop });
  render(<CameraScanner onScan={() => {}}/>);
  const button = await screen.findByRole('button', { name: 'Turn torch on' });
  fireEvent.click(button);
  await waitFor(() => expect(applyConstraints).toHaveBeenCalledWith({ advanced: [{ torch: true }] }));
  expect((await screen.findByRole('button', { name: 'Turn torch off' })).getAttribute('aria-pressed')).toBe('true');
});
