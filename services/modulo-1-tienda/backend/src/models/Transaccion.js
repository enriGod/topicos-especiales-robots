import mongoose from 'mongoose';

const transaccionSchema = new mongoose.Schema({
  orden_id: {
    type: String,
    required: [true, 'El orden_id es requerido'],
    unique: true,
    trim: true,
  },
  jugador_id: {
    type: String,
    required: [true, 'El jugador_id es requerido'],
    index: true,
    trim: true,
  },
  item_id: {
    type: String,
    required: [true, 'El item_id es requerido'],
    index: true,
    trim: true,
  },
  item_nombre: {
    type: String,
    trim: true,
    default: '',
  },
  monto: {
    type: Number,
    required: [true, 'El monto es requerido'],
    min: [0, 'El monto no puede ser negativo'],
  },
  descuento_aplicado: {
    type: Number,
    min: [0, 'El descuento no puede ser negativo'],
    default: 0,
  },
  codigo_cupon: {
    type: String,
    trim: true,
    default: null,
  },
  estado: {
    type: String,
    trim: true,
    default: 'COMPLETADA',
  },
  fecha: {
    type: Date,
    default: Date.now,
    index: true,
  },
});

export const Transaccion =
  mongoose.models.Transaccion || mongoose.model('Transaccion', transaccionSchema);

export default Transaccion;
