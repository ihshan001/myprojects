import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';

/** Camera is acquired only after a user gesture; all tracks are released on close. */
export function CameraScanner({ onScan }: { onScan: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState('Starting camera…');
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  useEffect(() => {
    let active = true;
    let stream: MediaStream | undefined;
    let controls: { stop: () => void } | undefined;
    let found = false;
    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) { setStatus('Camera is unavailable. Use HTTPS and allow camera access, or enter the code manually.'); return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (!active) { stream.getTracks().forEach(track => track.stop()); return; }
        if (!video.current) { stream.getTracks().forEach(track => track.stop()); return; }
        const reader = new BrowserMultiFormatReader();
        controls = await reader.decodeFromStream(stream, video.current, result => {
          if (!active || found || !result) return;
          found = true;
          onScanRef.current(result.getText());
        });
        if (!active) controls.stop();
        else setStatus('Point the camera at a barcode or QR code.');
      } catch (e) {
        stream?.getTracks().forEach(track => track.stop());
        if (active) setStatus(e instanceof DOMException && e.name === 'NotAllowedError' ? 'Camera permission was denied. Allow access in your browser settings or enter the code manually.' : 'Could not start the camera. Check permissions or enter the code manually.');
      }
    }
    void start();
    return () => { active = false; controls?.stop(); stream?.getTracks().forEach(track => track.stop()); };
  }, []);
  return <div className="camera-scanner"><p role="status">{status}</p><video ref={video} muted playsInline aria-label="Camera preview"/><small>Camera frames are processed on this device. Close this panel to stop the camera.</small></div>;
}
