import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ActualizarSaldoPayload,
  ActualizarSaldoResponse,
  ComprarItemPayload,
  ComprarItemResponse,
  CrearRobotPayload,
  DescartarRobotResponse,
  EmbargoPiezasPayload,
  EmbargoPiezasResponse,
  EquiparPiezaPayload,
  EquiparPiezaResponse,
  JugadorPerfil,
  RegistroJugadorPayload,
  RegistroJugadorResponse,
  RobotDetalle,
  RobotGaraje,
} from '../models/garaje.models';

@Injectable({
  providedIn: 'root',
})
export class GarajeApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/jugadores';

  /** 1. POST /api/v1/jugadores/registro */
  registrarJugador(payload: RegistroJugadorPayload): Observable<RegistroJugadorResponse> {
    return this.http.post<RegistroJugadorResponse>(`${this.baseUrl}/registro`, payload);
  }

  /** 2. GET /api/v1/jugadores/:id */
  obtenerJugador(jugadorId: string): Observable<JugadorPerfil> {
    return this.http.get<JugadorPerfil>(`${this.baseUrl}/${encodeURIComponent(jugadorId)}`);
  }

  /** 3. PUT /api/v1/jugadores/:id/saldo */
  actualizarSaldo(
    jugadorId: string,
    payload: ActualizarSaldoPayload
  ): Observable<ActualizarSaldoResponse> {
    return this.http.put<ActualizarSaldoResponse>(
      `${this.baseUrl}/${encodeURIComponent(jugadorId)}/saldo`,
      payload
    );
  }

  /** 4. GET /api/v1/jugadores/:id/garaje */
  obtenerGaraje(jugadorId: string): Observable<RobotGaraje[]> {
    return this.http.get<RobotGaraje[]>(`${this.baseUrl}/${encodeURIComponent(jugadorId)}/garaje`);
  }

  /** 5. POST /api/v1/jugadores/:id/robots */
  crearRobot(jugadorId: string, payload: CrearRobotPayload): Observable<RobotDetalle> {
    return this.http.post<RobotDetalle>(
      `${this.baseUrl}/${encodeURIComponent(jugadorId)}/robots`,
      payload
    );
  }

  /** 6. GET /api/v1/jugadores/:id/robots/:r_id */
  obtenerRobotDetalle(jugadorId: string, robotId: string): Observable<RobotDetalle> {
    return this.http.get<RobotDetalle>(
      `${this.baseUrl}/${encodeURIComponent(jugadorId)}/robots/${encodeURIComponent(robotId)}`
    );
  }

  /** 7. POST /api/v1/jugadores/:id/robots/:r_id/equipar */
  equiparPieza(
    jugadorId: string,
    robotId: string,
    payload: EquiparPiezaPayload
  ): Observable<EquiparPiezaResponse> {
    return this.http.post<EquiparPiezaResponse>(
      `${this.baseUrl}/${encodeURIComponent(jugadorId)}/robots/${encodeURIComponent(robotId)}/equipar`,
      payload
    );
  }

  /** 8. DELETE /api/v1/jugadores/:id/robots/:r_id */
  descartarRobot(jugadorId: string, robotId: string): Observable<DescartarRobotResponse> {
    return this.http.delete<DescartarRobotResponse>(
      `${this.baseUrl}/${encodeURIComponent(jugadorId)}/robots/${encodeURIComponent(robotId)}`
    );
  }

  /** 9. POST /api/v1/jugadores/:id/embargo-piezas */
  ejecutarEmbargo(
    jugadorId: string,
    payload: EmbargoPiezasPayload
  ): Observable<EmbargoPiezasResponse> {
    return this.http.post<EmbargoPiezasResponse>(
      `${this.baseUrl}/${encodeURIComponent(jugadorId)}/embargo-piezas`,
      payload
    );
  }

  /** 10. POST /api/v1/jugadores/:id/comprar-item */
  comprarItem(jugadorId: string, payload: ComprarItemPayload): Observable<ComprarItemResponse> {
    return this.http.post<ComprarItemResponse>(
      `${this.baseUrl}/${encodeURIComponent(jugadorId)}/comprar-item`,
      payload
    );
  }
}
