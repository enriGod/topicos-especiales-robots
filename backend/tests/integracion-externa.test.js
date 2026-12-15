import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { seedDatabase, SEED_IDS } from '../src/seed.js';
import Jugador from '../src/models/Jugador.js';
import Robot from '../src/models/Robot.js';

describe('Contratos de Integración Externa — Módulo 3 (Garaje) con Tienda, Chatarrería y Arena', () => {
  let mongoServer;
  let app;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    app = createApp();
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await Promise.all([Jugador.deleteMany({}), Robot.deleteMany({})]);
    await seedDatabase();
  });

  it('Flujo Tienda Oficial -> Garaje: compra ítem, descuenta saldo, equipa y recalcula stats', async () => {
    const compraRes = await request(app)
      .post(`/api/v1/jugadores/${SEED_IDS.BOT_MASTER}/comprar-item`)
      .send({
        origen: 'TIENDA',
        item_id: '650000000000000000000201',
        monto: 450,
        item_meta: {
          nombre: 'Laser Plasma X',
          tipo: 'ARMA',
          fuerza: 85,
          defensa: 0,
          hp_actual: 100,
          precio_original: 450,
        },
      });

    expect(compraRes.status).toBe(200);
    expect(compraRes.body.nuevo_saldo).toBe(550);

    const equiparRes = await request(app)
      .post(`/api/v1/jugadores/${SEED_IDS.BOT_MASTER}/robots/${SEED_IDS.ROBOT_CHATARRA}/equipar`)
      .send({
        item_id: '650000000000000000000201',
        accion: 'EQUIPAR',
      });

    expect(equiparRes.status).toBe(200);
    expect(equiparRes.body.nueva_fuerza).toBe(110); // 25 base + 85 Laser
    expect(equiparRes.body.nueva_defensa).toBe(20);
  });

  it('Flujo Arena de Combate -> Garaje: consulta stats, abona premios (+$300 / +$100) y ejecuta embargo HP < 25%', async () => {
    // 1. Arena lee estadísticas reales del robot antes del combate
    const robotRes = await request(app).get(
      `/api/v1/jugadores/${SEED_IDS.BOT_MASTER}/robots/${SEED_IDS.ROBOT_CHATARRA}`
    );
    expect(robotRes.status).toBe(200);
    expect(robotRes.body).toMatchObject({
      nombre_robot: 'CHATARRA-01',
      fuerza_total: 25,
      defensa_total: 20,
    });

    // 2. Arena abona +$300 a PilotoAlpha (ganador) y +$100 a BotMaster (participante)
    const premioGanador = await request(app)
      .put(`/api/v1/jugadores/${SEED_IDS.PILOTO_ALPHA}/saldo`)
      .send({ tipo_operacion: 'PREMIO_VICTORIA', monto: 300 });
    expect(premioGanador.status).toBe(200);
    expect(premioGanador.body.nuevo_saldo).toBe(1600);

    const premioPerdedor = await request(app)
      .put(`/api/v1/jugadores/${SEED_IDS.BOT_MASTER}/saldo`)
      .send({ tipo_operacion: 'PREMIO_PARTICIPACION', monto: 100 });
    expect(premioPerdedor.status).toBe(200);
    expect(premioPerdedor.body.nuevo_saldo).toBe(1100);

    // 3. Arena notifica embargo porque CHATARRA-01 terminó con 14.5% HP (< 25%)
    const embargoRes = await request(app)
      .post(`/api/v1/jugadores/${SEED_IDS.BOT_MASTER}/embargo-piezas`)
      .send({
        tipo_embargo: 'ROBOT',
        robot_id: SEED_IDS.ROBOT_CHATARRA,
        piezas_afectadas_ids: [],
      });
    expect(embargoRes.status).toBe(200);
    expect(embargoRes.body.status).toBe('EMBARGADO');

    // Confirmar que CHATARRA-01 ya no figura en el garaje activo
    const garajeRes = await request(app).get(`/api/v1/jugadores/${SEED_IDS.BOT_MASTER}/garaje`);
    expect(garajeRes.status).toBe(200);
    expect(garajeRes.body.find((r) => r.robot_id === SEED_IDS.ROBOT_CHATARRA)).toBeUndefined();
  });

  it('Flujo La Chatarrería -> Garaje: rescate de chatarra ($36.25) y cobro de reacondicionamiento', async () => {
    const rescateRes = await request(app)
      .post(`/api/v1/jugadores/${SEED_IDS.PILOTO_ALPHA}/comprar-item`)
      .send({
        origen: 'CHATARRERIA',
        item_id: 'chatarra-robot-145',
        monto: 36.25,
        item_meta: {
          nombre: 'Chatarra-01 (Rescatado)',
          tipo: 'CHASIS',
          fuerza: 25,
          defensa: 20,
          hp_actual: 14.5,
          precio_original: 500,
        },
      });
    expect(rescateRes.status).toBe(200);
    expect(rescateRes.body.nuevo_saldo).toBe(1263.75);

    const reparacionRes = await request(app)
      .put(`/api/v1/jugadores/${SEED_IDS.PILOTO_ALPHA}/saldo`)
      .send({
        tipo_operacion: 'REPARACION',
        monto: 52.5,
        detalle: 'Reacondicionamiento en Chatarrería',
      });
    expect(reparacionRes.status).toBe(200);
    expect(reparacionRes.body.nuevo_saldo).toBe(1211.25);
  });
});
