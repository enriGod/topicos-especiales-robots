export type TipoOperacionFinanciera =
  | 'ABONO'
  | 'INYECCION'
  | 'PREMIO_VICTORIA'
  | 'PREMIO_PARTICIPACION'
  | 'REEMBOLSO'
  | 'COBRO'
  | 'COMPRA'
  | 'REPARACION'
  | 'PUJA';

export type TipoChasis = 'NUDO' | 'PESADO' | 'ÁGIL';
export type AccionEquipar = 'EQUIPAR' | 'DESEQUIPAR';
export type TipoEmbargo = 'ROBOT' | 'PIEZA' | 'AMBOS';
export type OrigenCompra = 'TIENDA' | 'CHATARRERIA';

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

export interface PiezaEquipada {
  item_id: string;
  nombre: string;
  tipo: string;
  fuerza: number;
  defensa: number;
  hp_actual: number;
  slot: string;
  origen?: string;
  precio_original?: number;
  imagen_url?: string;
}

export interface MovimientoFinanciero {
  tipo_operacion: string;
  monto: number;
  saldo_resultante: number;
  detalle: string;
  fecha?: string;
}

export interface JugadorPerfil {
  _id: string;
  slug: string;
  nombre: string;
  nombre_usuario: string;
  saldo: number;
  bancarrota: boolean;
  avatar_url: string;
  inventario_piezas: PiezaInventario[];
  historial_financiero: MovimientoFinanciero[];
}

export interface RobotGaraje {
  robot_id: string;
  nombre_robot: string;
  tipo_chasis: string;
  fuerza_base: number;
  defensa_base: number;
  fuerza_total: number;
  defensa_total: number;
  hp_actual: number;
  precio_original: number;
  imagen_url: string;
  piezas_equipadas: PiezaEquipada[];
  estado?: 'ACTIVO' | 'EMBARGADO' | 'DESCARTADO';
}

export interface RobotDetalle extends RobotGaraje {
  estado: 'ACTIVO' | 'EMBARGADO' | 'DESCARTADO';
  jugador_id?: string;
}

export interface RegistroJugadorPayload {
  nombre_usuario: string;
  avatar_url?: string;
}

export interface RegistroJugadorResponse {
  jugador_id: string;
  slug: string;
  nombre_usuario: string;
  saldo_inicial: number;
  avatar_url: string;
}

export interface ActualizarSaldoPayload {
  tipo_operacion: TipoOperacionFinanciera;
  monto: number;
  detalle?: string;
}

export interface ActualizarSaldoResponse {
  nuevo_saldo: number;
  bancarrota: boolean;
  tipo_operacion: string;
  monto: number;
}

export interface CrearRobotPayload {
  nombre_robot: string;
  tipo_chasis: string;
  fuerza_base?: number;
  defensa_base?: number;
  precio_original?: number;
  imagen_url?: string;
}

export interface EquiparPiezaPayload {
  item_id: string;
  accion: AccionEquipar;
  item_meta?: Partial<PiezaEquipada>;
}

export interface EquiparPiezaResponse {
  robot_id: string;
  nueva_fuerza: number;
  nueva_defensa: number;
  piezas_equipadas: PiezaEquipada[];
  inventario_piezas: PiezaInventario[];
}

export interface DescartarRobotResponse {
  mensaje: string;
  reembolso_monto: number;
  nuevo_saldo: number;
}

export interface EmbargoPiezasPayload {
  tipo_embargo?: TipoEmbargo;
  robot_id: string;
  piezas_afectadas_ids?: string[];
}

export interface EmbargoPiezasResponse {
  status: string;
  tipo_embargo: string;
  robot_id: string;
  items_removidos: string[];
  bancarrota: boolean;
}

export interface ComprarItemPayload {
  origen: OrigenCompra;
  item_id: string;
  monto: number;
  item_meta?: {
    nombre?: string;
    tipo?: string;
    fuerza?: number;
    defensa?: number;
    hp_actual?: number;
    precio_original?: number;
    imagen_url?: string;
  };
}

export interface ComprarItemResponse {
  nuevo_saldo: number;
  origen: OrigenCompra;
  item_id: string;
  item_agregado: PiezaInventario;
  bancarrota: boolean;
}

export interface PilotOption {
  id: string;
  nombre: string;
  slug: string;
}

export const DEFAULT_PILOTS: readonly PilotOption[] = [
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

export const CREDIT_OPERATIONS = new Set<string>([
  'ABONO',
  'INYECCION',
  'PREMIO_VICTORIA',
  'PREMIO_PARTICIPACION',
  'REEMBOLSO',
]);

export interface ChasisPreset {
  tipo: TipoChasis;
  etiqueta: string;
  descripcion: string;
  fuerza_base: number;
  defensa_base: number;
  precio_original: number;
}

export const CHASIS_PRESETS: readonly ChasisPreset[] = [
  {
    tipo: 'NUDO',
    etiqueta: 'Chasis Nudo (Estándar)',
    descripcion: 'Equilibrado y normativo (Fuerza 20–30, Defensa 15–25).',
    fuerza_base: 25,
    defensa_base: 20,
    precio_original: 500,
  },
  {
    tipo: 'PESADO',
    etiqueta: 'Chasis Pesado (Blindado)',
    descripcion: 'Armadura reforzada de alto tonelaje y alta durabilidad.',
    fuerza_base: 40,
    defensa_base: 35,
    precio_original: 1200,
  },
  {
    tipo: 'ÁGIL',
    etiqueta: 'Chasis Ágil (Interceptor)',
    descripcion: 'Perfil aerodinámico ligero con impulsores vectoriales.',
    fuerza_base: 35,
    defensa_base: 18,
    precio_original: 750,
  },
] as const;
