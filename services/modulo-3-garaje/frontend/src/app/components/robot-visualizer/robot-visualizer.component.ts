import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { PiezaEquipada, RobotGaraje } from '../../models/garaje.models';

let nextVisualizerUid = 0;

@Component({
  selector: 'app-robot-visualizer',
  standalone: true,
  templateUrl: './robot-visualizer.component.html',
  styleUrl: './robot-visualizer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RobotVisualizerComponent {
  readonly robot = input<RobotGaraje | null>(null);
  readonly viewMode = input<'3d' | '2d'>('3d');
  readonly previewDamage = input<boolean>(false);

  readonly viewModeChange = output<'3d' | '2d'>();
  readonly previewDamageChange = output<boolean>();

  private readonly uid = `robot-viz-${++nextVisualizerUid}`;
  readonly titleId = `${this.uid}-title`;
  readonly descId = `${this.uid}-desc`;
  readonly gradBodyId = `${this.uid}-body`;
  readonly gradArmorId = `${this.uid}-armor`;
  readonly gradCoreId = `${this.uid}-core`;
  readonly gradLaserId = `${this.uid}-laser`;
  readonly gradShieldId = `${this.uid}-shield`;
  readonly gradDamageId = `${this.uid}-damage`;
  readonly gradFloorId = `${this.uid}-floor`;
  readonly gridPatternId = `${this.uid}-grid`;

  readonly normalizedChassis = computed<'NUDO' | 'PESADO' | 'AGIL'>(() => {
    const raw = (this.robot()?.tipo_chasis ?? 'NUDO')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();
    if (raw.includes('PESAD') || raw.includes('TANQ') || raw.includes('HEAVY')) {
      return 'PESADO';
    }
    if (raw.includes('AGIL') || raw.includes('LIG') || raw.includes('VELOZ')) {
      return 'AGIL';
    }
    return 'NUDO';
  });

  readonly equippedWeapons = computed<PiezaEquipada[]>(() => {
    const piezas = this.robot()?.piezas_equipadas ?? [];
    return piezas.filter((p) => {
      const slot = (p.slot || '').toUpperCase();
      const tipo = (p.tipo || '').toUpperCase();
      const name = (p.nombre || '').toUpperCase();
      if (slot === 'ARMA' || tipo.includes('ARMA') || tipo.includes('LASER')) return true;
      if (name.includes('LASER') || name.includes('RAIL') || name.includes('CAÑON') || name.includes('CANON')) {
        return true;
      }
      return p.fuerza > 0 && slot !== 'CHASIS' && !tipo.includes('CHASIS');
    });
  });

  readonly equippedShields = computed<PiezaEquipada[]>(() => {
    const piezas = this.robot()?.piezas_equipadas ?? [];
    return piezas.filter((p) => {
      const slot = (p.slot || '').toUpperCase();
      const tipo = (p.tipo || '').toUpperCase();
      const name = (p.nombre || '').toUpperCase();
      if (slot === 'ESCUDO' || tipo.includes('ESCUDO') || tipo.includes('BLIND')) return true;
      if (name.includes('ESCUDO') || name.includes('PLACA') || name.includes('BARRERA')) {
        return true;
      }
      return p.defensa > 0 && slot !== 'CHASIS' && !tipo.includes('CHASIS');
    });
  });

  readonly hasHeavyRailgun = computed<boolean>(() =>
    this.equippedWeapons().some((w) => {
      const n = (w.nombre || '').toUpperCase();
      return n.includes('RAIL') || n.includes('CAÑON') || n.includes('CANON') || n.includes('PLASMA');
    })
  );

  readonly hasSecondaryWeapon = computed<boolean>(() => this.equippedWeapons().length >= 2);

  readonly hasBoosterOrChassisMod = computed<boolean>(() => {
    const piezas = this.robot()?.piezas_equipadas ?? [];
    return piezas.some((p) => {
      const slot = (p.slot || '').toUpperCase();
      const tipo = (p.tipo || '').toUpperCase();
      return slot === 'CHASIS' || slot === 'MOTOR' || tipo.includes('CHASIS') || tipo.includes('MOTOR');
    });
  });

  readonly damagedPartsCount = computed<number>(() => {
    const piezas = this.robot()?.piezas_equipadas ?? [];
    return piezas.filter((p) => Number(p.hp_actual ?? 100) < 25).length;
  });

  readonly isRealCriticalDamage = computed<boolean>(() => {
    const r = this.robot();
    if (!r) return false;
    return Number(r.hp_actual ?? 100) < 25 || this.damagedPartsCount() > 0;
  });

  readonly isCriticalDamage = computed<boolean>(
    () => this.isRealCriticalDamage() || this.previewDamage()
  );

  readonly chassisPrimaryColor = computed<string>(() => {
    if (this.isCriticalDamage()) return '#ef4444';
    switch (this.normalizedChassis()) {
      case 'PESADO':
        return '#f59e0b';
      case 'AGIL':
        return '#22d3ee';
      default:
        return '#38bdf8';
    }
  });

  readonly chassisArmorTop = computed<string>(() => {
    switch (this.normalizedChassis()) {
      case 'PESADO':
        return '#475569';
      case 'AGIL':
        return '#1e3a5f';
      default:
        return '#334155';
    }
  });

  readonly chassisArmorSide = computed<string>(() => {
    switch (this.normalizedChassis()) {
      case 'PESADO':
        return '#1e293b';
      case 'AGIL':
        return '#0f2540';
      default:
        return '#1e293b';
    }
  });

  readonly svgTitle = computed<string>(() => {
    const r = this.robot();
    if (!r) {
      return 'Bahía de ensamblaje vacía sin robot activo seleccionado';
    }
    const vista = this.viewMode() === '3d' ? 'vista isométrica 3D' : 'esquema técnico 2D';
    return `Renderizado de ${r.nombre_robot} con chasis ${r.tipo_chasis} en ${vista}`;
  });

  readonly svgDescription = computed<string>(() => {
    const r = this.robot();
    if (!r) {
      return 'Crea un nuevo prototipo para visualizar su chasis, armas y escudos en tiempo real.';
    }
    const weapons =
      this.equippedWeapons().length > 0
        ? `Armas equipadas: ${this.equippedWeapons()
            .map((w) => w.nombre)
            .join(', ')}.`
        : 'Sin armas equipadas.';
    const shields =
      this.equippedShields().length > 0
        ? `Escudos equipados: ${this.equippedShields()
            .map((s) => s.nombre)
            .join(', ')}.`
        : 'Sin escudos equipados.';
    const dmg = this.isCriticalDamage()
      ? 'Estado de daño crítico menor al 25% de salud con chispas y alerta roja.'
      : `Salud estructural al ${r.hp_actual}%.`;
    return `${r.nombre_robot} (${r.tipo_chasis}). Fuerza total ${r.fuerza_total}, defensa total ${r.defensa_total}. ${weapons} ${shields} ${dmg}`;
  });

  setMode(mode: '3d' | '2d'): void {
    if (this.viewMode() !== mode) {
      this.viewModeChange.emit(mode);
    }
  }

  togglePreviewDamage(): void {
    this.previewDamageChange.emit(!this.previewDamage());
  }
}
