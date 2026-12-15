import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { finalize, forkJoin } from 'rxjs';
import { HistorialFinancieroTableComponent } from './components/historial-financiero-table/historial-financiero-table.component';
import { RobotVisualizerComponent } from './components/robot-visualizer/robot-visualizer.component';
import {
  CHASIS_PRESETS,
  ChasisPreset,
  DEFAULT_PILOTS,
  JugadorPerfil,
  OrigenCompra,
  PiezaEquipada,
  PiezaInventario,
  PilotOption,
  RobotGaraje,
  TipoEmbargo,
  TipoOperacionFinanciera,
} from './models/garaje.models';
import { GarajeApiService } from './services/garaje-api.service';

type ToastKind = 'info' | 'success' | 'warning' | 'error';
type ModalId = 'nuevo-piloto' | 'nuevo-robot' | 'descartar-robot' | 'embargo' | 'compra-hub';

interface ToastMessage {
  message: string;
  kind: ToastKind;
}

interface QuickPurchasePreset {
  id: string;
  label: string;
  origen: OrigenCompra;
  item_id: string;
  nombre: string;
  tipo: string;
  monto: number;
  fuerza: number;
  defensa: number;
  hp_actual: number;
}

const STORAGE_ACTIVE_PILOT_KEY = 'garaje_active_jugador_id';
const STORAGE_CUSTOM_PILOTS_KEY = 'garaje_custom_pilots_v1';

const QUICK_PURCHASE_PRESETS: readonly QuickPurchasePreset[] = [
  {
    id: 'tienda-laser',
    label: 'Tienda: Laser Plasma X (+85 F · $450)',
    origen: 'TIENDA',
    item_id: '650000000000000000000201',
    nombre: 'Laser Plasma X',
    tipo: 'ARMA',
    monto: 450,
    fuerza: 85,
    defensa: 0,
    hp_actual: 100,
  },
  {
    id: 'tienda-escudo',
    label: 'Tienda: Escudo Titan T1 (+120 D · $600)',
    origen: 'TIENDA',
    item_id: '650000000000000000000202',
    nombre: 'Escudo Titan T1',
    tipo: 'ESCUDO',
    monto: 600,
    fuerza: 0,
    defensa: 120,
    hp_actual: 100,
  },
  {
    id: 'chatarra-railgun',
    label: 'Chatarrería: Cañón Rail Oxidado (+62 F · 18% HP · $140)',
    origen: 'CHATARRERIA',
    item_id: 'railgun-oxidado-scrap-01',
    nombre: 'Cañón Rail Oxidado',
    tipo: 'ARMA',
    monto: 140,
    fuerza: 62,
    defensa: 0,
    hp_actual: 18,
  },
] as const;

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [ReactiveFormsModule, RobotVisualizerComponent, HistorialFinancieroTableComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly api = inject(GarajeApiService);
  private readonly fb = inject(FormBuilder);

  // Dialog & Popover references via Angular 19 signal viewChild
  readonly nuevoPilotoDialog = viewChild<ElementRef<HTMLDialogElement>>('nuevoPilotoDialog');
  readonly nuevoRobotDialog = viewChild<ElementRef<HTMLDialogElement>>('nuevoRobotDialog');
  readonly descartarRobotDialog = viewChild<ElementRef<HTMLDialogElement>>('descartarRobotDialog');
  readonly descartarCancelBtn = viewChild<ElementRef<HTMLButtonElement>>('descartarCancelBtn');
  readonly embargoDialog = viewChild<ElementRef<HTMLDialogElement>>('embargoDialog');
  readonly embargoCancelBtn = viewChild<ElementRef<HTMLButtonElement>>('embargoCancelBtn');
  readonly compraHubDialog = viewChild<ElementRef<HTMLDialogElement>>('compraHubDialog');
  readonly toastPopover = viewChild<ElementRef<HTMLDivElement>>('toastPopover');

  readonly chasisPresets: readonly ChasisPreset[] = CHASIS_PRESETS;
  readonly quickPurchasePresets: readonly QuickPurchasePreset[] = QUICK_PURCHASE_PRESETS;

  // Core reactive state
  readonly customPilots = signal<PilotOption[]>([]);
  readonly activeJugadorId = signal<string>(DEFAULT_PILOTS[0].id);
  readonly jugador = signal<JugadorPerfil | null>(null);
  readonly robots = signal<RobotGaraje[]>([]);
  readonly activeRobotId = signal<string | null>(null);

  // UI state
  readonly isLoading = signal<boolean>(false);
  readonly isMutating = signal<boolean>(false);
  readonly loadError = signal<string | null>(null);
  readonly visualizerMode = signal<'3d' | '2d'>('3d');
  readonly previewDamage = signal<boolean>(false);
  readonly activeModal = signal<ModalId | null>(null);
  readonly isAnyModalOpen = computed<boolean>(() => this.activeModal() !== null);

  // Embargo selection state
  readonly selectedEmbargoType = signal<TipoEmbargo>('ROBOT');
  readonly selectedEmbargoPartIds = signal<string[]>([]);

  // Form submission flags (for .user-invalid-fallback support)
  readonly walletSubmitted = signal<boolean>(false);
  readonly pilotFormSubmitted = signal<boolean>(false);
  readonly robotFormSubmitted = signal<boolean>(false);
  readonly purchaseFormSubmitted = signal<boolean>(false);

  // Notifications
  readonly toast = signal<ToastMessage | null>(null);
  readonly toastFallbackOpen = signal<boolean>(false);
  readonly liveAnnouncement = signal<string>('');
  private toastTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private pendingToast: ToastMessage | null = null;
  private backdropPointerDownDialog: HTMLDialogElement | null = null;

  // Derived signals
  readonly availablePilots = computed<PilotOption[]>(() => {
    const map = new Map<string, PilotOption>();
    for (const p of DEFAULT_PILOTS) {
      map.set(p.id, p);
    }
    for (const p of this.customPilots()) {
      if (!map.has(p.id)) {
        map.set(p.id, p);
      }
    }
    const current = this.jugador();
    if (current && !map.has(current._id)) {
      map.set(current._id, {
        id: current._id,
        nombre: current.nombre_usuario,
        slug: current.slug,
      });
    }
    return Array.from(map.values());
  });

  readonly activePilotName = computed<string>(() => {
    const profile = this.jugador();
    if (profile?.nombre_usuario) return profile.nombre_usuario;
    const found = this.availablePilots().find((p) => p.id === this.activeJugadorId());
    return found?.nombre ?? 'PilotoAlpha';
  });

  readonly activeRobot = computed<RobotGaraje | null>(() => {
    const list = this.robots();
    if (list.length === 0) return null;
    const targetId = this.activeRobotId();
    return list.find((r) => r.robot_id === targetId) ?? list[0];
  });

  readonly inventario = computed<PiezaInventario[]>(
    () => this.jugador()?.inventario_piezas ?? []
  );

  readonly fuerzaBreakdown = computed<string>(() => {
    const r = this.activeRobot();
    if (!r) return '0';
    return this.buildAttributeBreakdown(r.fuerza_total, r.fuerza_base, r.piezas_equipadas, 'fuerza');
  });

  readonly defensaBreakdown = computed<string>(() => {
    const r = this.activeRobot();
    if (!r) return '0';
    return this.buildAttributeBreakdown(r.defensa_total, r.defensa_base, r.piezas_equipadas, 'defensa');
  });

  readonly activeRobotRefundEstimate = computed<number>(() => {
    const r = this.activeRobot();
    if (!r) return 0;
    return Math.round(Number(r.precio_original ?? 0) * 0.4 * 100) / 100;
  });

  // Reactive Forms
  readonly walletForm = this.fb.nonNullable.group({
    tipo_operacion: ['ABONO' as TipoOperacionFinanciera, [Validators.required]],
    monto: [250, [Validators.required, Validators.min(1), Validators.max(1000000)]],
    detalle: ['Inyección de fondos en garaje', [Validators.maxLength(120)]],
  });

  readonly nuevoPilotoForm = this.fb.nonNullable.group({
    nombre_usuario: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(40)]],
    avatar_url: ['', [Validators.maxLength(240)]],
  });

  readonly nuevoRobotForm = this.fb.nonNullable.group({
    nombre_robot: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(40)]],
    tipo_chasis: ['NUDO', [Validators.required]],
    fuerza_base: [25, [Validators.required, Validators.min(1), Validators.max(500)]],
    defensa_base: [20, [Validators.required, Validators.min(1), Validators.max(500)]],
    precio_original: [500, [Validators.required, Validators.min(0), Validators.max(100000)]],
  });

  readonly compraHubForm = this.fb.nonNullable.group({
    origen: ['TIENDA' as OrigenCompra, [Validators.required]],
    item_id: ['650000000000000000000201', [Validators.required, Validators.minLength(2)]],
    nombre: ['Laser Plasma X', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
    tipo: ['ARMA', [Validators.required]],
    monto: [450, [Validators.required, Validators.min(0), Validators.max(1000000)]],
    fuerza: [85, [Validators.required, Validators.min(0), Validators.max(1000)]],
    defensa: [0, [Validators.required, Validators.min(0), Validators.max(1000)]],
    hp_actual: [100, [Validators.required, Validators.min(1), Validators.max(100)]],
  });

  ngOnInit(): void {
    this.customPilots.set(this.loadCustomPilots());
    const initialId = this.resolveInitialJugadorId();
    this.activeJugadorId.set(initialId);
    this.syncQueryParam(initialId);
    this.loadPilotData(initialId);
  }

  ngOnDestroy(): void {
    if (this.toastTimeoutId !== null) {
      clearTimeout(this.toastTimeoutId);
      this.toastTimeoutId = null;
    }
  }

  // =========================================================================
  // Cross-module URLs & Pilot Switching
  // =========================================================================
  moduleUrl(port: 4201 | 4202 | 4203 | 4204): string {
    const id = encodeURIComponent(this.activeJugadorId());
    return `http://localhost:${port}/?jugador_id=${id}`;
  }

  onSelectPilot(event: Event): void {
    const select = event.target as HTMLSelectElement | null;
    const nextId = select?.value?.trim();
    if (!nextId || nextId === this.activeJugadorId()) return;

    this.activeJugadorId.set(nextId);
    this.activeRobotId.set(null);
    this.previewDamage.set(false);
    this.persistActivePilotId(nextId);
    this.syncQueryParam(nextId);
    this.loadPilotData(nextId);
  }

  refreshAll(): void {
    this.loadPilotData(this.activeJugadorId(), this.activeRobotId());
  }

  loadPilotData(jugadorId: string, preferredRobotId?: string | null): void {
    this.isLoading.set(true);
    this.loadError.set(null);

    forkJoin({
      perfil: this.api.obtenerJugador(jugadorId),
      garaje: this.api.obtenerGaraje(jugadorId),
    })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe({
        next: ({ perfil, garaje }) => {
          this.jugador.set(perfil);
          this.robots.set(garaje);

          // Normalize stored ID to canonical MongoDB _id if slug/username was passed in URL
          if (perfil._id && perfil._id !== this.activeJugadorId()) {
            this.activeJugadorId.set(perfil._id);
            this.persistActivePilotId(perfil._id);
            this.syncQueryParam(perfil._id);
          }

          if (garaje.length === 0) {
            this.activeRobotId.set(null);
          } else {
            const targetId =
              preferredRobotId && garaje.some((r) => r.robot_id === preferredRobotId)
                ? preferredRobotId
                : this.activeRobotId() && garaje.some((r) => r.robot_id === this.activeRobotId())
                  ? this.activeRobotId()
                  : garaje[0].robot_id;
            this.activeRobotId.set(targetId);
          }
        },
        error: (err: unknown) => {
          const message = this.extractErrorMessage(
            err,
            'No se pudo conectar con el microservicio de Garaje (puerto 3003).'
          );
          this.loadError.set(message);
          this.notify(message, 'error');
        },
      });
  }

  // =========================================================================
  // Robot Selection & Detail (API 6)
  // =========================================================================
  selectRobot(robotId: string): void {
    if (this.activeRobotId() === robotId) return;
    this.activeRobotId.set(robotId);
    this.previewDamage.set(false);

    this.api.obtenerRobotDetalle(this.activeJugadorId(), robotId).subscribe({
      next: (detalle) => {
        this.robots.update((list) =>
          list.map((r) => (r.robot_id === detalle.robot_id ? { ...r, ...detalle } : r))
        );
      },
      error: () => {
        // Keep garage list copy if detail call fails transiently
      },
    });
  }

  // =========================================================================
  // Equip / Unequip Pieces (API 7)
  // =========================================================================
  equiparPieza(pieza: PiezaInventario): void {
    const robot = this.activeRobot();
    if (!robot || this.isMutating()) return;

    this.isMutating.set(true);
    this.api
      .equiparPieza(this.activeJugadorId(), robot.robot_id, {
        item_id: pieza.item_id,
        accion: 'EQUIPAR',
      })
      .pipe(finalize(() => this.isMutating.set(false)))
      .subscribe({
        next: (res) => {
          this.applyEquipResponse(res.robot_id, res.nueva_fuerza, res.nueva_defensa, res.piezas_equipadas, res.inventario_piezas);
          this.notify(
            `Pieza "${pieza.nombre}" equipada en ${robot.nombre_robot} (Fuerza ${res.nueva_fuerza}, Defensa ${res.nueva_defensa}).`,
            'success'
          );
        },
        error: (err: unknown) => {
          this.notify(
            this.extractErrorMessage(err, 'No se pudo equipar la pieza seleccionada.'),
            'error'
          );
        },
      });
  }

  desequiparPieza(pieza: PiezaEquipada): void {
    const robot = this.activeRobot();
    if (!robot || this.isMutating()) return;

    this.isMutating.set(true);
    this.api
      .equiparPieza(this.activeJugadorId(), robot.robot_id, {
        item_id: pieza.item_id,
        accion: 'DESEQUIPAR',
      })
      .pipe(finalize(() => this.isMutating.set(false)))
      .subscribe({
        next: (res) => {
          this.applyEquipResponse(res.robot_id, res.nueva_fuerza, res.nueva_defensa, res.piezas_equipadas, res.inventario_piezas);
          this.notify(
            `Pieza "${pieza.nombre}" devuelta al inventario de repuestos.`,
            'info'
          );
        },
        error: (err: unknown) => {
          this.notify(
            this.extractErrorMessage(err, 'No se pudo desequipar la pieza.'),
            'error'
          );
        },
      });
  }

  private applyEquipResponse(
    robotId: string,
    nuevaFuerza: number,
    nuevaDefensa: number,
    piezasEquipadas: PiezaEquipada[],
    inventarioPiezas: PiezaInventario[]
  ): void {
    this.robots.update((list) =>
      list.map((r) =>
        r.robot_id === robotId
          ? {
              ...r,
              fuerza_total: nuevaFuerza,
              defensa_total: nuevaDefensa,
              piezas_equipadas: piezasEquipadas,
            }
          : r
      )
    );
    this.jugador.update((j) => (j ? { ...j, inventario_piezas: inventarioPiezas } : j));
  }

  // =========================================================================
  // Wallet Operations (API 3)
  // =========================================================================
  applyWalletPreset(tipo: TipoOperacionFinanciera, monto: number, detalle: string): void {
    this.walletForm.patchValue({
      tipo_operacion: tipo,
      monto,
      detalle,
    });
    this.walletSubmitted.set(false);
  }

  submitWalletOperation(): void {
    this.walletSubmitted.set(true);
    this.walletForm.markAllAsTouched();
    if (this.walletForm.invalid || this.isMutating()) {
      this.focusFirstInvalidField('#wallet-form');
      return;
    }

    const { tipo_operacion, monto, detalle } = this.walletForm.getRawValue();
    this.isMutating.set(true);

    this.api
      .actualizarSaldo(this.activeJugadorId(), {
        tipo_operacion,
        monto: Number(monto),
        detalle: detalle.trim() || undefined,
      })
      .pipe(finalize(() => this.isMutating.set(false)))
      .subscribe({
        next: (res) => {
          this.walletSubmitted.set(false);
          this.loadPilotData(this.activeJugadorId(), this.activeRobotId());
          this.notify(
            `Operación ${res.tipo_operacion} por ${this.formatCurrency(res.monto)} aplicada. Nuevo saldo: ${this.formatCurrency(res.nuevo_saldo)}.`,
            'success'
          );
        },
        error: (err: unknown) => {
          this.notify(
            this.extractErrorMessage(err, 'No se pudo procesar el movimiento financiero.'),
            'error'
          );
        },
      });
  }

  // =========================================================================
  // Modal 1: Register New Pilot (API 1)
  // =========================================================================
  openNuevoPilotoDialog(): void {
    this.nuevoPilotoForm.reset({ nombre_usuario: '', avatar_url: '' });
    this.pilotFormSubmitted.set(false);
    this.openNativeDialog(this.nuevoPilotoDialog()?.nativeElement, 'nuevo-piloto');
  }

  submitNuevoPiloto(): void {
    this.pilotFormSubmitted.set(true);
    this.nuevoPilotoForm.markAllAsTouched();
    if (this.nuevoPilotoForm.invalid || this.isMutating()) {
      this.focusFirstInvalidField('#nuevo-piloto-form');
      return;
    }

    const { nombre_usuario, avatar_url } = this.nuevoPilotoForm.getRawValue();
    this.isMutating.set(true);

    this.api
      .registrarJugador({
        nombre_usuario: nombre_usuario.trim(),
        avatar_url: avatar_url.trim() || undefined,
      })
      .pipe(finalize(() => this.isMutating.set(false)))
      .subscribe({
        next: (created) => {
          const newPilot: PilotOption = {
            id: created.jugador_id,
            nombre: created.nombre_usuario,
            slug: created.slug,
          };
          const updatedCustom = [
            ...this.customPilots().filter((p) => p.id !== newPilot.id),
            newPilot,
          ];
          this.customPilots.set(updatedCustom);
          this.saveCustomPilots(updatedCustom);

          this.activeJugadorId.set(newPilot.id);
          this.activeRobotId.set(null);
          this.persistActivePilotId(newPilot.id);
          this.syncQueryParam(newPilot.id);

          this.notify(
            `Piloto "${created.nombre_usuario}" registrado con bono inicial de ${this.formatCurrency(created.saldo_inicial)} y Chasis Nudo de reserva.`,
            'success'
          );
          this.nuevoPilotoDialog()?.nativeElement.close('created');
          this.loadPilotData(newPilot.id);
        },
        error: (err: unknown) => {
          this.notify(
            this.extractErrorMessage(err, 'No se pudo registrar el nuevo piloto.'),
            'error'
          );
        },
      });
  }

  // =========================================================================
  // Modal 2: Create New Robot Prototype (API 5)
  // =========================================================================
  openNuevoRobotDialog(): void {
    this.nuevoRobotForm.reset({
      nombre_robot: '',
      tipo_chasis: 'NUDO',
      fuerza_base: 25,
      defensa_base: 20,
      precio_original: 500,
    });
    this.robotFormSubmitted.set(false);
    this.openNativeDialog(this.nuevoRobotDialog()?.nativeElement, 'nuevo-robot');
  }

  selectChasisPreset(preset: ChasisPreset): void {
    this.nuevoRobotForm.patchValue({
      tipo_chasis: preset.tipo,
      fuerza_base: preset.fuerza_base,
      defensa_base: preset.defensa_base,
      precio_original: preset.precio_original,
    });
  }

  submitNuevoRobot(): void {
    this.robotFormSubmitted.set(true);
    this.nuevoRobotForm.markAllAsTouched();
    if (this.nuevoRobotForm.invalid || this.isMutating()) {
      this.focusFirstInvalidField('#nuevo-robot-form');
      return;
    }

    const raw = this.nuevoRobotForm.getRawValue();
    this.isMutating.set(true);

    this.api
      .crearRobot(this.activeJugadorId(), {
        nombre_robot: raw.nombre_robot.trim(),
        tipo_chasis: raw.tipo_chasis,
        fuerza_base: Number(raw.fuerza_base),
        defensa_base: Number(raw.defensa_base),
        precio_original: Number(raw.precio_original),
      })
      .pipe(finalize(() => this.isMutating.set(false)))
      .subscribe({
        next: (created) => {
          this.notify(
            `Prototipo "${created.nombre_robot}" (${created.tipo_chasis}) ensamblado y activado en el garaje.`,
            'success'
          );
          this.nuevoRobotDialog()?.nativeElement.close('created');
          this.loadPilotData(this.activeJugadorId(), created.robot_id);
        },
        error: (err: unknown) => {
          this.notify(
            this.extractErrorMessage(err, 'No se pudo crear el prototipo de robot.'),
            'error'
          );
        },
      });
  }

  // =========================================================================
  // Modal 3: Discard / Sell Active Robot (API 8 — Destructive)
  // =========================================================================
  openDescartarRobotDialog(): void {
    if (!this.activeRobot()) return;
    this.openNativeDialog(
      this.descartarRobotDialog()?.nativeElement,
      'descartar-robot',
      this.descartarCancelBtn()?.nativeElement
    );
  }

  confirmDescartarRobot(): void {
    const robot = this.activeRobot();
    if (!robot || this.isMutating()) return;

    this.isMutating.set(true);
    this.api
      .descartarRobot(this.activeJugadorId(), robot.robot_id)
      .pipe(finalize(() => this.isMutating.set(false)))
      .subscribe({
        next: (res) => {
          this.notify(
            `${robot.nombre_robot} descartado. Reembolso acreditado: ${this.formatCurrency(res.reembolso_monto)}. Nuevo saldo: ${this.formatCurrency(res.nuevo_saldo)}.`,
            'warning'
          );
          this.descartarRobotDialog()?.nativeElement.close('discarded');
          this.activeRobotId.set(null);
          this.loadPilotData(this.activeJugadorId());
        },
        error: (err: unknown) => {
          this.notify(
            this.extractErrorMessage(err, 'No se pudo descartar el robot.'),
            'error'
          );
        },
      });
  }

  // =========================================================================
  // Modal 4: Simulate Critical Damage Embargo <25% (API 9 — Destructive)
  // =========================================================================
  openEmbargoDialog(): void {
    const robot = this.activeRobot();
    if (!robot) return;
    this.selectedEmbargoType.set('ROBOT');
    this.selectedEmbargoPartIds.set(robot.piezas_equipadas.map((p) => p.item_id));
    this.openNativeDialog(
      this.embargoDialog()?.nativeElement,
      'embargo',
      this.embargoCancelBtn()?.nativeElement
    );
  }

  onEmbargoTypeChange(tipo: TipoEmbargo): void {
    this.selectedEmbargoType.set(tipo);
    const robot = this.activeRobot();
    if (tipo !== 'ROBOT' && robot && this.selectedEmbargoPartIds().length === 0) {
      this.selectedEmbargoPartIds.set(robot.piezas_equipadas.map((p) => p.item_id));
    }
  }

  toggleEmbargoPart(itemId: string): void {
    this.selectedEmbargoPartIds.update((ids) =>
      ids.includes(itemId) ? ids.filter((id) => id !== itemId) : [...ids, itemId]
    );
  }

  confirmSimularEmbargo(): void {
    const robot = this.activeRobot();
    if (!robot || this.isMutating()) return;

    const tipo = this.selectedEmbargoType();
    const piezasIds = tipo === 'ROBOT' ? [] : this.selectedEmbargoPartIds();

    this.isMutating.set(true);
    this.api
      .ejecutarEmbargo(this.activeJugadorId(), {
        tipo_embargo: tipo,
        robot_id: robot.robot_id,
        piezas_afectadas_ids: piezasIds,
      })
      .pipe(finalize(() => this.isMutating.set(false)))
      .subscribe({
        next: (res) => {
          const bancarrotaText = res.bancarrota ? ' ¡Atención: piloto entró en BANCARROTA!' : '';
          this.notify(
            `Embargo (${res.tipo_embargo}) ejecutado sobre ${robot.nombre_robot}. Ítems removidos: ${res.items_removidos.length}.${bancarrotaText}`,
            'warning'
          );
          this.embargoDialog()?.nativeElement.close('embargoed');
          if (res.tipo_embargo !== 'PIEZA') {
            this.activeRobotId.set(null);
          }
          this.loadPilotData(this.activeJugadorId(), this.activeRobotId());
        },
        error: (err: unknown) => {
          this.notify(
            this.extractErrorMessage(err, 'No se pudo ejecutar la simulación de embargo.'),
            'error'
          );
        },
      });
  }

  // =========================================================================
  // Modal 5: Direct Hub Purchase (API 10)
  // =========================================================================
  openCompraHubDialog(): void {
    this.applyPurchasePreset(QUICK_PURCHASE_PRESETS[0]);
    this.purchaseFormSubmitted.set(false);
    this.openNativeDialog(this.compraHubDialog()?.nativeElement, 'compra-hub');
  }

  applyPurchasePreset(preset: QuickPurchasePreset): void {
    this.compraHubForm.patchValue({
      origen: preset.origen,
      item_id: `${preset.item_id}-${Date.now().toString().slice(-4)}`,
      nombre: preset.nombre,
      tipo: preset.tipo,
      monto: preset.monto,
      fuerza: preset.fuerza,
      defensa: preset.defensa,
      hp_actual: preset.hp_actual,
    });
  }

  submitCompraHub(): void {
    this.purchaseFormSubmitted.set(true);
    this.compraHubForm.markAllAsTouched();
    if (this.compraHubForm.invalid || this.isMutating()) {
      this.focusFirstInvalidField('#compra-hub-form');
      return;
    }

    const raw = this.compraHubForm.getRawValue();
    this.isMutating.set(true);

    this.api
      .comprarItem(this.activeJugadorId(), {
        origen: raw.origen,
        item_id: raw.item_id.trim(),
        monto: Number(raw.monto),
        item_meta: {
          nombre: raw.nombre.trim(),
          tipo: raw.tipo,
          fuerza: Number(raw.fuerza),
          defensa: Number(raw.defensa),
          hp_actual: Number(raw.hp_actual),
          precio_original: Number(raw.monto),
        },
      })
      .pipe(finalize(() => this.isMutating.set(false)))
      .subscribe({
        next: (res) => {
          this.notify(
            `Compra registrada (${res.origen}): "${res.item_agregado.nombre}" añadida al inventario. Nuevo saldo: ${this.formatCurrency(res.nuevo_saldo)}.`,
            'success'
          );
          this.compraHubDialog()?.nativeElement.close('purchased');
          this.loadPilotData(this.activeJugadorId(), this.activeRobotId());
        },
        error: (err: unknown) => {
          this.notify(
            this.extractErrorMessage(err, 'No se pudo completar la compra en el hub.'),
            'error'
          );
        },
      });
  }

  // =========================================================================
  // Native <dialog> Lifecycle + Backdrop Light-Dismiss Fallback
  // =========================================================================
  private openNativeDialog(
    dialog: HTMLDialogElement | undefined,
    modalId: ModalId,
    explicitFocusTarget?: HTMLElement | undefined
  ): void {
    if (!dialog || dialog.open) return;
    this.dismissToast();
    this.activeModal.set(modalId);
    dialog.showModal();
    if (explicitFocusTarget) {
      explicitFocusTarget.focus();
    }
  }

  closeDialog(dialog: HTMLDialogElement | undefined): void {
    if (dialog?.open) {
      dialog.close('cancel');
    }
  }

  onDialogPointerDown(event: PointerEvent, dialog: HTMLDialogElement): void {
    this.backdropPointerDownDialog = event.target === dialog ? dialog : null;
  }

  onDialogPointerUp(event: PointerEvent, dialog: HTMLDialogElement): void {
    const startedOnBackdrop = this.backdropPointerDownDialog === dialog;
    this.backdropPointerDownDialog = null;
    if (startedOnBackdrop && event.target === dialog && dialog.open) {
      dialog.close('backdrop');
    }
  }

  onDialogClosed(dialog: HTMLDialogElement): void {
    dialog.returnValue = '';
    this.backdropPointerDownDialog = null;
    this.activeModal.set(null);

    if (this.pendingToast) {
      const queued = this.pendingToast;
      this.pendingToast = null;
      this.presentToast(queued.message, queued.kind);
    }
  }

  // =========================================================================
  // Toast Notifications (popover="manual" + Polite Live Announcer)
  // =========================================================================
  notify(message: string, kind: ToastKind = 'info'): void {
    if (this.isAnyModalOpen()) {
      this.pendingToast = { message, kind };
      return;
    }
    this.presentToast(message, kind);
  }

  private presentToast(message: string, kind: ToastKind): void {
    this.toast.set({ message, kind });
    this.liveAnnouncement.set('');
    setTimeout(() => this.liveAnnouncement.set(message), 20);

    const el = this.toastPopover()?.nativeElement as
      | (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void })
      | undefined;
    if (el) {
      if (typeof el.showPopover === 'function') {
        try {
          if (!el.matches(':popover-open')) {
            el.showPopover();
          }
        } catch {
          this.toastFallbackOpen.set(true);
        }
      } else {
        this.toastFallbackOpen.set(true);
      }
    }

    if (this.toastTimeoutId !== null) {
      clearTimeout(this.toastTimeoutId);
    }
    this.toastTimeoutId = setTimeout(() => this.dismissToast(), 6500);
  }

  dismissToast(): void {
    if (this.toastTimeoutId !== null) {
      clearTimeout(this.toastTimeoutId);
      this.toastTimeoutId = null;
    }
    this.toastFallbackOpen.set(false);
    const el = this.toastPopover()?.nativeElement as
      | (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void })
      | undefined;
    if (el && typeof el.hidePopover === 'function') {
      try {
        if (el.matches(':popover-open')) {
          el.hidePopover();
        }
      } catch {
        // Ignore if popover was already closed
      }
    }
  }

  // =========================================================================
  // Formatting & Validation Helpers
  // =========================================================================
  isInvalid(control: AbstractControl | null, formSubmitted: boolean): boolean {
    if (!control) return false;
    return control.invalid && (control.touched || formSubmitted);
  }

  formatCurrency(amount: number | null | undefined): string {
    const num = Number(amount ?? 0);
    const hasCents = Math.abs(num % 1) > 0.001;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: hasCents ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(num);
  }

  private buildAttributeBreakdown(
    total: number,
    base: number,
    piezas: PiezaEquipada[],
    stat: 'fuerza' | 'defensa'
  ): string {
    const parts: string[] = [`${base} Base`];
    const contributing = (piezas ?? []).filter((p) => Number(p[stat] ?? 0) > 0);
    const firstWordCounts = new Map<string, number>();
    for (const p of contributing) {
      const w = (p.nombre || p.tipo || 'Pieza').trim().split(/\s+/)[0] || 'Pieza';
      firstWordCounts.set(w.toLowerCase(), (firstWordCounts.get(w.toLowerCase()) ?? 0) + 1);
    }

    for (const p of contributing) {
      const words = (p.nombre || p.tipo || 'Pieza').trim().split(/\s+/);
      const first = words[0] || 'Pieza';
      const label =
        (firstWordCounts.get(first.toLowerCase()) ?? 0) > 1 && words.length > 1
          ? `${first} ${words[1]}`
          : first;
      parts.push(`+ ${p[stat]} ${label}`);
    }

    return `${total} (${parts.join(' ')})`;
  }

  private focusFirstInvalidField(formSelector: string): void {
    if (typeof document === 'undefined') return;
    const target = document.querySelector<HTMLElement>(
      `${formSelector} .ng-invalid[id], ${formSelector} [aria-invalid="true"]`
    );
    target?.focus();
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const body = err.error as Record<string, unknown> | string | null;
      if (body && typeof body === 'object') {
        const baseMsg = typeof body['error'] === 'string' ? body['error'] : fallback;
        if (typeof body['saldo_actual'] === 'number' && typeof body['monto_solicitado'] === 'number') {
          return `${baseMsg} (Saldo: ${this.formatCurrency(body['saldo_actual'])}, Requerido: ${this.formatCurrency(body['monto_solicitado'])}).`;
        }
        return baseMsg;
      }
      if (typeof body === 'string' && body.trim()) {
        return body.trim();
      }
    }
    return fallback;
  }

  private resolveInitialJugadorId(): string {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('jugador_id')?.trim();
      if (fromUrl) {
        this.persistActivePilotId(fromUrl);
        return fromUrl;
      }
      try {
        const stored = window.localStorage.getItem(STORAGE_ACTIVE_PILOT_KEY)?.trim();
        if (stored) return stored;
      } catch {
        // Ignore storage errors
      }
    }
    return DEFAULT_PILOTS[0].id;
  }

  private persistActivePilotId(id: string): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_ACTIVE_PILOT_KEY, id);
    } catch {
      // Ignore storage errors
    }
  }

  private syncQueryParam(id: string): void {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('jugador_id', id);
      window.history.replaceState(null, '', url.toString());
    } catch {
      // Ignore history API errors
    }
  }

  private loadCustomPilots(): PilotOption[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(STORAGE_CUSTOM_PILOTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (p): p is PilotOption =>
          Boolean(p) &&
          typeof p.id === 'string' &&
          typeof p.nombre === 'string' &&
          typeof p.slug === 'string'
      );
    } catch {
      return [];
    }
  }

  private saveCustomPilots(pilots: PilotOption[]): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_CUSTOM_PILOTS_KEY, JSON.stringify(pilots));
    } catch {
      // Ignore storage errors
    }
  }
}
