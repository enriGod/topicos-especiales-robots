import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import {
  CombateDetalle,
  CombateResumen,
  CrearCombateRequest,
  CrearCombateResponse,
  CrearTorneoRequest,
  EjecutarAsaltoRequest,
  EjecutarAsaltoResponse,
  EstadisticasCombates,
  EventoCombate,
  FinalizarCombateResponse,
  JugadorPerfil,
  PilotoLeaderboard,
  RobotGaraje,
  SeleccionarAlineacionRequest,
  SeleccionarAlineacionResponse,
  TorneoResponse,
} from '../models/arena.models';

@Injectable({
  providedIn: 'root',
})
export class ArenaApiService {
  private readonly http = inject(HttpClient);
  private readonly arenaBase = '/api/v1/arena';
  private readonly garajeBase = '/api/v1/jugadores';

  // 1. POST /api/v1/arena/combates/crear
  crearCombate(payload: CrearCombateRequest): Observable<CrearCombateResponse> {
    return this.http
      .post<CrearCombateResponse>(`${this.arenaBase}/combates/crear`, payload)
      .pipe(catchError(this.handleError));
  }

  // 2. POST /api/v1/arena/combates/:id/seleccionar-alineacion
  seleccionarAlineacion(
    combateId: string,
    payload: SeleccionarAlineacionRequest
  ): Observable<SeleccionarAlineacionResponse> {
    return this.http
      .post<SeleccionarAlineacionResponse>(
        `${this.arenaBase}/combates/${encodeURIComponent(combateId)}/seleccionar-alineacion`,
        payload
      )
      .pipe(catchError(this.handleError));
  }

  // 3. GET /api/v1/arena/combates/activos
  listarCombates(incluirFinalizados = true): Observable<CombateResumen[]> {
    const query = incluirFinalizados ? '?incluir_finalizados=true' : '';
    return this.http
      .get<CombateResumen[]>(`${this.arenaBase}/combates/activos${query}`)
      .pipe(catchError(this.handleError));
  }

  // 4. GET /api/v1/arena/combates/:id
  obtenerCombate(combateId: string): Observable<CombateDetalle> {
    return this.http
      .get<CombateDetalle>(`${this.arenaBase}/combates/${encodeURIComponent(combateId)}`)
      .pipe(catchError(this.handleError));
  }

  // 5. POST /api/v1/arena/combates/:id/ejecutar-asalto
  ejecutarAsalto(
    combateId: string,
    payload: EjecutarAsaltoRequest = {}
  ): Observable<EjecutarAsaltoResponse> {
    return this.http
      .post<EjecutarAsaltoResponse>(
        `${this.arenaBase}/combates/${encodeURIComponent(combateId)}/ejecutar-asalto`,
        payload
      )
      .pipe(catchError(this.handleError));
  }

  // 6. POST /api/v1/arena/combates/:id/finalizar
  finalizarCombate(combateId: string): Observable<FinalizarCombateResponse> {
    return this.http
      .post<FinalizarCombateResponse>(
        `${this.arenaBase}/combates/${encodeURIComponent(combateId)}/finalizar`,
        {}
      )
      .pipe(catchError(this.handleError));
  }

  // 7. GET /api/v1/arena/combates/:id/log-eventos
  obtenerLogEventos(combateId: string): Observable<EventoCombate[]> {
    return this.http
      .get<EventoCombate[]>(
        `${this.arenaBase}/combates/${encodeURIComponent(combateId)}/log-eventos`
      )
      .pipe(catchError(this.handleError));
  }

  // 8. POST /api/v1/arena/torneos/crear
  crearTorneo(payload: CrearTorneoRequest): Observable<TorneoResponse> {
    return this.http
      .post<TorneoResponse>(`${this.arenaBase}/torneos/crear`, payload)
      .pipe(catchError(this.handleError));
  }

  // 9. GET /api/v1/arena/leaderboard
  obtenerLeaderboard(): Observable<PilotoLeaderboard[]> {
    return this.http
      .get<PilotoLeaderboard[]>(`${this.arenaBase}/leaderboard`)
      .pipe(catchError(this.handleError));
  }

  // 10. GET /api/v1/arena/estadisticas/combates
  obtenerEstadisticas(): Observable<EstadisticasCombates> {
    return this.http
      .get<EstadisticasCombates>(`${this.arenaBase}/estadisticas/combates`)
      .pipe(catchError(this.handleError));
  }

  // Cross-module Garaje: GET /api/v1/jugadores/:id/garaje
  obtenerRobotsGaraje(jugadorId: string): Observable<RobotGaraje[]> {
    return this.http
      .get<RobotGaraje[]>(`${this.garajeBase}/${encodeURIComponent(jugadorId)}/garaje`)
      .pipe(catchError(this.handleError));
  }

  // Cross-module Garaje: GET /api/v1/jugadores/:id
  obtenerPerfilJugador(jugadorId: string): Observable<JugadorPerfil> {
    return this.http
      .get<JugadorPerfil>(`${this.garajeBase}/${encodeURIComponent(jugadorId)}`)
      .pipe(catchError(this.handleError));
  }

  private handleError(err: HttpErrorResponse): Observable<never> {
    let message = 'No se pudo completar la operación con la Arena API.';
    if (err.error && typeof err.error === 'object' && 'error' in err.error) {
      const apiErr = (err.error as { error?: unknown }).error;
      if (typeof apiErr === 'string' && apiErr.trim()) {
        message = apiErr;
      }
    } else if (err.status === 0) {
      message = 'No hay conexión con el servidor backend (verifica el puerto 3004 / proxy).';
    } else if (typeof err.message === 'string' && err.message) {
      message = err.message;
    }
    return throwError(() => new Error(message));
  }
}
