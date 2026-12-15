import mongoose from 'mongoose';

const promocionSchema = new mongoose.Schema(
  {
    codigo: {
      type: String,
      required: [true, 'El código de promoción es requerido'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    porcentaje: {
      type: Number,
      required: [true, 'El porcentaje de descuento es requerido'],
      min: [1, 'El porcentaje mínimo es 1'],
      max: [90, 'El porcentaje máximo es 90'],
    },
    valido_hasta: {
      type: Date,
      required: [true, 'La fecha valido_hasta es requerida'],
    },
    activa: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export const Promocion =
  mongoose.models.Promocion || mongoose.model('Promocion', promocionSchema);

export default Promocion;
