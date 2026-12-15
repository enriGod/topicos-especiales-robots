import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { Combate } from './models/Combate.js';
import { PilotoElo } from './models/PilotoElo.js';
import { simularAsalto } from './services/combatEngine.js';

export const SEED_IDS = {
  PILOTO_ALPHA: '650000000000000000000001',
  BOT_MASTER: '650000000000000000000002',
  CYBER_VALKYRIE: '650000000000000000000003',
  IRON_SCRAP: '650000000000000000000004',
  ROBOT_MEGABOT_9000: '650000000000000000000101',
  ROBOT_CHATARRA_01: '650000000000000000000102',
  ITEM_LASER_PLASMA_X: '650000000000000000000201',
  ITEM_ESCUDO_TITAN_T1: '650000000000000000000202',
  SHOWCASE_COMBATE: '650000000000000000000401',
};

const PILOTOS_SEED = [
  {
    jugador_id: SEED_IDS.PILOTO_ALPHA,
    piloto_nombre: 'PilotoAlpha',
    victorias: 8,
    derrotas: 2,
    elo_score: 1380,
    piezas_destruidas: 5,
  },
  {
    jugador_id: SEED_IDS.CYBER_VALKYRIE,
    piloto_nombre: 'CyberValkyrie',
    victorias: 6,
    derrotas: 3,
    elo_score: 1295,
    piezas_destruidas: 3,
  },
  {
    jugador_id: SEED_IDS.IRON_SCRAP,
    piloto_nombre: 'IronScrap',
    victorias: 4,
    derrotas: 5,
    elo_score: 1185,
    piezas_destruidas: 2,
  },
  {
    jugador_id: SEED_IDS.BOT_MASTER,
    piloto_nombre: 'BotMaster',
    victorias: 2,
    derrotas: 7,
    elo_score: 1090,
    piezas_destruidas: 1,
  },
];

function construirDueloShowcase() {
  const robotJ1Inicial = {
    robot_id: SEED_IDS.ROBOT_MEGABOT_9000,
    nombre_robot: 'MEGABOT-9000',
    tipo_chasis: 'Chasis Base + Equipamiento',
    fuerza_total: 110,
    defensa_total: 140,
    hp_actual: 100,
    hp_inicial: 100,
    precio_original: 1550,
    imagen_url: '/assets/robots/megabot-9000.svg',
    piezas_equipadas: [
      {
        item_id: SEED_IDS.ITEM_LASER_PLASMA_X,
        nombre: 'Laser Plasma X',
        tipo: 'ARMA',
        fuerza: 85,
        defensa: 0,
        precio: 450,
      },
      {
        item_id: SEED_IDS.ITEM_ESCUDO_TITAN_T1,
        nombre: 'Escudo Titan T1',
        tipo: 'ESCUDO',
        fuerza: 0,
        defensa: 120,
        precio: 600,
      },
    ],
  };

  const robotJ2Inicial = {
    robot_id: SEED_IDS.ROBOT_CHATARRA_01,
    nombre_robot: 'CHATARRA-01',
    tipo_chasis: 'Nudo',
    fuerza_total: 25,
    defensa_total: 20,
    hp_actual: 100,
    hp_inicial: 100,
    precio_original: 500,
    imagen_url: '/assets/robots/chatarra-01.svg',
    piezas_equipadas: [],
  };

  // Asalto 1 determinista coincidente con el ejemplo numérico y la Figura 4 del documento
  const asalto1 = simularAsalto(robotJ1Inicial, robotJ2Inicial, 1, {
    t1_golpe: 0.85,
    t1_defensa: 0.4,
    t2_golpe: 0.1,
    t2_defensa: 0.9,
  });

  return {
    _id: new mongoose.Types.ObjectId(SEED_IDS.SHOWCASE_COMBATE),
    jugador_1_id: SEED_IDS.PILOTO_ALPHA,
    jugador_2_id: SEED_IDS.BOT_MASTER,
    jugador_1_nombre: 'PilotoAlpha',
    jugador_2_nombre: 'BotMaster',
    formato: 'BEST_OF_3',
    estado: 'EN_CURSO',
    alineacion_j1_lista: true,
    alineacion_j2_lista: true,
    robot_j1: {
      ...robotJ1Inicial,
      hp_actual: asalto1.hp_r1, // 100
    },
    robot_j2: {
      ...robotJ2Inicial,
      hp_actual: asalto1.hp_r2, // 14.5 (CRÍTICO < 25%)
    },
    ronda_actual: 2,
    rondas_ganadas_j1: 1,
    rondas_ganadas_j2: 0,
    ganador_id: null,
    perdedor_id: null,
    embargos_detectados: [
      {
        jugador_id: SEED_IDS.BOT_MASTER,
        robot_id: SEED_IDS.ROBOT_CHATARRA_01,
        nombre_robot: 'CHATARRA-01',
        hp_final: asalto1.hp_r2,
        precio_original: 500,
        fuerza: 25,
        defensa: 20,
        imagen_url: '/assets/robots/chatarra-01.svg',
      },
    ],
    log_eventos: asalto1.eventos,
    webhooks_resultados: [],
  };
}

/**
 * Siembra idempotente de pilotos ELO y duelo activo showcase (Figura 4).
 */
export async function seedDatabase() {
  for (const piloto of PILOTOS_SEED) {
    await PilotoElo.updateOne(
      { jugador_id: piloto.jugador_id },
      { $setOnInsert: piloto },
      { upsert: true }
    );
  }

  const showcaseDoc = construirDueloShowcase();
  await Combate.updateOne(
    { _id: showcaseDoc._id },
    { $setOnInsert: showcaseDoc },
    { upsert: true }
  );

  return {
    pilotosSeeded: PILOTOS_SEED.length,
    combateShowcaseId: SEED_IDS.SHOWCASE_COMBATE,
  };
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27021/arena_combate_db';
  mongoose
    .connect(uri)
    .then(async () => {
      const result = await seedDatabase();
      console.log('[Arena Seed] Datos inicializados correctamente:', result);
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[Arena Seed] Error al inicializar la base de datos:', err);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}
