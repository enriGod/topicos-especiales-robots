import mongoose from 'mongoose';

const piezaInventarioSchema = new mongoose.Schema(
  {
    item_id: { type: String, required: true, trim: true },
    nombre: { type: String, required: true, trim: true },
    tipo: { type: String, default: 'PIEZA', trim: true },
    fuerza: { type: Number, default: 0 },
    defensa: { type: Number, default: 0 },
    hp_actual: { type: Number, default: 100 },
    origen: { type: String, default: 'INICIAL', trim: true },
    precio_original: { type: Number, default: 0 },
    imagen_url: { type: String, default: '' },
  },
  { _id: false }
);

const movimientoFinancieroSchema = new mongoose.Schema(
  {
    tipo_operacion: { type: String, required: true, trim: true },
    monto: { type: Number, required: true },
    saldo_resultante: { type: Number, required: true },
    detalle: { type: String, default: '', trim: true },
    fecha: { type: Date, default: Date.now },
  },
  { _id: false }
);

const jugadorSchema = new mongoose.Schema(
  {
    slug: { type: String, trim: true, lowercase: true, index: true },
    nombre_usuario: { type: String, required: true, trim: true },
    avatar_url: { type: String, default: '' },
    saldo: { type: Number, default: 1000 },
    bancarrota: { type: Boolean, default: false },
    inventario_piezas: { type: [piezaInventarioSchema], default: [] },
    historial_financiero: { type: [movimientoFinancieroSchema], default: [] },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Jugador = mongoose.models.Jugador || mongoose.model('Jugador', jugadorSchema);
export default Jugador;
