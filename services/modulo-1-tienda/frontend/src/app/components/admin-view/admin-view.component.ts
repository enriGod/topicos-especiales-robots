import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  CatalogItem,
  ItemTipo,
  Promocion,
} from '../../models/tienda.models';
import { NotificationService } from '../../services/notification.service';
import { TiendaApiService, extractApiError } from '../../services/tienda-api.service';
import {
  BackdropDismissState,
  formatCredits,
  formatShortDate,
  formatStatBadge,
  formatTipoLabel,
  handleDialogBackdropPointerDown,
  handleDialogBackdropPointerUp,
} from '../../utils/dialog-helpers';

type CreateControlName =
  | 'nombre'
  | 'tipo'
  | 'precio'
  | 'stock'
  | 'fuerza'
  | 'defensa'
  | 'tags'
  | 'descripcion'
  | 'imagen_url';

type PromoControlName = 'codigo' | 'porcentaje' | 'valido_hasta' | 'activa';

type EditControlName =
  | 'nombre'
  | 'precio'
  | 'stock'
  | 'fuerza'
  | 'defensa'
  | 'descripcion'
  | 'imagen_url';

function defaultExpiryDateString(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

@Component({
  selector: 'app-admin-view',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './admin-view.component.html',
  styleUrl: './admin-view.component.css',
})
export class AdminViewComponent implements OnDestroy {
  private readonly api = inject(TiendaApiService);
  private readonly notifications = inject(NotificationService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly refreshTrigger = input<number>(0);
  readonly catalogChanged = output<void>();
  readonly couponSelected = output<string>();

  readonly editDialogRef = viewChild<ElementRef<HTMLDialogElement>>('editDialog');
  readonly deactivateDialogRef =
    viewChild<ElementRef<HTMLDialogElement>>('deactivateDialog');
  readonly createFormEl = viewChild<ElementRef<HTMLFormElement>>('createFormEl');
  readonly promoFormEl = viewChild<ElementRef<HTMLFormElement>>('promoFormEl');
  readonly editFormEl = viewChild<ElementRef<HTMLFormElement>>('editFormEl');

  readonly itemTipos: readonly ItemTipo[] = [
    'ARMA',
    'ESCUDO',
    'CHASIS',
    'ACCESORIO',
  ];

  // Active catalog list for edit/deactivate
  readonly items = signal<CatalogItem[]>([]);
  readonly loadingItems = signal(false);
  readonly loadError = signal<string | null>(null);

  // Create item form
  readonly createSubmitted = signal(false);
  readonly creatingItem = signal(false);
  readonly createApiError = signal<string | null>(null);

  readonly createItemForm = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(80)],
    }),
    tipo: new FormControl<ItemTipo>('ARMA', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    precio: new FormControl<number | null>(500, {
      validators: [Validators.required, Validators.min(0)],
    }),
    stock: new FormControl<number | null>(10, {
      validators: [Validators.required, Validators.min(0)],
    }),
    fuerza: new FormControl<number | null>(60, {
      validators: [Validators.required, Validators.min(0)],
    }),
    defensa: new FormControl<number | null>(0, {
      validators: [Validators.required, Validators.min(0)],
    }),
    tags: new FormControl('', { nonNullable: true }),
    descripcion: new FormControl('', { nonNullable: true }),
    imagen_url: new FormControl('', { nonNullable: true }),
  });

  // Create coupon form
  readonly promoSubmitted = signal(false);
  readonly creatingPromo = signal(false);
  readonly promoApiError = signal<string | null>(null);

  readonly promoForm = new FormGroup({
    codigo: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(3),
        Validators.maxLength(24),
        Validators.pattern(/^[A-Za-z0-9_-]+$/),
      ],
    }),
    porcentaje: new FormControl<number | null>(20, {
      validators: [Validators.required, Validators.min(1), Validators.max(90)],
    }),
    valido_hasta: new FormControl(defaultExpiryDateString(), {
      nonNullable: true,
      validators: [Validators.required],
    }),
    activa: new FormControl(true, { nonNullable: true }),
  });

  readonly knownCoupons = signal<Promocion[]>([
    {
      codigo: 'ROBOTS15',
      porcentaje: 15,
      valido_hasta: '2028-12-31T23:59:59.000Z',
      activa: true,
    },
  ]);

  // Edit dialog state
  readonly editingItem = signal<CatalogItem | null>(null);
  readonly editSubmitted = signal(false);
  readonly savingEdit = signal(false);
  readonly editApiError = signal<string | null>(null);
  private isEditDialogOpen = false;
  private readonly editBackdropState: BackdropDismissState = {
    pointerDownOutside: false,
  };

  readonly editItemForm = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(80)],
    }),
    precio: new FormControl<number | null>(0, {
      validators: [Validators.required, Validators.min(0)],
    }),
    stock: new FormControl<number | null>(0, {
      validators: [Validators.required, Validators.min(0)],
    }),
    fuerza: new FormControl<number | null>(0, {
      validators: [Validators.required, Validators.min(0)],
    }),
    defensa: new FormControl<number | null>(0, {
      validators: [Validators.required, Validators.min(0)],
    }),
    descripcion: new FormControl('', { nonNullable: true }),
    imagen_url: new FormControl('', { nonNullable: true }),
  });

  // Destructive Deactivate dialog state
  readonly pendingDeactivate = signal<CatalogItem | null>(null);
  readonly deactivating = signal(false);
  readonly deactivateApiError = signal<string | null>(null);
  private isDeactivateDialogOpen = false;
  private readonly deactivateBackdropState: BackdropDismissState = {
    pointerDownOutside: false,
  };

  readonly formatCredits = formatCredits;
  readonly formatShortDate = formatShortDate;
  readonly formatStatBadge = formatStatBadge;
  readonly formatTipoLabel = formatTipoLabel;

  constructor() {
    effect(() => {
      this.refreshTrigger();
      this.loadItems();
    });
  }

  ngOnDestroy(): void {
    this.finalizeEditDialogClose();
    this.finalizeDeactivateDialogClose();
  }

  loadItems(): void {
    this.loadingItems.set(true);
    this.loadError.set(null);
    this.api.getItems().subscribe({
      next: (data) => {
        this.items.set(data);
        this.loadingItems.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(
          extractApiError(err, 'No se pudo cargar el inventario administrativo.')
        );
        this.loadingItems.set(false);
      },
    });
  }

  // ---- Validation Helpers ----

  isCreateInvalid(name: CreateControlName): boolean {
    const ctrl = this.createItemForm.controls[name];
    return ctrl.invalid && (ctrl.touched || ctrl.dirty || this.createSubmitted());
  }

  isPromoInvalid(name: PromoControlName): boolean {
    const ctrl = this.promoForm.controls[name];
    return ctrl.invalid && (ctrl.touched || ctrl.dirty || this.promoSubmitted());
  }

  isEditInvalid(name: EditControlName): boolean {
    const ctrl = this.editItemForm.controls[name];
    return ctrl.invalid && (ctrl.touched || ctrl.dirty || this.editSubmitted());
  }

  // ---- API #3: POST /api/v1/tienda/items ----

  submitCreateItem(): void {
    this.createSubmitted.set(true);
    this.createApiError.set(null);

    if (this.createItemForm.invalid) {
      this.createItemForm.markAllAsTouched();
      this.focusFirstInvalid(this.createFormEl()?.nativeElement);
      return;
    }

    const raw = this.createItemForm.getRawValue();
    const tags = raw.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    this.creatingItem.set(true);
    this.api
      .createItem({
        nombre: raw.nombre.trim(),
        tipo: raw.tipo,
        precio: Number(raw.precio ?? 0),
        stock: Math.floor(Number(raw.stock ?? 0)),
        fuerza: Number(raw.fuerza ?? 0),
        defensa: Number(raw.defensa ?? 0),
        descripcion: raw.descripcion.trim(),
        imagen_url: raw.imagen_url.trim(),
        tags,
      })
      .subscribe({
        next: (created) => {
          this.creatingItem.set(false);
          this.createSubmitted.set(false);
          this.createItemForm.reset({
            nombre: '',
            tipo: 'ARMA',
            precio: 500,
            stock: 10,
            fuerza: 60,
            defensa: 0,
            tags: '',
            descripcion: '',
            imagen_url: '',
          });
          this.loadItems();
          this.catalogChanged.emit();
          this.notifications.notify(
            `"${created.nombre}" agregado al catálogo oficial por ${formatCredits(created.precio)}.`,
            'success',
            'Ítem publicado'
          );
        },
        error: (err: unknown) => {
          this.creatingItem.set(false);
          this.createApiError.set(
            extractApiError(err, 'No se pudo crear el componente.')
          );
        },
      });
  }

  // ---- API #9: POST /api/v1/tienda/promociones ----

  submitCreatePromo(): void {
    this.promoSubmitted.set(true);
    this.promoApiError.set(null);

    if (this.promoForm.invalid) {
      this.promoForm.markAllAsTouched();
      this.focusFirstInvalid(this.promoFormEl()?.nativeElement);
      return;
    }

    const raw = this.promoForm.getRawValue();
    const codigo = raw.codigo.trim().toUpperCase();
    const validoHastaIso = `${raw.valido_hasta}T23:59:59.000Z`;

    this.creatingPromo.set(true);
    this.api
      .createPromocion({
        codigo,
        porcentaje: Number(raw.porcentaje ?? 10),
        valido_hasta: validoHastaIso,
        activa: raw.activa,
      })
      .subscribe({
        next: (created) => {
          this.creatingPromo.set(false);
          this.promoSubmitted.set(false);
          this.promoForm.reset({
            codigo: '',
            porcentaje: 20,
            valido_hasta: defaultExpiryDateString(),
            activa: true,
          });
          this.knownCoupons.update((list) => [
            created,
            ...list.filter((c) => c.codigo !== created.codigo),
          ]);
          this.notifications.notify(
            `Cupón ${created.codigo} (-${created.porcentaje}%) creado y listo para usar.`,
            'success',
            'Promoción activa'
          );
        },
        error: (err: unknown) => {
          this.creatingPromo.set(false);
          this.promoApiError.set(
            extractApiError(err, 'No se pudo registrar el cupón promocional.')
          );
        },
      });
  }

  useCouponInCatalog(codigo: string): void {
    this.couponSelected.emit(codigo);
  }

  // ---- API #4: PUT /api/v1/tienda/items/:id (Edit Modal Dialog) ----

  openEditModal(item: CatalogItem): void {
    const dialog = this.editDialogRef()?.nativeElement;
    if (!dialog) {
      return;
    }

    this.editingItem.set(item);
    this.editSubmitted.set(false);
    this.editApiError.set(null);
    this.savingEdit.set(false);
    this.editItemForm.reset({
      nombre: item.nombre,
      precio: item.precio,
      stock: item.stock,
      fuerza: item.fuerza,
      defensa: item.defensa,
      descripcion: item.descripcion,
      imagen_url: item.imagen_url,
    });

    dialog.returnValue = '';
    if (!this.isEditDialogOpen) {
      this.isEditDialogOpen = true;
      this.notifications.registerModalOpen();
    }
    this.cdr.detectChanges();
    if (!dialog.open) {
      dialog.showModal();
    }
  }

  closeEditModal(reason = 'cancel'): void {
    if (this.savingEdit()) {
      return;
    }
    const dialog = this.editDialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close(reason);
    }
    this.finalizeEditDialogClose();
  }

  onEditDialogClose(): void {
    this.finalizeEditDialogClose();
  }

  onEditPointerDown(event: PointerEvent): void {
    if (this.savingEdit()) {
      return;
    }
    handleDialogBackdropPointerDown(
      event,
      this.editDialogRef()?.nativeElement,
      this.editBackdropState
    );
  }

  onEditPointerUp(event: PointerEvent): void {
    if (this.savingEdit()) {
      return;
    }
    handleDialogBackdropPointerUp(
      event,
      this.editDialogRef()?.nativeElement,
      this.editBackdropState
    );
  }

  submitEditItem(): void {
    const target = this.editingItem();
    if (!target || this.savingEdit()) {
      return;
    }

    this.editSubmitted.set(true);
    this.editApiError.set(null);

    if (this.editItemForm.invalid) {
      this.editItemForm.markAllAsTouched();
      this.focusFirstInvalid(this.editFormEl()?.nativeElement);
      return;
    }

    const raw = this.editItemForm.getRawValue();
    this.savingEdit.set(true);

    this.api
      .updateItem(target._id, {
        nombre: raw.nombre.trim(),
        precio: Number(raw.precio ?? 0),
        stock: Math.floor(Number(raw.stock ?? 0)),
        fuerza: Number(raw.fuerza ?? 0),
        defensa: Number(raw.defensa ?? 0),
        descripcion: raw.descripcion.trim(),
        imagen_url: raw.imagen_url.trim(),
      })
      .subscribe({
        next: (updated) => {
          this.savingEdit.set(false);
          const dialog = this.editDialogRef()?.nativeElement;
          if (dialog?.open) {
            dialog.close('saved');
          }
          this.finalizeEditDialogClose();

          this.loadItems();
          this.catalogChanged.emit();
          this.notifications.notify(
            `"${updated.nombre}" actualizado: ${formatCredits(updated.precio)} · Stock ${updated.stock}.`,
            'success',
            'Producto actualizado'
          );
        },
        error: (err: unknown) => {
          this.savingEdit.set(false);
          this.editApiError.set(
            extractApiError(err, 'No se pudo actualizar el producto.')
          );
        },
      });
  }

  private finalizeEditDialogClose(): void {
    const dialog = this.editDialogRef()?.nativeElement;
    if (dialog) {
      dialog.returnValue = '';
    }
    if (this.isEditDialogOpen) {
      this.isEditDialogOpen = false;
      this.notifications.registerModalClose();
    }
  }

  // ---- API #5: DELETE /api/v1/tienda/items/:id (Destructive Confirmation Dialog) ----

  openDeactivateModal(item: CatalogItem): void {
    const dialog = this.deactivateDialogRef()?.nativeElement;
    if (!dialog) {
      return;
    }

    this.pendingDeactivate.set(item);
    this.deactivateApiError.set(null);
    this.deactivating.set(false);

    dialog.returnValue = '';
    if (!this.isDeactivateDialogOpen) {
      this.isDeactivateDialogOpen = true;
      this.notifications.registerModalOpen();
    }
    this.cdr.detectChanges();
    if (!dialog.open) {
      dialog.showModal();
    }
  }

  closeDeactivateModal(reason = 'cancel'): void {
    if (this.deactivating()) {
      return;
    }
    const dialog = this.deactivateDialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close(reason);
    }
    this.finalizeDeactivateDialogClose();
  }

  onDeactivateDialogClose(): void {
    this.finalizeDeactivateDialogClose();
  }

  onDeactivatePointerDown(event: PointerEvent): void {
    if (this.deactivating()) {
      return;
    }
    handleDialogBackdropPointerDown(
      event,
      this.deactivateDialogRef()?.nativeElement,
      this.deactivateBackdropState
    );
  }

  onDeactivatePointerUp(event: PointerEvent): void {
    if (this.deactivating()) {
      return;
    }
    handleDialogBackdropPointerUp(
      event,
      this.deactivateDialogRef()?.nativeElement,
      this.deactivateBackdropState
    );
  }

  confirmDeactivate(): void {
    const item = this.pendingDeactivate();
    if (!item || this.deactivating()) {
      return;
    }

    this.deactivating.set(true);
    this.deactivateApiError.set(null);

    this.api.deactivateItem(item._id).subscribe({
      next: () => {
        this.deactivating.set(false);
        const dialog = this.deactivateDialogRef()?.nativeElement;
        if (dialog?.open) {
          dialog.close('deactivated');
        }
        this.finalizeDeactivateDialogClose();

        this.loadItems();
        this.catalogChanged.emit();
        this.notifications.notify(
          `"${item.nombre}" fue desactivado y retirado del catálogo activo.`,
          'warning',
          'Ítem desactivado'
        );
      },
      error: (err: unknown) => {
        this.deactivating.set(false);
        this.deactivateApiError.set(
          extractApiError(err, 'No se pudo desactivar el producto.')
        );
      },
    });
  }

  private finalizeDeactivateDialogClose(): void {
    const dialog = this.deactivateDialogRef()?.nativeElement;
    if (dialog) {
      dialog.returnValue = '';
    }
    if (this.isDeactivateDialogOpen) {
      this.isDeactivateDialogOpen = false;
      this.notifications.registerModalClose();
    }
  }

  badgeClassForTipo(tipo: ItemTipo): string {
    switch (tipo) {
      case 'ARMA':
        return 'badge badge-arma';
      case 'ESCUDO':
        return 'badge badge-escudo';
      case 'CHASIS':
        return 'badge badge-chasis';
      case 'ACCESORIO':
        return 'badge badge-accesorio';
    }
  }

  private focusFirstInvalid(formEl: HTMLFormElement | undefined): void {
    if (!formEl) {
      return;
    }
    const invalidEl = formEl.querySelector<HTMLElement>(
      '[aria-invalid="true"], .ng-invalid:not(form)'
    );
    invalidEl?.focus();
  }
}
