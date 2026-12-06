/**
 * Screen Wake Lock Service
 * Keeps the mobile / web screen awake during active workout, yoga, and meditation sessions.
 * Uses the HTML5 Screen Wake Lock API with automatic re-acquisition on visibility change,
 * plus a silent looping media fallback for environments where WakeLock API is unavailable.
 */

let wakeLockSentinel: any = null;
let fallbackVideo: HTMLVideoElement | null = null;
let isLockRequested = false;

// 1-frame silent WebM / MP4 video loop data URI (NoSleep.js technique for environments without native WakeLock API)
const SILENT_VIDEO_URI =
  'data:video/mp4;base64,AAAAHGZ0eXBtcDQyAAAAAG1wNDJpc29tYXZjMQAAADFtb292AAAAbG12aGQAAAAA10a6zNdGuswAA+gAAAAAAAEAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAA3dHJhawAAAFx0a2hkAAAABNdGuswAAAAAAAEAAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAydWR0YQAAACptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAACFpbHN0AAAAFSAAAA==';

export async function requestScreenWakeLock(): Promise<boolean> {
  isLockRequested = true;

  // 1. Try Native Screen Wake Lock API (supported on Android Chrome / WebView, iOS Safari 16.4+)
  if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
    try {
      wakeLockSentinel = await (navigator as any).wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
        // If release was triggered by system (e.g. app temporarily minimized) and lock is still wanted, re-request on return
        if (isLockRequested && typeof document !== 'undefined' && document.visibilityState === 'visible') {
          requestScreenWakeLock();
        }
      });
      console.log('[WakeLock] Screen wake lock acquired via navigator.wakeLock');
      return true;
    } catch (err) {
      console.warn('[WakeLock] Native wake lock request failed, using media fallback:', err);
    }
  }

  // 2. Fallback: Silent looping video element (triggers mobile OS media playback keep-awake)
  try {
    if (typeof document !== 'undefined' && !fallbackVideo) {
      fallbackVideo = document.createElement('video');
      fallbackVideo.setAttribute('playsinline', '');
      fallbackVideo.setAttribute('webkit-playsinline', '');
      fallbackVideo.setAttribute('loop', '');
      fallbackVideo.muted = true;
      fallbackVideo.src = SILENT_VIDEO_URI;
      fallbackVideo.style.position = 'fixed';
      fallbackVideo.style.left = '-9999px';
      fallbackVideo.style.top = '-9999px';
      fallbackVideo.style.width = '1px';
      fallbackVideo.style.height = '1px';
      fallbackVideo.style.opacity = '0.001';
      fallbackVideo.style.pointerEvents = 'none';
      document.body.appendChild(fallbackVideo);

      await fallbackVideo.play();
      console.log('[WakeLock] Screen wake lock acquired via media keep-awake fallback');
      return true;
    }
  } catch (err) {
    console.warn('[WakeLock] Media keep-awake fallback play failed:', err);
  }

  return false;
}

export async function releaseScreenWakeLock(): Promise<void> {
  isLockRequested = false;

  // 1. Release Native WakeLock
  if (wakeLockSentinel) {
    try {
      await wakeLockSentinel.release();
    } catch (e) {
      // ignore
    }
    wakeLockSentinel = null;
  }

  // 2. Cleanup fallback video
  if (fallbackVideo) {
    try {
      fallbackVideo.pause();
      fallbackVideo.src = '';
      if (fallbackVideo.parentNode) {
        fallbackVideo.parentNode.removeChild(fallbackVideo);
      }
    } catch (e) {
      // ignore
    }
    fallbackVideo = null;
  }

  console.log('[WakeLock] Screen wake lock released.');
}

export function isScreenWakeLockActive(): boolean {
  return isLockRequested && (wakeLockSentinel !== null || fallbackVideo !== null);
}

// Re-request lock if user switches back to the app while session is active
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', async () => {
    if (isLockRequested && document.visibilityState === 'visible' && !wakeLockSentinel) {
      await requestScreenWakeLock();
    }
  });
}
