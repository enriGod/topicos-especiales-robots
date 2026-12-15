import {
  Component,
  ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { ToastService } from '../../services/toast.service';
import { ToastTone } from '../../models/arena.models';

@Component({
  selector: 'app-toast-region',
  standalone: true,
  template: `
    <div role="region" aria-label="Notificaciones" class="toast-region-host">
      <div
        class="visually-hidden"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {{ toastService.liveMessage() }}
      </div>

      <div
        #popoverEl
        class="toast-popover"
        [attr.popover]="'manual'"
        [class.toast-popover--fallback-open]="hasVisibleToasts() && !supportsPopover"
      >
        @for (toast of toastService.visibleToasts(); track toast.id) {
          <div [class]="'toast-card toast-card--' + toast.tone">
            <span class="toast-prefix">{{ tonePrefix(toast.tone) }}</span>
            <p class="toast-message">{{ toast.message }}</p>
            <button
              type="button"
              class="btn btn--ghost btn--sm toast-close-btn"
              (click)="toastService.dismiss(toast.id)"
            >
              Cerrar
            </button>
          </div>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .toast-card {
        display: flex;
        align-items: flex-start;
        gap: 0.65rem;
        padding: 0.75rem 0.9rem;
        border-radius: var(--radius-md);
        border: 1px solid var(--border-strong);
        background: #0d1527;
        box-shadow: 0 14px 36px rgb(0 0 0 / 0.6);
      }

      .toast-card--success {
        border-color: rgb(34 197 94 / 0.65);
      }

      .toast-card--info {
        border-color: rgb(56 189 248 / 0.65);
      }

      .toast-card--warning {
        border-color: rgb(245 158 11 / 0.7);
      }

      .toast-card--error {
        border-color: rgb(244 63 94 / 0.75);
      }

      .toast-prefix {
        font-family: var(--font-mono);
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.03em;
        padding: 0.2rem 0.45rem;
        border-radius: var(--radius-sm);
        white-space: nowrap;
        flex-shrink: 0;
        margin-top: 0.1rem;
      }

      .toast-card--success .toast-prefix {
        background: var(--accent-emerald-soft);
        color: #86efac;
      }

      .toast-card--info .toast-prefix {
        background: var(--accent-cyan-soft);
        color: #7dd3fc;
      }

      .toast-card--warning .toast-prefix {
        background: var(--accent-amber-soft);
        color: #fcd34d;
      }

      .toast-card--error .toast-prefix {
        background: var(--accent-rose-soft);
        color: #fda4af;
      }

      .toast-message {
        margin: 0;
        flex: 1;
        font-size: 0.85rem;
        line-height: 1.4;
        color: var(--text-primary);
      }

      .toast-close-btn {
        flex-shrink: 0;
      }
    `,
  ],
})
export class ToastRegionComponent {
  readonly toastService = inject(ToastService);
  private readonly popoverEl = viewChild<ElementRef<HTMLElement>>('popoverEl');

  readonly supportsPopover =
    typeof HTMLElement !== 'undefined' &&
    'showPopover' in HTMLElement.prototype;

  constructor() {
    effect(() => {
      const visible = this.toastService.visibleToasts();
      const modalOpen = this.toastService.isModalOpen();
      const el = this.popoverEl()?.nativeElement;
      if (!el || !this.supportsPopover) return;

      const shouldShow = visible.length > 0 && !modalOpen;
      try {
        const isOpen = el.matches(':popover-open');
        if (shouldShow && !isOpen) {
          el.showPopover();
        } else if (!shouldShow && isOpen) {
          el.hidePopover();
        }
      } catch {
        // Graceful fallback if browser blocks popover transition
      }
    });
  }

  hasVisibleToasts(): boolean {
    return (
      this.toastService.visibleToasts().length > 0 &&
      !this.toastService.isModalOpen()
    );
  }

  tonePrefix(tone: ToastTone): string {
    switch (tone) {
      case 'success':
        return '[OK]';
      case 'warning':
        return '[ALERTA]';
      case 'error':
        return '[ERROR]';
      default:
        return '[INFO]';
    }
  }
}
