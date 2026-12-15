import mongoose from 'mongoose';

const pilotoEloSchema = new mongoose.Schema(
  {
    jugador_id: { type: String, required: true, unique: true, index: true },
    piloto_nombre: { type: String, required: true, trim: true },
    victorias: { type: Number, default: 0 },
    derrotas: { type: Number, default: 0 },
    elo_score: { type: Number, default: 1200, index: true },
    piezas_destruidas: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const PilotoElo = mongoose.model('PilotoElo', pilotoEloSchema);
export default PilotoElo;
