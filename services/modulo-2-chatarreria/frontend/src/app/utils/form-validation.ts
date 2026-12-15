type ValidatableControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isValidatableControl(target: EventTarget | null): target is ValidatableControl {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    target instanceof HTMLTextAreaElement
  );
}

function linkErrorDescribedBy(control: ValidatableControl, showError: boolean): void {
  const errorId = control.dataset['error'];
  if (!errorId) return;
  const existing = (control.getAttribute('aria-describedby') ?? '')
    .split(/\s+/)
    .filter((id) => Boolean(id) && id !== errorId);
  if (showError) {
    existing.push(errorId);
  }
  if (existing.length > 0) {
    control.setAttribute('aria-describedby', existing.join(' '));
  } else {
    control.removeAttribute('aria-describedby');
  }
}

function extractSpokenText(node: HTMLElement): string {
  const clone = node.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('[aria-hidden="true"]').forEach((el) => el.remove());
  clone.querySelectorAll('[role="img"][aria-label]').forEach((el) => {
    const label = el.getAttribute('aria-label') ?? '';
    el.replaceWith(`${label}: `);
  });
  return (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * Synchronizes ARIA validity (`aria-invalid` and `aria-describedby`) with CSS `:user-invalid`
 * and installs a WeakMap-based `.user-invalid-fallback` for older browsers.
 */
export function attachAccessibleFormValidation(root: HTMLElement): () => void {
  const supportsUserInvalid =
    typeof window !== 'undefined' && Boolean(window.CSS?.supports?.('selector(:user-invalid)'));

  const flagged = new WeakSet<ValidatableControl>();
  const announced = new WeakSet<ValidatableControl>();
  const dirtyState = new WeakMap<
    ValidatableControl,
    { hasInteracted: boolean; hasBlurred: boolean }
  >();

  let announcer = document.getElementById('chatarreria-form-announcer');
  let createdAnnouncer = false;
  if (!announcer) {
    announcer = document.createElement('div');
    announcer.id = 'chatarreria-form-announcer';
    announcer.setAttribute('aria-live', 'polite');
    announcer.classList.add('visually-hidden');
    document.body.append(announcer);
    createdAnnouncer = true;
  }

  let announceTimer: ReturnType<typeof setTimeout> | null = null;
  let announcedControl: ValidatableControl | null = null;

  const announceError = (control: ValidatableControl): void => {
    const errorId = control.dataset['error'];
    if (!errorId || !announcer) return;
    const errorEl = document.getElementById(errorId);
    if (!errorEl) return;
    const labelEl = control.labels?.[0] ?? null;
    const labelPrefix = labelEl ? `${extractSpokenText(labelEl)}: ` : '';
    if (announceTimer) clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedControl = control;
    announceTimer = setTimeout(() => {
      if (announcer) {
        announcer.textContent = labelPrefix + extractSpokenText(errorEl);
      }
    }, 500);
  };

  const applyValidity = (control: ValidatableControl, invalid: boolean, announce: boolean): void => {
    if (!supportsUserInvalid) {
      control.classList.toggle('user-invalid-fallback', invalid);
      control.classList.toggle('user-valid-fallback', !invalid);
    }

    if (invalid) {
      if (announce && !announced.has(control)) {
        announceError(control);
        announced.add(control);
      }
      control.setAttribute('aria-invalid', 'true');
      linkErrorDescribedBy(control, true);
      flagged.add(control);
    } else if (flagged.has(control) || control.getAttribute('aria-invalid') !== 'true') {
      control.setAttribute('aria-invalid', 'false');
      linkErrorDescribedBy(control, false);
      flagged.delete(control);
      announced.delete(control);
      if (announcedControl === control && announcer) {
        if (announceTimer) clearTimeout(announceTimer);
        announcer.textContent = '';
      }
    }
  };

  const syncControl = (control: ValidatableControl, announce = false): void => {
    if (supportsUserInvalid) {
      const invalid = control.matches(':user-invalid');
      applyValidity(control, invalid, announce);
      return;
    }
    const state = dirtyState.get(control);
    if (state?.hasInteracted && state.hasBlurred) {
      applyValidity(control, !control.validity.valid, announce);
    } else {
      applyValidity(control, false, false);
    }
  };

  const initControls = (): void => {
    root.querySelectorAll<ValidatableControl>('input, select, textarea').forEach((control) => {
      if (!control.hasAttribute('aria-invalid')) {
        control.setAttribute('aria-invalid', 'false');
      }
    });
  };

  initControls();

  const onBlur = (event: Event): void => {
    if (!isValidatableControl(event.target)) return;
    if (!supportsUserInvalid) {
      const state = dirtyState.get(event.target) ?? { hasInteracted: false, hasBlurred: false };
      state.hasBlurred = true;
      dirtyState.set(event.target, state);
    }
    syncControl(event.target, true);
  };

  const onInput = (event: Event): void => {
    if (!isValidatableControl(event.target)) return;
    if (!supportsUserInvalid) {
      const state = dirtyState.get(event.target) ?? { hasInteracted: false, hasBlurred: false };
      state.hasInteracted = true;
      dirtyState.set(event.target, state);
      if (state.hasBlurred) {
        syncControl(event.target, false);
      }
      return;
    }
    if (event.target.hasAttribute('aria-invalid')) {
      syncControl(event.target, false);
    }
  };

  const onChange = (event: Event): void => {
    if (!isValidatableControl(event.target)) return;
    if (!supportsUserInvalid) {
      const state = dirtyState.get(event.target) ?? { hasInteracted: false, hasBlurred: false };
      state.hasInteracted = true;
      state.hasBlurred = true;
      dirtyState.set(event.target, state);
    }
    syncControl(event.target, true);
  };

  const onInvalid = (event: Event): void => {
    if (!isValidatableControl(event.target)) return;
    announced.add(event.target);
    if (!supportsUserInvalid) {
      dirtyState.set(event.target, { hasInteracted: true, hasBlurred: true });
    }
    applyValidity(event.target, true, false);
  };

  const onReset = (event: Event): void => {
    if (!(event.target instanceof HTMLFormElement)) return;
    const form = event.target;
    setTimeout(() => {
      for (const el of Array.from(form.elements)) {
        if (!isValidatableControl(el)) continue;
        dirtyState.delete(el);
        el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
        el.setAttribute('aria-invalid', 'false');
        linkErrorDescribedBy(el, false);
        flagged.delete(el);
        announced.delete(el);
      }
    });
  };

  root.addEventListener('blur', onBlur, true);
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange, true);
  root.addEventListener('invalid', onInvalid, true);
  root.addEventListener('reset', onReset, true);

  return () => {
    if (announceTimer) clearTimeout(announceTimer);
    root.removeEventListener('blur', onBlur, true);
    root.removeEventListener('input', onInput);
    root.removeEventListener('change', onChange, true);
    root.removeEventListener('invalid', onInvalid, true);
    root.removeEventListener('reset', onReset, true);
    if (createdAnnouncer && announcer) {
      announcer.remove();
    }
  };
}
