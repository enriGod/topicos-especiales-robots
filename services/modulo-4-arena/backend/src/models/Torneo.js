import mongoose from 'mongoose';

const torneoSchema = new mongoose.Schema(
  {
    nombre_torneo: { type: String, required: true, trim: true },
    max_robots: { type: Number, default: 8, min: 2 },
    estado: {
      type: String,
      enum: ['ABIERTO', 'EN_CURSO', 'FINALIZADO'],
      default: 'ABIERTO',
    },
    participantes: { type: [String], default: [] },
    llaves: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

export const Torneo = mongoose.model('Torneo', torneoSchema);
export default Torneo;
