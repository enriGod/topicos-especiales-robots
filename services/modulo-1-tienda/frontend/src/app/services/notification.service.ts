import { Injectable, computed, signal } from '@angular/core';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export interface ToastNotification {
  id: number;
  title: string;
  message: string;
  variant: ToastVariant;
}

@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private nextId = 1;
  private dismissTimer: ReturnType<typeof setTimeout> | null = null;
  private announcementSeq = 0;

  readonly openModalCount = signal(0);
  readonly isModalOpen = computed(() => this.openModalCount() > 0);
  readonly activeToast = signal<ToastNotification | null>(null);
  readonly liveAnnouncement = signal('');

  registerModalOpen(): void {
    this.openModalCount.update((n) => n + 1);
    this.dismiss();
  }

  registerModalClose(): void {
    this.openModalCount.update((n) => Math.max(0, n - 1));
  }

  notify(
    message: string,
    variant: ToastVariant = 'info',
    title?: string,
    durationMs = 5500
  ): void {
    if (this.isModalOpen()) {
      return;
    }

    const resolvedTitle = title ?? this.defaultTitleFor(variant);
    const id = this.nextId++;
    this.activeToast.set({
      id,
      title: resolvedTitle,
      message,
      variant,
    });

    this.announcementSeq += 1;
    const suffix = this.announcementSeq % 2 === 0 ? '' : '\u200B';
    this.liveAnnouncement.set(`${resolvedTitle}: ${message}${suffix}`);

    this.clearTimer();
    if (durationMs > 0) {
      this.dismissTimer = setTimeout(() => {
        if (this.activeToast()?.id === id) {
          this.dismiss();
        }
      }, durationMs);
    }
  }

  pauseAutoDismiss(): void {
    this.clearTimer();
  }

  resumeAutoDismiss(durationMs = 3500): void {
    const current = this.activeToast();
    if (!current) {
      return;
    }
    this.clearTimer();
    this.dismissTimer = setTimeout(() => {
      if (this.activeToast()?.id === current.id) {
        this.dismiss();
      }
    }, durationMs);
  }

  dismiss(): void {
    this.clearTimer();
    this.activeToast.set(null);
  }

  private clearTimer(): void {
    if (this.dismissTimer !== null) {
      clearTimeout(this.dismissTimer);
      this.dismissTimer = null;
    }
  }

  private defaultTitleFor(variant: ToastVariant): string {
    switch (variant) {
      case 'success':
        return 'Operación completada';
      case 'error':
        return 'No se pudo completar';
      case 'warning':
        return 'Atención';
      case 'info':
      default:
        return 'Información';
    }
  }
}
