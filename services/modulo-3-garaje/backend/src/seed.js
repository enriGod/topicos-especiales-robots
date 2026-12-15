import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import Jugador from './models/Jugador.js';
import Robot from './models/Robot.js';

export const SEED_IDS = {
  PILOTO_ALPHA: '650000000000000000000001',
  BOT_MASTER: '650000000000000000000002',
  ROBOT_MEGABOT: '650000000000000000000101',
  ROBOT_CHATARRA: '650000000000000000000102',
  ITEM_LASER_PLASMA: '650000000000000000000201',
  ITEM_ESCUDO_TITAN: '650000000000000000000202',
  ITEM_CHASIS_PESADO: '650000000000000000000203',
};

const SEED_JUGADORES = [
  {
    _id: new mongoose.Types.ObjectId(SEED_IDS.PILOTO_ALPHA),
    slug: 'piloto-alpha',
    nombre_usuario: 'PilotoAlpha',
    avatar_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=PilotoAlpha',
    saldo: 1300,
    bancarrota: false,
    inventario_piezas: [
      {
        item_id: 'chasis-nudo-reserva-alpha',
        nombre: 'Chasis Nudo Reserva',
        tipo: 'CHASIS',
        fuerza: 25,
        defensa: 20,
        hp_actual: 100,
        origen: 'INICIAL',
        precio_original: 500,
        imagen_url: '',
      },
      {
        item_id: 'laser-usado-danado-alpha',
        nombre: 'Laser Usado Danado',
        tipo: 'ARMA',
        fuerza: 70,
        defensa: 0,
        hp_actual: 12.5,
        origen: 'CHATARRERIA',
        precio_original: 400,
        imagen_url: '',
      },
    ],
    historial_financiero: [
      {
        tipo_operacion: 'INYECCION',
        monto: 1000,
        saldo_resultante: 1000,
        detalle: 'Bono inicial de registro',
      },
      {
        tipo_operacion: 'PREMIO_VICTORIA',
        monto: 300,
        saldo_resultante: 1300,
        detalle: 'Victoria inaugural en Arena',
      },
    ],
  },
  {
    _id: new mongoose.Types.ObjectId(SEED_IDS.BOT_MASTER),
    slug: 'bot-master',
    nombre_usuario: 'BotMaster',
    avatar_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=BotMaster',
    saldo: 1000,
    bancarrota: false,
    inventario_piezas: [
      {
        item_id: 'placa-blindada-ligera-botmaster',
        nombre: 'Placa Blindada Ligera',
        tipo: 'ESCUDO',
        fuerza: 0,
        defensa: 30,
        hp_actual: 100,
        origen: 'INICIAL',
        precio_original: 250,
        imagen_url: '',
      },
    ],
    historial_financiero: [
      {
        tipo_operacion: 'INYECCION',
        monto: 1000,
        saldo_resultante: 1000,
        detalle: 'Bono inicial de registro',
      },
    ],
  },
];

const SEED_ROBOTS = [
  {
    _id: new mongoose.Types.ObjectId(SEED_IDS.ROBOT_MEGABOT),
    jugador_id: new mongoose.Types.ObjectId(SEED_IDS.PILOTO_ALPHA),
    nombre_robot: 'MEGABOT-9000',
    tipo_chasis: 'NUDO',
    fuerza_base: 25,
    defensa_base: 20,
    fuerza_total: 110,
    defensa_total: 140,
    hp_actual: 100,
    precio_original: 1550,
    imagen_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=MEGABOT-9000',
    piezas_equipadas: [
      {
        item_id: SEED_IDS.ITEM_LASER_PLASMA,
        nombre: 'Laser Plasma X',
        tipo: 'ARMA',
        fuerza: 85,
        defensa: 0,
        hp_actual: 100,
        slot: 'ARMA',
        origen: 'TIENDA',
        precio_original: 450,
        imagen_url: '',
      },
      {
        item_id: SEED_IDS.ITEM_ESCUDO_TITAN,
        nombre: 'Escudo Titan T1',
        tipo: 'ESCUDO',
        fuerza: 0,
        defensa: 120,
        hp_actual: 100,
        slot: 'ESCUDO',
        origen: 'TIENDA',
        precio_original: 600,
        imagen_url: '',
      },
    ],
    estado: 'ACTIVO',
  },
  {
    _id: new mongoose.Types.ObjectId(SEED_IDS.ROBOT_CHATARRA),
    jugador_id: new mongoose.Types.ObjectId(SEED_IDS.BOT_MASTER),
    nombre_robot: 'CHATARRA-01',
    tipo_chasis: 'NUDO',
    fuerza_base: 25,
    defensa_base: 20,
    fuerza_total: 25,
    defensa_total: 20,
    hp_actual: 100,
    precio_original: 500,
    imagen_url: 'https://api.dicebear.com/7.x/bottts/svg?seed=CHATARRA-01',
    piezas_equipadas: [],
    estado: 'ACTIVO',
  },
];

export async function seedDatabase() {
  let jugadoresInsertados = 0;
  let robotsInsertados = 0;

  for (const data of SEED_JUGADORES) {
    const existing = await Jugador.findById(data._id);
    if (!existing) {
      await Jugador.create(data);
      jugadoresInsertados += 1;
    }
  }

  for (const data of SEED_ROBOTS) {
    const existing = await Robot.findById(data._id);
    if (!existing) {
      await Robot.create(data);
      robotsInsertados += 1;
    }
  }

  return { jugadoresInsertados, robotsInsertados };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const mongoUri =
    process.env.MONGODB_URI || 'mongodb://localhost:27020/jugadores_garaje_db';

  mongoose
    .connect(mongoUri)
    .then(async () => {
      const result = await seedDatabase();
      console.log('Seed Módulo 3 (Garaje) completado:', result);
      await mongoose.disconnect();
    })
    .catch((err) => {
      console.error('Error ejecutando seed de Módulo 3:', err);
      process.exit(1);
    });
}

export default seedDatabase;
