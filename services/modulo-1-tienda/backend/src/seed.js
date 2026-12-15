import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { Item } from './models/Item.js';
import { Promocion } from './models/Promocion.js';
import { Transaccion } from './models/Transaccion.js';

export const SEED_IDS = {
  PILOTO_ALPHA: '650000000000000000000001',
  BOT_MASTER: '650000000000000000000002',
  LASER_PLASMA_X: '650000000000000000000201',
  ESCUDO_TITAN_T1: '650000000000000000000202',
  CHASIS_PESADO_V2: '650000000000000000000203',
  CANON_IONES_MK4: '650000000000000000000204',
  NUCLEO_OVERCLOCK: '650000000000000000000205',
  MODULO_AEGIS: '650000000000000000000206',
};

const SEED_ITEMS = [
  {
    _id: SEED_IDS.LASER_PLASMA_X,
    nombre: 'Laser Plasma X',
    tipo: 'ARMA',
    precio: 450,
    fuerza: 85,
    defensa: 0,
    stock: 15,
    imagen_url: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=laser-plasma-x',
    descripcion:
      'Cañón láser de plasma de grado militar capaz de perforar blindajes pesados a media distancia.',
    tags: ['plasma', 'energia', 'alto-dano'],
    activo: true,
  },
  {
    _id: SEED_IDS.ESCUDO_TITAN_T1,
    nombre: 'Escudo Titan T1',
    tipo: 'ESCUDO',
    precio: 600,
    fuerza: 0,
    defensa: 120,
    stock: 12,
    imagen_url: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=escudo-titan-t1',
    descripcion:
      'Escudo reactivo de aleación de titanio reforzado diseñado para absorber impactos críticos en la arena.',
    tags: ['titanio', 'defensa', 'blindaje'],
    activo: true,
  },
  {
    _id: SEED_IDS.CHASIS_PESADO_V2,
    nombre: 'Chasis Pesado V2',
    tipo: 'CHASIS',
    precio: 1200,
    fuerza: 40,
    defensa: 35,
    stock: 8,
    imagen_url: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=chasis-pesado-v2',
    descripcion:
      'Estructura blindada de segunda generación con servomotores hidráulicos de alto torque y soporte modular.',
    tags: ['chasis', 'pesado', 'reforzado'],
    activo: true,
  },
  {
    _id: SEED_IDS.CANON_IONES_MK4,
    nombre: 'Cañón de Iones MK-IV',
    tipo: 'ARMA',
    precio: 780,
    fuerza: 115,
    defensa: 0,
    stock: 6,
    imagen_url: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=canon-iones-mk4',
    descripcion:
      'Artillería electromagnética de largo alcance que sobrecarga circuitos enemigos al impactar.',
    tags: ['iones', 'pulso', 'largo-alcance'],
    activo: true,
  },
  {
    _id: SEED_IDS.NUCLEO_OVERCLOCK,
    nombre: 'Núcleo Overclock Turbo',
    tipo: 'ACCESORIO',
    precio: 320,
    fuerza: 30,
    defensa: 15,
    stock: 20,
    imagen_url: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=nucleo-overclock',
    descripcion:
      'Módulo auxiliar de refrigeración líquida que eleva el rendimiento ofensivo y la estabilidad del reactor.',
    tags: ['accesorio', 'velocidad', 'overclock'],
    activo: true,
  },
  {
    _id: SEED_IDS.MODULO_AEGIS,
    nombre: 'Módulo Campo Aegis',
    tipo: 'ESCUDO',
    precio: 890,
    fuerza: 10,
    defensa: 150,
    stock: 5,
    imagen_url: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=modulo-aegis',
    descripcion:
      'Generador de barrera electromagnética de élite con pulso disipador de daño cinético.',
    tags: ['aegis', 'energia', 'campo-fuerza'],
    activo: true,
  },
];

const SEED_PROMOCIONES = [
  {
    codigo: 'ROBOTS15',
    porcentaje: 15,
    valido_hasta: new Date('2028-12-31T23:59:59.000Z'),
    activa: true,
  },
];

const SEED_TRANSACCIONES = [
  {
    orden_id: 'ORD-SEED-0001',
    jugador_id: SEED_IDS.PILOTO_ALPHA,
    item_id: SEED_IDS.LASER_PLASMA_X,
    item_nombre: 'Laser Plasma X',
    monto: 450,
    descuento_aplicado: 0,
    codigo_cupon: null,
    estado: 'COMPLETADA',
    fecha: new Date('2026-01-15T14:30:00.000Z'),
  },
  {
    orden_id: 'ORD-SEED-0002',
    jugador_id: SEED_IDS.PILOTO_ALPHA,
    item_id: SEED_IDS.ESCUDO_TITAN_T1,
    item_nombre: 'Escudo Titan T1',
    monto: 600,
    descuento_aplicado: 0,
    codigo_cupon: null,
    estado: 'COMPLETADA',
    fecha: new Date('2026-01-16T18:45:00.000Z'),
  },
];

export async function seedDatabase() {
  let itemsInsertados = 0;
  let promocionesInsertadas = 0;
  let transaccionesInsertadas = 0;

  for (const item of SEED_ITEMS) {
    const { _id, ...fields } = item;
    const result = await Item.updateOne(
      { _id: new mongoose.Types.ObjectId(_id) },
      { $setOnInsert: fields },
      { upsert: true }
    );
    if (result.upsertedCount > 0) {
      itemsInsertados += 1;
    }
  }

  for (const promo of SEED_PROMOCIONES) {
    const result = await Promocion.updateOne(
      { codigo: promo.codigo },
      { $setOnInsert: promo },
      { upsert: true }
    );
    if (result.upsertedCount > 0) {
      promocionesInsertadas += 1;
    }
  }

  for (const tx of SEED_TRANSACCIONES) {
    const result = await Transaccion.updateOne(
      { orden_id: tx.orden_id },
      { $setOnInsert: tx },
      { upsert: true }
    );
    if (result.upsertedCount > 0) {
      transaccionesInsertadas += 1;
    }
  }

  return {
    itemsInsertados,
    promocionesInsertadas,
    transaccionesInsertadas,
  };
}

const isMain =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27018/tienda_db';
  mongoose
    .connect(mongoUri)
    .then(async () => {
      const summary = await seedDatabase();
      console.log('[modulo-1-tienda] Seed completado:', summary);
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('[modulo-1-tienda] Error ejecutando seed:', err);
      process.exit(1);
    });
}
