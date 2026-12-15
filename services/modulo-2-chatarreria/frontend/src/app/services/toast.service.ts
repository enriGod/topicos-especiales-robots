import { Injectable, signal } from '@angular/core';

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  title: string;
  detail?: string;
}

interface AriaNotifyDocument extends Document {
  ariaNotify?: (announcement: string, options?: { priority?: 'normal' | 'high' }) => void;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private modalDepth = 0;
  private readonly pendingQueue: ToastMessage[] = [];
  private announcementTimer: ReturnType<typeof setTimeout> | null = null;

  readonly toasts = signal<ToastMessage[]>([]);
  readonly liveAnnouncement = signal<string>('');

  notify(tone: ToastTone, title: string, detail?: string): void {
    const toast: ToastMessage = {
      id: this.nextId++,
      tone,
      title,
      detail,
    };

    if (this.modalDepth > 0) {
      this.pendingQueue.push(toast);
      return;
    }

    this.surfaceToast(toast);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((item) => item.id !== id));
  }

  onModalOpened(): void {
    this.modalDepth += 1;
  }

  onModalClosed(): void {
    this.modalDepth = Math.max(0, this.modalDepth - 1);
    if (this.modalDepth === 0 && this.pendingQueue.length > 0) {
      const queued = this.pendingQueue.splice(0, this.pendingQueue.length);
      // Wait briefly so native dialog focus return completes before announcing.
      setTimeout(() => {
        if (this.modalDepth > 0) {
          this.pendingQueue.unshift(...queued);
          return;
        }
        for (const toast of queued) {
          this.surfaceToast(toast);
        }
      }, 120);
    }
  }

  private surfaceToast(toast: ToastMessage): void {
    this.toasts.update((list) => [...list.slice(-3), toast]);
    this.announce(toast);
  }

  private announce(toast: ToastMessage): void {
    const text = toast.detail ? `${toast.title}. ${toast.detail}` : toast.title;
    const doc = typeof document !== 'undefined' ? (document as AriaNotifyDocument) : null;

    if (doc && typeof doc.ariaNotify === 'function') {
      try {
        doc.ariaNotify(text, { priority: toast.tone === 'error' ? 'high' : 'normal' });
        return;
      } catch {
        // Fallback to polite live region below.
      }
    }

    if (this.announcementTimer) {
      clearTimeout(this.announcementTimer);
    }
    this.liveAnnouncement.set('');
    this.announcementTimer = setTimeout(() => {
      this.liveAnnouncement.set(text);
    }, 60);
  }
}
