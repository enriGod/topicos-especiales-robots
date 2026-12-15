import {
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ArenaApiService } from '../../services/arena-api.service';
import { ToastService } from '../../services/toast.service';
import {
  CombateFormato,
  PILOTOS_PRESET,
  PilotoLeaderboard,
} from '../../models/arena.models';

interface PilotOption {
  id: string;
  label: string;
  nombre: string;
}

const CUSTOM_SENTINEL = '__CUSTOM__';

@Component({
  selector: 'app-create-combat-dialog',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './create-combat-dialog.component.html',
  styleUrl: './create-combat-dialog.component.css',
})
export class CreateCombatDialogComponent {
  private readonly api = inject(ArenaApiService);
  private readonly toastService = inject(ToastService);

  readonly leaderboardPilots = input<PilotoLeaderboard[]>([]);
  readonly combatCreated = output<string>();

  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('createDialog');

  readonly customSentinel = CUSTOM_SENTINEL;

  readonly j1Select = signal<string>(PILOTOS_PRESET[0].jugador_id);
  readonly j2Select = signal<string>(PILOTOS_PRESET[1].jugador_id);
  readonly j1CustomId = signal<string>('');
  readonly j1CustomName = signal<string>('');
  readonly j2CustomId = signal<string>('');
  readonly j2CustomName = signal<string>('');
  readonly formato = signal<CombateFormato>('BEST_OF_3');

  readonly submitted = signal<boolean>(false);
  readonly j1Touched = signal<boolean>(false);
  readonly j2Touched = signal<boolean>(false);
  readonly submitting = signal<boolean>(false);
  readonly apiError = signal<string | null>(null);

  private pointerDownOnBackdrop = false;
  private isOpenTracked = false;

  readonly pilotOptions = computed<PilotOption[]>(() => {
    const map = new Map<string, PilotOption>();

    for (const preset of PILOTOS_PRESET) {
      map.set(preset.jugador_id, {
        id: preset.jugador_id,
        nombre: preset.nombre,
        label: `${preset.nombre} (${preset.jugador_id.slice(-4)})`,
      });
    }

    for (const p of this.leaderboardPilots()) {
      if (!map.has(p.jugador_id)) {
        map.set(p.jugador_id, {
          id: p.jugador_id,
          nombre: p.piloto_nombre,
          label: `${p.piloto_nombre} — ELO ${p.elo_score}`,
        });
      }
    }

    return Array.from(map.values());
  });

  readonly resolvedJ1Id = computed<string>(() =>
    this.j1Select() === CUSTOM_SENTINEL ? this.j1CustomId().trim() : this.j1Select()
  );

  readonly resolvedJ2Id = computed<string>(() =>
    this.j2Select() === CUSTOM_SENTINEL ? this.j2CustomId().trim() : this.j2Select()
  );

  readonly j1Error = computed<string | null>(() => {
    if (!this.submitted() && !this.j1Touched()) return null;
    if (!this.resolvedJ1Id()) {
      return 'Debes seleccionar o ingresar un ID válido para el Piloto 1.';
    }
    return null;
  });

  readonly j2Error = computed<string | null>(() => {
    if (!this.submitted() && !this.j2Touched()) return null;
    const id2 = this.resolvedJ2Id();
    if (!id2) {
      return 'Debes seleccionar o ingresar un ID válido para el Piloto 2.';
    }
    if (id2 === this.resolvedJ1Id()) {
      return 'Un piloto no puede enfrentarse contra sí mismo. Elige un rival diferente.';
    }
    return null;
  });

  open(prefillJ1Id?: string, prefillJ2Id?: string): void {
    this.resetForm(prefillJ1Id, prefillJ2Id);
    const dialog = this.dialogRef()?.nativeElement;
    if (!dialog || dialog.open) return;

    if (!this.isOpenTracked) {
      this.toastService.registerModalOpen();
      this.isOpenTracked = true;
    }
    dialog.showModal();
  }

  close(returnVal = 'cancel'): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close(returnVal);
    }
  }

  onDialogClose(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) {
      dialog.returnValue = '';
    }
    if (this.isOpenTracked) {
      this.toastService.registerModalClose();
      this.isOpenTracked = false;
    }
  }

  onPointerDown(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    this.pointerDownOnBackdrop = Boolean(dialog && event.target === dialog);
  }

  onPointerUp(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (this.pointerDownOnBackdrop && dialog && event.target === dialog) {
      this.close('backdrop');
    }
    this.pointerDownOnBackdrop = false;
  }

  onSubmit(): void {
    this.submitted.set(true);
    this.j1Touched.set(true);
    this.j2Touched.set(true);
    this.apiError.set(null);

    if (this.j1Error() || this.j2Error()) {
      return;
    }

    const id1 = this.resolvedJ1Id();
    const id2 = this.resolvedJ2Id();
    const opt1 = this.pilotOptions().find((o) => o.id === id1);
    const opt2 = this.pilotOptions().find((o) => o.id === id2);

    const nombre1 =
      this.j1Select() === CUSTOM_SENTINEL
        ? this.j1CustomName().trim() || id1
        : opt1?.nombre || id1;
    const nombre2 =
      this.j2Select() === CUSTOM_SENTINEL
        ? this.j2CustomName().trim() || id2
        : opt2?.nombre || id2;

    this.submitting.set(true);
    this.api
      .crearCombate({
        jugador_1_id: id1,
        jugador_2_id: id2,
        jugador_1_nombre: nombre1,
        jugador_2_nombre: nombre2,
        formato: this.formato(),
      })
      .subscribe({
        next: (created) => {
          this.submitting.set(false);
          this.close('created');
          this.combatCreated.emit(created.combate_id);
          this.toastService.notify(
            `Sala 1v1 creada: ${created.jugador_1_nombre} vs ${created.jugador_2_nombre} (${created.formato}).`,
            'success'
          );
        },
        error: (err: Error) => {
          this.submitting.set(false);
          this.apiError.set(err.message);
        },
      });
  }

  private resetForm(prefillJ1Id?: string, prefillJ2Id?: string): void {
    this.submitted.set(false);
    this.j1Touched.set(false);
    this.j2Touched.set(false);
    this.apiError.set(null);
    this.formato.set('BEST_OF_3');
    this.j1CustomId.set('');
    this.j1CustomName.set('');
    this.j2CustomId.set('');
    this.j2CustomName.set('');

    const options = this.pilotOptions();
    const default1 = prefillJ1Id || PILOTOS_PRESET[0].jugador_id;
    const default2 =
      prefillJ2Id && prefillJ2Id !== default1
        ? prefillJ2Id
        : options.find((o) => o.id !== default1)?.id || PILOTOS_PRESET[1].jugador_id;

    if (options.some((o) => o.id === default1)) {
      this.j1Select.set(default1);
    } else {
      this.j1Select.set(CUSTOM_SENTINEL);
      this.j1CustomId.set(default1);
    }

    if (options.some((o) => o.id === default2)) {
      this.j2Select.set(default2);
    } else {
      this.j2Select.set(CUSTOM_SENTINEL);
      this.j2CustomId.set(default2);
    }
  }
}
