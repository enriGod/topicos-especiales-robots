import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { EmbargoTableComponent } from './components/embargo-table/embargo-table.component';
import { SalvageArtworkComponent } from './components/salvage-artwork/salvage-artwork.component';
import { ToastStackComponent } from './components/toast-stack/toast-stack.component';
import {
  ChatarraItem,
  ChatarraItemDetalle,
  EstadisticasChatarreria,
  HistorialEmbargo,
  JugadorPerfil,
  PILOTOS_PRESET,
  previewDevaluacion,
  previewReacondicionamiento,
  RecepcionDesechoRequest,
  resolverNombrePiloto,
  STORAGE_JUGADOR_KEY,
  SubastaResumen,
  TabKey,
  TipoChatarra,
  TIPOS_CHATARRA,
} from './models/chatarreria.models';
import { ChatarreriaApiService } from './services/chatarreria-api.service';
import { ToastService } from './services/toast.service';
import {
  attachClosedByFallback,
  closeDialogWithAnimation,
  readAndResetDialogReturnValue,
} from './utils/dialog-helpers';
import { attachAccessibleFormValidation } from './utils/form-validation';

interface NavModule {
  key: string;
  label: string;
  port: number;
  active?: boolean;
}

const TABS: ReadonlyArray<{ key: TabKey; label: string }> = [
  { key: 'remates', label: 'Remates y Desguace' },
  { key: 'subastas', label: 'Subastas Embargadas' },
  { key: 'embargos', label: 'Historial de Embargos' },
  { key: 'metricas', label: 'Métricas y Recepción' },
];

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CurrencyPipe,
    DecimalPipe,
    SalvageArtworkComponent,
    EmbargoTableComponent,
    ToastStackComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly api = inject(ChatarreriaApiService);
  private readonly toast = inject(ToastService);
  private readonly hostRef = inject(ElementRef<HTMLElement>);

  readonly pilotoPresets = PILOTOS_PRESET;
  readonly tiposChatarra = TIPOS_CHATARRA;
  readonly tabs = TABS;

  // Navegación y pestañas
  readonly activeTab = signal<TabKey>('remates');

  // Contexto del piloto y billetera (Módulo 3)
  readonly activeJugadorId = signal<string>(this.resolveInitialJugadorId());
  readonly customJugadorInput = signal<string>('');
  readonly jugadorPerfil = signal<JugadorPerfil | null>(null);
  readonly walletLoading = signal<boolean>(false);
  readonly walletError = signal<string | null>(null);

  // Tab 1: Remates y Desguace
  readonly inventario = signal<ChatarraItem[]>([]);
  readonly inventarioLoading = signal<boolean>(false);
  readonly inventarioError = signal<string | null>(null);
  readonly searchQuery = signal<string>('');
  readonly tipoFiltro = signal<TipoChatarra | ''>('');
  readonly incluirTodos = signal<boolean>(false);

  // Tab 2: Subastas Embargadas
  readonly subastas = signal<SubastaResumen[]>([]);
  readonly subastasLoading = signal<boolean>(false);
  readonly subastasError = signal<string | null>(null);
  readonly incluirTodasSubastas = signal<boolean>(false);
  readonly nowTick = signal<number>(Date.now());

  // Tab 3: Historial de Embargos
  readonly embargos = signal<HistorialEmbargo[]>([]);
  readonly embargosLoading = signal<boolean>(false);
  readonly embargosError = signal<string | null>(null);

  // Tab 4: Métricas y Simular Recepción
  readonly estadisticas = signal<EstadisticasChatarreria | null>(null);
  readonly statsLoading = signal<boolean>(false);
  readonly statsError = signal<string | null>(null);

  readonly rxNombre = signal<string>('CHATARRA-01');
  readonly rxTipo = signal<TipoChatarra>('ROBOT');
  readonly rxOrigen = signal<string>('COMBATE_ARENA');
  readonly rxDuenoPreset = signal<string>(PILOTOS_PRESET[1].id);
  readonly rxPrecioOriginalInput = signal<string>('500');
  readonly rxHpFinalInput = signal<string>('14.5');
  readonly rxFuerzaInput = signal<string>('25');
  readonly rxDefensaInput = signal<string>('20');
  readonly rxCombateOrigen = signal<string>('CMB-ARENA-100');
  readonly rxSubastar = signal<boolean>(false);
  readonly rxSubmitting = signal<boolean>(false);
  readonly rxLastCreated = signal<{
    id: string;
    nombre: string;
    precio: number;
    formula: string;
    subastaId?: string;
  } | null>(null);

  readonly rxHpFinalNumber = computed(() => {
    const val = Number(this.rxHpFinalInput());
    return Number.isFinite(val) ? val : 0;
  });

  readonly rxPreview = computed(() =>
    previewDevaluacion(Number(this.rxPrecioOriginalInput()), this.rxHpFinalNumber())
  );

  // Estado de modales nativos <dialog>
  readonly rescatarDialogRef = viewChild<ElementRef<HTMLDialogElement>>('rescatarDialog');
  readonly detalleDialogRef = viewChild<ElementRef<HTMLDialogElement>>('detalleDialog');
  readonly reacondicionarDialogRef =
    viewChild<ElementRef<HTMLDialogElement>>('reacondicionarDialog');
  readonly desguazarDialogRef = viewChild<ElementRef<HTMLDialogElement>>('desguazarDialog');
  readonly pujarDialogRef = viewChild<ElementRef<HTMLDialogElement>>('pujarDialog');

  readonly selectedItem = signal<ChatarraItem | null>(null);
  readonly selectedDetalle = signal<ChatarraItemDetalle | null>(null);
  readonly detalleLoading = signal<boolean>(false);
  readonly selectedSubasta = signal<SubastaResumen | null>(null);

  readonly reacondicionarPct = signal<number>(25);
  readonly pujaMontoInput = signal<string>('100');
  readonly actionBusy = signal<boolean>(false);
  readonly modalError = signal<string | null>(null);

  readonly maxReparable = computed(() => {
    const item = this.selectedItem();
    if (!item) return 100;
    return Math.max(1, Math.ceil(100 - item.hp_restante));
  });

  readonly reacondicionarPreview = computed(() => {
    const item = this.selectedItem();
    if (!item) return null;
    return previewReacondicionamiento(item, this.reacondicionarPct());
  });

  readonly reacondicionarSliderPercent = computed(() => {
    const max = this.maxReparable();
    if (max <= 1) return 100;
    return Math.round(((this.reacondicionarPct() - 1) / (max - 1)) * 100);
  });

  readonly activePilotoLabel = computed(() => {
    const perfil = this.jugadorPerfil();
    if (perfil?.nombre) return perfil.nombre;
    return resolverNombrePiloto(this.activeJugadorId());
  });

  readonly crossModules: readonly NavModule[] = [
    { key: 'tienda', label: 'Tienda', port: 4201 },
    { key: 'chatarreria', label: 'Chatarrería', port: 4202, active: true },
    { key: 'garaje', label: 'Garaje', port: 4203 },
    { key: 'arena', label: 'Arena', port: 4204 },
  ];

  readonly saldoInsuficienteRescate = computed(() => {
    const perfil = this.jugadorPerfil();
    const item = this.selectedItem();
    if (!perfil || !item) return false;
    return perfil.saldo < item.precio;
  });

  readonly minPujaRequerida = computed(() => {
    const subasta = this.selectedSubasta();
    if (!subasta) return 1;
    return Number((subasta.puja_actual + 1).toFixed(2));
  });

  private readonly cleanups: Array<() => void> = [];
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private clockTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.persistJugadorId(this.activeJugadorId());
    this.loadJugadorPerfil();
    this.loadAllData();
    this.clockTimer = setInterval(() => {
      this.nowTick.set(Date.now());
    }, 1000);
  }

  ngAfterViewInit(): void {
    const dialogRefs = [
      this.rescatarDialogRef(),
      this.detalleDialogRef(),
      this.reacondicionarDialogRef(),
      this.desguazarDialogRef(),
      this.pujarDialogRef(),
    ];
    for (const ref of dialogRefs) {
      if (ref?.nativeElement) {
        this.cleanups.push(attachClosedByFallback(ref.nativeElement));
      }
    }
    this.cleanups.push(attachAccessibleFormValidation(this.hostRef.nativeElement));
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    if (this.clockTimer) clearInterval(this.clockTimer);
    for (const cleanup of this.cleanups) {
      cleanup();
    }
  }

  buildModuleUrl(port: number): string {
    const protocol = typeof window !== 'undefined' ? window.location.protocol : 'http:';
    const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    const jugadorId = encodeURIComponent(this.activeJugadorId());
    return `${protocol}//${hostname}:${port}?jugador_id=${jugadorId}`;
  }

  // =========================================================================
  // Gestión de Piloto y Billetera
  // =========================================================================
  selectPresetPiloto(id: string): void {
    if (!id || id === this.activeJugadorId()) return;
    this.activeJugadorId.set(id);
    this.customJugadorInput.set('');
    this.persistJugadorId(id);
    this.loadJugadorPerfil();
    this.toast.notify('info', 'Piloto activo actualizado', `Operando como ${resolverNombrePiloto(id)}`);
  }

  applyCustomPiloto(event: Event): void {
    event.preventDefault();
    const raw = this.customJugadorInput().trim();
    if (!raw) return;
    this.activeJugadorId.set(raw);
    this.persistJugadorId(raw);
    this.loadJugadorPerfil();
    this.toast.notify('info', 'ID de piloto cargado', `Consultando billetera para ${raw}`);
  }

  loadJugadorPerfil(): void {
    const id = this.activeJugadorId();
    this.walletLoading.set(true);
    this.walletError.set(null);

    this.api.getJugador(id).subscribe({
      next: (perfil) => {
        this.jugadorPerfil.set(perfil);
        this.walletLoading.set(false);
      },
      error: (err: unknown) => {
        this.jugadorPerfil.set(null);
        this.walletLoading.set(false);
        this.walletError.set(this.extractErrorMessage(err, 'Garaje no disponible'));
      },
    });
  }

  // =========================================================================
  // Pestañas con navegación por teclado (ARIA tablist)
  // =========================================================================
  selectTab(tab: TabKey): void {
    this.activeTab.set(tab);
    if (tab === 'remates') this.loadInventario();
    if (tab === 'subastas') this.loadSubastas();
    if (tab === 'embargos') this.loadEmbargos();
    if (tab === 'metricas') this.loadEstadisticas();
  }

  onTabKeydown(event: KeyboardEvent, currentIndex: number): void {
    const count = this.tabs.length;
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % count;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + count) % count;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = count - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = this.tabs[nextIndex];
    this.selectTab(nextTab.key);
    if (typeof document !== 'undefined') {
      document.getElementById(`tab-${nextTab.key}`)?.focus();
    }
  }

  tabBadgeCount(key: TabKey): number | null {
    const stats = this.estadisticas();
    switch (key) {
      case 'remates':
        return stats ? stats.disponibles_actuales : this.inventario().length;
      case 'subastas':
        return stats ? stats.subastas_activas : this.subastas().length;
      case 'embargos':
        return stats ? stats.embargos_recibidos : this.embargos().length;
      case 'metricas':
        return null;
    }
  }

  // =========================================================================
  // Carga de datos (APIs 1, 6, 8, 10)
  // =========================================================================
  loadAllData(): void {
    this.loadInventario();
    this.loadSubastas();
    this.loadEmbargos();
    this.loadEstadisticas();
  }

  loadInventario(): void {
    this.inventarioLoading.set(true);
    this.inventarioError.set(null);

    this.api
      .getInventario({
        tipo: this.tipoFiltro(),
        q: this.searchQuery(),
        incluir_todos: this.incluirTodos(),
      })
      .subscribe({
        next: (items) => {
          this.inventario.set(items);
          this.inventarioLoading.set(false);
        },
        error: (err: unknown) => {
          this.inventarioLoading.set(false);
          this.inventarioError.set(
            this.extractErrorMessage(err, 'No se pudo cargar el inventario de La Chatarrería')
          );
        },
      });
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.loadInventario(), 220);
  }

  onSearchSubmit(event: Event): void {
    event.preventDefault();
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.loadInventario();
  }

  onTipoChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as TipoChatarra | '';
    this.tipoFiltro.set(value);
    this.loadInventario();
  }

  onToggleIncluirTodos(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.incluirTodos.set(checked);
    this.loadInventario();
  }

  clearFilters(): void {
    this.searchQuery.set('');
    this.tipoFiltro.set('');
    this.incluirTodos.set(false);
    this.loadInventario();
  }

  loadSubastas(): void {
    this.subastasLoading.set(true);
    this.subastasError.set(null);

    this.api.getSubastas(this.incluirTodasSubastas()).subscribe({
      next: (list) => {
        this.subastas.set(list);
        this.subastasLoading.set(false);
      },
      error: (err: unknown) => {
        this.subastasLoading.set(false);
        this.subastasError.set(
          this.extractErrorMessage(err, 'No se pudieron cargar las subastas embargadas')
        );
      },
    });
  }

  onToggleTodasSubastas(event: Event): void {
    this.incluirTodasSubastas.set((event.target as HTMLInputElement).checked);
    this.loadSubastas();
  }

  loadEmbargos(): void {
    this.embargosLoading.set(true);
    this.embargosError.set(null);

    this.api.getHistorialEmbargos().subscribe({
      next: (rows) => {
        this.embargos.set(rows);
        this.embargosLoading.set(false);
      },
      error: (err: unknown) => {
        this.embargosLoading.set(false);
        this.embargosError.set(
          this.extractErrorMessage(err, 'No se pudo consultar el historial de embargos')
        );
      },
    });
  }

  loadEstadisticas(): void {
    this.statsLoading.set(true);
    this.statsError.set(null);

    this.api.getEstadisticas().subscribe({
      next: (stats) => {
        this.estadisticas.set(stats);
        this.statsLoading.set(false);
      },
      error: (err: unknown) => {
        this.statsLoading.set(false);
        this.statsError.set(
          this.extractErrorMessage(err, 'No se pudieron cargar las métricas globales')
        );
      },
    });
  }

  // =========================================================================
  // Modales Nativos (<dialog>.showModal()) y Operaciones (APIs 2, 4, 5, 7, 9)
  // =========================================================================
  openRescatarModal(item: ChatarraItem): void {
    this.selectedItem.set(item);
    this.modalError.set(null);
    this.actionBusy.set(false);
    this.openNativeDialog(this.rescatarDialogRef()?.nativeElement);
  }

  confirmarRescate(): void {
    const item = this.selectedItem();
    const dialog = this.rescatarDialogRef()?.nativeElement;
    if (!item || !dialog || this.actionBusy()) return;

    this.actionBusy.set(true);
    this.modalError.set(null);

    this.api
      .comprarItem({
        jugador_id: this.activeJugadorId(),
        chatarra_id: item._id,
      })
      .subscribe({
        next: (res) => {
          this.actionBusy.set(false);
          if (typeof res.nuevo_saldo === 'number') {
            this.jugadorPerfil.update((perfil) =>
              perfil ? { ...perfil, saldo: res.nuevo_saldo as number } : perfil
            );
          }
          this.toast.notify(
            'success',
            `¡${item.nombre} rescatado!`,
            `Pagado $${res.monto_pagado.toFixed(2)}. Pieza transferida a tu Garaje.`
          );
          void closeDialogWithAnimation(dialog, 'confirmed');
          this.loadInventario();
          this.loadEstadisticas();
          this.loadJugadorPerfil();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.modalError.set(
            this.extractErrorMessage(err, 'No se pudo completar el rescate de la pieza')
          );
        },
      });
  }

  openDetalleModal(item: ChatarraItem): void {
    this.selectedItem.set(item);
    this.selectedDetalle.set(null);
    this.modalError.set(null);
    this.detalleLoading.set(true);
    this.openNativeDialog(this.detalleDialogRef()?.nativeElement);

    this.api.getInventarioDetalle(item._id).subscribe({
      next: (detalle) => {
        this.selectedDetalle.set(detalle);
        this.detalleLoading.set(false);
      },
      error: (err: unknown) => {
        this.detalleLoading.set(false);
        this.modalError.set(
          this.extractErrorMessage(err, 'No se pudo cargar el historial técnico')
        );
      },
    });
  }

  openReacondicionarModal(item: ChatarraItem): void {
    this.selectedItem.set(item);
    const max = Math.max(1, Math.ceil(100 - item.hp_restante));
    this.reacondicionarPct.set(Math.min(25, max));
    this.modalError.set(null);
    this.actionBusy.set(false);
    this.openNativeDialog(this.reacondicionarDialogRef()?.nativeElement);
  }

  onReacondicionarSlider(event: Event): void {
    const val = Number((event.target as HTMLInputElement).value);
    if (Number.isFinite(val)) {
      this.reacondicionarPct.set(val);
    }
  }

  confirmarReacondicionamiento(event: Event): void {
    event.preventDefault();
    const item = this.selectedItem();
    const dialog = this.reacondicionarDialogRef()?.nativeElement;
    if (!item || !dialog || this.actionBusy()) return;

    this.actionBusy.set(true);
    this.modalError.set(null);

    this.api
      .reacondicionarItem({
        chatarra_id: item._id,
        porcentaje_a_reparar: this.reacondicionarPct(),
      })
      .subscribe({
        next: (res) => {
          this.actionBusy.set(false);
          this.toast.notify(
            'success',
            `${item.nombre} reacondicionado`,
            `Nueva salud: ${res.nueva_vida.toFixed(1)}% HP · Tarifa: $${res.costo.toFixed(
              2
            )} · Nuevo precio: $${res.nuevo_precio.toFixed(2)}`
          );
          void closeDialogWithAnimation(dialog, 'confirmed');
          this.loadInventario();
          this.loadEstadisticas();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.modalError.set(
            this.extractErrorMessage(err, 'No se pudo reacondicionar el ítem')
          );
        },
      });
  }

  openDesguazarModal(item: ChatarraItem): void {
    this.selectedItem.set(item);
    this.modalError.set(null);
    this.actionBusy.set(false);
    this.openNativeDialog(this.desguazarDialogRef()?.nativeElement);
  }

  confirmarDesguace(): void {
    const item = this.selectedItem();
    const dialog = this.desguazarDialogRef()?.nativeElement;
    if (!item || !dialog || this.actionBusy()) return;

    this.actionBusy.set(true);
    this.modalError.set(null);

    this.api.desguazarItem(item._id).subscribe({
      next: (res) => {
        this.actionBusy.set(false);
        const nombres = res.piezas_obtenidas.map((p) => p.nombre).join(', ');
        this.toast.notify(
          'warning',
          `Unidad desguazada en ${res.piezas_obtenidas.length} piezas`,
          `Agregadas al inventario: ${nombres}`
        );
        void closeDialogWithAnimation(dialog, 'confirmed');
        this.loadInventario();
        this.loadSubastas();
        this.loadEstadisticas();
      },
      error: (err: unknown) => {
        this.actionBusy.set(false);
        this.modalError.set(
          this.extractErrorMessage(err, 'No se pudo desguazar la unidad seleccionada')
        );
      },
    });
  }

  openPujarModal(subasta: SubastaResumen): void {
    this.selectedSubasta.set(subasta);
    this.pujaMontoInput.set(String(Number((subasta.puja_actual + 10).toFixed(2))));
    this.modalError.set(null);
    this.actionBusy.set(false);
    this.openNativeDialog(this.pujarDialogRef()?.nativeElement);
  }

  bumpPuja(delta: number): void {
    const subasta = this.selectedSubasta();
    if (!subasta) return;
    const current = Number(this.pujaMontoInput());
    const base = Math.max(Number.isFinite(current) ? current : 0, subasta.puja_actual);
    this.pujaMontoInput.set(String(Number((base + delta).toFixed(2))));
  }

  confirmarPuja(event: Event): void {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const subasta = this.selectedSubasta();
    const dialog = this.pujarDialogRef()?.nativeElement;
    const montoPuja = Number(this.pujaMontoInput());
    if (!subasta || !dialog || this.actionBusy() || !Number.isFinite(montoPuja)) return;

    this.actionBusy.set(true);
    this.modalError.set(null);

    this.api
      .pujarSubasta({
        subasta_id: subasta.subasta_id,
        jugador_id: this.activeJugadorId(),
        monto_puja: montoPuja,
      })
      .subscribe({
        next: (res) => {
          this.actionBusy.set(false);
          this.toast.notify(
            'success',
            `Puja líder registrada en ${subasta.nombre_robot}`,
            `Nueva oferta más alta: $${res.puja_actual.toFixed(2)} por ${resolverNombrePiloto(
              res.postor_actual_id
            )}`
          );
          void closeDialogWithAnimation(dialog, 'confirmed');
          this.loadSubastas();
          this.loadEstadisticas();
        },
        error: (err: unknown) => {
          this.actionBusy.set(false);
          this.modalError.set(
            this.extractErrorMessage(err, 'No se pudo registrar la puja en la subasta')
          );
        },
      });
  }

  closeModal(dialog: HTMLDialogElement | undefined): void {
    if (!dialog) return;
    void closeDialogWithAnimation(dialog, 'cancel');
  }

  onDialogClosed(event: Event): void {
    const dialog = event.target as HTMLDialogElement;
    readAndResetDialogReturnValue(dialog);
    this.modalError.set(null);
    this.actionBusy.set(false);
    this.toast.onModalClosed();
  }

  // =========================================================================
  // Tab 4: Simulador de Webhook POST /api/v1/chatarreria/recepcion-desecho
  // =========================================================================
  onRxTipoChange(event: Event): void {
    const tipo = (event.target as HTMLSelectElement).value as TipoChatarra;
    this.rxTipo.set(tipo);
    if (tipo !== 'ROBOT') {
      this.rxSubastar.set(false);
    }
  }

  submitRecepcionDesecho(event: Event): void {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    if (this.rxSubmitting()) return;
    this.rxSubmitting.set(true);

    const duenoChoice = this.rxDuenoPreset();
    const isBancarrota = duenoChoice === '__BANCARROTA__';

    const payload: RecepcionDesechoRequest = {
      nombre_robot: this.rxNombre().trim(),
      tipo: this.rxTipo(),
      origen: this.rxOrigen(),
      precio_original: Number(this.rxPrecioOriginalInput()),
      hp_final: Number(this.rxHpFinalInput()),
      fuerza: Number(this.rxFuerzaInput()),
      defensa: Number(this.rxDefensaInput()),
      combate_origen: this.rxCombateOrigen().trim() || undefined,
      subastar: this.rxTipo() === 'ROBOT' && this.rxSubastar(),
      ...(isBancarrota
        ? { dueno_anterior: 'EMBARGADO BANCARROTA' }
        : { dueno_anterior_id: duenoChoice }),
    };

    this.api.registrarRecepcionDesecho(payload).subscribe({
      next: (res) => {
        this.rxSubmitting.set(false);
        this.rxLastCreated.set({
          id: res.chatarra_id,
          nombre: res.item.nombre,
          precio: res.precio_chatarra,
          formula: res.devaluacion_formula,
          subastaId: res.subasta?.subasta_id,
        });
        this.toast.notify(
          'success',
          `Desecho recibido: ${res.item.nombre}`,
          res.subasta
            ? `Ingresado a subasta activa desde $${res.precio_chatarra.toFixed(2)}`
            : `Publicado en remates por $${res.precio_chatarra.toFixed(2)}`
        );
        this.loadAllData();
      },
      error: (err: unknown) => {
        this.rxSubmitting.set(false);
        this.toast.notify(
          'error',
          'Error al registrar recepción de desecho',
          this.extractErrorMessage(err, 'Verifica los campos ingresados')
        );
      },
    });
  }

  // =========================================================================
  // Utilidades de vista
  // =========================================================================
  discountPercent(item: ChatarraItem): number {
    if (!item.precio_original || item.precio_original <= 0) return 50;
    const pct = Math.round((1 - item.precio / item.precio_original) * 100);
    return Math.max(0, Math.min(99, pct));
  }

  isBankruptOrigin(item: ChatarraItem): boolean {
    return (
      item.orig.toUpperCase().includes('BANCARROTA') ||
      item.dueno_anterior.toUpperCase().includes('BANCARROTA')
    );
  }

  resolverPiloto(id: string | null | undefined): string {
    return resolverNombrePiloto(id);
  }

  formatCountdown(cierraEnIso: string, nowMs: number): string {
    const target = Date.parse(cierraEnIso);
    if (!Number.isFinite(target)) return 'Sin límite';
    const diff = target - nowMs;
    if (diff <= 0) return 'Tiempo agotado';
    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return days > 0
      ? `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`
      : `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  }

  readTextInput(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }

  readCheckboxInput(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  private openNativeDialog(dialog: HTMLDialogElement | undefined): void {
    if (!dialog || dialog.open) return;
    dialog.returnValue = '';
    this.toast.onModalOpened();
    dialog.showModal();
  }

  private resolveInitialJugadorId(): string {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('jugador_id')?.trim();
      if (fromUrl) return fromUrl;

      try {
        const fromStorage = window.localStorage.getItem(STORAGE_JUGADOR_KEY)?.trim();
        if (fromStorage) return fromStorage;
      } catch {
        // Ignore storage errors in restricted contexts.
      }
    }
    return PILOTOS_PRESET[0].id;
  }

  private persistJugadorId(id: string): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_JUGADOR_KEY, id);
    } catch {
      // Ignore storage quota errors.
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('jugador_id', id);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history API restrictions.
    }
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const body = err.error as Record<string, unknown> | null;
      if (body && typeof body['error'] === 'string' && body['error'].trim()) {
        return body['error'];
      }
      if (body && typeof body['mensaje'] === 'string' && body['mensaje'].trim()) {
        return body['mensaje'];
      }
      if (err.status === 0) {
        return 'Sin conexión con el servidor API. Verifica que los microservicios estén activos.';
      }
    }
    if (err instanceof Error && err.message) {
      return err.message;
    }
    return fallback;
  }
}
