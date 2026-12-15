import {
  Component,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ArenaApiService } from './services/arena-api.service';
import { PilotContextService } from './services/pilot-context.service';
import { ArenaDuelComponent } from './components/arena-duel/arena-duel.component';
import { LeaderboardComponent } from './components/leaderboard/leaderboard.component';
import { TournamentsComponent } from './components/tournaments/tournaments.component';
import { StatsPanelComponent } from './components/stats-panel/stats-panel.component';
import { CreateCombatDialogComponent } from './components/create-combat-dialog/create-combat-dialog.component';
import { ToastRegionComponent } from './components/toast-region/toast-region.component';
import {
  ArenaTab,
  EstadisticasCombates,
  PILOTOS_PRESET,
  PilotoLeaderboard,
} from './models/arena.models';

interface TabDefinition {
  id: ArenaTab;
  label: string;
}

const ARENA_TABS: readonly TabDefinition[] = [
  { id: 'arena', label: 'Arena en Vivo 1v1' },
  { id: 'leaderboard', label: 'Leaderboard ELO' },
  { id: 'torneos', label: 'Torneos Eliminatorios' },
  { id: 'estadisticas', label: 'Estadísticas' },
];

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    DecimalPipe,
    FormsModule,
    ArenaDuelComponent,
    LeaderboardComponent,
    TournamentsComponent,
    StatsPanelComponent,
    CreateCombatDialogComponent,
    ToastRegionComponent,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent implements OnInit {
  private readonly api = inject(ArenaApiService);
  readonly pilotContext = inject(PilotContextService);

  private readonly createDialog = viewChild(CreateCombatDialogComponent);
  private readonly arenaDuel = viewChild(ArenaDuelComponent);

  readonly tabs = ARENA_TABS;
  readonly activeTab = signal<ArenaTab>('arena');

  readonly leaderboard = signal<PilotoLeaderboard[]>([]);
  readonly loadingLeaderboard = signal<boolean>(false);
  readonly leaderboardError = signal<string | null>(null);

  readonly stats = signal<EstadisticasCombates | null>(null);
  readonly loadingStats = signal<boolean>(false);
  readonly statsError = signal<string | null>(null);

  readonly pilotSelectorOptions = computed(() => {
    const options = new Map<string, { id: string; label: string }>();

    for (const preset of PILOTOS_PRESET) {
      options.set(preset.jugador_id, {
        id: preset.jugador_id,
        label: `${preset.nombre} (${preset.alias})`,
      });
    }

    for (const p of this.leaderboard()) {
      if (!options.has(p.jugador_id)) {
        options.set(p.jugador_id, {
          id: p.jugador_id,
          label: `${p.piloto_nombre} (ELO ${p.elo_score})`,
        });
      }
    }

    const currentId = this.pilotContext.jugadorId();
    if (!options.has(currentId)) {
      options.set(currentId, {
        id: currentId,
        label: `${this.pilotContext.pilotoNombre()} (${currentId.slice(-6)})`,
      });
    }

    return Array.from(options.values());
  });

  ngOnInit(): void {
    this.cargarLeaderboard();
    this.cargarEstadisticas();
  }

  selectTab(tabId: ArenaTab): void {
    this.activeTab.set(tabId);
    if (tabId === 'leaderboard') {
      this.cargarLeaderboard();
    } else if (tabId === 'estadisticas') {
      this.cargarEstadisticas();
    }
  }

  onTabKeydown(event: KeyboardEvent, currentIndex: number): void {
    let targetIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      targetIndex = (currentIndex + 1) % this.tabs.length;
    } else if (event.key === 'ArrowLeft') {
      targetIndex = (currentIndex - 1 + this.tabs.length) % this.tabs.length;
    } else if (event.key === 'Home') {
      targetIndex = 0;
    } else if (event.key === 'End') {
      targetIndex = this.tabs.length - 1;
    }

    if (targetIndex === null) return;
    event.preventDefault();
    const nextTab = this.tabs[targetIndex];
    this.selectTab(nextTab.id);

    queueMicrotask(() => {
      const btn = document.getElementById(`tab-${nextTab.id}`);
      btn?.focus();
    });
  }

  onPilotChange(jugadorId: string): void {
    this.pilotContext.setJugadorId(jugadorId);
  }

  abrirCrearCombate(rivalId?: string): void {
    const activeId = this.pilotContext.jugadorId();
    this.createDialog()?.open(activeId, rivalId);
  }

  onCombatCreated(combateId: string): void {
    this.activeTab.set('arena');
    queueMicrotask(() => {
      this.arenaDuel()?.cargarCombates(combateId);
    });
    this.cargarEstadisticas();
  }

  onCombatFinalized(): void {
    this.cargarLeaderboard();
    this.cargarEstadisticas();
  }

  cargarLeaderboard(): void {
    this.loadingLeaderboard.set(true);
    this.leaderboardError.set(null);
    this.api.obtenerLeaderboard().subscribe({
      next: (data) => {
        this.leaderboard.set(data);
        this.loadingLeaderboard.set(false);
      },
      error: (err: Error) => {
        this.loadingLeaderboard.set(false);
        this.leaderboardError.set(err.message);
      },
    });
  }

  cargarEstadisticas(): void {
    this.loadingStats.set(true);
    this.statsError.set(null);
    this.api.obtenerEstadisticas().subscribe({
      next: (data) => {
        this.stats.set(data);
        this.loadingStats.set(false);
      },
      error: (err: Error) => {
        this.loadingStats.set(false);
        this.statsError.set(err.message);
      },
    });
  }
}
