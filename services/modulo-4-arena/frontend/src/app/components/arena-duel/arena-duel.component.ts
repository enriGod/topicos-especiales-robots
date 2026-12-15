import {
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ArenaApiService } from '../../services/arena-api.service';
import { PilotContextService } from '../../services/pilot-context.service';
import { ToastService } from '../../services/toast.service';
import { RobotAvatarComponent } from '../robot-avatar/robot-avatar.component';
import {
  CombateDetalle,
  CombateResumen,
  EjecutarAsaltoResponse,
  EventoCombate,
  FinalizarCombateResponse,
  ROBOTS_FALLBACK_PRESETS,
  RobotEnCombate,
  RobotGaraje,
  SHOWCASE_COMBATE_ID,
} from '../../models/arena.models';

interface ProjectedEmbargo {
  jugadorNombre: string;
  jugadorId: string;
  robotNombre: string;
  robotId: string;
  hpActual: number;
  precioOriginal: number;
  precioChatarraEstimado: number;
}

@Component({
  selector: 'app-arena-duel',
  standalone: true,
  imports: [DecimalPipe, FormsModule, RobotAvatarComponent],
  templateUrl: './arena-duel.component.html',
  styleUrl: './arena-duel.component.css',
})
export class ArenaDuelComponent implements OnInit {
  private readonly api = inject(ArenaApiService);
  private readonly pilotContext = inject(PilotContextService);
  private readonly toastService = inject(ToastService);

  readonly requestNewCombat = output<void>();
  readonly combatFinalized = output<FinalizarCombateResponse>();

  private readonly finalizeDialogRef =
    viewChild<ElementRef<HTMLDialogElement>>('finalizeDialog');
  private readonly logContainerRef =
    viewChild<ElementRef<HTMLElement>>('logContainer');

  readonly combates = signal<CombateResumen[]>([]);
  readonly selectedCombateId = signal<string>('');
  readonly combateActivo = signal<CombateDetalle | null>(null);
  readonly logEventos = signal<EventoCombate[]>([]);

  readonly loadingList = signal<boolean>(false);
  readonly loadingDetail = signal<boolean>(false);
  readonly loadingLogs = signal<boolean>(false);
  readonly executingRound = signal<boolean>(false);
  readonly finalizing = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly ultimoAsalto = signal<EjecutarAsaltoResponse | null>(null);
  readonly ultimoResultadoFinal = signal<FinalizarCombateResponse | null>(null);
  readonly latestTurnAnnouncement = signal<string>('');

  // Subtle single-shot hit animation state (respects prefers-reduced-motion via CSS)
  readonly hitAnimState = signal<'idle' | 'strike'>('idle');
  private hitAnimTimer: ReturnType<typeof setTimeout> | null = null;

  // Lineup selection state (ESPERANDO_ALINEACION)
  readonly garajeJ1 = signal<RobotGaraje[]>([]);
  readonly garajeJ2 = signal<RobotGaraje[]>([]);
  readonly loadingGarajeJ1 = signal<boolean>(false);
  readonly loadingGarajeJ2 = signal<boolean>(false);
  readonly selectedRobotJ1 = signal<string>('');
  readonly selectedRobotJ2 = signal<string>('');
  readonly confirmingJ1 = signal<boolean>(false);
  readonly confirmingJ2 = signal<boolean>(false);

  // Finalize modal state
  private finalizePointerDownBackdrop = false;
  private finalizeModalTracked = false;
  readonly finalizeModalError = signal<string | null>(null);

  readonly formatoEtiqueta = computed<string>(() => {
    const fmt = (this.combateActivo()?.formato || 'BEST_OF_3').toUpperCase();
    if (fmt === 'BEST_OF_5') return 'BEST OF 5';
    if (fmt === 'SINGLE_ROUND') return 'MUERTE SÚBITA (1 ASALTO)';
    return 'BEST OF 3';
  });

  readonly targetWins = computed<number>(() => {
    const fmt = (this.combateActivo()?.formato || 'BEST_OF_3').toUpperCase();
    if (fmt === 'BEST_OF_5') return 3;
    if (fmt === 'SINGLE_ROUND') return 1;
    return 2;
  });

  readonly roundSlots = computed<number[]>(() => {
    const count = this.targetWins();
    return Array.from({ length: count }, (_, idx) => idx + 1);
  });

  readonly readyToFinalize = computed<boolean>(() => {
    const c = this.combateActivo();
    if (!c || c.estado !== 'EN_CURSO') return false;
    if (this.ultimoAsalto()?.combate_listo_para_finalizar) return true;
    const hp1 = c.robot_j1?.hp_actual ?? 100;
    const hp2 = c.robot_j2?.hp_actual ?? 100;
    const needed = this.targetWins();
    return (
      hp1 <= 0 ||
      hp2 <= 0 ||
      c.rondas_ganadas_j1 >= needed ||
      c.rondas_ganadas_j2 >= needed
    );
  });

  readonly projectedWinner = computed<{
    ganadorNombre: string;
    ganadorId: string;
    perdedorNombre: string;
    perdedorId: string;
  } | null>(() => {
    const c = this.combateActivo();
    if (!c || !c.robot_j1 || !c.robot_j2) return null;

    let ganadorEsJ1 = true;
    if (c.rondas_ganadas_j1 > c.rondas_ganadas_j2) {
      ganadorEsJ1 = true;
    } else if (c.rondas_ganadas_j2 > c.rondas_ganadas_j1) {
      ganadorEsJ1 = false;
    } else {
      ganadorEsJ1 = (c.robot_j1.hp_actual ?? 0) >= (c.robot_j2.hp_actual ?? 0);
    }

    return ganadorEsJ1
      ? {
          ganadorNombre: c.jugador_1_nombre,
          ganadorId: c.jugador_1_id,
          perdedorNombre: c.jugador_2_nombre,
          perdedorId: c.jugador_2_id,
        }
      : {
          ganadorNombre: c.jugador_2_nombre,
          ganadorId: c.jugador_2_id,
          perdedorNombre: c.jugador_1_nombre,
          perdedorId: c.jugador_1_id,
        };
  });

  readonly projectedEmbargos = computed<ProjectedEmbargo[]>(() => {
    const c = this.combateActivo();
    if (!c) return [];

    const items: ProjectedEmbargo[] = [];
    const pairs: Array<{
      jugadorId: string;
      jugadorNombre: string;
      robot: RobotEnCombate | null;
    }> = [
      {
        jugadorId: c.jugador_1_id,
        jugadorNombre: c.jugador_1_nombre,
        robot: c.robot_j1,
      },
      {
        jugadorId: c.jugador_2_id,
        jugadorNombre: c.jugador_2_nombre,
        robot: c.robot_j2,
      },
    ];

    for (const pair of pairs) {
      if (pair.robot && pair.robot.hp_actual < 25) {
        const precioOrig = Number(pair.robot.precio_original ?? 500);
        const precioChatarra = Number(
          (precioOrig * 0.5 * (pair.robot.hp_actual / 100)).toFixed(2)
        );
        items.push({
          jugadorNombre: pair.jugadorNombre,
          jugadorId: pair.jugadorId,
          robotNombre: pair.robot.nombre_robot,
          robotId: pair.robot.robot_id,
          hpActual: pair.robot.hp_actual,
          precioOriginal: precioOrig,
          precioChatarraEstimado: precioChatarra,
        });
      }
    }

    return items;
  });

  ngOnInit(): void {
    this.cargarCombates();
  }

  cargarCombates(preferCombateId?: string): void {
    this.loadingList.set(true);
    this.errorMessage.set(null);

    this.api.listarCombates(true).subscribe({
      next: (lista) => {
        this.combates.set(lista);
        this.loadingList.set(false);

        if (lista.length === 0) {
          this.selectedCombateId.set('');
          this.combateActivo.set(null);
          this.logEventos.set([]);
          return;
        }

        const targetId =
          preferCombateId ||
          (this.selectedCombateId() &&
          lista.some((c) => c.combate_id === this.selectedCombateId())
            ? this.selectedCombateId()
            : null) ||
          lista.find((c) => c.combate_id === SHOWCASE_COMBATE_ID && c.estado !== 'FINALIZADO')
            ?.combate_id ||
          lista.find((c) => c.estado === 'EN_CURSO')?.combate_id ||
          lista.find((c) => c.estado === 'ESPERANDO_ALINEACION')?.combate_id ||
          lista[0].combate_id;

        this.seleccionarCombate(targetId);
      },
      error: (err: Error) => {
        this.loadingList.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  seleccionarCombate(combateId: string): void {
    if (!combateId) return;
    this.selectedCombateId.set(combateId);
    this.ultimoAsalto.set(null);
    this.ultimoResultadoFinal.set(null);
    this.cargarDetalleCombate(combateId);
  }

  cargarDetalleCombate(combateId: string): void {
    this.loadingDetail.set(true);
    this.errorMessage.set(null);

    this.api.obtenerCombate(combateId).subscribe({
      next: (detalle) => {
        this.combateActivo.set(detalle);
        this.loadingDetail.set(false);
        this.sincronizarLogEventos(combateId);

        if (detalle.estado === 'ESPERANDO_ALINEACION') {
          this.cargarGarajesParaAlineacion(detalle);
        }
      },
      error: (err: Error) => {
        this.loadingDetail.set(false);
        this.errorMessage.set(err.message);
      },
    });
  }

  sincronizarLogEventos(combateId?: string): void {
    const id = combateId || this.selectedCombateId();
    if (!id) return;

    this.loadingLogs.set(true);
    this.api.obtenerLogEventos(id).subscribe({
      next: (eventos) => {
        this.logEventos.set(eventos);
        this.loadingLogs.set(false);
        this.scrollLogToBottom();
      },
      error: () => {
        // Fallback to embedded log_eventos from combat detail if separate log fetch fails
        const embedded = this.combateActivo()?.log_eventos || [];
        this.logEventos.set(embedded);
        this.loadingLogs.set(false);
      },
    });
  }

  cargarGarajesParaAlineacion(combate: CombateDetalle): void {
    this.loadingGarajeJ1.set(true);
    this.api.obtenerRobotsGaraje(combate.jugador_1_id).subscribe({
      next: (robots) => {
        const list = robots.length > 0 ? robots : [...ROBOTS_FALLBACK_PRESETS];
        this.garajeJ1.set(list);
        this.selectedRobotJ1.set(combate.robot_j1?.robot_id || list[0].robot_id);
        this.loadingGarajeJ1.set(false);
      },
      error: () => {
        this.garajeJ1.set([...ROBOTS_FALLBACK_PRESETS]);
        this.selectedRobotJ1.set(
          combate.robot_j1?.robot_id || ROBOTS_FALLBACK_PRESETS[0].robot_id
        );
        this.loadingGarajeJ1.set(false);
      },
    });

    this.loadingGarajeJ2.set(true);
    this.api.obtenerRobotsGaraje(combate.jugador_2_id).subscribe({
      next: (robots) => {
        const list = robots.length > 0 ? robots : [...ROBOTS_FALLBACK_PRESETS];
        this.garajeJ2.set(list);
        const preferred =
          combate.robot_j2?.robot_id ||
          list.find((r) => r.robot_id === '650000000000000000000102')?.robot_id ||
          list[0].robot_id;
        this.selectedRobotJ2.set(preferred);
        this.loadingGarajeJ2.set(false);
      },
      error: () => {
        this.garajeJ2.set([...ROBOTS_FALLBACK_PRESETS]);
        this.selectedRobotJ2.set(
          combate.robot_j2?.robot_id || ROBOTS_FALLBACK_PRESETS[1].robot_id
        );
        this.loadingGarajeJ2.set(false);
      },
    });
  }

  confirmarAlineacion(lado: 'J1' | 'J2'): void {
    const c = this.combateActivo();
    if (!c) return;

    const jugadorId = lado === 'J1' ? c.jugador_1_id : c.jugador_2_id;
    const robotId = lado === 'J1' ? this.selectedRobotJ1() : this.selectedRobotJ2();
    const garaje = lado === 'J1' ? this.garajeJ1() : this.garajeJ2();
    const robotObj = garaje.find((r) => r.robot_id === robotId);

    if (!robotId) {
      this.toastService.notify('Selecciona un robot antes de confirmar la alineación.', 'warning');
      return;
    }

    if (lado === 'J1') this.confirmingJ1.set(true);
    else this.confirmingJ2.set(true);

    this.api
      .seleccionarAlineacion(c.combate_id, {
        jugador_id: jugadorId,
        robots_seleccionados_ids: [robotId],
        ...(robotObj
          ? {
              robots_snapshot: [
                {
                  robot_id: robotObj.robot_id,
                  nombre_robot: robotObj.nombre_robot,
                  tipo_chasis: robotObj.tipo_chasis,
                  fuerza_total: robotObj.fuerza_total,
                  defensa_total: robotObj.defensa_total,
                  hp_actual: robotObj.hp_actual,
                  hp_inicial: robotObj.hp_actual,
                  precio_original: robotObj.precio_original,
                  imagen_url: robotObj.imagen_url,
                  piezas_equipadas: robotObj.piezas_equipadas,
                },
              ],
            }
          : {}),
      })
      .subscribe({
        next: (res) => {
          if (lado === 'J1') this.confirmingJ1.set(false);
          else this.confirmingJ2.set(false);

          const nombrePiloto = lado === 'J1' ? c.jugador_1_nombre : c.jugador_2_nombre;
          this.toastService.notify(
            `Alineación confirmada para ${nombrePiloto}: ${res.robot_asignado.nombre_robot}.`,
            'success'
          );

          if (res.estado_combate === 'EN_CURSO') {
            this.latestTurnAnnouncement.set(
              `Alineaciones listas. Combate ${c.jugador_1_nombre} vs ${c.jugador_2_nombre} iniciado en Ronda 1.`
            );
          }

          this.cargarCombates(c.combate_id);
        },
        error: (err: Error) => {
          if (lado === 'J1') this.confirmingJ1.set(false);
          else this.confirmingJ2.set(false);
          this.toastService.notify(err.message, 'error');
        },
      });
  }

  ejecutarAsalto(usarEjemploPdf: boolean): void {
    const c = this.combateActivo();
    if (!c || c.estado !== 'EN_CURSO' || this.executingRound()) return;

    this.executingRound.set(true);
    this.errorMessage.set(null);

    const payload = usarEjemploPdf
      ? {
          numero_asalto: c.ronda_actual,
          rng_override: {
            t1_golpe: 0.85,
            t1_defensa: 0.4,
            t2_golpe: 0.1,
            t2_defensa: 0.9,
          },
        }
      : {
          numero_asalto: c.ronda_actual,
        };

    this.api.ejecutarAsalto(c.combate_id, payload).subscribe({
      next: (res) => {
        this.executingRound.set(false);
        this.ultimoAsalto.set(res);
        this.triggerHitAnimation();

        const j1Name = c.robot_j1?.nombre_robot || c.jugador_1_nombre;
        const j2Name = c.robot_j2?.nombre_robot || c.jugador_2_nombre;
        const ganadorTexto =
          res.ganador_asalto === 'J1'
            ? `gana ${j1Name}`
            : res.ganador_asalto === 'J2'
              ? `gana ${j2Name}`
              : 'empate';

        const embargoTexto =
          res.trigger_embargo_j1 || res.trigger_embargo_j2
            ? ' Alerta crítica: HP cayó debajo del 25%, embargo activado.'
            : '';

        const summary = `Asalto ${res.numero_asalto} completado (${ganadorTexto}). ${j1Name}: ${res.hp_j1}% HP; ${j2Name}: ${res.hp_j2}% HP.${embargoTexto}`;
        this.latestTurnAnnouncement.set(summary);

        this.toastService.notify(
          usarEjemploPdf
            ? `Asalto ${res.numero_asalto} simulado con RNG del PDF (0.85/0.40): ${j1Name} ${res.dmg_j1} dmg, ${j2Name} ${res.dmg_j2} dmg.`
            : `Asalto ${res.numero_asalto} ejecutado: ${j1Name} ${res.hp_j1}% HP vs ${j2Name} ${res.hp_j2}% HP.`,
          res.trigger_embargo_j1 || res.trigger_embargo_j2 ? 'warning' : 'info'
        );

        this.cargarDetalleCombate(c.combate_id);
        this.refreshCombatListQuietly();
      },
      error: (err: Error) => {
        this.executingRound.set(false);
        this.toastService.notify(err.message, 'error');
      },
    });
  }

  abrirModalFinalizar(): void {
    const dialog = this.finalizeDialogRef()?.nativeElement;
    if (!dialog || dialog.open) return;

    this.finalizeModalError.set(null);
    if (!this.finalizeModalTracked) {
      this.toastService.registerModalOpen();
      this.finalizeModalTracked = true;
    }
    dialog.showModal();
  }

  cerrarModalFinalizar(returnVal = 'cancel'): void {
    const dialog = this.finalizeDialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close(returnVal);
    }
  }

  onFinalizeDialogClose(): void {
    const dialog = this.finalizeDialogRef()?.nativeElement;
    if (dialog) {
      dialog.returnValue = '';
    }
    if (this.finalizeModalTracked) {
      this.toastService.registerModalClose();
      this.finalizeModalTracked = false;
    }
  }

  onFinalizePointerDown(event: PointerEvent): void {
    const dialog = this.finalizeDialogRef()?.nativeElement;
    this.finalizePointerDownBackdrop = Boolean(dialog && event.target === dialog);
  }

  onFinalizePointerUp(event: PointerEvent): void {
    const dialog = this.finalizeDialogRef()?.nativeElement;
    if (this.finalizePointerDownBackdrop && dialog && event.target === dialog) {
      this.cerrarModalFinalizar('backdrop');
    }
    this.finalizePointerDownBackdrop = false;
  }

  confirmarFinalizacion(): void {
    const c = this.combateActivo();
    if (!c || this.finalizing()) return;

    this.finalizing.set(true);
    this.finalizeModalError.set(null);

    this.api.finalizarCombate(c.combate_id).subscribe({
      next: (res) => {
        this.finalizing.set(false);
        this.ultimoResultadoFinal.set(res);
        this.cerrarModalFinalizar('confirmed');

        const embargoMsg = res.embargos
          ? ` Embargos ejecutados: ${res.embargos_detalle.length}.`
          : ' Sin embargos.';

        const msg = `Combate finalizado. Ganador: ${res.ganador_nombre} (+$${res.premio_victoria}). Participación ${res.perdedor_nombre} (+$${res.premio_participacion}).${embargoMsg}`;
        this.latestTurnAnnouncement.set(msg);
        this.toastService.notify(msg, 'success', 6500);

        this.pilotContext.refreshPerfil();
        this.combatFinalized.emit(res);
        this.cargarDetalleCombate(c.combate_id);
        this.refreshCombatListQuietly();
      },
      error: (err: Error) => {
        this.finalizing.set(false);
        this.finalizeModalError.set(err.message);
      },
    });
  }

  estadoBadgeClass(estado: string): string {
    switch (estado) {
      case 'EN_CURSO':
        return 'badge badge--emerald';
      case 'ESPERANDO_ALINEACION':
        return 'badge badge--amber';
      default:
        return 'badge badge--slate';
    }
  }

  estadoEtiqueta(estado: string): string {
    switch (estado) {
      case 'EN_CURSO':
        return 'En Curso';
      case 'ESPERANDO_ALINEACION':
        return 'Esperando Alineación';
      case 'FINALIZADO':
        return 'Finalizado';
      default:
        return estado;
    }
  }

  hpTone(hp: number): 'healthy' | 'warning' | 'critical' {
    if (hp < 25) return 'critical';
    if (hp < 50) return 'warning';
    return 'healthy';
  }

  isNudo(robot: RobotEnCombate | null): boolean {
    if (!robot) return false;
    return (
      robot.tipo_chasis.toLowerCase().includes('nudo') &&
      (!robot.piezas_equipadas || robot.piezas_equipadas.length === 0)
    );
  }

  logPrefix(ev: EventoCombate): string {
    if (ev.tipo === 'ALERTA') return '[ALERTA]';
    if (ev.tipo === 'API_WEBHOOK') return '[API WEBHOOK]';
    return `[Turno ${ev.turno}]`;
  }

  logLineClass(ev: EventoCombate): string {
    if (ev.tipo === 'ALERTA') return 'log-entry log-entry--alert';
    if (ev.tipo === 'API_WEBHOOK') return 'log-entry log-entry--webhook';
    return 'log-entry log-entry--turn';
  }

  cleanAccionText(ev: EventoCombate): string {
    return ev.accion
      .replace(/^\[Turno\s+\d+\]\s*/i, '')
      .replace(/^\[ALERTA\]\s*/i, '')
      .replace(/^\[API WEBHOOK\]\s*/i, '');
  }

  private refreshCombatListQuietly(): void {
    this.api.listarCombates(true).subscribe({
      next: (lista) => this.combates.set(lista),
      error: () => {
        // Ignore silent background list refresh error
      },
    });
  }

  private triggerHitAnimation(): void {
    if (this.hitAnimTimer) {
      clearTimeout(this.hitAnimTimer);
    }
    this.hitAnimState.set('strike');
    this.hitAnimTimer = setTimeout(() => {
      this.hitAnimState.set('idle');
    }, 520);
  }

  private scrollLogToBottom(): void {
    queueMicrotask(() => {
      const el = this.logContainerRef()?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
  }
}
