export type CombateEstado = 'ESPERANDO_ALINEACION' | 'EN_CURSO' | 'FINALIZADO';
export type CombateFormato = 'BEST_OF_3' | 'BEST_OF_5' | 'SINGLE_ROUND';
export type ArenaTab = 'arena' | 'leaderboard' | 'torneos' | 'estadisticas';
export type ToastTone = 'info' | 'success' | 'warning' | 'error';

export interface PiezaEquipada {
  item_id?: string;
  _id?: string;
  nombre: string;
  tipo?: string;
  fuerza?: number;
  defensa?: number;
  precio?: number;
  precio_original?: number;
  hp_actual?: number;
  slot?: string;
  origen?: string;
}

export interface RobotEnCombate {
  robot_id: string;
  nombre_robot: string;
  tipo_chasis: string;
  fuerza_total: number;
  defensa_total: number;
  hp_actual: number;
  hp_inicial: number;
  precio_original?: number;
  imagen_url?: string;
  piezas_equipadas: PiezaEquipada[];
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
}

export interface JugadorPerfil {
  _id: string;
  slug?: string;
  nombre: string;
  nombre_usuario: string;
  saldo: number;
  bancarrota: boolean;
  avatar_url?: string;
}

export interface EmbargoDetectado {
  jugador_id: string;
  robot_id: string;
  nombre_robot: string;
  hp_final: number;
  precio_original: number;
  fuerza: number;
  defensa: number;
  imagen_url?: string;
  piezas_afectadas_ids?: string[];
}

export interface EventoCombate {
  turno: number;
  asalto: number;
  tipo: 'ATAQUE' | 'ALERTA' | 'API_WEBHOOK' | string;
  accion: string;
  certeza_rng?: number | null;
  defensa_rng?: number | null;
  dmg_bruto?: number | null;
  mitigacion?: number | null;
  dmg_neto?: number | null;
  frame_animacion_url?: string;
  timestamp?: string;
}

export interface WebhookResultado {
  evento: string;
  jugador_id?: string;
  robot_id?: string;
  ok?: boolean;
  status?: number;
  error?: string;
  url?: string;
  data?: unknown;
}

export interface CombateResumen {
  combate_id: string;
  _id?: string;
  jugador_1: string;
  jugador_2: string;
  jugador_1_id: string;
  jugador_2_id: string;
  jugador_1_nombre: string;
  jugador_2_nombre: string;
  formato: CombateFormato | string;
  estado: CombateEstado;
  alineacion_j1_lista: boolean;
  alineacion_j2_lista: boolean;
  ronda_actual: number;
  rondas_ganadas_j1: number;
  rondas_ganadas_j2: number;
  robot_j1: RobotEnCombate | null;
  robot_j2: RobotEnCombate | null;
  ganador_id: string | null;
  perdedor_id: string | null;
  embargos_detectados: EmbargoDetectado[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CombateDetalle extends CombateResumen {
  log_eventos: EventoCombate[];
  webhooks_resultados: WebhookResultado[];
}

export interface CrearCombateRequest {
  jugador_1_id: string;
  jugador_2_id: string;
  formato: CombateFormato;
  jugador_1_nombre?: string;
  jugador_2_nombre?: string;
}

export interface CrearCombateResponse {
  combate_id: string;
  estado: CombateEstado;
  formato: string;
  jugador_1_id: string;
  jugador_2_id: string;
  jugador_1_nombre: string;
  jugador_2_nombre: string;
}

export interface SeleccionarAlineacionRequest {
  jugador_id: string;
  robots_seleccionados_ids: string[];
  robots_snapshot?: Partial<RobotEnCombate>[];
}

export interface SeleccionarAlineacionResponse {
  listo: boolean;
  estado_combate: CombateEstado;
  robot_asignado: RobotEnCombate;
}

export interface RngOverride {
  t1_golpe?: number;
  t1_defensa?: number;
  t2_golpe?: number;
  t2_defensa?: number;
}

export interface EjecutarAsaltoRequest {
  numero_asalto?: number;
  rng_override?: RngOverride;
}

export interface EjecutarAsaltoResponse {
  numero_asalto: number;
  dmg_j1: number;
  dmg_j2: number;
  hp_j1: number;
  hp_j2: number;
  ganador_asalto: 'J1' | 'J2' | 'EMPATE';
  rondas_ganadas_j1: number;
  rondas_ganadas_j2: number;
  trigger_embargo_j1: boolean;
  trigger_embargo_j2: boolean;
  eventos_asalto: EventoCombate[];
  combate_listo_para_finalizar: boolean;
}

export interface FinalizarCombateResponse {
  combate_id: string;
  ganador: string;
  ganador_nombre: string;
  perdedor: string;
  perdedor_nombre: string;
  premio_victoria: number;
  premio_participacion: number;
  elo_actualizado: {
    ganador: { anterior: number; nuevo: number };
    perdedor: { anterior: number; nuevo: number };
  };
  embargos: boolean;
  embargos_detalle: EmbargoDetectado[];
  webhooks_resultados: WebhookResultado[];
}

export interface PartidoTorneo {
  llave_id: string;
  torneo: string;
  participante_1: string;
  participante_2: string;
  ganador: string | null;
  estado: string;
}

export interface RondaTorneo {
  ronda: string;
  numero_ronda: number;
  partidos: PartidoTorneo[];
}

export interface CrearTorneoRequest {
  nombre_torneo: string;
  max_robots: number;
  participantes: string[];
}

export interface TorneoResponse {
  torneo_id: string;
  nombre_torneo: string;
  max_robots: number;
  participantes: string[];
  llaves: RondaTorneo[];
  estado: string;
}

export interface PilotoLeaderboard {
  posicion: number;
  jugador_id: string;
  piloto_nombre: string;
  victorias: number;
  derrotas: number;
  elo_score: number;
  piezas_destruidas: number;
}

export interface EstadisticasCombates {
  total_peleas: number;
  peleas_finalizadas: number;
  peleas_activas: number;
  piezas_destruidas_total: number;
  dmg_promedio: number;
}

export interface PilotoPreset {
  jugador_id: string;
  nombre: string;
  alias: string;
  descripcion: string;
}

export interface CrossModuleLink {
  id: string;
  label: string;
  shortLabel: string;
  port: number;
  url: string;
  active: boolean;
}

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

export const SHOWCASE_COMBATE_ID = '650000000000000000000401';

export const PILOTOS_PRESET: readonly PilotoPreset[] = [
  {
    jugador_id: '650000000000000000000001',
    nombre: 'PilotoAlpha',
    alias: 'piloto-alpha',
    descripcion: 'MEGABOT-9000 (Fuerza 110 / Defensa 140)',
  },
  {
    jugador_id: '650000000000000000000002',
    nombre: 'BotMaster',
    alias: 'bot-master',
    descripcion: 'CHATARRA-01 (Chasis Nudo 25 / 20)',
  },
  {
    jugador_id: '650000000000000000000003',
    nombre: 'CyberValkyrie',
    alias: 'cyber-valkyrie',
    descripcion: 'Piloto Veterano ELO 1295',
  },
  {
    jugador_id: '650000000000000000000004',
    nombre: 'IronScrap',
    alias: 'iron-scrap',
    descripcion: 'Especialista en Chatarra ELO 1185',
  },
];

export const ROBOTS_FALLBACK_PRESETS: readonly RobotGaraje[] = [
  {
    robot_id: '650000000000000000000101',
    nombre_robot: 'MEGABOT-9000',
    tipo_chasis: 'Chasis Base + Equipamiento',
    fuerza_base: 25,
    defensa_base: 20,
    fuerza_total: 110,
    defensa_total: 140,
    hp_actual: 100,
    precio_original: 1550,
    imagen_url: '/assets/robots/megabot-9000.svg',
    piezas_equipadas: [
      {
        item_id: '650000000000000000000201',
        nombre: 'Laser Plasma X',
        tipo: 'ARMA',
        fuerza: 85,
        defensa: 0,
        precio: 450,
      },
      {
        item_id: '650000000000000000000202',
        nombre: 'Escudo Titan T1',
        tipo: 'ESCUDO',
        fuerza: 0,
        defensa: 120,
        precio: 600,
      },
    ],
  },
  {
    robot_id: '650000000000000000000102',
    nombre_robot: 'CHATARRA-01',
    tipo_chasis: 'Nudo',
    fuerza_base: 25,
    defensa_base: 20,
    fuerza_total: 25,
    defensa_total: 20,
    hp_actual: 100,
    precio_original: 500,
    imagen_url: '/assets/robots/chatarra-01.svg',
    piezas_equipadas: [],
  },
];
