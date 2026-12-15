import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  ChatarraItem,
  ChatarraItemDetalle,
  ComprarRequest,
  ComprarResponse,
  DesguazarResponse,
  EstadisticasChatarreria,
  HistorialEmbargo,
  JugadorPerfil,
  PujarRequest,
  PujarResponse,
  ReacondicionarRequest,
  ReacondicionarResponse,
  RecepcionDesechoRequest,
  RecepcionDesechoResponse,
  SubastaResumen,
  TipoChatarra,
} from '../models/chatarreria.models';

@Injectable({ providedIn: 'root' })
export class ChatarreriaApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/v1/chatarreria';
  private readonly jugadoresUrl = '/api/v1/jugadores';

  // 1. GET /api/v1/chatarreria/inventario
  getInventario(filters?: {
    tipo?: TipoChatarra | '';
    q?: string;
    incluir_todos?: boolean;
  }): Observable<ChatarraItem[]> {
    let params = new HttpParams();
    if (filters?.tipo) {
      params = params.set('tipo', filters.tipo);
    }
    if (filters?.q?.trim()) {
      params = params.set('q', filters.q.trim());
    }
    if (filters?.incluir_todos) {
      params = params.set('incluir_todos', 'true');
    }
    return this.http.get<ChatarraItem[]>(`${this.baseUrl}/inventario`, { params });
  }

  // 2. GET /api/v1/chatarreria/inventario/:id
  getInventarioDetalle(id: string): Observable<ChatarraItemDetalle> {
    return this.http.get<ChatarraItemDetalle>(
      `${this.baseUrl}/inventario/${encodeURIComponent(id)}`
    );
  }

  // 3. POST /api/v1/chatarreria/recepcion-desecho
  registrarRecepcionDesecho(
    payload: RecepcionDesechoRequest
  ): Observable<RecepcionDesechoResponse> {
    return this.http.post<RecepcionDesechoResponse>(
      `${this.baseUrl}/recepcion-desecho`,
      payload
    );
  }

  // 4. POST /api/v1/chatarreria/comprar
  comprarItem(payload: ComprarRequest): Observable<ComprarResponse> {
    return this.http.post<ComprarResponse>(`${this.baseUrl}/comprar`, payload);
  }

  // 5. POST /api/v1/chatarreria/reacondicionar
  reacondicionarItem(payload: ReacondicionarRequest): Observable<ReacondicionarResponse> {
    return this.http.post<ReacondicionarResponse>(`${this.baseUrl}/reacondicionar`, payload);
  }

  // 6. GET /api/v1/chatarreria/subastas
  getSubastas(incluirTodas = false): Observable<SubastaResumen[]> {
    let params = new HttpParams();
    if (incluirTodas) {
      params = params.set('incluir_todas', 'true');
    }
    return this.http.get<SubastaResumen[]>(`${this.baseUrl}/subastas`, { params });
  }

  // 7. POST /api/v1/chatarreria/subastas/pujar
  pujarSubasta(payload: PujarRequest): Observable<PujarResponse> {
    return this.http.post<PujarResponse>(`${this.baseUrl}/subastas/pujar`, payload);
  }

  // 8. GET /api/v1/chatarreria/historial-embargos
  getHistorialEmbargos(): Observable<HistorialEmbargo[]> {
    return this.http.get<HistorialEmbargo[]>(`${this.baseUrl}/historial-embargos`);
  }

  // 9. DELETE /api/v1/chatarreria/desguazar/:id
  desguazarItem(id: string): Observable<DesguazarResponse> {
    return this.http.delete<DesguazarResponse>(
      `${this.baseUrl}/desguazar/${encodeURIComponent(id)}`
    );
  }

  // 10. GET /api/v1/chatarreria/estadisticas
  getEstadisticas(): Observable<EstadisticasChatarreria> {
    return this.http.get<EstadisticasChatarreria>(`${this.baseUrl}/estadisticas`);
  }

  // Integración Módulo 3: GET /api/v1/jugadores/:id
  getJugador(jugadorId: string): Observable<JugadorPerfil> {
    return this.http.get<JugadorPerfil>(
      `${this.jugadoresUrl}/${encodeURIComponent(jugadorId)}`
    );
  }
}
