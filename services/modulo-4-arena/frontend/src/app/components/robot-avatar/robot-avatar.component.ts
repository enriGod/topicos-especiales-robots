import { Component, computed, input } from '@angular/core';

let nextSvgUid = 1;

@Component({
  selector: 'app-robot-avatar',
  standalone: true,
  template: `
    <div class="avatar-stage" [class.avatar-stage--critical]="isCritical()">
      @if (variant() === 'empty') {
        <svg
          class="robot-svg"
          viewBox="0 0 220 180"
          role="img"
          [attr.aria-label]="ariaLabel()"
        >
          <rect
            x="24"
            y="18"
            width="172"
            height="144"
            rx="14"
            fill="#0a1224"
            stroke="#33486e"
            stroke-width="2"
            stroke-dasharray="6 5"
          />
          <rect
            x="84"
            y="42"
            width="52"
            height="34"
            rx="8"
            fill="none"
            stroke="#475569"
            stroke-width="2"
            stroke-dasharray="4 4"
          />
          <rect
            x="72"
            y="84"
            width="76"
            height="52"
            rx="10"
            fill="none"
            stroke="#475569"
            stroke-width="2"
            stroke-dasharray="4 4"
          />
          <text
            x="110"
            y="114"
            text-anchor="middle"
            fill="#94a3b8"
            font-size="11"
            font-family="monospace"
            font-weight="700"
          >
            SIN ASIGNAR
          </text>
        </svg>
      } @else if (isHeavyMech()) {
        <!-- Heavy Equipped Battle Mech (e.g. MEGABOT-9000) -->
        <svg
          class="robot-svg"
          viewBox="0 0 220 180"
          role="img"
          [attr.aria-label]="ariaLabel()"
        >
          <defs>
            <linearGradient [attr.id]="gradArmorId" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" [attr.stop-color]="primaryColor()" />
              <stop offset="100%" [attr.stop-color]="secondaryColor()" />
            </linearGradient>
            <linearGradient [attr.id]="gradShieldId" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.7" />
              <stop offset="100%" stop-color="#0284c7" stop-opacity="0.2" />
            </linearGradient>
          </defs>

          <!-- Arena floor glow -->
          <ellipse cx="110" cy="162" rx="68" ry="9" [attr.fill]="floorGlow()" />

          <!-- Legs / Thrusters -->
          <rect x="78" y="126" width="22" height="30" rx="5" fill="#1e293b" stroke="#475569" stroke-width="2" />
          <rect x="120" y="126" width="22" height="30" rx="5" fill="#1e293b" stroke="#475569" stroke-width="2" />
          <rect x="73" y="148" width="32" height="10" rx="4" [attr.fill]="primaryColor()" />
          <rect x="115" y="148" width="32" height="10" rx="4" [attr.fill]="primaryColor()" />

          <!-- Armored Torso -->
          <path
            d="M66 64 L154 64 L145 128 L75 128 Z"
            [attr.fill]="'url(#' + gradArmorId + ')'"
            stroke="#94a3b8"
            stroke-width="2"
          />
          <!-- Shoulder Pauldrons -->
          <path d="M44 62 L72 56 L72 90 L48 92 Z" fill="#1e293b" [attr.stroke]="accentColor()" stroke-width="2" />
          <path d="M176 62 L148 56 L148 90 L172 92 Z" fill="#1e293b" [attr.stroke]="accentColor()" stroke-width="2" />

          <!-- Reactor Core -->
          <polygon
            points="110,77 124,87 119,105 101,105 96,87"
            fill="#020617"
            [attr.stroke]="accentColor()"
            stroke-width="2.2"
          />
          <circle cx="110" cy="92" r="7" [attr.fill]="isCritical() ? '#f43f5e' : accentColor()" />

          <!-- Left Arm: Energy Shield (Escudo Titan) -->
          @if (hasShield()) {
            <path
              d="M22 68 L52 56 L58 118 L34 134 L18 108 Z"
              [attr.fill]="'url(#' + gradShieldId + ')'"
              stroke="#7dd3fc"
              stroke-width="2.5"
            />
            <path d="M35 66 L44 122" stroke="#bae6fd" stroke-width="1.5" opacity="0.7" />
          } @else {
            <rect x="44" y="88" width="18" height="34" rx="6" fill="#334155" stroke="#64748b" stroke-width="2" />
          }

          <!-- Right Arm: Plasma Cannon (Laser Plasma X) -->
          @if (hasWeapon()) {
            <rect x="158" y="80" width="42" height="18" rx="4" fill="#1e293b" stroke="#38bdf8" stroke-width="2" />
            <rect x="192" y="84" width="14" height="10" rx="2" fill="#38bdf8" />
            <line x1="166" y1="89" x2="188" y2="89" stroke="#7dd3fc" stroke-width="2.5" />
          } @else {
            <rect x="158" y="88" width="18" height="34" rx="6" fill="#334155" stroke="#64748b" stroke-width="2" />
          }

          <!-- Head & Visor -->
          <rect x="82" y="26" width="56" height="36" rx="10" fill="#0f172a" [attr.stroke]="accentColor()" stroke-width="2.2" />
          <!-- Antenna -->
          <line x1="110" y1="12" x2="110" y2="26" [attr.stroke]="accentColor()" stroke-width="2.5" />
          <circle cx="110" cy="11" r="3.5" [attr.fill]="accentColor()" />
          <!-- Visor Bar -->
          <rect x="91" y="38" width="38" height="11" rx="4" [attr.fill]="isCritical() ? '#f43f5e' : accentColor()" />
          <rect x="96" y="41" width="12" height="4" rx="2" fill="#ffffff" opacity="0.75" />

          <!-- Critical Structural Damage Cue (static, no flashing) -->
          @if (isCritical()) {
            <path d="M98 35 L112 52 L106 44 L120 40" stroke="#020617" stroke-width="2.2" fill="none" />
            <polygon points="172,22 192,54 152,54" fill="#f43f5e" stroke="#fff1f2" stroke-width="2" />
            <text x="172" y="49" text-anchor="middle" fill="#fff1f2" font-size="18" font-weight="900">!</text>
          }
        </svg>
      } @else {
        <!-- Bare / Scrap Chassis Robot (e.g. CHATARRA-01 Nudo) -->
        <svg
          class="robot-svg"
          viewBox="0 0 220 180"
          role="img"
          [attr.aria-label]="ariaLabel()"
        >
          <defs>
            <linearGradient [attr.id]="gradScrapId" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#475569" />
              <stop offset="100%" stop-color="#1e293b" />
            </linearGradient>
          </defs>

          <!-- Floor shadow -->
          <ellipse cx="110" cy="162" rx="62" ry="8" [attr.fill]="floorGlow()" />

          <!-- Exposed Strut Legs -->
          <rect x="82" y="124" width="16" height="32" rx="3" fill="#334155" stroke="#64748b" stroke-width="2" />
          <rect x="122" y="124" width="16" height="32" rx="3" fill="#334155" stroke="#64748b" stroke-width="2" />
          <rect x="76" y="150" width="28" height="8" rx="3" fill="#475569" stroke="#94a3b8" stroke-width="1.5" />
          <rect x="116" y="150" width="28" height="8" rx="3" fill="#475569" stroke="#94a3b8" stroke-width="1.5" />

          <!-- Riveted Nudo Frame Torso -->
          <rect
            x="72"
            y="68"
            width="76"
            height="58"
            rx="6"
            [attr.fill]="'url(#' + gradScrapId + ')'"
            [attr.stroke]="isCritical() ? '#f43f5e' : '#94a3b8'"
            stroke-width="2.2"
          />
          <!-- Cross Bracing / Industrial Rivets -->
          <line x1="78" y1="74" x2="142" y2="120" stroke="#334155" stroke-width="2" />
          <line x1="142" y1="74" x2="78" y2="120" stroke="#334155" stroke-width="2" />
          <circle cx="80" cy="76" r="2.5" fill="#94a3b8" />
          <circle cx="140" cy="76" r="2.5" fill="#94a3b8" />
          <circle cx="80" cy="118" r="2.5" fill="#94a3b8" />
          <circle cx="140" cy="118" r="2.5" fill="#94a3b8" />

          <!-- Exposed Core Gauge -->
          <rect x="94" y="86" width="32" height="22" rx="4" fill="#0f172a" stroke="#64748b" stroke-width="1.5" />
          <rect
            x="98"
            y="91"
            [attr.width]="gaugeWidth()"
            height="12"
            rx="2"
            [attr.fill]="isCritical() ? '#f43f5e' : '#f59e0b'"
          />

          <!-- Basic Claw Arms -->
          <path d="M72 78 L46 92 L50 118 L64 114" fill="none" stroke="#64748b" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M148 78 L174 92 L170 118 L156 114" fill="none" stroke="#64748b" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" />

          <!-- Head Box & Mono-Optic Sensor -->
          <rect
            x="84"
            y="30"
            width="52"
            height="34"
            rx="6"
            fill="#1e293b"
            [attr.stroke]="isCritical() ? '#fb7185' : '#94a3b8'"
            stroke-width="2"
          />
          <!-- Bent antenna -->
          <polyline points="110,30 114,18 124,14" fill="none" stroke="#94a3b8" stroke-width="2.2" />
          <!-- Mono Optic Eye -->
          <circle cx="110" cy="47" r="9" fill="#020617" stroke="#64748b" stroke-width="2" />
          <circle cx="110" cy="47" r="5" [attr.fill]="isCritical() ? '#f43f5e' : '#fb7185'" />

          <!-- Critical Damage Cracks + Hazard Warning Icon (static, never flashing) -->
          @if (isCritical()) {
            <path d="M88 38 L108 56 M124 72 L109 95 L121 106" stroke="#fb7185" stroke-width="2.4" fill="none" />
            <path d="M56 58 L64 46 L70 55" stroke="#f59e0b" stroke-width="2.2" fill="none" />
            <polygon points="172,22 192,54 152,54" fill="#f43f5e" stroke="#fff1f2" stroke-width="2" />
            <text x="172" y="49" text-anchor="middle" fill="#fff1f2" font-size="18" font-weight="900">!</text>
          }
        </svg>
      }
    </div>
  `,
  styles: [
    `
      .avatar-stage {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0.5rem;
        border-radius: var(--radius-md);
        background: radial-gradient(circle at 50% 45%, rgb(30 41 59 / 0.55), rgb(5 8 17 / 0.85));
        border: 1px solid var(--border-subtle);
      }

      .avatar-stage--critical {
        border-color: rgb(244 63 94 / 0.6);
        background: radial-gradient(circle at 50% 45%, rgb(136 19 55 / 0.3), rgb(5 8 17 / 0.9));
      }

      .robot-svg {
        width: 100%;
        max-width: 210px;
        height: auto;
        display: block;
      }
    `,
  ],
})
export class RobotAvatarComponent {
  readonly robotName = input<string>('Robot');
  readonly side = input<'left' | 'right'>('left');
  readonly hp = input<number>(100);
  readonly chasis = input<string>('Nudo');
  readonly piezasCount = input<number>(0);
  readonly variant = input<'active' | 'empty'>('active');

  private readonly uid = nextSvgUid++;
  readonly gradArmorId = `armor-grad-${this.uid}`;
  readonly gradShieldId = `shield-grad-${this.uid}`;
  readonly gradScrapId = `scrap-grad-${this.uid}`;

  readonly isCritical = computed<boolean>(() => this.hp() < 25);

  readonly isHeavyMech = computed<boolean>(() => {
    const chasisLower = this.chasis().toLowerCase();
    return (
      this.piezasCount() > 0 ||
      (!chasisLower.includes('nudo') && this.side() === 'left')
    );
  });

  readonly hasWeapon = computed<boolean>(() => this.piezasCount() >= 1 || this.side() === 'left');
  readonly hasShield = computed<boolean>(() => this.piezasCount() >= 2 || this.side() === 'left');

  readonly primaryColor = computed<string>(() =>
    this.side() === 'left' ? '#0ea5e9' : '#e11d48'
  );

  readonly secondaryColor = computed<string>(() =>
    this.side() === 'left' ? '#1e3a5f' : '#4c1d2e'
  );

  readonly accentColor = computed<string>(() =>
    this.side() === 'left' ? '#38bdf8' : '#fb7185'
  );

  readonly floorGlow = computed<string>(() => {
    if (this.isCritical()) return 'rgb(244 63 94 / 0.25)';
    return this.side() === 'left' ? 'rgb(56 189 248 / 0.22)' : 'rgb(251 113 133 / 0.2)';
  });

  readonly gaugeWidth = computed<number>(() => {
    const pct = Math.max(0, Math.min(100, this.hp()));
    return Math.max(3, Math.round((pct / 100) * 24));
  });

  readonly ariaLabel = computed<string>(() => {
    if (this.variant() === 'empty') {
      return 'Espacio de robot sin asignar esperando alineación';
    }
    const estado = this.isCritical()
      ? `en estado crítico con ${this.hp()}% de HP y alerta de embargo`
      : `operativo con ${this.hp()}% de HP`;
    return `Ilustración del robot ${this.robotName()}, chasis ${this.chasis()}, ${estado}`;
  });
}
