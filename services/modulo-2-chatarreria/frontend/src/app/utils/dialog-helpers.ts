let cachedDisplayTransitionSupport: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (cachedDisplayTransitionSupport !== undefined) {
    return cachedDisplayTransitionSupport;
  }
  if (
    typeof window === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedDisplayTransitionSupport = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedDisplayTransitionSupport;
}

export function supportsTopLayerExit(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
}

export async function closeDialogWithAnimation(
  dialog: HTMLDialogElement,
  returnValue?: string
): Promise<void> {
  if (!dialog.open) return;

  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((animation) => animation.finished)),
        new Promise<void>((resolve) => setTimeout(resolve, 600)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }

  if (dialog.open) {
    dialog.close(returnValue);
  }
}

export function readAndResetDialogReturnValue(dialog: HTMLDialogElement): string {
  const value = dialog.returnValue;
  dialog.returnValue = '';
  return value;
}

/**
 * Fallback for browsers without native `<dialog closedby="any">` support (e.g., Safari).
 * Checks pointerdown and pointerup coordinates outside the dialog rect so a text-selection
 * drag ending on the backdrop does not inadvertently dismiss the modal.
 */
export function attachClosedByFallback(dialog: HTMLDialogElement): () => void {
  const cleanups: Array<() => void> = [];

  if (
    typeof HTMLDialogElement !== 'undefined' &&
    !('closedBy' in HTMLDialogElement.prototype) &&
    dialog.getAttribute('closedby') === 'any'
  ) {
    const isOutside = (event: PointerEvent): boolean => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;

    const onPointerDown = (event: PointerEvent): void => {
      if (!dialog.open) return;
      pressedOutside = isOutside(event);
    };

    const onPointerUp = (event: PointerEvent): void => {
      if (!dialog.open) return;
      if (pressedOutside && isOutside(event)) {
        pressedOutside = false;
        void closeDialogWithAnimation(dialog, '');
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    cleanups.push(() => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    });
  }

  const onCancel = (event: Event): void => {
    if (!supportsTopLayerExit() && dialog.open) {
      event.preventDefault();
      void closeDialogWithAnimation(dialog, '');
    }
  };

  dialog.addEventListener('cancel', onCancel);
  cleanups.push(() => dialog.removeEventListener('cancel', onCancel));

  return () => {
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}
