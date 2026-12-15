import { Component, input, output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { EstadisticasCombates } from '../../models/arena.models';

@Component({
  selector: 'app-stats-panel',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './stats-panel.component.html',
  styleUrl: './stats-panel.component.css',
})
export class StatsPanelComponent {
  readonly stats = input<EstadisticasCombates | null>(null);
  readonly loading = input<boolean>(false);
  readonly error = input<string | null>(null);

  readonly refreshRequested = output<void>();
}
