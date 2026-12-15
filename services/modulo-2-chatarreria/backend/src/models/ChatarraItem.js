import mongoose from 'mongoose';

const chatarraItemSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: true,
      trim: true,
    },
    tipo: {
      type: String,
      enum: ['ARMA', 'ESCUDO', 'CHASIS', 'ROBOT', 'PIEZA'],
      default: 'PIEZA',
    },
    precio_original: {
      type: Number,
      default: 500,
      min: 0,
    },
    precio: {
      type: Number,
      required: true,
      min: 0,
    },
    hp_restante: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    foto_estado_url: {
      type: String,
      default: '',
    },
    orig: {
      type: String,
      default: 'COMBATE_ARENA',
    },
    dueno_anterior_id: {
      type: String,
      default: null,
    },
    dueno_anterior: {
      type: String,
      default: 'Desconocido',
    },
    combate_origen: {
      type: String,
      default: null,
    },
    devaluacion_formula: {
      type: String,
      default: '',
    },
    fuerza: {
      type: Number,
      default: 20,
    },
    defensa: {
      type: Number,
      default: 15,
    },
    estado: {
      type: String,
      enum: ['DISPONIBLE', 'VENDIDO', 'DESGUAZADO', 'EN_SUBASTA'],
      default: 'DISPONIBLE',
    },
  },
  {
    timestamps: true,
  }
);

export const ChatarraItem = mongoose.model('ChatarraItem', chatarraItemSchema);
export default ChatarraItem;
