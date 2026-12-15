import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { CREDIT_OPERATIONS, MovimientoFinanciero } from '../../models/garaje.models';

export type SortColumn = 'fecha' | 'tipo_operacion' | 'detalle' | 'monto' | 'saldo_resultante';
export type SortDirection = 'ascending' | 'descending';

interface IndexedMovimiento {
  index: number;
  mov: MovimientoFinanciero;
  timestamp: number;
  signedMonto: number;
  isCredit: boolean;
}

const COLUMN_LABELS: Record<SortColumn, string> = {
  fecha: 'Fecha',
  tipo_operacion: 'Operación',
  detalle: 'Detalle',
  monto: 'Monto',
  saldo_resultante: 'Saldo Resultante',
};

@Component({
  selector: 'app-historial-financiero-table',
  standalone: true,
  templateUrl: './historial-financiero-table.component.html',
  styleUrl: './historial-financiero-table.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistorialFinancieroTableComponent {
  readonly movimientos = input<MovimientoFinanciero[]>([]);
  readonly headingId = input<string>('historial-financiero-heading');

  readonly sortColumn = signal<SortColumn>('fecha');
  readonly sortDirection = signal<SortDirection>('descending');
  readonly sortAnnouncement = signal<string>('');

  private readonly collator = new Intl.Collator('es', {
    numeric: true,
    sensitivity: 'base',
  });

  private readonly dateFormatter = new Intl.DateTimeFormat('es-MX', {
    dateStyle: 'short',
    timeStyle: 'short',
  });

  readonly sortedMovimientos = computed<IndexedMovimiento[]>(() => {
    const raw = this.movimientos() ?? [];
    const indexed: IndexedMovimiento[] = raw.map((mov, idx) => {
      const parsedDate = mov.fecha ? Date.parse(mov.fecha) : NaN;
      const isCredit = CREDIT_OPERATIONS.has((mov.tipo_operacion || '').toUpperCase());
      const absMonto = Math.abs(Number(mov.monto ?? 0));
      return {
        index: idx,
        mov,
        timestamp: Number.isFinite(parsedDate) ? parsedDate : idx,
        signedMonto: isCredit ? absMonto : -absMonto,
        isCredit,
      };
    });

    const col = this.sortColumn();
    const dir = this.sortDirection() === 'ascending' ? 1 : -1;

    return [...indexed].sort((a, b) => {
      let cmp = 0;
      switch (col) {
        case 'fecha':
          cmp = a.timestamp - b.timestamp;
          if (cmp === 0) cmp = a.index - b.index;
          break;
        case 'tipo_operacion':
          cmp = this.collator.compare(a.mov.tipo_operacion || '', b.mov.tipo_operacion || '');
          break;
        case 'detalle':
          cmp = this.collator.compare(a.mov.detalle || '', b.mov.detalle || '');
          break;
        case 'monto':
          cmp = a.signedMonto - b.signedMonto;
          break;
        case 'saldo_resultante':
          cmp = Number(a.mov.saldo_resultante ?? 0) - Number(b.mov.saldo_resultante ?? 0);
          break;
      }
      return cmp * dir;
    });
  });

  toggleSort(column: SortColumn): void {
    let nextDir: SortDirection = 'ascending';
    if (this.sortColumn() === column) {
      nextDir = this.sortDirection() === 'ascending' ? 'descending' : 'ascending';
    } else {
      nextDir = column === 'fecha' || column === 'monto' || column === 'saldo_resultante'
        ? 'descending'
        : 'ascending';
    }

    this.sortColumn.set(column);
    this.sortDirection.set(nextDir);

    const dirLabel = nextDir === 'ascending' ? 'ascendente' : 'descendente';
    this.sortAnnouncement.set(
      `Tabla de movimientos financieros ordenada por ${COLUMN_LABELS[column]} en orden ${dirLabel}.`
    );
  }

  getAriaSort(column: SortColumn): SortDirection | null {
    return this.sortColumn() === column ? this.sortDirection() : null;
  }

  getSortGlyph(column: SortColumn): string {
    if (this.sortColumn() !== column) return '↕';
    return this.sortDirection() === 'ascending' ? '↑' : '↓';
  }

  formatCurrency(amount: number): string {
    const num = Number(amount ?? 0);
    const hasCents = Math.abs(num % 1) > 0.001;
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: hasCents ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(num);
  }

  formatDate(iso?: string): string {
    if (!iso) return 'Registro inicial';
    const parsed = Date.parse(iso);
    if (!Number.isFinite(parsed)) return iso;
    return this.dateFormatter.format(new Date(parsed));
  }

  formatOperacionLabel(op: string): string {
    return (op || 'MOVIMIENTO').replace(/_/g, ' ');
  }
}
