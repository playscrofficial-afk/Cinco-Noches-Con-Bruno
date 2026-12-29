type OrientationLockFn = (orientation: 'landscape' | 'portrait' | 'any') => Promise<void>;

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export async function tryLockLandscape(): Promise<void> {
  try {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { lock?: OrientationLockFn })
      | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
    }
  } catch {
    // Browsers like iOS Safari block programmatic orientation lock; overlay handles it gracefully.
  }
}

export async function enterFullscreenAndLandscape(): Promise<void> {
  if (typeof document === 'undefined') return;
  const el = document.documentElement as FullscreenElement;
  try {
    if (!isFullscreenActive()) {
      if (typeof el.requestFullscreen === 'function') {
        await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } else if (typeof el.webkitRequestFullscreen === 'function') {
        await el.webkitRequestFullscreen();
      }
    }
  } catch {
    // Ignore rejection on unsupported browsers/iframes
  }
  await tryLockLandscape();
}

export async function toggleFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  try {
    if (isFullscreenActive()) {
      if (typeof doc.exitFullscreen === 'function') {
        await doc.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
      }
      return false;
    }
    await enterFullscreenAndLandscape();
    return isFullscreenActive();
  } catch {
    return isFullscreenActive();
  }
}
