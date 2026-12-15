import { Injectable, computed, signal } from '@angular/core';
import { ToastItem, ToastTone } from '../models/arena.models';

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  readonly toasts = signal<ToastItem[]>([]);
  readonly liveMessage = signal<string>('');
  readonly openModalCount = signal<number>(0);

  readonly isModalOpen = computed<boolean>(() => this.openModalCount() > 0);
  readonly visibleToasts = computed<ToastItem[]>(() =>
    this.isModalOpen() ? [] : this.toasts()
  );

  notify(message: string, tone: ToastTone = 'info', durationMs = 5200): void {
    const clean = message.trim();
    if (!clean) return;

    // Suppress non-modal notifications while any modal <dialog> is open
    if (this.isModalOpen()) {
      return;
    }

    const id = this.nextId++;
    const item: ToastItem = { id, message: clean, tone };

    this.toasts.update((list) => [...list.slice(-3), item]);
    this.liveMessage.set('');
    queueMicrotask(() => {
      if (!this.isModalOpen()) {
        this.liveMessage.set(clean);
      }
    });

    if (durationMs > 0) {
      const timer = setTimeout(() => this.dismiss(id), durationMs);
      this.timers.set(id, timer);
    }
  }

  dismiss(id: number): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
    this.toasts.update((list) => list.filter((item) => item.id !== id));
  }

  dismissAll(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.toasts.set([]);
  }

  registerModalOpen(): void {
    this.openModalCount.update((c) => c + 1);
    this.dismissAll();
    this.liveMessage.set('');
  }

  registerModalClose(): void {
    this.openModalCount.update((c) => Math.max(0, c - 1));
  }
}
