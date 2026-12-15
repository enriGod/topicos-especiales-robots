import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
} from '@angular/core';
import { ToastMessage, ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-toast-item',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #popoverEl
      [id]="'toast-' + toast().id"
      popover="manual"
      class="toast-card"
      [attr.data-tone]="toast().tone"
      [style.--toast-index]="index()"
    >
      <div class="toast-body">
        <span class="toast-indicator" aria-hidden="true">
          @switch (toast().tone) {
            @case ('success') { ✓ }
            @case ('error') { ⚠ }
            @case ('warning') { ! }
            @default { i }
          }
        </span>
        <div class="toast-copy">
          <p class="toast-title">{{ toast().title }}</p>
          @if (toast().detail) {
            <p class="toast-detail">{{ toast().detail }}</p>
          }
        </div>
      </div>
      <button
        type="button"
        class="toast-close-btn"
        [attr.popovertarget]="'toast-' + toast().id"
        popovertargetaction="hide"
        (click)="onDismiss()"
      >
        Cerrar
      </button>
    </div>
  `,
})
export class ToastItemComponent implements AfterViewInit, OnDestroy {
  readonly toast = input.required<ToastMessage>();
  readonly index = input<number>(0);
  readonly dismissed = output<number>();

  private readonly hostRef = inject<ElementRef<HTMLElement>>(ElementRef);

  ngAfterViewInit(): void {
    const el = this.hostRef.nativeElement.querySelector<HTMLElement>('[popover]');
    if (!el) return;
    if (typeof el.showPopover === 'function') {
      try {
        el.showPopover();
      } catch {
        el.classList.add('toast-fallback-open');
      }
    } else {
      el.classList.add('toast-fallback-open');
    }
  }

  ngOnDestroy(): void {
    const el = this.hostRef.nativeElement.querySelector<HTMLElement>('[popover]');
    if (el && typeof el.hidePopover === 'function') {
      try {
        if (el.matches(':popover-open')) {
          el.hidePopover();
        }
      } catch {
        // Ignore if already hidden or detached.
      }
    }
  }

  onDismiss(): void {
    const el = this.hostRef.nativeElement.querySelector<HTMLElement>('[popover]');
    if (el && typeof el.hidePopover === 'function') {
      try {
        if (el.matches(':popover-open')) {
          el.hidePopover();
        }
      } catch {
        // Ignore if already closed.
      }
    }
    this.dismissed.emit(this.toast().id);
  }
}

@Component({
  selector: 'app-toast-stack',
  standalone: true,
  imports: [ToastItemComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-region" role="region" aria-label="Notificaciones">
      <p class="visually-hidden">Anuncios del sistema</p>
      <div class="visually-hidden" aria-live="polite" aria-atomic="true">
        {{ toastService.liveAnnouncement() }}
      </div>
      @for (toast of toastService.toasts(); track toast.id; let idx = $index) {
        <app-toast-item
          [toast]="toast"
          [index]="idx"
          (dismissed)="handleDismiss($event)"
        />
      }
    </div>
  `,
})
export class ToastStackComponent {
  readonly toastService = inject(ToastService);

  handleDismiss(id: number): void {
    this.toastService.dismiss(id);
    // If another toast remains, move keyboard focus cleanly to its dismiss button.
    setTimeout(() => {
      if (typeof document === 'undefined') return;
      const nextClose = document.querySelector<HTMLButtonElement>('.toast-close-btn');
      if (nextClose) {
        nextClose.focus();
      }
    });
  }
}
