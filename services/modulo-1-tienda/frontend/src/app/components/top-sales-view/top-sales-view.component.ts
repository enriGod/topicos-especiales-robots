import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { TopVentaStat } from '../../models/tienda.models';
import { TiendaApiService, extractApiError } from '../../services/tienda-api.service';
import { esCollator, formatCredits } from '../../utils/dialog-helpers';

type TopSortColumn = 'nombre' | 'total_vendidos' | 'ingresos_totales';
type SortDirection = 'ascending' | 'descending';

const COLUMN_LABELS: Record<TopSortColumn, string> = {
  nombre: 'Componente',
  total_vendidos: 'Unidades vendidas',
  ingresos_totales: 'Ingresos totales',
};

@Component({
  selector: 'app-top-sales-view',
  standalone: true,
  templateUrl: './top-sales-view.component.html',
  styleUrl: './top-sales-view.component.css',
})
export class TopSalesViewComponent {
  private readonly api = inject(TiendaApiService);

  readonly refreshTrigger = input<number>(0);

  readonly stats = signal<TopVentaStat[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly sortColumn = signal<TopSortColumn>('total_vendidos');
  readonly sortDirection = signal<SortDirection>('descending');
  readonly sortStatusMessage = signal('');

  readonly maxSold = computed(() =>
    Math.max(1, ...this.stats().map((item) => item.total_vendidos))
  );

  readonly maxRevenue = computed(() =>
    Math.max(1, ...this.stats().map((item) => item.ingresos_totales))
  );

  readonly totalUnitsSold = computed(() =>
    this.stats().reduce((acc, item) => acc + item.total_vendidos, 0)
  );

  readonly totalRevenue = computed(() =>
    this.stats().reduce((acc, item) => acc + item.ingresos_totales, 0)
  );

  readonly topLeader = computed<TopVentaStat | null>(() =>
    this.stats().length > 0 ? this.stats()[0] : null
  );

  readonly sortedStats = computed(() => {
    const col = this.sortColumn();
    const dir = this.sortDirection() === 'ascending' ? 1 : -1;
    const rows = [...this.stats()];

    rows.sort((a, b) => {
      let cmp = 0;
      switch (col) {
        case 'total_vendidos':
          cmp = a.total_vendidos - b.total_vendidos;
          break;
        case 'ingresos_totales':
          cmp = a.ingresos_totales - b.ingresos_totales;
          break;
        case 'nombre':
        default:
          cmp = esCollator.compare(a.nombre, b.nombre);
          break;
      }
      if (cmp === 0) {
        cmp = a.ingresos_totales - b.ingresos_totales;
      }
      return cmp * dir;
    });

    return rows;
  });

  readonly formatCredits = formatCredits;

  constructor() {
    effect(() => {
      this.refreshTrigger();
      this.loadTopStats();
    });
  }

  loadTopStats(): void {
    this.loading.set(true);
    this.error.set(null);

    this.api.getTopEstadisticas(15).subscribe({
      next: (data) => {
        this.stats.set(data);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(
          extractApiError(err, 'No se pudo cargar el reporte de más vendidos.')
        );
        this.loading.set(false);
      },
    });
  }

  toggleSort(column: TopSortColumn): void {
    let nextDirection: SortDirection = 'descending';
    if (this.sortColumn() === column) {
      nextDirection =
        this.sortDirection() === 'ascending' ? 'descending' : 'ascending';
    } else if (column === 'nombre') {
      nextDirection = 'ascending';
    }

    this.sortColumn.set(column);
    this.sortDirection.set(nextDirection);
    this.announceSort(column, nextDirection);
  }

  onMobileSortColumnChange(event: Event): void {
    const col = (event.target as HTMLSelectElement).value as TopSortColumn;
    this.sortColumn.set(col);
    this.announceSort(col, this.sortDirection());
  }

  toggleMobileSortDirection(): void {
    const nextDirection: SortDirection =
      this.sortDirection() === 'ascending' ? 'descending' : 'ascending';
    this.sortDirection.set(nextDirection);
    this.announceSort(this.sortColumn(), nextDirection);
  }

  getAriaSort(column: TopSortColumn): SortDirection | null {
    return this.sortColumn() === column ? this.sortDirection() : null;
  }

  getSortIndicator(column: TopSortColumn): string {
    if (this.sortColumn() !== column) {
      return '⇅';
    }
    return this.sortDirection() === 'ascending' ? '↑' : '↓';
  }

  sharePercent(value: number, total: number): number {
    if (total <= 0) {
      return 0;
    }
    return Math.round((value / total) * 100);
  }

  private announceSort(column: TopSortColumn, direction: SortDirection): void {
    const dirLabel = direction === 'ascending' ? 'ascendente' : 'descendente';
    this.sortStatusMessage.set(
      `Ranking Top Ventas ordenado por ${COLUMN_LABELS[column]} en orden ${dirLabel}.`
    );
  }
}
