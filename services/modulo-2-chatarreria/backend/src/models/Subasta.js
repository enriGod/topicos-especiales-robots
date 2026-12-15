import mongoose from 'mongoose';

const pujaSchema = new mongoose.Schema(
  {
    jugador_id: {
      type: String,
      required: true,
    },
    monto: {
      type: Number,
      required: true,
      min: 0,
    },
    fecha: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const subastaSchema = new mongoose.Schema(
  {
    chatarra_id: {
      type: String,
      default: null,
    },
    nombre_robot: {
      type: String,
      required: true,
      trim: true,
    },
    hp_restante: {
      type: Number,
      default: 15,
      min: 0,
      max: 100,
    },
    precio_base: {
      type: Number,
      default: 50,
      min: 0,
    },
    puja_actual: {
      type: Number,
      required: true,
      min: 0,
    },
    postor_actual_id: {
      type: String,
      default: null,
    },
    avatar_url: {
      type: String,
      default: '',
    },
    pujas: {
      type: [pujaSchema],
      default: [],
    },
    estado: {
      type: String,
      enum: ['ACTIVA', 'FINALIZADA'],
      default: 'ACTIVA',
    },
    cierra_en: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  },
  {
    timestamps: true,
  }
);

export const Subasta = mongoose.model('Subasta', subastaSchema);
export default Subasta;
