import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CatalogItem,
  CreateItemPayload,
  CreatePromocionPayload,
  DeactivateItemResponse,
  ItemDetail,
  JugadorProfile,
  Promocion,
  PurchasePayload,
  PurchaseResponse,
  TopVentaStat,
  Transaccion,
  UpdateItemPayload,
} from '../models/tienda.models';

@Injectable({
  providedIn: 'root',
})
export class TiendaApiService {
  private readonly http = inject(HttpClient);
  private readonly tiendaBase = '/api/v1/tienda';
  private readonly jugadoresBase = '/api/v1/jugadores';

  getItems(filters?: { tipo?: string; q?: string; tag?: string }): Observable<CatalogItem[]> {
    let params = new HttpParams();
    if (filters?.tipo && filters.tipo !== 'TODOS') {
      params = params.set('tipo', filters.tipo);
    }
    if (filters?.q && filters.q.trim()) {
      params = params.set('q', filters.q.trim());
    }
    if (filters?.tag && filters.tag.trim()) {
      params = params.set('tag', filters.tag.trim());
    }
    return this.http.get<CatalogItem[]>(`${this.tiendaBase}/items`, { params });
  }

  getItemDetail(id: string): Observable<ItemDetail> {
    return this.http.get<ItemDetail>(`${this.tiendaBase}/items/${encodeURIComponent(id)}`);
  }

  createItem(payload: CreateItemPayload): Observable<CatalogItem> {
    return this.http.post<CatalogItem>(`${this.tiendaBase}/items`, payload);
  }

  updateItem(
    id: string,
    payload: UpdateItemPayload
  ): Observable<CatalogItem & { activo?: boolean }> {
    return this.http.put<CatalogItem & { activo?: boolean }>(
      `${this.tiendaBase}/items/${encodeURIComponent(id)}`,
      payload
    );
  }

  deactivateItem(id: string): Observable<DeactivateItemResponse> {
    return this.http.delete<DeactivateItemResponse>(
      `${this.tiendaBase}/items/${encodeURIComponent(id)}`
    );
  }

  comprarItem(payload: PurchasePayload): Observable<PurchaseResponse> {
    return this.http.post<PurchaseResponse>(`${this.tiendaBase}/comprar`, payload);
  }

  getTransacciones(limit?: number): Observable<Transaccion[]> {
    let params = new HttpParams();
    if (typeof limit === 'number' && limit > 0) {
      params = params.set('limit', String(limit));
    }
    return this.http.get<Transaccion[]>(`${this.tiendaBase}/transacciones`, { params });
  }

  getTransaccionesJugador(jugadorId: string): Observable<Transaccion[]> {
    return this.http.get<Transaccion[]>(
      `${this.tiendaBase}/transacciones/jugador/${encodeURIComponent(jugadorId)}`
    );
  }

  createPromocion(payload: CreatePromocionPayload): Observable<Promocion> {
    return this.http.post<Promocion>(`${this.tiendaBase}/promociones`, payload);
  }

  getTopEstadisticas(limit = 10): Observable<TopVentaStat[]> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<TopVentaStat[]>(`${this.tiendaBase}/estadisticas/top`, { params });
  }

  getJugador(jugadorId: string): Observable<JugadorProfile> {
    return this.http.get<JugadorProfile>(
      `${this.jugadoresBase}/${encodeURIComponent(jugadorId)}`
    );
  }
}

export function extractApiError(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'No se pudo conectar con el servidor. Verifica que el microservicio esté activo.';
    }
    const body = err.error;
    if (body && typeof body === 'object') {
      const record = body as Record<string, unknown>;
      const primary =
        typeof record['error'] === 'string' && record['error'].trim()
          ? record['error'].trim()
          : typeof record['mensaje'] === 'string' && record['mensaje'].trim()
            ? record['mensaje'].trim()
            : '';
      const detail =
        typeof record['detalle'] === 'string' && record['detalle'].trim()
          ? record['detalle'].trim()
          : '';
      if (primary && detail) {
        return `${primary} (${detail})`;
      }
      if (primary) {
        return primary;
      }
    }
    if (typeof body === 'string' && body.trim()) {
      return body.trim();
    }
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  return fallback;
}
