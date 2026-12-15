import {
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ArenaApiService } from '../../services/arena-api.service';
import { ToastService } from '../../services/toast.service';
import {
  PILOTOS_PRESET,
  PilotoLeaderboard,
  TorneoResponse,
} from '../../models/arena.models';

const SESSION_KEY = 'arena_torneos_creados_v1';

@Component({
  selector: 'app-tournaments',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './tournaments.component.html',
  styleUrl: './tournaments.component.css',
})
export class TournamentsComponent implements OnInit {
  private readonly api = inject(ArenaApiService);
  private readonly toastService = inject(ToastService);

  readonly leaderboardPilots = input<PilotoLeaderboard[]>([]);

  readonly nombreTorneo = signal<string>('');
  readonly maxRobots = signal<number>(8);
  readonly participantesTexto = signal<string>(
    'MEGABOT-9000 (PilotoAlpha), CHATARRA-01 (BotMaster), CyberValkyrie, IronScrap'
  );

  readonly submitted = signal<boolean>(false);
  readonly nombreTouched = signal<boolean>(false);
  readonly creating = signal<boolean>(false);
  readonly apiError = signal<string | null>(null);

  readonly torneos = signal<TorneoResponse[]>([]);
  readonly selectedTorneoId = signal<string>('');

  readonly nombreError = computed<string | null>(() => {
    if (!this.submitted() && !this.nombreTouched()) return null;
    const val = this.nombreTorneo().trim();
    if (!val) return 'El nombre del torneo es obligatorio.';
    if (val.length < 3) return 'Ingresa al menos 3 caracteres para el nombre del torneo.';
    return null;
  });

  readonly torneoActivo = computed<TorneoResponse | null>(() => {
    const list = this.torneos();
    if (list.length === 0) return null;
    return list.find((t) => t.torneo_id === this.selectedTorneoId()) || list[0];
  });

  ngOnInit(): void {
    this.restoreFromSession();
  }

  onMaxRobotsChange(value: string | number): void {
    const parsed = Number(value);
    if (Number.isInteger(parsed) && parsed >= 2) {
      this.maxRobots.set(parsed);
    }
  }

  cargarPilotosRanking(): void {
    const fromBoard = this.leaderboardPilots().map((p) => p.piloto_nombre);
    const base =
      fromBoard.length > 0
        ? fromBoard
        : PILOTOS_PRESET.map((p) => p.nombre);

    const extras = ['TitanVortex', 'ScrapBrawler', 'NeonAegis', 'PulseZero'];
    const merged = [...base];
    for (const extra of extras) {
      if (merged.length >= this.maxRobots()) break;
      if (!merged.includes(extra)) merged.push(extra);
    }

    this.participantesTexto.set(merged.slice(0, this.maxRobots()).join(', '));
    if (!this.nombreTorneo().trim()) {
      this.nombreTorneo.set('Copa Arena Virtual 2026');
    }
  }

  crearTorneo(): void {
    this.submitted.set(true);
    this.nombreTouched.set(true);
    this.apiError.set(null);

    if (this.nombreError()) {
      return;
    }

    const participantes = this.participantesTexto()
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean);

    this.creating.set(true);
    this.api
      .crearTorneo({
        nombre_torneo: this.nombreTorneo().trim(),
        max_robots: Number(this.maxRobots()),
        participantes,
      })
      .subscribe({
        next: (torneo) => {
          this.creating.set(false);
          this.torneos.update((list) => [torneo, ...list]);
          this.selectedTorneoId.set(torneo.torneo_id);
          this.persistToSession();
          this.nombreTorneo.set('');
          this.submitted.set(false);
          this.nombreTouched.set(false);

          this.toastService.notify(
            `Torneo "${torneo.nombre_torneo}" generado con ${torneo.llaves.length} rondas eliminatorias.`,
            'success'
          );
        },
        error: (err: Error) => {
          this.creating.set(false);
          this.apiError.set(err.message);
        },
      });
  }

  private restoreFromSession(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.sessionStorage.getItem(SESSION_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as TorneoResponse[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        this.torneos.set(parsed);
        this.selectedTorneoId.set(parsed[0].torneo_id);
      }
    } catch {
      // Ignore corrupt session data
    }
  }

  private persistToSession(): void {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(this.torneos().slice(0, 10)));
    } catch {
      // Ignore storage limit errors
    }
  }
}
