import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TipoChatarra } from '../../models/chatarreria.models';

let nextSvgId = 1;

@Component({
  selector: 'app-salvage-artwork',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'media',
  },
  template: `
    <svg
      class="salvage-svg"
      viewBox="0 0 360 184"
      role="img"
      [attr.aria-label]="ariaLabel()"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient [attr.id]="gradBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#1d0d17" />
          <stop offset="55%" stop-color="#130910" />
          <stop offset="100%" stop-color="#280d1b" />
        </linearGradient>
        <linearGradient [attr.id]="gradMetal" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#524651" />
          <stop offset="50%" stop-color="#312731" />
          <stop offset="100%" stop-color="#1d161d" />
        </linearGradient>
        <linearGradient [attr.id]="gradAccent" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#f43f5e" />
          <stop offset="100%" stop-color="#fb7185" />
        </linearGradient>
        <pattern [attr.id]="patGrid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#f43f5e" stroke-opacity="0.09" stroke-width="1" />
        </pattern>
        <pattern [attr.id]="patHazard" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="7" height="14" fill="#f43f5e" fill-opacity="0.24" />
        </pattern>
      </defs>

      <!-- Background & tactical blueprint grid -->
      <rect width="360" height="184" [attr.fill]="'url(#' + gradBg + ')'" />
      <rect width="360" height="184" [attr.fill]="'url(#' + patGrid + ')'" />

      <!-- Top/bottom industrial hazard bars -->
      <rect x="0" y="0" width="360" height="8" [attr.fill]="'url(#' + patHazard + ')'" />
      <rect x="0" y="176" width="360" height="8" [attr.fill]="'url(#' + patHazard + ')'" />

      <!-- Corner reticles -->
      <g stroke="#f43f5e" stroke-opacity="0.55" stroke-width="1.5" fill="none">
        <path d="M 14 28 L 14 18 L 24 18" />
        <path d="M 346 28 L 346 18 L 336 18" />
        <path d="M 14 156 L 14 166 L 24 166" />
        <path d="M 346 156 L 346 166 L 336 166" />
      </g>

      <!-- Bespoke damaged-tech hardware silhouette per category -->
      @switch (tipo()) {
        @case ('ARMA') {
          <g transform="translate(54, 42)">
            <!-- Heavy laser emitter body -->
            <rect x="18" y="28" width="140" height="44" rx="6" [attr.fill]="'url(#' + gradMetal + ')'" stroke="#886d83" stroke-width="1.5" />
            <!-- Emitter barrel -->
            <rect x="158" y="34" width="76" height="32" rx="3" fill="#271f27" stroke="#f43f5e" stroke-width="1.4" />
            <rect x="234" y="39" width="18" height="22" rx="2" fill="#431829" stroke="#fda4af" stroke-width="1.2" />
            <!-- Energy coils -->
            <rect x="168" y="39" width="8" height="22" fill="#f43f5e" fill-opacity="0.85" />
            <rect x="184" y="39" width="8" height="22" fill="#fb7185" fill-opacity="0.65" />
            <rect x="200" y="39" width="8" height="22" fill="#f43f5e" fill-opacity="0.35" />
            <!-- Grip and mount -->
            <polygon points="44,72 78,72 68,100 36,100" fill="#231a23" stroke="#6f586c" stroke-width="1.4" />
            <rect x="38" y="18" width="54" height="10" rx="2" fill="#3a2c3a" stroke="#7c6278" stroke-width="1.2" />
            <!-- Scorch & structural fracture across casing -->
            <ellipse cx="118" cy="50" rx="24" ry="15" fill="#0d060c" fill-opacity="0.72" />
            <path d="M 96 28 L 112 48 L 106 58 L 126 72" stroke="#fda4af" stroke-width="2" fill="none" />
            <path d="M 112 48 L 134 40" stroke="#f43f5e" stroke-width="1.5" fill="none" />
            <!-- Electrical arc sparks -->
            <path d="M 122 36 L 132 18 L 138 26 L 149 12" stroke="#fbbf24" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M 244 36 L 258 24 M 248 56 L 264 62 M 242 66 L 252 78" stroke="#fda4af" stroke-width="1.8" stroke-linecap="round" />
          </g>
        }

        @case ('CHASIS') {
          <g transform="translate(88, 28)">
            <!-- Armored core torso -->
            <polygon points="36,16 148,16 172,48 156,112 28,112 12,48" [attr.fill]="'url(#' + gradMetal + ')'" stroke="#8a6c83" stroke-width="1.8" />
            <!-- Shoulder armor plates -->
            <polygon points="0,34 32,20 26,64 2,58" fill="#2c212c" stroke="#f43f5e" stroke-width="1.4" />
            <polygon points="184,34 152,20 158,64 182,58" fill="#2c212c" stroke="#8a6c83" stroke-width="1.4" />
            <!-- Reactor core -->
            <circle cx="92" cy="60" r="22" fill="#170b14" stroke="#f43f5e" stroke-width="2" />
            <circle cx="92" cy="60" r="11" fill="#f43f5e" fill-opacity="0.35" stroke="#fda4af" stroke-width="1.5" />
            <!-- Cracked hull breach & exposed hydraulic bars -->
            <path d="M 52 24 L 74 52 L 66 76 L 86 108" stroke="#fda4af" stroke-width="2.2" fill="none" />
            <path d="M 134 26 L 116 50 L 128 74" stroke="#f43f5e" stroke-width="1.8" fill="none" />
            <line x1="42" y1="92" x2="142" y2="92" stroke="#fbbf24" stroke-width="1.4" stroke-dasharray="6 4" />
            <!-- Sparks -->
            <path d="M 74 52 L 54 44 L 46 52" stroke="#fbbf24" stroke-width="1.8" fill="none" />
            <circle cx="52" cy="40" r="2.2" fill="#fda4af" />
            <circle cx="136" cy="78" r="2" fill="#fbbf24" />
          </g>
        }

        @case ('ESCUDO') {
          <g transform="translate(106, 24)">
            <!-- Hexagonal riot / titan shield -->
            <path
              d="M 74 8 L 138 28 L 130 92 C 126 116 98 132 74 140 C 50 132 22 116 18 92 L 10 28 Z"
              [attr.fill]="'url(#' + gradMetal + ')'"
              stroke="#9a7d94"
              stroke-width="2"
            />
            <path
              d="M 74 20 L 124 36 L 118 88 C 115 106 94 119 74 126 C 54 119 33 106 30 88 L 24 36 Z"
              fill="#1b111b"
              stroke="#f43f5e"
              stroke-width="1.5"
              stroke-dasharray="10 4"
            />
            <!-- Deep impact crater & spiderweb cracks -->
            <circle cx="84" cy="68" r="16" fill="#0d060c" stroke="#f43f5e" stroke-width="1.6" />
            <g stroke="#fda4af" stroke-width="1.7" fill="none">
              <path d="M 84 68 L 52 44 L 38 40" />
              <path d="M 84 68 L 118 46" />
              <path d="M 84 68 L 106 104" />
              <path d="M 84 68 L 50 96 L 34 102" />
              <path d="M 84 68 L 74 28" />
            </g>
            <!-- Spark flare -->
            <path d="M 95 58 L 109 42 L 105 52 L 118 40" stroke="#fbbf24" stroke-width="1.8" fill="none" />
          </g>
        }

        @case ('ROBOT') {
          <g transform="translate(104, 22)">
            <!-- Embargoed full combat robot -->
            <rect x="46" y="14" width="60" height="32" rx="6" [attr.fill]="'url(#' + gradMetal + ')'" stroke="#9b7c95" stroke-width="1.6" />
            <!-- Damaged visor (one optic dimmed, one glowing crimson) -->
            <rect x="54" y="24" width="44" height="12" rx="3" fill="#120810" stroke="#f43f5e" stroke-width="1.2" />
            <circle cx="66" cy="30" r="4" fill="#f43f5e" />
            <path d="M 80 26 L 90 34 M 90 26 L 80 34" stroke="#6b5267" stroke-width="1.8" />
            <!-- Torso -->
            <rect x="34" y="52" width="84" height="58" rx="8" [attr.fill]="'url(#' + gradMetal + ')'" stroke="#8a6c83" stroke-width="1.6" />
            <!-- Arms (left tilted/damaged) -->
            <rect x="8" y="56" width="20" height="48" rx="4" transform="rotate(9 18 80)" fill="#2a1f2b" stroke="#f43f5e" stroke-width="1.4" />
            <rect x="124" y="54" width="20" height="50" rx="4" fill="#2a1f2b" stroke="#7c6378" stroke-width="1.4" />
            <!-- Legs -->
            <rect x="44" y="114" width="22" height="24" rx="3" fill="#241b25" stroke="#7c6378" stroke-width="1.3" />
            <rect x="86" y="114" width="22" height="24" rx="3" fill="#241b25" stroke="#7c6378" stroke-width="1.3" />
            <!-- Chest damage crack + warning spark -->
            <path d="M 48 60 L 70 82 L 62 94 L 84 106" stroke="#fda4af" stroke-width="2" fill="none" />
            <path d="M 102 22 L 114 8 L 122 14" stroke="#fbbf24" stroke-width="1.8" fill="none" />
          </g>
        }

        @default {
          <!-- PIEZA: Salvaged modular core / telemetry component -->
          <g transform="translate(92, 34)">
            <rect x="16" y="16" width="144" height="84" rx="10" [attr.fill]="'url(#' + gradMetal + ')'" stroke="#8c7188" stroke-width="1.6" />
            <rect x="32" y="30" width="112" height="56" rx="4" fill="#170c15" stroke="#f43f5e" stroke-width="1.4" />
            <!-- Exposed circuits -->
            <path d="M 42 58 H 66 L 76 46 H 104 L 114 66 H 134" stroke="#fb7185" stroke-width="2" fill="none" />
            <circle cx="66" cy="58" r="3.5" fill="#fda4af" />
            <circle cx="104" cy="46" r="3.5" fill="#fbbf24" />
            <path d="M 86 24 L 96 52 L 88 74 L 106 94" stroke="#fda4af" stroke-width="2" fill="none" />
            <path d="M 104 46 L 118 32" stroke="#fbbf24" stroke-width="1.8" />
          </g>
        }
      }

      <!-- Telemetry overlay labels (pure vector, crisp at any DPR) -->
      <g font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5" font-weight="700">
        <rect x="18" y="16" width="84" height="20" rx="4" fill="#160912" fill-opacity="0.9" stroke="#f43f5e" stroke-opacity="0.7" />
        <text x="60" y="29.5" text-anchor="middle" fill="#fda4af">{{ tipo() }}</text>

        <rect
          x="232"
          y="16"
          width="110"
          height="20"
          rx="4"
          [attr.fill]="isCritical() ? '#4c0519' : '#16251f'"
          [attr.stroke]="isCritical() ? '#f43f5e' : '#34d399'"
          stroke-opacity="0.85"
        />
        <text
          x="287"
          y="29.5"
          text-anchor="middle"
          [attr.fill]="isCritical() ? '#fecdd3' : '#a7f3d0'"
        >
          {{ isCritical() ? '⚠ CRÍTICO ' + hpFormatted() : 'HP ' + hpFormatted() }}
        </text>
      </g>
    </svg>
  `,
  styles: `
    :host {
      display: block;
      inline-size: 100%;
    }
    .salvage-svg {
      display: block;
      inline-size: 100%;
      aspect-ratio: 360 / 184;
      block-size: auto;
      border-radius: calc(var(--radius-md, 12px) - 2px);
      border: 1px solid var(--border-subtle, #3b1929);
      background: #130910;
    }
  `,
})
export class SalvageArtworkComponent {
  readonly tipo = input<TipoChatarra>('PIEZA');
  readonly nombre = input<string>('Unidad dañada');
  readonly hpRestante = input<number>(0);

  private readonly uid = nextSvgId++;
  readonly gradBg = `salvage-bg-${this.uid}`;
  readonly gradMetal = `salvage-metal-${this.uid}`;
  readonly gradAccent = `salvage-accent-${this.uid}`;
  readonly patGrid = `salvage-grid-${this.uid}`;
  readonly patHazard = `salvage-hazard-${this.uid}`;

  readonly isCritical = computed(() => this.hpRestante() < 25);

  readonly hpFormatted = computed(() => `${Number(this.hpRestante() ?? 0).toFixed(1)}%`);

  readonly ariaLabel = computed(
    () =>
      `Ilustración técnica de ${this.nombre()} (${this.tipo()}) con ${this.hpFormatted()} de integridad restante`
  );
}
