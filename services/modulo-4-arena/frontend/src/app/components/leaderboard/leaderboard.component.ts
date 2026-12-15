import {
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { PilotContextService } from '../../services/pilot-context.service';
import { PilotoLeaderboard } from '../../models/arena.models';

type SortColumn =
  | 'posicion'
  | 'piloto_nombre'
  | 'victorias'
  | 'derrotas'
  | 'piezas_destruidas'
  | 'elo_score';

type SortDirection = 'ascending' | 'descending';

const COLUMN_LABELS: Record<SortColumn, string> = {
  posicion: 'Posición',
  piloto_nombre: 'Piloto',
  victorias: 'Victorias',
  derrotas: 'Derrotas',
  piezas_destruidas: 'Piezas Destruidas',
  elo_score: 'ELO Score',
};

@Component({
  selector: 'app-leaderboard',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './leaderboard.component.html',
  styleUrl: './leaderboard.component.css',
})
export class LeaderboardComponent {
  readonly pilotContext = inject(PilotContextService);

  readonly pilotos = input<PilotoLeaderboard[]>([]);
  readonly loading = input<boolean>(false);
  readonly error = input<string | null>(null);

  readonly refreshRequested = output<void>();
  readonly challengePilot = output<string>();

  readonly sortCol = signal<SortColumn>('elo_score');
  readonly sortDir = signal<SortDirection>('descending');
  readonly sortAnnouncement = signal<string>('');

  private readonly collator = new Intl.Collator('es', {
    numeric: true,
    sensitivity: 'base',
  });

  readonly sortedPilotos = computed<PilotoLeaderboard[]>(() => {
    const col = this.sortCol();
    const dir = this.sortDir();
    const factor = dir === 'ascending' ? 1 : -1;

    return [...this.pilotos()].sort((a, b) => {
      if (col === 'piloto_nombre') {
        return this.collator.compare(a.piloto_nombre, b.piloto_nombre) * factor;
      }
      const diff = (a[col] - b[col]) * factor;
      if (diff !== 0) return diff;
      return this.collator.compare(a.piloto_nombre, b.piloto_nombre);
    });
  });

  toggleSort(col: SortColumn): void {
    let nextDir: SortDirection;
    if (this.sortCol() === col) {
      nextDir = this.sortDir() === 'ascending' ? 'descending' : 'ascending';
    } else {
      nextDir = col === 'piloto_nombre' || col === 'posicion' ? 'ascending' : 'descending';
    }

    this.sortCol.set(col);
    this.sortDir.set(nextDir);

    const dirLabel = nextDir === 'ascending' ? 'ascendente' : 'descendente';
    this.sortAnnouncement.set(
      `Ranking ELO ordenado por ${COLUMN_LABELS[col]} en orden ${dirLabel}.`
    );
  }

  sortGlyph(col: SortColumn): string {
    if (this.sortCol() !== col) return '↕';
    return this.sortDir() === 'ascending' ? '↑' : '↓';
  }

  winRate(p: PilotoLeaderboard): number {
    const total = p.victorias + p.derrotas;
    if (total === 0) return 0;
    return (p.victorias / total) * 100;
  }

  isActivePilot(jugadorId: string): boolean {
    return this.pilotContext.jugadorId() === jugadorId;
  }
}
