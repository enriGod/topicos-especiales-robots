import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { HistorialEmbargo } from '../../models/chatarreria.models';

type SortColumn =
  | 'item_nombre'
  | 'fecha'
  | 'jugador_afectado'
  | 'tipo'
  | 'origen'
  | 'hp_final'
  | 'combate_origen'
  | 'precio_asignado';

type SortDirection = 'ascending' | 'descending';

interface ColumnDef {
  key: SortColumn;
  label: string;
  numeric?: boolean;
}

const COLUMNS: readonly ColumnDef[] = [
  { key: 'item_nombre', label: 'Unidad / Pieza' },
  { key: 'fecha', label: 'Fecha' },
  { key: 'jugador_afectado', label: 'Ex-Dueño / Afectado' },
  { key: 'tipo', label: 'Tipo' },
  { key: 'origen', label: 'Origen' },
  { key: 'hp_final', label: 'HP Final', numeric: true },
  { key: 'combate_origen', label: 'Combate' },
  { key: 'precio_asignado', label: 'Precio Chatarra', numeric: true },
] as const;

const COLLATOR = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

@Component({
  selector: 'app-embargo-table',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="table-wrapper"
      tabindex="0"
      role="region"
      aria-labelledby="embargos-table-caption"
    >
      <table class="embargos-table">
        <caption id="embargos-table-caption" class="table-caption">
          Registro auditable de embargos por daño crítico (&lt;25% HP) y bancarrota ({{
            embargos().length
          }}
          registros)
        </caption>
        <thead>
          <tr>
            @for (col of columns; track col.key) {
              <th
                scope="col"
                [attr.aria-sort]="sortColumn() === col.key ? sortDirection() : null"
                [class.col-numeric]="col.numeric"
              >
                <button
                  type="button"
                  class="sort-btn"
                  aria-description="Ordenable"
                  (click)="toggleSort(col.key)"
                >
                  <span>{{ col.label }}</span>
                  <svg
                    class="sort-icon"
                    width="14"
                    height="14"
                    viewBox="0 0 14 14"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path class="arrow-up" d="M7 2.2L10.6 6H3.4L7 2.2Z" fill="currentColor" />
                    <path class="arrow-down" d="M7 11.8L3.4 8H10.6L7 11.8Z" fill="currentColor" />
                  </svg>
                </button>
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @if (loading()) {
            <tr>
              <td colspan="8" class="empty-cell">Cargando trazabilidad de embargos...</td>
            </tr>
          } @else if (sortedEmbargos().length === 0) {
            <tr>
              <td colspan="8" class="empty-cell">
                Aún no se registran embargos ni recepciones de desecho.
              </td>
            </tr>
          } @else {
            @for (row of sortedEmbargos(); track row._id) {
              <tr>
                <th scope="row" class="row-title-cell">
                  <span class="row-item-name">{{ row.item_nombre }}</span>
                </th>
                <td [attr.data-value]="timestampOf(row.fecha)">
                  <time [attr.datetime]="row.fecha">
                    {{ row.fecha | date: 'dd/MM/yyyy HH:mm' }}
                  </time>
                </td>
                <td>{{ row.jugador_afectado }}</td>
                <td>
                  <span class="chip chip-type">{{ row.tipo }}</span>
                </td>
                <td>
                  <span
                    class="chip"
                    [class.chip-bankrupt]="row.origen.includes('BANCARROTA')"
                    [class.chip-arena]="!row.origen.includes('BANCARROTA')"
                  >
                    {{ row.origen }}
                  </span>
                </td>
                <td class="col-numeric" [attr.data-value]="row.hp_final">
                  <span class="hp-pill" [class.hp-pill-critical]="row.hp_final < 25">
                    @if (row.hp_final < 25) {
                      <span aria-hidden="true">⚠</span>
                    }
                    {{ row.hp_final | number: '1.1-1' }}%
                    @if (row.hp_final < 25) {
                      <span class="visually-hidden">(daño crítico menor a 25 por ciento)</span>
                    }
                  </span>
                </td>
                <td class="mono-cell">{{ row.combate_origen || '—' }}</td>
                <td class="col-numeric price-cell" [attr.data-value]="row.precio_asignado">
                  {{ row.precio_asignado | currency: 'USD' : 'symbol' : '1.2-2' }}
                </td>
              </tr>
            }
          }
        </tbody>
      </table>
    </div>
    <div role="status" class="visually-hidden">{{ sortStatus() }}</div>
  `,
})
export class EmbargoTableComponent {
  readonly embargos = input<HistorialEmbargo[]>([]);
  readonly loading = input<boolean>(false);

  readonly columns = COLUMNS;
  readonly sortColumn = signal<SortColumn>('fecha');
  readonly sortDirection = signal<SortDirection>('descending');
  readonly sortStatus = signal<string>('');

  readonly sortedEmbargos = computed<HistorialEmbargo[]>(() => {
    const rows = [...this.embargos()];
    const col = this.sortColumn();
    const factor = this.sortDirection() === 'ascending' ? 1 : -1;

    rows.sort((a, b) => {
      switch (col) {
        case 'fecha':
          return factor * (this.timestampOf(a.fecha) - this.timestampOf(b.fecha));
        case 'hp_final':
          return factor * ((a.hp_final ?? 0) - (b.hp_final ?? 0));
        case 'precio_asignado':
          return factor * ((a.precio_asignado ?? 0) - (b.precio_asignado ?? 0));
        case 'combate_origen':
          return factor * COLLATOR.compare(a.combate_origen ?? '', b.combate_origen ?? '');
        case 'item_nombre':
          return factor * COLLATOR.compare(a.item_nombre, b.item_nombre);
        case 'jugador_afectado':
          return factor * COLLATOR.compare(a.jugador_afectado, b.jugador_afectado);
        case 'tipo':
          return factor * COLLATOR.compare(a.tipo, b.tipo);
        case 'origen':
          return factor * COLLATOR.compare(a.origen, b.origen);
      }
    });

    return rows;
  });

  timestampOf(iso: string): number {
    const parsed = Date.parse(iso);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  toggleSort(column: SortColumn): void {
    const nextDirection: SortDirection =
      this.sortColumn() === column && this.sortDirection() === 'ascending'
        ? 'descending'
        : 'ascending';

    this.sortColumn.set(column);
    this.sortDirection.set(nextDirection);

    const colDef = COLUMNS.find((item) => item.key === column);
    const label = colDef?.label ?? column;
    const dirLabel = nextDirection === 'ascending' ? 'ascendente' : 'descendente';
    this.sortStatus.set(
      `Ordenado por ${label}, ${dirLabel}, ${this.embargos().length} filas`
    );
  }
}
