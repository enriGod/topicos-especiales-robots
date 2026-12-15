import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  CatalogItem,
  ItemDetail,
  ItemTipoFilter,
  JugadorProfile,
  PurchaseResponse,
} from '../../models/tienda.models';
import { NotificationService } from '../../services/notification.service';
import { TiendaApiService, extractApiError } from '../../services/tienda-api.service';
import {
  BackdropDismissState,
  formatCredits,
  formatStatBadge,
  formatTipoLabel,
  handleDialogBackdropPointerDown,
  handleDialogBackdropPointerUp,
} from '../../utils/dialog-helpers';
import { ItemArtworkComponent } from '../item-artwork/item-artwork.component';

@Component({
  selector: 'app-catalog-view',
  standalone: true,
  imports: [ItemArtworkComponent],
  templateUrl: './catalog-view.component.html',
  styleUrl: './catalog-view.component.css',
})
export class CatalogViewComponent implements OnDestroy {
  private readonly api = inject(TiendaApiService);
  private readonly notifications = inject(NotificationService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly jugadorId = input.required<string>();
  readonly jugadorProfile = input<JugadorProfile | null>(null);
  readonly externalCoupon = input<string>('');
  readonly refreshTrigger = input<number>(0);

  readonly purchaseCompleted = output<PurchaseResponse>();

  readonly detailDialogRef = viewChild<ElementRef<HTMLDialogElement>>('detailDialog');
  readonly buyDialogRef = viewChild<ElementRef<HTMLDialogElement>>('buyDialog');

  readonly filterTypes: readonly ItemTipoFilter[] = [
    'TODOS',
    'ARMA',
    'ESCUDO',
    'CHASIS',
    'ACCESORIO',
  ];

  readonly items = signal<CatalogItem[]>([]);
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);

  readonly searchQuery = signal('');
  readonly selectedTipo = signal<ItemTipoFilter>('TODOS');
  readonly selectedTag = signal('');
  readonly couponCode = signal('');

  // Detail modal state
  readonly detailLoading = signal(false);
  readonly detailError = signal<string | null>(null);
  readonly activeDetail = signal<ItemDetail | null>(null);
  private isDetailDialogOpen = false;
  private readonly detailBackdropState: BackdropDismissState = {
    pointerDownOutside: false,
  };

  // Purchase confirmation modal state
  readonly selectedForPurchase = signal<CatalogItem | null>(null);
  readonly modalCoupon = signal('');
  readonly purchasing = signal(false);
  readonly purchaseError = signal<string | null>(null);
  private isBuyDialogOpen = false;
  private readonly buyBackdropState: BackdropDismissState = {
    pointerDownOutside: false,
  };

  readonly pilotBalance = computed(() => this.jugadorProfile()?.saldo ?? null);
  readonly pilotName = computed(
    () => this.jugadorProfile()?.nombre_usuario ?? this.jugadorId()
  );

  readonly totalStockUnits = computed(() =>
    this.items().reduce((acc, item) => acc + item.stock, 0)
  );

  readonly hasInsufficientBaseBalance = computed(() => {
    const item = this.selectedForPurchase();
    const balance = this.pilotBalance();
    if (!item || balance === null) {
      return false;
    }
    return balance < item.precio;
  });

  readonly formatCredits = formatCredits;
  readonly formatStatBadge = formatStatBadge;
  readonly formatTipoLabel = formatTipoLabel;

  private searchDebounce: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const incoming = this.externalCoupon().trim().toUpperCase();
      if (incoming) {
        this.couponCode.set(incoming);
      }
    });

    effect(() => {
      this.refreshTrigger();
      this.loadCatalog();
    });
  }

  ngOnDestroy(): void {
    if (this.searchDebounce !== null) {
      clearTimeout(this.searchDebounce);
      this.searchDebounce = null;
    }
    this.finalizeDetailDialogClose();
    this.finalizeBuyDialogClose();
  }

  loadCatalog(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.api
      .getItems({
        tipo: this.selectedTipo(),
        q: this.searchQuery(),
        tag: this.selectedTag(),
      })
      .subscribe({
        next: (data) => {
          this.items.set(data);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loadError.set(
            extractApiError(err, 'No se pudo cargar el catálogo oficial.')
          );
          this.loading.set(false);
        },
      });
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    if (this.searchDebounce !== null) {
      clearTimeout(this.searchDebounce);
    }
    this.searchDebounce = setTimeout(() => {
      this.loadCatalog();
    }, 220);
  }

  onSearchSubmit(event: Event): void {
    event.preventDefault();
    if (this.searchDebounce !== null) {
      clearTimeout(this.searchDebounce);
      this.searchDebounce = null;
    }
    this.loadCatalog();
  }

  selectTipo(tipo: ItemTipoFilter): void {
    if (this.selectedTipo() === tipo) {
      return;
    }
    this.selectedTipo.set(tipo);
    this.loadCatalog();
  }

  filterByTag(tag: string): void {
    if (this.selectedTag() === tag) {
      this.selectedTag.set('');
    } else {
      this.selectedTag.set(tag);
    }
    this.loadCatalog();
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.selectedTipo.set('TODOS');
    this.selectedTag.set('');
    this.loadCatalog();
  }

  onCouponInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value.toUpperCase();
    this.couponCode.set(value);
  }

  applyDefaultCoupon(): void {
    this.couponCode.set('ROBOTS15');
    this.notifications.notify(
      'Cupón ROBOTS15 (15% OFF) precargado para tu próxima compra.',
      'info',
      'Cupón listo'
    );
  }

  badgeClassForTipo(tipo: string): string {
    switch (tipo) {
      case 'ARMA':
        return 'badge badge-arma';
      case 'ESCUDO':
        return 'badge badge-escudo';
      case 'CHASIS':
        return 'badge badge-chasis';
      default:
        return 'badge badge-accesorio';
    }
  }

  stockBadgeClass(stock: number): string {
    if (stock <= 0) {
      return 'badge badge-stock-out';
    }
    if (stock <= 5) {
      return 'badge badge-stock-low';
    }
    return 'badge badge-stock-ok';
  }

  stockLabel(stock: number): string {
    if (stock <= 0) {
      return 'Agotado';
    }
    if (stock <= 5) {
      return `Últimos ${stock}`;
    }
    return `Stock: ${stock}`;
  }

  // ---- Detail Dialog (GET /api/v1/tienda/items/:id) ----

  openDetailModal(item: CatalogItem): void {
    const dialog = this.detailDialogRef()?.nativeElement;
    if (!dialog) {
      return;
    }

    this.detailLoading.set(true);
    this.detailError.set(null);
    this.activeDetail.set(null);

    dialog.returnValue = '';
    if (!this.isDetailDialogOpen) {
      this.isDetailDialogOpen = true;
      this.notifications.registerModalOpen();
    }
    this.cdr.detectChanges();
    if (!dialog.open) {
      dialog.showModal();
    }

    this.api.getItemDetail(item._id).subscribe({
      next: (detail) => {
        this.activeDetail.set(detail);
        this.detailLoading.set(false);
      },
      error: (err: unknown) => {
        this.detailError.set(
          extractApiError(err, 'No se pudo obtener el detalle del producto.')
        );
        this.detailLoading.set(false);
      },
    });
  }

  closeDetailModal(reason = 'dismiss'): void {
    const dialog = this.detailDialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close(reason);
    }
    this.finalizeDetailDialogClose();
  }

  onDetailDialogClose(): void {
    this.finalizeDetailDialogClose();
  }

  onDetailPointerDown(event: PointerEvent): void {
    handleDialogBackdropPointerDown(
      event,
      this.detailDialogRef()?.nativeElement,
      this.detailBackdropState
    );
  }

  onDetailPointerUp(event: PointerEvent): void {
    handleDialogBackdropPointerUp(
      event,
      this.detailDialogRef()?.nativeElement,
      this.detailBackdropState
    );
  }

  buyFromDetail(): void {
    const detail = this.activeDetail();
    if (!detail) {
      return;
    }
    const item: CatalogItem = {
      _id: detail._id,
      nombre: detail.nombre,
      tipo: detail.tipo,
      precio: detail.precio,
      fuerza: detail.atributos.fuerza,
      defensa: detail.atributos.defensa,
      stock: detail.stock,
      descripcion: detail.descripcion,
      imagen_url: detail.imagen_url,
      tags: detail.tags,
    };
    this.closeDetailModal('transition-to-buy');
    this.openBuyModal(item);
  }

  private finalizeDetailDialogClose(): void {
    const dialog = this.detailDialogRef()?.nativeElement;
    if (dialog) {
      dialog.returnValue = '';
    }
    if (this.isDetailDialogOpen) {
      this.isDetailDialogOpen = false;
      this.notifications.registerModalClose();
    }
  }

  // ---- Purchase Confirmation Dialog (POST /api/v1/tienda/comprar) ----

  openBuyModal(item: CatalogItem): void {
    const dialog = this.buyDialogRef()?.nativeElement;
    if (!dialog || item.stock <= 0) {
      return;
    }

    this.selectedForPurchase.set(item);
    this.modalCoupon.set(this.couponCode().trim().toUpperCase());
    this.purchaseError.set(null);
    this.purchasing.set(false);

    dialog.returnValue = '';
    if (!this.isBuyDialogOpen) {
      this.isBuyDialogOpen = true;
      this.notifications.registerModalOpen();
    }
    this.cdr.detectChanges();
    if (!dialog.open) {
      dialog.showModal();
    }
  }

  onModalCouponInput(event: Event): void {
    this.modalCoupon.set((event.target as HTMLInputElement).value.toUpperCase());
    if (this.purchaseError()) {
      this.purchaseError.set(null);
    }
  }

  closeBuyModal(reason = 'cancel'): void {
    if (this.purchasing()) {
      return;
    }
    const dialog = this.buyDialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close(reason);
    }
    this.finalizeBuyDialogClose();
  }

  onBuyDialogClose(): void {
    this.finalizeBuyDialogClose();
  }

  onBuyPointerDown(event: PointerEvent): void {
    if (this.purchasing()) {
      return;
    }
    handleDialogBackdropPointerDown(
      event,
      this.buyDialogRef()?.nativeElement,
      this.buyBackdropState
    );
  }

  onBuyPointerUp(event: PointerEvent): void {
    if (this.purchasing()) {
      return;
    }
    handleDialogBackdropPointerUp(
      event,
      this.buyDialogRef()?.nativeElement,
      this.buyBackdropState
    );
  }

  confirmPurchase(event: Event): void {
    event.preventDefault();
    const item = this.selectedForPurchase();
    if (!item || this.purchasing()) {
      return;
    }

    this.purchasing.set(true);
    this.purchaseError.set(null);

    const trimmedCoupon = this.modalCoupon().trim().toUpperCase();
    this.api
      .comprarItem({
        jugador_id: this.jugadorId(),
        item_id: item._id,
        ...(trimmedCoupon ? { codigo_cupon: trimmedCoupon } : {}),
      })
      .subscribe({
        next: (response) => {
          this.purchasing.set(false);
          if (trimmedCoupon) {
            this.couponCode.set(trimmedCoupon);
          }

          const dialog = this.buyDialogRef()?.nativeElement;
          if (dialog?.open) {
            dialog.close('confirmed');
          }
          this.finalizeBuyDialogClose();

          this.loadCatalog();
          this.purchaseCompleted.emit(response);

          const discountText =
            response.descuento_aplicado > 0
              ? ` (ahorro de ${formatCredits(response.descuento_aplicado)})`
              : '';
          const saldoText =
            response.nuevo_saldo !== null
              ? ` · Nuevo saldo: ${formatCredits(response.nuevo_saldo)}`
              : '';

          this.notifications.notify(
            `Orden ${response.orden_id}: ${response.item_nombre} adquirido por ${formatCredits(response.monto_cobrado)}${discountText}${saldoText}.`,
            'success',
            'Compra completada'
          );
        },
        error: (err: unknown) => {
          this.purchasing.set(false);
          this.purchaseError.set(
            extractApiError(err, 'No se pudo completar la orden de compra.')
          );
        },
      });
  }

  private finalizeBuyDialogClose(): void {
    const dialog = this.buyDialogRef()?.nativeElement;
    if (dialog) {
      dialog.returnValue = '';
    }
    if (this.isBuyDialogOpen) {
      this.isBuyDialogOpen = false;
      this.notifications.registerModalClose();
    }
  }
}
