export type TipoChatarra = 'ARMA' | 'ESCUDO' | 'CHASIS' | 'ROBOT' | 'PIEZA';

export type EstadoChatarra = 'DISPONIBLE' | 'VENDIDO' | 'DESGUAZADO' | 'EN_SUBASTA';

export type EstadoSubasta = 'ACTIVA' | 'FINALIZADA';

export type TabKey = 'remates' | 'subastas' | 'embargos' | 'metricas';

export interface ChatarraItem {
  _id: string;
  nombre: string;
  tipo: TipoChatarra;
  precio: number;
  precio_original: number;
  hp_restante: number;
  foto_estado_url: string;
  orig: string;
  dueno_anterior: string;
  dueno_anterior_id: string | null;
  fuerza: number;
  defensa: number;
  estado: EstadoChatarra;
}

export interface ChatarraItemDetalle extends ChatarraItem {
  combate_origen: string | null;
  devaluacion_formula: string;
}

export interface RecepcionDesechoRequest {
  origen: string;
  tipo: TipoChatarra;
  dueno_anterior_id?: string;
  dueno_anterior?: string;
  nombre_robot: string;
  hp_final: number;
  foto_estado_url?: string;
  precio_original: number;
  combate_origen?: string;
  fuerza?: number;
  defensa?: number;
  subastar?: boolean;
}

export interface RecepcionDesechoResponse extends ChatarraItemDetalle {
  chatarra_id: string;
  item: ChatarraItemDetalle;
  precio_chatarra: number;
  subasta?: SubastaResumen;
}

export interface ComprarRequest {
  jugador_id: string;
  chatarra_id: string;
}

export interface ComprarResponse {
  status: string;
  monto_pagado: number;
  chatarra_id: string;
  item: ChatarraItemDetalle;
  nuevo_saldo: number | null;
}

export interface ReacondicionarRequest {
  chatarra_id: string;
  porcentaje_a_reparar: number;
  jugador_id?: string;
}

export interface ReacondicionarResponse {
  chatarra_id: string;
  nueva_vida: number;
  costo: number;
  nuevo_precio: number;
  porcentaje_reparado?: number;
  devaluacion_formula?: string;
  nuevo_saldo?: number | null;
}

export interface SubastaResumen {
  subasta_id: string;
  chatarra_id: string | null;
  nombre_robot: string;
  hp_restante: number;
  puja_actual: number;
  postor_actual_id: string | null;
  avatar_url: string;
  pujas_count: number;
  estado: EstadoSubasta;
  cierra_en: string;
}

export interface PujarRequest {
  subasta_id: string;
  jugador_id: string;
  monto_puja: number;
}

export interface PujarResponse {
  subasta_id: string;
  puja_actual: number;
  postor_actual_id: string;
  pujas_count: number;
  mensaje: string;
}

export interface HistorialEmbargo {
  _id: string;
  fecha: string;
  jugador_afectado: string;
  item_nombre: string;
  tipo: string;
  origen: string;
  hp_final: number;
  combate_origen: string | null;
  precio_asignado: number;
}

export interface DesguazarResponse {
  item_desguazado_id: string;
  piezas_obtenidas: ChatarraItemDetalle[];
  convertidas_a_inventario: boolean;
}

export interface EstadisticasChatarreria {
  piezas_recicladas_total: number;
  ingresos_totales: number;
  embargos_recibidos: number;
  subastas_activas: number;
  disponibles_actuales: number;
}

export interface JugadorPerfil {
  _id: string;
  slug?: string;
  nombre: string;
  nombre_usuario?: string;
  saldo: number;
  bancarrota: boolean;
  avatar_url?: string;
  inventario_piezas?: unknown[];
}

export interface PilotoPreset {
  id: string;
  nombre: string;
  slug: string;
}

export const PILOTOS_PRESET: readonly PilotoPreset[] = [
  {
    id: '650000000000000000000001',
    nombre: 'PilotoAlpha',
    slug: 'piloto-alpha',
  },
  {
    id: '650000000000000000000002',
    nombre: 'BotMaster',
    slug: 'bot-master',
  },
] as const;

export const STORAGE_JUGADOR_KEY = 'robots_jugador_id';

export const TIPOS_CHATARRA: readonly TipoChatarra[] = [
  'ARMA',
  'CHASIS',
  'ESCUDO',
  'ROBOT',
  'PIEZA',
] as const;

export function resolverNombrePiloto(id: string | null | undefined): string {
  if (!id) return 'Sin postor';
  const preset = PILOTOS_PRESET.find((p) => p.id === id || p.slug === id);
  return preset ? preset.nombre : id;
}

export function previewDevaluacion(precioOriginal: number, hpFinal: number): {
  precio: number;
  formula: string;
} {
  const base = Number.isFinite(precioOriginal) && precioOriginal >= 0 ? precioOriginal : 0;
  const hp = Number.isFinite(hpFinal)
    ? Number(Math.max(0, Math.min(100, hpFinal)).toFixed(2))
    : 0;
  const precio = Number((base * 0.5 * (hp / 100)).toFixed(2));
  const formula = `$${base} × 50% (base) × ${hp}% HP = $${precio.toFixed(2)}`;
  return { precio, formula };
}

export function previewReacondicionamiento(
  item: Pick<ChatarraItem, 'hp_restante' | 'precio_original'>,
  porcentajeSolicitado: number
): {
  efectivo: number;
  nuevaVida: number;
  costo: number;
  nuevoPrecio: number;
  formula: string;
} {
  const hpActual = Number(item.hp_restante ?? 0);
  const precioOriginal = Number(item.precio_original ?? 500);
  const solicitado = Math.max(0, Number(porcentajeSolicitado) || 0);
  const maximoReparable = Math.max(0, 100 - hpActual);
  const efectivo = Number(Math.min(solicitado, maximoReparable).toFixed(2));
  const nuevaVida = Number((hpActual + efectivo).toFixed(2));
  const costo =
    efectivo === 0
      ? 0
      : Number(Math.max(5, precioOriginal * 0.006 * efectivo).toFixed(2));
  const { precio: nuevoPrecio, formula } = previewDevaluacion(precioOriginal, nuevaVida);
  return { efectivo, nuevaVida, costo, nuevoPrecio, formula };
}
