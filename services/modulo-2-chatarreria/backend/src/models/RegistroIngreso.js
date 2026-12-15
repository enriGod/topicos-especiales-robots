import mongoose from 'mongoose';

const registroIngresoSchema = new mongoose.Schema({
  tipo: {
    type: String,
    enum: ['VENTA', 'REACONDICIONAMIENTO', 'SUBASTA'],
    required: true,
  },
  monto: {
    type: Number,
    required: true,
    min: 0,
  },
  chatarra_id: {
    type: String,
    default: null,
  },
  jugador_id: {
    type: String,
    default: null,
  },
  fecha: {
    type: Date,
    default: Date.now,
  },
});

export const RegistroIngreso = mongoose.model('RegistroIngreso', registroIngresoSchema);
export default RegistroIngreso;
