/**
 * Fullscreen and landscape orientation helper for EXODUS.
 * Handles Android 3-button navigation bar hiding via navigationUI: 'hide'
 * and screen orientation lock to landscape.
 */

export async function enterImmersiveFullscreenLandscape(): Promise<boolean> {
  let isFs = false;
  try {
    const doc = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
      mozRequestFullScreen?: () => Promise<void>;
      msRequestFullscreen?: () => Promise<void>;
    };

    if (!document.fullscreenElement && !(document as unknown as { webkitFullscreenElement?: Element }).webkitFullscreenElement) {
      if (doc.requestFullscreen) {
        // navigationUI: 'hide' requests Android to hide the bottom 3-button bar / system navigation
        await doc.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        isFs = true;
      } else if (doc.webkitRequestFullscreen) {
        await doc.webkitRequestFullscreen();
        isFs = true;
      }
    } else {
      isFs = true;
    }
  } catch {
    // Browser may restrict fullscreen until direct user interaction
  }

  try {
    const scr = window.screen as Screen & {
      orientation?: {
        lock?: (orientation: string) => Promise<void>;
      };
    };
    if (scr.orientation && typeof scr.orientation.lock === 'function') {
      await scr.orientation.lock('landscape');
    }
  } catch {
    // orientation lock is not supported on some platforms (e.g. desktop/iOS Safari)
  }

  return isFs;
}

export async function toggleFullscreen(): Promise<boolean> {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return false;
    } else {
      return await enterImmersiveFullscreenLandscape();
    }
  } catch {
    return false;
  }
}
