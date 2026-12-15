import mongoose from 'mongoose';

const historialEmbargoSchema = new mongoose.Schema({
  fecha: {
    type: Date,
    default: Date.now,
  },
  jugador_afectado: {
    type: String,
    required: true,
  },
  item_nombre: {
    type: String,
    required: true,
  },
  tipo: {
    type: String,
    default: 'PIEZA',
  },
  origen: {
    type: String,
    default: 'COMBATE_ARENA',
  },
  hp_final: {
    type: Number,
    min: 0,
    max: 100,
  },
  combate_origen: {
    type: String,
    default: null,
  },
  precio_asignado: {
    type: Number,
    min: 0,
  },
});

export const HistorialEmbargo = mongoose.model('HistorialEmbargo', historialEmbargoSchema);
export default HistorialEmbargo;
