import { fileURLToPath } from 'node:url';
import path from 'node:path';
import mongoose from 'mongoose';
import ChatarraItem from './models/ChatarraItem.js';
import Subasta from './models/Subasta.js';
import HistorialEmbargo from './models/HistorialEmbargo.js';
import { calcularDevaluacion } from './services/devaluacion.js';

export const SEED_IDS = {
  PILOTO_ALPHA: '650000000000000000000001',
  BOT_MASTER: '650000000000000000000002',
  ITEM_LASER_USADO: '650000000000000000000301',
  ITEM_CHASIS_DESTRUCTOR: '650000000000000000000302',
  ITEM_ESCUDO_GOLPEADO: '650000000000000000000303',
  SUBASTA_IRON_CRUSHER: '650000000000000000000401',
  SUBASTA_OMEGA_SCRAP: '650000000000000000000402',
  EMBARGO_1: '650000000000000000000501',
  EMBARGO_2: '650000000000000000000502',
  EMBARGO_3: '650000000000000000000503',
};

export async function seedDatabase() {
  const now = Date.now();
  const [itemsCount, subastasCount, embargosCount] = await Promise.all([
    ChatarraItem.countDocuments(),
    Subasta.countDocuments(),
    HistorialEmbargo.countDocuments(),
  ]);

  let seededItems = 0;
  let seededSubastas = 0;
  let seededEmbargos = 0;

  if (itemsCount === 0) {
    const devLaser = calcularDevaluacion(840, 12.5); // $52.5
    const devChasis = calcularDevaluacion(2000, 18.0); // $180.0
    const devEscudo = calcularDevaluacion(875, 8.0); // $35.0

    await ChatarraItem.insertMany([
      {
        _id: new mongoose.Types.ObjectId(SEED_IDS.ITEM_LASER_USADO),
        nombre: 'Laser Usado (Danado)',
        tipo: 'ARMA',
        precio_original: 840,
        precio: devLaser.precio,
        hp_restante: 12.5,
        foto_estado_url: 'https://robohash.org/laser-usado-danado.png?set=set1',
        orig: 'COMBATE_ARENA',
        dueno_anterior_id: SEED_IDS.PILOTO_ALPHA,
        dueno_anterior: 'PilotoAlpha',
        combate_origen: 'CMB-ARENA-001',
        devaluacion_formula: devLaser.formula,
        fuerza: 55,
        defensa: 0,
        estado: 'DISPONIBLE',
      },
      {
        _id: new mongoose.Types.ObjectId(SEED_IDS.ITEM_CHASIS_DESTRUCTOR),
        nombre: 'Chasis Destructor',
        tipo: 'CHASIS',
        precio_original: 2000,
        precio: devChasis.precio,
        hp_restante: 18.0,
        foto_estado_url: 'https://robohash.org/chasis-destructor.png?set=set1',
        orig: 'EMBARGADO BANCARROTA',
        dueno_anterior_id: null,
        dueno_anterior: 'EMBARGADO BANCARROTA',
        combate_origen: 'EMBARGO-BANCARROTA-001',
        devaluacion_formula: devChasis.formula,
        fuerza: 45,
        defensa: 60,
        estado: 'DISPONIBLE',
      },
      {
        _id: new mongoose.Types.ObjectId(SEED_IDS.ITEM_ESCUDO_GOLPEADO),
        nombre: 'Escudo Golpeado',
        tipo: 'ESCUDO',
        precio_original: 875,
        precio: devEscudo.precio,
        hp_restante: 8.0,
        foto_estado_url: 'https://robohash.org/escudo-golpeado.png?set=set1',
        orig: 'COMBATE_ARENA',
        dueno_anterior_id: SEED_IDS.BOT_MASTER,
        dueno_anterior: 'BotMaster',
        combate_origen: 'CMB-ARENA-002',
        devaluacion_formula: devEscudo.formula,
        fuerza: 0,
        defensa: 75,
        estado: 'DISPONIBLE',
      },
    ]);
    seededItems = 3;
  }

  if (subastasCount === 0) {
    await Subasta.insertMany([
      {
        _id: new mongoose.Types.ObjectId(SEED_IDS.SUBASTA_IRON_CRUSHER),
        chatarra_id: null,
        nombre_robot: 'IRON-CRUSHER MK2',
        hp_restante: 14.5,
        precio_base: 60,
        puja_actual: 95,
        postor_actual_id: SEED_IDS.PILOTO_ALPHA,
        avatar_url: 'https://robohash.org/iron-crusher-mk2.png?set=set1',
        pujas: [
          {
            jugador_id: SEED_IDS.BOT_MASTER,
            monto: 75,
            fecha: new Date(now - 3 * 60 * 60 * 1000),
          },
          {
            jugador_id: SEED_IDS.PILOTO_ALPHA,
            monto: 95,
            fecha: new Date(now - 1 * 60 * 60 * 1000),
          },
        ],
        estado: 'ACTIVA',
        cierra_en: new Date(now + 48 * 60 * 60 * 1000),
      },
      {
        _id: new mongoose.Types.ObjectId(SEED_IDS.SUBASTA_OMEGA_SCRAP),
        chatarra_id: null,
        nombre_robot: 'OMEGA-SCRAP X9',
        hp_restante: 11.0,
        precio_base: 45,
        puja_actual: 50,
        postor_actual_id: SEED_IDS.BOT_MASTER,
        avatar_url: 'https://robohash.org/omega-scrap-x9.png?set=set1',
        pujas: [
          {
            jugador_id: SEED_IDS.BOT_MASTER,
            monto: 50,
            fecha: new Date(now - 2 * 60 * 60 * 1000),
          },
        ],
        estado: 'ACTIVA',
        cierra_en: new Date(now + 72 * 60 * 60 * 1000),
      },
    ]);
    seededSubastas = 2;
  }

  if (embargosCount === 0) {
    await HistorialEmbargo.insertMany([
      {
        _id: new mongoose.Types.ObjectId(SEED_IDS.EMBARGO_1),
        fecha: new Date(now - 6 * 60 * 60 * 1000),
        jugador_afectado: 'PilotoAlpha',
        item_nombre: 'Laser Usado (Danado)',
        tipo: 'ARMA',
        origen: 'COMBATE_ARENA',
        hp_final: 12.5,
        combate_origen: 'CMB-ARENA-001',
        precio_asignado: 52.5,
      },
      {
        _id: new mongoose.Types.ObjectId(SEED_IDS.EMBARGO_2),
        fecha: new Date(now - 4 * 60 * 60 * 1000),
        jugador_afectado: 'EMBARGADO BANCARROTA',
        item_nombre: 'Chasis Destructor',
        tipo: 'CHASIS',
        origen: 'EMBARGADO BANCARROTA',
        hp_final: 18.0,
        combate_origen: 'EMBARGO-BANCARROTA-001',
        precio_asignado: 180.0,
      },
      {
        _id: new mongoose.Types.ObjectId(SEED_IDS.EMBARGO_3),
        fecha: new Date(now - 2 * 60 * 60 * 1000),
        jugador_afectado: 'BotMaster',
        item_nombre: 'Escudo Golpeado',
        tipo: 'ESCUDO',
        origen: 'COMBATE_ARENA',
        hp_final: 8.0,
        combate_origen: 'CMB-ARENA-002',
        precio_asignado: 35.0,
      },
    ]);
    seededEmbargos = 3;
  }

  return { seededItems, seededSubastas, seededEmbargos };
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27019/chatarreria_db';
  mongoose
    .connect(uri)
    .then(async () => {
      const result = await seedDatabase();
      console.log('[chatarreria-seed] Semilla ejecutada:', result);
      await mongoose.disconnect();
    })
    .catch((err) => {
      console.error('[chatarreria-seed] Error al ejecutar semilla:', err);
      process.exit(1);
    });
}
