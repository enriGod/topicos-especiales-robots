import {
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  ActiveTab,
  DEFAULT_PILOT_ID,
  JugadorProfile,
  PILOT_PRESETS,
  PILOT_STORAGE_KEY,
  PurchaseResponse,
} from './models/tienda.models';
import { NotificationService } from './services/notification.service';
import { TiendaApiService, extractApiError } from './services/tienda-api.service';
import { formatCredits } from './utils/dialog-helpers';
import { AdminViewComponent } from './components/admin-view/admin-view.component';
import { CatalogViewComponent } from './components/catalog-view/catalog-view.component';
import { TopSalesViewComponent } from './components/top-sales-view/top-sales-view.component';
import { TransactionsViewComponent } from './components/transactions-view/transactions-view.component';

interface ModuleNavLink {
  id: string;
  label: string;
  port: number;
  current: boolean;
}

interface ViewTabDef {
  id: ActiveTab;
  label: string;
  badge?: string;
}

const MODULE_LINKS: readonly ModuleNavLink[] = [
  { id: 'tienda', label: 'Tienda', port: 4201, current: true },
  { id: 'chatarreria', label: 'Chatarrería', port: 4202, current: false },
  { id: 'garaje', label: 'Garaje', port: 4203, current: false },
  { id: 'arena', label: 'Arena', port: 4204, current: false },
];

const VIEW_TABS: readonly ViewTabDef[] = [
  { id: 'catalogo', label: 'Catálogo 100% HP' },
  { id: 'transacciones', label: 'Mis Compras e Historial' },
  { id: 'top', label: 'Top Ventas' },
  { id: 'admin', label: 'Panel Admin y Cupones' },
];

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CatalogViewComponent,
    TransactionsViewComponent,
    TopSalesViewComponent,
    AdminViewComponent,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent {
  private readonly api = inject(TiendaApiService);
  readonly notifications = inject(NotificationService);

  readonly toastElRef = viewChild<ElementRef<HTMLDivElement>>('toastPopover');

  readonly pilotPresets = PILOT_PRESETS;
  readonly moduleLinks = MODULE_LINKS;
  readonly viewTabs = VIEW_TABS;

  readonly supportsPopover =
    typeof HTMLElement !== 'undefined' &&
    'popover' in HTMLElement.prototype &&
    typeof HTMLElement.prototype.showPopover === 'function';

  readonly activeTab = signal<ActiveTab>('catalogo');
  readonly jugadorId = signal<string>(this.resolveInitialPilotId());
  readonly customMode = signal<boolean>(!this.isPresetPilot(this.jugadorId()));
  readonly customPilotInput = signal<string>(this.jugadorId());
  readonly customPilotTouched = signal<boolean>(false);

  readonly jugadorProfile = signal<JugadorProfile | null>(null);
  readonly walletLoading = signal<boolean>(false);
  readonly walletError = signal<string | null>(null);

  readonly selectedCoupon = signal<string>('');
  readonly catalogRefreshTrigger = signal<number>(0);
  readonly transactionsRefreshTrigger = signal<number>(0);
  readonly topRefreshTrigger = signal<number>(0);

  readonly selectedPresetValue = computed(() => {
    if (this.customMode()) {
      return 'custom';
    }
    const id = this.jugadorId();
    return this.isPresetPilot(id) ? id : 'custom';
  });

  readonly customPilotInvalid = computed(
    () => this.customPilotTouched() && !this.customPilotInput().trim()
  );

  readonly toastVisible = computed(
    () => Boolean(this.notifications.activeToast()) && !this.notifications.isModalOpen()
  );

  readonly formatCredits = formatCredits;

  constructor() {
    // Keep localStorage, URL query param, and live wallet synchronized with jugadorId
    effect(() => {
      const id = this.jugadorId();
      this.persistPilotId(id);
      this.loadJugadorProfile(id);
    });

    // Synchronize popover="manual" toast visibility with signal state and modal suppression
    effect(() => {
      const toast = this.notifications.activeToast();
      const modalOpen = this.notifications.isModalOpen();
      const el = this.toastElRef()?.nativeElement;
      if (!el || !this.supportsPopover) {
        return;
      }

      if (toast && !modalOpen) {
        try {
          if (!el.matches(':popover-open')) {
            el.showPopover();
          }
        } catch {
          // Graceful fallback handled via CSS class when popover API rejects
        }
      } else {
        try {
          if (el.matches(':popover-open')) {
            el.hidePopover();
          }
        } catch {
          // Ignore hidePopover errors if already closed
        }
      }
    });
  }

  buildModuleUrl(port: number): string {
    const protocol =
      typeof window !== 'undefined' && window.location.protocol.startsWith('http')
        ? window.location.protocol
        : 'http:';
    const host =
      typeof window !== 'undefined' && window.location.hostname
        ? window.location.hostname
        : 'localhost';
    const id = encodeURIComponent(this.jugadorId());
    return `${protocol}//${host}:${port}/?jugador_id=${id}`;
  }

  selectTab(tab: ActiveTab): void {
    this.activeTab.set(tab);
  }

  onTabKeydown(event: KeyboardEvent, index: number): void {
    const total = this.viewTabs.length;
    let nextIndex: number | null = null;

    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (index + 1) % total;
        break;
      case 'ArrowLeft':
        nextIndex = (index - 1 + total) % total;
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = total - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextTab = this.viewTabs[nextIndex];
    if (!nextTab) {
      return;
    }
    this.activeTab.set(nextTab.id);

    const nextButton = document.getElementById(`tab-${nextTab.id}`);
    nextButton?.focus();
  }

  onPresetChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (value === 'custom') {
      this.customMode.set(true);
      this.customPilotInput.set(this.jugadorId());
      this.customPilotTouched.set(false);
      return;
    }

    this.customMode.set(false);
    this.customPilotInput.set(value);
    this.jugadorId.set(value);
  }

  onCustomPilotInput(event: Event): void {
    this.customPilotInput.set((event.target as HTMLInputElement).value);
  }

  onCustomPilotBlur(): void {
    this.customPilotTouched.set(true);
  }

  applyCustomPilot(event: Event): void {
    event.preventDefault();
    this.customPilotTouched.set(true);
    const trimmed = this.customPilotInput().trim();
    if (!trimmed) {
      return;
    }
    this.jugadorId.set(trimmed);
    this.notifications.notify(
      `Piloto activo actualizado a "${trimmed}".`,
      'info',
      'Piloto sincronizado'
    );
  }

  refreshWallet(): void {
    this.loadJugadorProfile(this.jugadorId());
  }

  onPurchaseCompleted(response: PurchaseResponse): void {
    if (response.nuevo_saldo !== null) {
      const current = this.jugadorProfile();
      if (current) {
        this.jugadorProfile.set({
          ...current,
          saldo: response.nuevo_saldo,
        });
      }
    }
    this.loadJugadorProfile(this.jugadorId());
    this.transactionsRefreshTrigger.update((n) => n + 1);
    this.topRefreshTrigger.update((n) => n + 1);
  }

  onCatalogChanged(): void {
    this.catalogRefreshTrigger.update((n) => n + 1);
  }

  onCouponSelectedFromAdmin(codigo: string): void {
    this.selectedCoupon.set(codigo);
    this.activeTab.set('catalogo');
    this.notifications.notify(
      `Cupón ${codigo} cargado en el catálogo. Elige un producto para aplicarlo.`,
      'info',
      'Cupón aplicado'
    );
  }

  private loadJugadorProfile(id: string): void {
    this.walletLoading.set(true);
    this.walletError.set(null);

    this.api.getJugador(id).subscribe({
      next: (profile) => {
        this.jugadorProfile.set(profile);
        this.walletLoading.set(false);
      },
      error: (err: unknown) => {
        this.jugadorProfile.set(null);
        this.walletError.set(
          extractApiError(err, 'No se pudo consultar la billetera del piloto.')
        );
        this.walletLoading.set(false);
      },
    });
  }

  private resolveInitialPilotId(): string {
    if (typeof window !== 'undefined') {
      const queryId = new URLSearchParams(window.location.search)
        .get('jugador_id')
        ?.trim();
      if (queryId) {
        return queryId;
      }

      try {
        const stored = window.localStorage.getItem(PILOT_STORAGE_KEY)?.trim();
        if (stored) {
          return stored;
        }
      } catch {
        // Ignore storage errors in restricted contexts
      }
    }
    return DEFAULT_PILOT_ID;
  }

  private persistPilotId(id: string): void {
    if (typeof window === 'undefined') {
      return;
    }

    try {
      window.localStorage.setItem(PILOT_STORAGE_KEY, id);
    } catch {
      // Ignore storage errors
    }

    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('jugador_id') !== id) {
        url.searchParams.set('jugador_id', id);
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // Ignore history API errors
    }
  }

  private isPresetPilot(id: string): boolean {
    return PILOT_PRESETS.some((preset) => preset.id === id);
  }
}
