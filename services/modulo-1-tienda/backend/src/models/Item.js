import mongoose from 'mongoose';

export const TIPOS_ITEM = ['ARMA', 'ESCUDO', 'CHASIS', 'ACCESORIO'];

const itemSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: [true, 'El nombre del ítem es requerido'],
      trim: true,
    },
    tipo: {
      type: String,
      enum: {
        values: TIPOS_ITEM,
        message: 'El tipo debe ser ARMA, ESCUDO, CHASIS o ACCESORIO',
      },
      required: [true, 'El tipo del ítem es requerido'],
    },
    precio: {
      type: Number,
      required: [true, 'El precio es requerido'],
      min: [0, 'El precio no puede ser negativo'],
    },
    fuerza: {
      type: Number,
      min: [0, 'La fuerza no puede ser negativa'],
      default: 0,
    },
    defensa: {
      type: Number,
      min: [0, 'La defensa no puede ser negativa'],
      default: 0,
    },
    stock: {
      type: Number,
      min: [0, 'El stock no puede ser negativo'],
      default: 10,
    },
    imagen_url: {
      type: String,
      trim: true,
      default: '',
    },
    descripcion: {
      type: String,
      trim: true,
      default: '',
    },
    tags: {
      type: [String],
      default: [],
    },
    activo: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Item = mongoose.models.Item || mongoose.model('Item', itemSchema);

export default Item;
