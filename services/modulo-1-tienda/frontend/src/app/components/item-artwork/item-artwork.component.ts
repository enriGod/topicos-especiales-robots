import { Component, computed, input } from '@angular/core';
import { ItemTipo } from '../../models/tienda.models';

let nextSvgId = 1;

@Component({
  selector: 'app-item-artwork',
  standalone: true,
  template: `
    <div class="artwork-frame" [attr.data-tipo]="tipo()">
      @switch (tipo()) {
        @case ('ARMA') {
          <svg
            class="artwork-svg"
            viewBox="0 0 240 132"
            role="img"
            [attr.aria-label]="ariaLabel()"
          >
            <defs>
              <linearGradient [attr.id]="gradId" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" [attr.stop-color]="isIonVariant() ? '#818cf8' : '#38bdf8'" />
                <stop offset="100%" [attr.stop-color]="isIonVariant() ? '#38bdf8' : '#0284c7'" />
              </linearGradient>
              <linearGradient [attr.id]="bodyGradId" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#334155" />
                <stop offset="100%" stop-color="#1e293b" />
              </linearGradient>
            </defs>
            <!-- Subtle engineering grid -->
            <g stroke="#1e293b" stroke-width="1" opacity="0.75">
              <line x1="0" y1="33" x2="240" y2="33" />
              <line x1="0" y1="66" x2="240" y2="66" />
              <line x1="0" y1="99" x2="240" y2="99" />
              <line x1="60" y1="0" x2="60" y2="132" />
              <line x1="120" y1="0" x2="120" y2="132" />
              <line x1="180" y1="0" x2="180" y2="132" />
            </g>
            <!-- Energy aura -->
            <ellipse
              cx="188"
              cy="62"
              rx="34"
              ry="16"
              [attr.fill]="isIonVariant() ? '#818cf8' : '#38bdf8'"
              opacity="0.16"
            />
            <!-- Rear stock & grip -->
            <path
              d="M28 52 L64 46 L72 78 L58 98 L42 98 L48 76 L28 74 Z"
              [attr.fill]="'url(#' + bodyGradId + ')'"
              stroke="#64748b"
              stroke-width="1.8"
            />
            <!-- Main plasma receiver -->
            <rect
              x="60"
              y="44"
              width="98"
              height="36"
              rx="6"
              [attr.fill]="'url(#' + bodyGradId + ')'"
              stroke="#94a3b8"
              stroke-width="2"
            />
            <!-- Cooling coils -->
            <rect x="76" y="51" width="12" height="22" rx="3" [attr.fill]="'url(#' + gradId + ')'" />
            <rect x="94" y="51" width="12" height="22" rx="3" [attr.fill]="'url(#' + gradId + ')'" />
            <rect x="112" y="51" width="12" height="22" rx="3" [attr.fill]="'url(#' + gradId + ')'" />
            <!-- Top optic rail -->
            <path d="M74 44 L82 32 L130 32 L138 44 Z" fill="#0f172a" stroke="#475569" stroke-width="1.6" />
            <circle cx="122" cy="38" r="3" [attr.fill]="isIonVariant() ? '#a5b4fc' : '#7dd3fc'" />
            <!-- Twin magnetic rail barrels -->
            <rect x="156" y="48" width="44" height="9" rx="3" fill="#334155" stroke="#94a3b8" stroke-width="1.6" />
            <rect x="156" y="67" width="44" height="9" rx="3" fill="#334155" stroke="#94a3b8" stroke-width="1.6" />
            <!-- Charged plasma core & muzzle beam -->
            <rect x="154" y="59" width="38" height="6" rx="3" [attr.fill]="'url(#' + gradId + ')'" />
            <line
              x1="194"
              y1="62"
              x2="226"
              y2="62"
              [attr.stroke]="isIonVariant() ? '#a5b4fc' : '#7dd3fc'"
              stroke-width="4"
              stroke-linecap="round"
            />
            <circle cx="204" cy="62" r="5" fill="#e0f2fe" />
          </svg>
        }

        @case ('ESCUDO') {
          <svg
            class="artwork-svg"
            viewBox="0 0 240 132"
            role="img"
            [attr.aria-label]="ariaLabel()"
          >
            <defs>
              <linearGradient [attr.id]="gradId" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" [attr.stop-color]="isAegisVariant() ? '#2dd4bf' : '#34d399'" />
                <stop offset="100%" [attr.stop-color]="isAegisVariant() ? '#0284c7' : '#059669'" />
              </linearGradient>
              <linearGradient [attr.id]="bodyGradId" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#1e293b" />
                <stop offset="100%" stop-color="#0f172a" />
              </linearGradient>
            </defs>
            <g stroke="#1e293b" stroke-width="1" opacity="0.75">
              <line x1="0" y1="33" x2="240" y2="33" />
              <line x1="0" y1="66" x2="240" y2="66" />
              <line x1="0" y1="99" x2="240" y2="99" />
              <line x1="60" y1="0" x2="60" y2="132" />
              <line x1="120" y1="0" x2="120" y2="132" />
              <line x1="180" y1="0" x2="180" y2="132" />
            </g>
            <!-- Outer kinetic aura -->
            <circle cx="120" cy="66" r="50" fill="none" [attr.stroke]="'url(#' + gradId + ')'" stroke-width="1.5" stroke-dasharray="6 5" opacity="0.55" />
            <!-- Titanium reactive shield silhouette -->
            <path
              d="M120 14 L168 30 L164 74 C162 96 142 111 120 120 C98 111 78 96 76 74 L72 30 Z"
              [attr.fill]="'url(#' + bodyGradId + ')'"
              [attr.stroke]="'url(#' + gradId + ')'"
              stroke-width="3"
            />
            <!-- Inner armor plates -->
            <path
              d="M120 26 L154 38 L151 72 C149 88 136 99 120 107 C104 99 91 88 89 72 L86 38 Z"
              fill="rgba(16, 185, 129, 0.12)"
              stroke="#334155"
              stroke-width="1.5"
            />
            <!-- Hexagonal reactive core -->
            <polygon
              points="120,42 138,52 138,74 120,84 102,74 102,52"
              fill="#0f172a"
              [attr.stroke]="'url(#' + gradId + ')'"
              stroke-width="2.4"
            />
            <polygon
              points="120,51 130,57 130,69 120,75 110,69 110,57"
              [attr.fill]="'url(#' + gradId + ')'"
              opacity="0.88"
            />
            <!-- Side stabilizers -->
            <rect x="52" y="54" width="14" height="24" rx="4" fill="#334155" stroke="#64748b" stroke-width="1.5" />
            <rect x="174" y="54" width="14" height="24" rx="4" fill="#334155" stroke="#64748b" stroke-width="1.5" />
          </svg>
        }

        @case ('CHASIS') {
          <svg
            class="artwork-svg"
            viewBox="0 0 240 132"
            role="img"
            [attr.aria-label]="ariaLabel()"
          >
            <defs>
              <linearGradient [attr.id]="gradId" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#fbbf24" />
                <stop offset="100%" stop-color="#d97706" />
              </linearGradient>
              <linearGradient [attr.id]="bodyGradId" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#334155" />
                <stop offset="100%" stop-color="#1e293b" />
              </linearGradient>
            </defs>
            <g stroke="#1e293b" stroke-width="1" opacity="0.75">
              <line x1="0" y1="33" x2="240" y2="33" />
              <line x1="0" y1="66" x2="240" y2="66" />
              <line x1="0" y1="99" x2="240" y2="99" />
              <line x1="60" y1="0" x2="60" y2="132" />
              <line x1="120" y1="0" x2="120" y2="132" />
              <line x1="180" y1="0" x2="180" y2="132" />
            </g>
            <!-- Heavy shoulder pauldrons -->
            <path d="M52 38 L84 26 L90 66 L54 74 Z" [attr.fill]="'url(#' + bodyGradId + ')'" stroke="#94a3b8" stroke-width="2" />
            <path d="M188 38 L156 26 L150 66 L186 74 Z" [attr.fill]="'url(#' + bodyGradId + ')'" stroke="#94a3b8" stroke-width="2" />
            <!-- Hydraulic shoulder accents -->
            <rect x="60" y="42" width="18" height="7" rx="2" [attr.fill]="'url(#' + gradId + ')'" />
            <rect x="162" y="42" width="18" height="7" rx="2" [attr.fill]="'url(#' + gradId + ')'" />
            <!-- Armored mech torso -->
            <path
              d="M84 26 L156 26 L162 76 L142 104 L98 104 L78 76 Z"
              [attr.fill]="'url(#' + bodyGradId + ')'"
              [attr.stroke]="'url(#' + gradId + ')'"
              stroke-width="2.4"
            />
            <!-- Head / sensor visor -->
            <rect x="102" y="12" width="36" height="16" rx="4" fill="#0f172a" stroke="#94a3b8" stroke-width="1.6" />
            <rect x="108" y="17" width="24" height="6" rx="2" [attr.fill]="'url(#' + gradId + ')'" />
            <!-- Reactor chest core -->
            <polygon points="120,42 138,56 132,78 108,78 102,56" fill="#0f172a" stroke="#64748b" stroke-width="1.6" />
            <circle cx="120" cy="61" r="10" [attr.fill]="'url(#' + gradId + ')'" opacity="0.9" />
            <circle cx="120" cy="61" r="4" fill="#fef3c7" />
            <!-- Hip / leg mounting sockets -->
            <rect x="92" y="104" width="20" height="16" rx="3" fill="#334155" stroke="#64748b" stroke-width="1.5" />
            <rect x="128" y="104" width="20" height="16" rx="3" fill="#334155" stroke="#64748b" stroke-width="1.5" />
          </svg>
        }

        @case ('ACCESORIO') {
          <svg
            class="artwork-svg"
            viewBox="0 0 240 132"
            role="img"
            [attr.aria-label]="ariaLabel()"
          >
            <defs>
              <linearGradient [attr.id]="gradId" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#c4b5fd" />
                <stop offset="100%" stop-color="#7c3aed" />
              </linearGradient>
              <linearGradient [attr.id]="bodyGradId" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#1e293b" />
                <stop offset="100%" stop-color="#0f172a" />
              </linearGradient>
            </defs>
            <g stroke="#1e293b" stroke-width="1" opacity="0.75">
              <line x1="0" y1="33" x2="240" y2="33" />
              <line x1="0" y1="66" x2="240" y2="66" />
              <line x1="0" y1="99" x2="240" y2="99" />
              <line x1="60" y1="0" x2="60" y2="132" />
              <line x1="120" y1="0" x2="120" y2="132" />
              <line x1="180" y1="0" x2="180" y2="132" />
            </g>
            <!-- Circuit traces -->
            <path d="M36 46 H74 M36 86 H74 M166 46 H204 M166 86 H204" stroke="#6d28d9" stroke-width="2.5" stroke-linecap="round" />
            <circle cx="36" cy="46" r="4" fill="#a78bfa" />
            <circle cx="36" cy="86" r="4" fill="#a78bfa" />
            <circle cx="204" cy="46" r="4" fill="#a78bfa" />
            <circle cx="204" cy="86" r="4" fill="#a78bfa" />
            <!-- Overclock reactor housing -->
            <rect
              x="74"
              y="22"
              width="92"
              height="88"
              rx="14"
              [attr.fill]="'url(#' + bodyGradId + ')'"
              [attr.stroke]="'url(#' + gradId + ')'"
              stroke-width="2.6"
            />
            <!-- Turbine rings -->
            <circle cx="120" cy="66" r="30" fill="none" stroke="#475569" stroke-width="2" />
            <circle cx="120" cy="66" r="21" fill="none" [attr.stroke]="'url(#' + gradId + ')'" stroke-width="3" stroke-dasharray="12 6" />
            <!-- Lightning overclock glyph -->
            <path d="M124 46 L108 68 H120 L116 86 L132 64 H120 Z" [attr.fill]="'url(#' + gradId + ')'" />
          </svg>
        }
      }
    </div>
  `,
  styles: [
    `
      .artwork-frame {
        width: 100%;
        aspect-ratio: 240 / 132;
        border-radius: 10px;
        border: 1px solid rgba(59, 79, 117, 0.55);
        background: radial-gradient(circle at 50% 45%, #16233a 0%, #0b1220 100%);
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .artwork-svg {
        width: 100%;
        height: 100%;
        display: block;
      }
    `,
  ],
})
export class ItemArtworkComponent {
  readonly tipo = input.required<ItemTipo>();
  readonly nombre = input.required<string>();

  private readonly instanceId = nextSvgId++;
  readonly gradId = `item-grad-${this.instanceId}`;
  readonly bodyGradId = `item-body-${this.instanceId}`;

  readonly isIonVariant = computed(() =>
    this.nombre().toLowerCase().includes('ion')
  );

  readonly isAegisVariant = computed(() =>
    this.nombre().toLowerCase().includes('aegis')
  );

  readonly ariaLabel = computed(
    () => `Ilustración técnica de ${this.nombre()} (${this.tipo()})`
  );
}
