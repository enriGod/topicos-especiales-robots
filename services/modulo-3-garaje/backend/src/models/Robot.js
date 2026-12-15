import mongoose from 'mongoose';

const piezaEquipadaSchema = new mongoose.Schema(
  {
    item_id: { type: String, required: true, trim: true },
    nombre: { type: String, required: true, trim: true },
    tipo: { type: String, default: 'PIEZA', trim: true },
    fuerza: { type: Number, default: 0 },
    defensa: { type: Number, default: 0 },
    hp_actual: { type: Number, default: 100 },
    slot: { type: String, default: 'GENERAL', trim: true },
    origen: { type: String, default: 'EQUIPADO', trim: true },
    precio_original: { type: Number, default: 0 },
    imagen_url: { type: String, default: '' },
  },
  { _id: false }
);

const robotSchema = new mongoose.Schema(
  {
    jugador_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Jugador',
      required: true,
      index: true,
    },
    nombre_robot: { type: String, required: true, trim: true },
    tipo_chasis: { type: String, default: 'NUDO', trim: true },
    fuerza_base: { type: Number, default: 25 },
    defensa_base: { type: Number, default: 20 },
    fuerza_total: { type: Number, required: true },
    defensa_total: { type: Number, required: true },
    hp_actual: { type: Number, default: 100 },
    precio_original: { type: Number, default: 500 },
    imagen_url: { type: String, default: '' },
    piezas_equipadas: { type: [piezaEquipadaSchema], default: [] },
    estado: {
      type: String,
      enum: ['ACTIVO', 'EMBARGADO', 'DESCARTADO'],
      default: 'ACTIVO',
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Robot = mongoose.models.Robot || mongoose.model('Robot', robotSchema);
export default Robot;
