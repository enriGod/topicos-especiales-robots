export type ItemTipo = 'ARMA' | 'ESCUDO' | 'CHASIS' | 'ACCESORIO';

export type ItemTipoFilter = 'TODOS' | ItemTipo;

export type ActiveTab = 'catalogo' | 'transacciones' | 'top' | 'admin';

export interface CatalogItem {
  _id: string;
  nombre: string;
  tipo: ItemTipo;
  precio: number;
  fuerza: number;
  defensa: number;
  stock: number;
  descripcion: string;
  imagen_url: string;
  tags: string[];
}

export interface ItemDetail {
  _id: string;
  nombre: string;
  tipo: ItemTipo;
  precio: number;
  stock: number;
  descripcion: string;
  atributos: {
    fuerza: number;
    defensa: number;
  };
  imagen_url: string;
  tags: string[];
}

export interface CreateItemPayload {
  nombre: string;
  tipo: ItemTipo;
  precio: number;
  fuerza: number;
  defensa: number;
  stock: number;
  imagen_url?: string;
  descripcion?: string;
  tags?: string[];
}

export interface UpdateItemPayload {
  nombre?: string;
  precio?: number;
  stock?: number;
  fuerza?: number;
  defensa?: number;
  imagen_url?: string;
  descripcion?: string;
  tags?: string[];
  activo?: boolean;
}

export interface DeactivateItemResponse {
  mensaje: string;
  item_id: string;
}

export interface PurchasePayload {
  jugador_id: string;
  item_id: string;
  codigo_cupon?: string;
}

export interface PurchaseResponse {
  orden_id: string;
  estado: string;
  monto_cobrado: number;
  descuento_aplicado: number;
  item_nombre: string;
  nuevo_saldo: number | null;
}

export interface Transaccion {
  _id?: string;
  orden_id: string;
  jugador_id: string;
  item_id: string;
  item_nombre: string;
  monto: number;
  descuento_aplicado: number;
  codigo_cupon: string | null;
  estado: string;
  fecha: string;
}

export interface CreatePromocionPayload {
  codigo: string;
  porcentaje: number;
  valido_hasta: string;
  activa: boolean;
}

export interface Promocion {
  _id?: string;
  codigo: string;
  porcentaje: number;
  valido_hasta: string;
  activa: boolean;
  createdAt?: string;
}

export interface TopVentaStat {
  item_id: string;
  nombre: string;
  total_vendidos: number;
  ingresos_totales: number;
}

export interface PiezaInventario {
  item_id: string;
  nombre: string;
  tipo: string;
  fuerza: number;
  defensa: number;
  hp_actual: number;
  origen: string;
  precio_original: number;
  imagen_url: string;
}

export interface JugadorProfile {
  _id: string;
  slug?: string;
  nombre: string;
  nombre_usuario: string;
  saldo: number;
  bancarrota: boolean;
  avatar_url: string;
  inventario_piezas: PiezaInventario[];
}

export interface PilotPreset {
  id: string;
  label: string;
  alias: string;
}

export const PILOT_PRESETS: readonly PilotPreset[] = [
  {
    id: '650000000000000000000001',
    label: 'PilotoAlpha',
    alias: 'piloto-alpha',
  },
  {
    id: '650000000000000000000002',
    label: 'BotMaster',
    alias: 'bot-master',
  },
];

export const DEFAULT_PILOT_ID = PILOT_PRESETS[0].id;
export const PILOT_STORAGE_KEY = 'robots_jugador_id';
