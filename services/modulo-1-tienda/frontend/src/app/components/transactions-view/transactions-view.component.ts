import { Component, computed, effect, inject, input, signal } from '@angular/core';
import {
  JugadorProfile,
  PILOT_PRESETS,
  Transaccion,
} from '../../models/tienda.models';
import { TiendaApiService, extractApiError } from '../../services/tienda-api.service';
import {
  esCollator,
  formatCredits,
  formatDateTime,
} from '../../utils/dialog-helpers';

type TxScope = 'piloto' | 'global';
type TxSortColumn =
  | 'orden_id'
  | 'item_nombre'
  | 'jugador_id'
  | 'monto'
  | 'descuento_aplicado'
  | 'estado'
  | 'fecha';
type SortDirection = 'ascending' | 'descending';

const COLUMN_LABELS: Record<TxSortColumn, string> = {
  orden_id: 'Orden',
  item_nombre: 'Componente',
  jugador_id: 'Piloto',
  monto: 'Monto cobrado',
  descuento_aplicado: 'Descuento',
  estado: 'Estado',
  fecha: 'Fecha',
};

@Component({
  selector: 'app-transactions-view',
  standalone: true,
  templateUrl: './transactions-view.component.html',
  styleUrl: './transactions-view.component.css',
})
export class TransactionsViewComponent {
  private readonly api = inject(TiendaApiService);

  readonly jugadorId = input.required<string>();
  readonly jugadorProfile = input<JugadorProfile | null>(null);
  readonly refreshTrigger = input<number>(0);

  readonly scope = signal<TxScope>('piloto');
  readonly transactions = signal<Transaccion[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly sortColumn = signal<TxSortColumn>('fecha');
  readonly sortDirection = signal<SortDirection>('descending');
  readonly sortStatusMessage = signal('');

  readonly pilotLabel = computed(
    () => this.jugadorProfile()?.nombre_usuario ?? this.resolvePilotName(this.jugadorId())
  );

  readonly totalSpent = computed(() =>
    this.transactions().reduce((acc, tx) => acc + (Number(tx.monto) || 0), 0)
  );

  readonly totalSaved = computed(() =>
    this.transactions().reduce(
      (acc, tx) => acc + (Number(tx.descuento_aplicado) || 0),
      0
    )
  );

  readonly sortedTransactions = computed(() => {
    const col = this.sortColumn();
    const dir = this.sortDirection() === 'ascending' ? 1 : -1;
    const rows = [...this.transactions()];

    rows.sort((a, b) => {
      let cmp = 0;
      switch (col) {
        case 'monto':
          cmp = a.monto - b.monto;
          break;
        case 'descuento_aplicado':
          cmp = a.descuento_aplicado - b.descuento_aplicado;
          break;
        case 'fecha':
          cmp = new Date(a.fecha).getTime() - new Date(b.fecha).getTime();
          break;
        case 'jugador_id':
          cmp = esCollator.compare(
            this.resolvePilotName(a.jugador_id),
            this.resolvePilotName(b.jugador_id)
          );
          break;
        case 'item_nombre':
          cmp = esCollator.compare(a.item_nombre || '', b.item_nombre || '');
          break;
        case 'estado':
          cmp = esCollator.compare(a.estado || '', b.estado || '');
          break;
        case 'orden_id':
        default:
          cmp = esCollator.compare(a.orden_id || '', b.orden_id || '');
          break;
      }
      return cmp * dir;
    });

    return rows;
  });

  readonly formatCredits = formatCredits;
  readonly formatDateTime = formatDateTime;

  constructor() {
    effect(() => {
      this.jugadorId();
      this.scope();
      this.refreshTrigger();
      this.loadTransactions();
    });
  }

  setScope(nextScope: TxScope): void {
    if (this.scope() === nextScope) {
      return;
    }
    this.scope.set(nextScope);
  }

  loadTransactions(): void {
    this.loading.set(true);
    this.error.set(null);

    const req$ =
      this.scope() === 'piloto'
        ? this.api.getTransaccionesJugador(this.jugadorId())
        : this.api.getTransacciones(200);

    req$.subscribe({
      next: (rows) => {
        this.transactions.set(rows);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(
          extractApiError(err, 'No se pudo cargar el historial de transacciones.')
        );
        this.loading.set(false);
      },
    });
  }

  toggleSort(column: TxSortColumn): void {
    let nextDirection: SortDirection = 'ascending';
    if (this.sortColumn() === column) {
      nextDirection =
        this.sortDirection() === 'ascending' ? 'descending' : 'ascending';
    } else if (column === 'fecha' || column === 'monto' || column === 'descuento_aplicado') {
      nextDirection = 'descending';
    }

    this.sortColumn.set(column);
    this.sortDirection.set(nextDirection);
    this.announceSort(column, nextDirection);
  }

  onMobileSortColumnChange(event: Event): void {
    const col = (event.target as HTMLSelectElement).value as TxSortColumn;
    this.sortColumn.set(col);
    this.announceSort(col, this.sortDirection());
  }

  toggleMobileSortDirection(): void {
    const nextDirection: SortDirection =
      this.sortDirection() === 'ascending' ? 'descending' : 'ascending';
    this.sortDirection.set(nextDirection);
    this.announceSort(this.sortColumn(), nextDirection);
  }

  getAriaSort(column: TxSortColumn): SortDirection | null {
    return this.sortColumn() === column ? this.sortDirection() : null;
  }

  getSortIndicator(column: TxSortColumn): string {
    if (this.sortColumn() !== column) {
      return '⇅';
    }
    return this.sortDirection() === 'ascending' ? '↑' : '↓';
  }

  resolvePilotName(id: string): string {
    const preset = PILOT_PRESETS.find((p) => p.id === id || p.alias === id);
    return preset ? preset.label : id;
  }

  private announceSort(column: TxSortColumn, direction: SortDirection): void {
    const dirLabel = direction === 'ascending' ? 'ascendente' : 'descendente';
    this.sortStatusMessage.set(
      `Tabla de transacciones ordenada por ${COLUMN_LABELS[column]} en orden ${dirLabel}.`
    );
  }
}
