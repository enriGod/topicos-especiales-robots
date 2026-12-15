import { Injectable, computed, inject, signal } from '@angular/core';
import { ArenaApiService } from './arena-api.service';
import {
  CrossModuleLink,
  JugadorPerfil,
  PILOTOS_PRESET,
} from '../models/arena.models';

const STORAGE_KEY = 'robots_jugador_id';
const DEFAULT_JUGADOR_ID = PILOTOS_PRESET[0].jugador_id;

@Injectable({
  providedIn: 'root',
})
export class PilotContextService {
  private readonly api = inject(ArenaApiService);

  readonly jugadorId = signal<string>(this.resolveInitialJugadorId());
  readonly perfil = signal<JugadorPerfil | null>(null);
  readonly perfilCargando = signal<boolean>(false);

  readonly pilotoNombre = computed<string>(() => {
    const profile = this.perfil();
    if (profile?.nombre_usuario) return profile.nombre_usuario;
    if (profile?.nombre) return profile.nombre;
    const id = this.jugadorId();
    const preset = PILOTOS_PRESET.find((p) => p.jugador_id === id || p.alias === id);
    return preset ? preset.nombre : id;
  });

  readonly saldoActual = computed<number | null>(() => {
    const profile = this.perfil();
    return profile && typeof profile.saldo === 'number' ? profile.saldo : null;
  });

  readonly crossModuleLinks = computed<CrossModuleLink[]>(() => {
    const id = encodeURIComponent(this.jugadorId());
    const protocol = typeof window !== 'undefined' ? window.location.protocol : 'http:';
    const host = typeof window !== 'undefined' ? window.location.hostname || 'localhost' : 'localhost';

    return [
      {
        id: 'tienda',
        label: 'Tienda Oficial',
        shortLabel: 'Tienda 4201',
        port: 4201,
        url: `${protocol}//${host}:4201/?jugador_id=${id}`,
        active: false,
      },
      {
        id: 'chatarreria',
        label: 'La Chatarrería',
        shortLabel: 'Chatarrería 4202',
        port: 4202,
        url: `${protocol}//${host}:4202/?jugador_id=${id}`,
        active: false,
      },
      {
        id: 'garaje',
        label: 'Garaje y Finanzas',
        shortLabel: 'Garaje 4203',
        port: 4203,
        url: `${protocol}//${host}:4203/?jugador_id=${id}`,
        active: false,
      },
      {
        id: 'arena',
        label: 'Arena de Combate',
        shortLabel: 'Arena 4204',
        port: 4204,
        url: `${protocol}//${host}:4204/?jugador_id=${id}`,
        active: true,
      },
    ];
  });

  constructor() {
    this.persistJugadorId(this.jugadorId());
    this.refreshPerfil();
  }

  setJugadorId(rawId: string): void {
    const trimmed = rawId.trim();
    if (!trimmed) return;
    this.jugadorId.set(trimmed);
    this.persistJugadorId(trimmed);
    this.refreshPerfil();
  }

  refreshPerfil(): void {
    const id = this.jugadorId();
    this.perfilCargando.set(true);
    this.api.obtenerPerfilJugador(id).subscribe({
      next: (data) => {
        this.perfil.set(data);
        this.perfilCargando.set(false);
      },
      error: () => {
        this.perfil.set(null);
        this.perfilCargando.set(false);
      },
    });
  }

  private resolveInitialJugadorId(): string {
    if (typeof window === 'undefined') {
      return DEFAULT_JUGADOR_ID;
    }

    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get('jugador_id')?.trim();
      if (fromQuery) {
        return fromQuery;
      }
    } catch {
      // Ignore malformed URL search
    }

    try {
      const fromStorage = window.localStorage.getItem(STORAGE_KEY)?.trim();
      if (fromStorage) {
        return fromStorage;
      }
    } catch {
      // Ignore storage access restriction
    }

    return DEFAULT_JUGADOR_ID;
  }

  private persistJugadorId(id: string): void {
    if (typeof window === 'undefined') return;

    try {
      window.localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // Ignore storage quota or private mode errors
    }

    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('jugador_id') !== id) {
        url.searchParams.set('jugador_id', id);
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // Ignore history API restrictions
    }
  }
}
