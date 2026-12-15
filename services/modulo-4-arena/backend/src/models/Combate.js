import mongoose from 'mongoose';

const robotEnCombateSchema = new mongoose.Schema(
  {
    robot_id: { type: String, required: true },
    nombre_robot: { type: String, required: true },
    tipo_chasis: { type: String, default: 'Nudo' },
    fuerza_total: { type: Number, required: true, default: 25 },
    defensa_total: { type: Number, required: true, default: 20 },
    hp_actual: { type: Number, required: true, default: 100 },
    hp_inicial: { type: Number, required: true, default: 100 },
    precio_original: { type: Number, default: 500 },
    imagen_url: { type: String, default: '' },
    piezas_equipadas: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { _id: false }
);

const embargoDetectadoSchema = new mongoose.Schema(
  {
    jugador_id: { type: String, required: true },
    robot_id: { type: String, required: true },
    nombre_robot: { type: String, required: true },
    hp_final: { type: Number, required: true },
    precio_original: { type: Number, default: 500 },
    fuerza: { type: Number, default: 25 },
    defensa: { type: Number, default: 20 },
    imagen_url: { type: String, default: '' },
  },
  { _id: false }
);

const eventoCombateSchema = new mongoose.Schema(
  {
    turno: { type: Number, required: true },
    asalto: { type: Number, required: true },
    tipo: { type: String, default: 'ATAQUE' },
    accion: { type: String, required: true },
    certeza_rng: { type: Number, default: null },
    defensa_rng: { type: Number, default: null },
    dmg_bruto: { type: Number, default: null },
    mitigacion: { type: Number, default: null },
    dmg_neto: { type: Number, default: null },
    frame_animacion_url: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const combateSchema = new mongoose.Schema(
  {
    jugador_1_id: { type: String, required: true, index: true },
    jugador_2_id: { type: String, required: true, index: true },
    jugador_1_nombre: { type: String, default: 'Piloto 1' },
    jugador_2_nombre: { type: String, default: 'Piloto 2' },
    formato: { type: String, default: 'BEST_OF_3' },
    estado: {
      type: String,
      enum: ['ESPERANDO_ALINEACION', 'EN_CURSO', 'FINALIZADO'],
      default: 'ESPERANDO_ALINEACION',
      index: true,
    },
    alineacion_j1_lista: { type: Boolean, default: false },
    alineacion_j2_lista: { type: Boolean, default: false },
    robot_j1: { type: robotEnCombateSchema, default: null },
    robot_j2: { type: robotEnCombateSchema, default: null },
    ronda_actual: { type: Number, default: 1 },
    rondas_ganadas_j1: { type: Number, default: 0 },
    rondas_ganadas_j2: { type: Number, default: 0 },
    ganador_id: { type: String, default: null },
    perdedor_id: { type: String, default: null },
    embargos_detectados: { type: [embargoDetectadoSchema], default: [] },
    log_eventos: { type: [eventoCombateSchema], default: [] },
    webhooks_resultados: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

export const Combate = mongoose.model('Combate', combateSchema);
export default Combate;
