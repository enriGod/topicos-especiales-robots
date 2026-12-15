import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { seedDatabase, SEED_IDS } from '../src/seed.js';
import Jugador from '../src/models/Jugador.js';
import Robot from '../src/models/Robot.js';
import {
  normalizarChasisBase,
  calcularAtributosTotales,
  evaluarBancarrota,
  calcularReembolsoDescarte,
} from '../src/services/robotStats.js';

describe('robotStats — funciones puras de negocio', () => {
  it('normalizarChasisBase aplica rangos y valores por defecto para Chasis Nudo', () => {
    expect(normalizarChasisBase()).toEqual({
      tipo_chasis: 'NUDO',
      fuerza_base: 25,
      defensa_base: 20,
    });

    expect(normalizarChasisBase('NUDO', 10, 50)).toEqual({
      tipo_chasis: 'NUDO',
      fuerza_base: 20,
      defensa_base: 25,
    });

    expect(normalizarChasisBase('nudo', 35, 10)).toEqual({
      tipo_chasis: 'NUDO',
      fuerza_base: 30,
      defensa_base: 15,
    });

    expect(normalizarChasisBase('NUDO', 28, 22)).toEqual({
      tipo_chasis: 'NUDO',
      fuerza_base: 28,
      defensa_base: 22,
    });
  });

  it('normalizarChasisBase permite chasis pesados adquiridos con mayores estadísticas', () => {
    expect(normalizarChasisBase('PESADO_V2', 65, 55)).toEqual({
      tipo_chasis: 'PESADO_V2',
      fuerza_base: 65,
      defensa_base: 55,
    });

    expect(normalizarChasisBase('PESADO_V2')).toEqual({
      tipo_chasis: 'PESADO_V2',
      fuerza_base: 25,
      defensa_base: 20,
    });
  });

  it('calcularAtributosTotales suma base y piezas equipadas correctamente', () => {
    expect(calcularAtributosTotales(25, 20, [])).toEqual({
      fuerza_total: 25,
      defensa_total: 20,
    });

    expect(
      calcularAtributosTotales(25, 20, [
        { fuerza: 85, defensa: 0 },
        { fuerza: 0, defensa: 120 },
      ])
    ).toEqual({
      fuerza_total: 110,
      defensa_total: 140,
    });
  });

  it('evaluarBancarrota detecta condiciones exactas de quiebra', () => {
    expect(evaluarBancarrota(0, 0, 3)).toBe(true);
    expect(evaluarBancarrota(-10, 0, 1)).toBe(true);
    expect(evaluarBancarrota(49.99, 0, 0)).toBe(true);
    expect(evaluarBancarrota(49.99, 0, 1)).toBe(false);
    expect(evaluarBancarrota(50, 0, 0)).toBe(false);
    expect(evaluarBancarrota(0, 1, 0)).toBe(false);
    expect(evaluarBancarrota(1000, 1, 2)).toBe(false);
  });

  it('calcularReembolsoDescarte calcula 40% redondeado a 2 decimales', () => {
    expect(calcularReembolsoDescarte({ precio_original: 500 })).toBe(200);
    expect(calcularReembolsoDescarte({ precio_original: 1550 })).toBe(620);
    expect(calcularReembolsoDescarte({ precio_original: 123.45 })).toBe(49.38);
    expect(calcularReembolsoDescarte({ precio_original: 0 })).toBe(0);
  });
});

describe('Módulo 3 REST APIs — Garaje, Jugador y Finanzas', () => {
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
    await Jugador.deleteMany({});
    await Robot.deleteMany({});
    await seedDatabase();
  });

  it('expone /health, /api-docs.json con 10 operaciones REST y seed idempotente', async () => {
    const secondSeed = await seedDatabase();
    expect(secondSeed).toEqual({ jugadoresInsertados: 0, robotsInsertados: 0 });
    expect(await Jugador.countDocuments()).toBe(2);
    expect(await Robot.countDocuments()).toBe(2);

    const healthRes = await request(app).get('/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    const docsRes = await request(app).get('/api-docs.json');
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.openapi).toBe('3.0.3');

    const operationCount = Object.values(docsRes.body.paths).reduce(
      (acc, methods) => acc + Object.keys(methods).length,
      0
    );
    expect(operationCount).toBe(10);
  });

  it('1. POST /api/v1/jugadores/registro crea jugador con $1000 y Chasis Nudo de reserva', async () => {
    const badRes = await request(app).post('/api/v1/jugadores/registro').send({});
    expect(badRes.status).toBe(400);

    const res = await request(app)
      .post('/api/v1/jugadores/registro')
      .send({ nombre_usuario: 'NovaPilot', avatar_url: 'https://example.com/nova.png' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      slug: 'novapilot',
      nombre_usuario: 'NovaPilot',
      saldo_inicial: 1000,
      avatar_url: 'https://example.com/nova.png',
    });
    expect(res.body.jugador_id).toBeTruthy();

    const profileRes = await request(app).get(`/api/v1/jugadores/${res.body.jugador_id}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.saldo).toBe(1000);
    expect(profileRes.body.inventario_piezas).toHaveLength(1);
    expect(profileRes.body.inventario_piezas[0]).toMatchObject({
      tipo: 'CHASIS',
      fuerza: 25,
      defensa: 20,
    });
  });

  it('2. GET /api/v1/jugadores/:id resuelve por ObjectId, slug y nombre_usuario', async () => {
    const byId = await request(app).get(`/api/v1/jugadores/${SEED_IDS.PILOTO_ALPHA}`);
    expect(byId.status).toBe(200);
    expect(byId.body).toMatchObject({
      _id: SEED_IDS.PILOTO_ALPHA,
      slug: 'piloto-alpha',
      nombre: 'PilotoAlpha',
      nombre_usuario: 'PilotoAlpha',
      saldo: 1300,
      bancarrota: false,
    });
    expect(byId.body.inventario_piezas).toHaveLength(2);

    const bySlug = await request(app).get('/api/v1/jugadores/piloto-alpha');
    expect(bySlug.status).toBe(200);
    expect(bySlug.body._id).toBe(SEED_IDS.PILOTO_ALPHA);

    const byUsername = await request(app).get('/api/v1/jugadores/BotMaster');
    expect(byUsername.status).toBe(200);
    expect(byUsername.body._id).toBe(SEED_IDS.BOT_MASTER);
    expect(byUsername.body.saldo).toBe(1000);

    const missing = await request(app).get('/api/v1/jugadores/jugador-inexistente');
    expect(missing.status).toBe(404);
  });

  it('3. PUT /api/v1/jugadores/:id/saldo procesa abonos, cobros y rechaza sobregiros', async () => {
    const creditRes = await request(app)
      .put('/api/v1/jugadores/piloto-alpha/saldo')
      .send({ tipo_operacion: 'PREMIO_VICTORIA', monto: 300, detalle: 'Victoria en Arena' });

    expect(creditRes.status).toBe(200);
    expect(creditRes.body).toEqual({
      nuevo_saldo: 1600,
      bancarrota: false,
      tipo_operacion: 'PREMIO_VICTORIA',
      monto: 300,
    });

    const debitRes = await request(app)
      .put('/api/v1/jugadores/piloto-alpha/saldo')
      .send({ tipo_operacion: 'REPARACION', monto: 250 });

    expect(debitRes.status).toBe(200);
    expect(debitRes.body.nuevo_saldo).toBe(1350);

    const overdraftRes = await request(app)
      .put('/api/v1/jugadores/piloto-alpha/saldo')
      .send({ tipo_operacion: 'COBRO', monto: 5000 });
    expect(overdraftRes.status).toBe(400);

    const invalidOpRes = await request(app)
      .put('/api/v1/jugadores/piloto-alpha/saldo')
      .send({ tipo_operacion: 'OPERACION_FALSA', monto: 100 });
    expect(invalidOpRes.status).toBe(400);
  });

  it('4. GET /api/v1/jugadores/:id/garaje lista robots activos con totales', async () => {
    const res = await request(app).get('/api/v1/jugadores/piloto-alpha/garaje');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({
      robot_id: SEED_IDS.ROBOT_MEGABOT,
      nombre_robot: 'MEGABOT-9000',
      fuerza_base: 25,
      defensa_base: 20,
      fuerza_total: 110,
      defensa_total: 140,
      hp_actual: 100,
      precio_original: 1550,
    });
    expect(res.body[0].piezas_equipadas).toHaveLength(2);
  });

  it('5. POST /api/v1/jugadores/:id/robots crea robots Nudo normalizados y chasis pesados', async () => {
    const nudoRes = await request(app)
      .post('/api/v1/jugadores/bot-master/robots')
      .send({
        nombre_robot: 'NUDO-BETA',
        tipo_chasis: 'NUDO',
        fuerza_base: 99,
        defensa_base: 5,
      });

    expect(nudoRes.status).toBe(201);
    expect(nudoRes.body).toMatchObject({
      nombre_robot: 'NUDO-BETA',
      tipo_chasis: 'NUDO',
      fuerza_base: 30,
      defensa_base: 15,
      fuerza_total: 30,
      defensa_total: 15,
      estado: 'ACTIVO',
    });

    const heavyRes = await request(app)
      .post('/api/v1/jugadores/bot-master/robots')
      .send({
        nombre_robot: 'COLOSO-V2',
        tipo_chasis: 'PESADO_V2',
        fuerza_base: 65,
        defensa_base: 55,
        precio_original: 1200,
      });

    expect(heavyRes.status).toBe(201);
    expect(heavyRes.body).toMatchObject({
      nombre_robot: 'COLOSO-V2',
      tipo_chasis: 'PESADO_V2',
      fuerza_base: 65,
      defensa_base: 55,
      fuerza_total: 65,
      defensa_total: 55,
      precio_original: 1200,
    });
  });

  it('6. GET /api/v1/jugadores/:id/robots/:r_id retorna detalle completo del robot', async () => {
    const res = await request(app).get(
      `/api/v1/jugadores/${SEED_IDS.PILOTO_ALPHA}/robots/${SEED_IDS.ROBOT_MEGABOT}`
    );

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      robot_id: SEED_IDS.ROBOT_MEGABOT,
      nombre_robot: 'MEGABOT-9000',
      tipo_chasis: 'NUDO',
      hp_actual: 100,
      fuerza_base: 25,
      defensa_base: 20,
      fuerza_total: 110,
      defensa_total: 140,
      precio_original: 1550,
      estado: 'ACTIVO',
    });

    const notFound = await request(app).get(
      `/api/v1/jugadores/piloto-alpha/robots/650000000000000000009999`
    );
    expect(notFound.status).toBe(404);
  });

  it('7. POST /api/v1/jugadores/:id/robots/:r_id/equipar equipa desde inventario, bloquea duplicados, soporta item_meta y desequipa', async () => {
    // Equip from BotMaster inventory onto CHATARRA-01
    const equipRes = await request(app)
      .post(`/api/v1/jugadores/bot-master/robots/${SEED_IDS.ROBOT_CHATARRA}/equipar`)
      .send({
        item_id: 'placa-blindada-ligera-botmaster',
        accion: 'EQUIPAR',
      });

    expect(equipRes.status).toBe(200);
    expect(equipRes.body.nueva_fuerza).toBe(25);
    expect(equipRes.body.nueva_defensa).toBe(50);
    expect(equipRes.body.piezas_equipadas).toHaveLength(1);
    expect(equipRes.body.inventario_piezas).toHaveLength(0);

    // Duplicate item_id must be rejected
    const dupRes = await request(app)
      .post(`/api/v1/jugadores/bot-master/robots/${SEED_IDS.ROBOT_CHATARRA}/equipar`)
      .send({
        item_id: 'placa-blindada-ligera-botmaster',
        accion: 'EQUIPAR',
        item_meta: { nombre: 'Duplicado', tipo: 'ESCUDO', defensa: 30 },
      });
    expect(dupRes.status).toBe(400);

    // Standalone equip with item_meta
    const metaEquipRes = await request(app)
      .post(`/api/v1/jugadores/bot-master/robots/${SEED_IDS.ROBOT_CHATARRA}/equipar`)
      .send({
        item_id: 'canon-pruebas-01',
        accion: 'EQUIPAR',
        item_meta: { nombre: 'Cañón de Pruebas', tipo: 'ARMA', fuerza: 45, defensa: 5 },
      });
    expect(metaEquipRes.status).toBe(200);
    expect(metaEquipRes.body.nueva_fuerza).toBe(70);
    expect(metaEquipRes.body.nueva_defensa).toBe(55);
    expect(metaEquipRes.body.piezas_equipadas).toHaveLength(2);

    // Unequip moves piece back to inventory and recalculates totals
    const unequipRes = await request(app)
      .post(`/api/v1/jugadores/bot-master/robots/${SEED_IDS.ROBOT_CHATARRA}/equipar`)
      .send({
        item_id: 'placa-blindada-ligera-botmaster',
        accion: 'DESEQUIPAR',
      });
    expect(unequipRes.status).toBe(200);
    expect(unequipRes.body.nueva_fuerza).toBe(70);
    expect(unequipRes.body.nueva_defensa).toBe(25);
    expect(unequipRes.body.piezas_equipadas).toHaveLength(1);
    expect(unequipRes.body.inventario_piezas).toHaveLength(1);
    expect(unequipRes.body.inventario_piezas[0].item_id).toBe('placa-blindada-ligera-botmaster');
  });

  it('8. DELETE /api/v1/jugadores/:id/robots/:r_id descarta robot, devuelve piezas al inventario y acredita 40%', async () => {
    const delRes = await request(app).delete(
      `/api/v1/jugadores/piloto-alpha/robots/${SEED_IDS.ROBOT_MEGABOT}`
    );

    expect(delRes.status).toBe(200);
    expect(delRes.body).toEqual({
      mensaje: 'Robot descartado',
      reembolso_monto: 620,
      nuevo_saldo: 1920,
    });

    const garajeRes = await request(app).get('/api/v1/jugadores/piloto-alpha/garaje');
    expect(garajeRes.status).toBe(200);
    expect(garajeRes.body).toHaveLength(0);

    const robotRes = await request(app).get(
      `/api/v1/jugadores/piloto-alpha/robots/${SEED_IDS.ROBOT_MEGABOT}`
    );
    expect(robotRes.body.estado).toBe('DESCARTADO');
    expect(robotRes.body.piezas_equipadas).toHaveLength(0);

    const jugadorRes = await request(app).get('/api/v1/jugadores/piloto-alpha');
    expect(jugadorRes.body.saldo).toBe(1920);
    // 2 initial inventory pieces + 2 returned equipped pieces
    expect(jugadorRes.body.inventario_piezas).toHaveLength(4);
  });

  it('9. POST /api/v1/jugadores/:id/embargo-piezas embarga piezas específicas o robot completo y evalúa bancarrota', async () => {
    // Embargo single piece from MEGABOT-9000
    const pieceEmbargo = await request(app)
      .post('/api/v1/jugadores/piloto-alpha/embargo-piezas')
      .send({
        tipo_embargo: 'PIEZA',
        robot_id: SEED_IDS.ROBOT_MEGABOT,
        piezas_afectadas_ids: [SEED_IDS.ITEM_LASER_PLASMA],
      });

    expect(pieceEmbargo.status).toBe(200);
    expect(pieceEmbargo.body).toEqual({
      status: 'EMBARGADO',
      tipo_embargo: 'PIEZA',
      robot_id: SEED_IDS.ROBOT_MEGABOT,
      items_removidos: [SEED_IDS.ITEM_LASER_PLASMA],
      bancarrota: false,
    });

    const megabotAfter = await request(app).get(
      `/api/v1/jugadores/piloto-alpha/robots/${SEED_IDS.ROBOT_MEGABOT}`
    );
    expect(megabotAfter.body.estado).toBe('ACTIVO');
    expect(megabotAfter.body.fuerza_total).toBe(25);
    expect(megabotAfter.body.defensa_total).toBe(140);
    expect(megabotAfter.body.piezas_equipadas).toHaveLength(1);

    // Drain BotMaster wallet to 0 then embargo CHATARRA-01 -> triggers bancarrota = true
    const drainRes = await request(app)
      .put('/api/v1/jugadores/bot-master/saldo')
      .send({ tipo_operacion: 'COBRO', monto: 1000 });
    expect(drainRes.status).toBe(200);
    expect(drainRes.body.nuevo_saldo).toBe(0);
    expect(drainRes.body.bancarrota).toBe(false); // still has CHATARRA-01 active

    const robotEmbargo = await request(app)
      .post('/api/v1/jugadores/bot-master/embargo-piezas')
      .send({
        tipo_embargo: 'ROBOT',
        robot_id: SEED_IDS.ROBOT_CHATARRA,
        piezas_afectadas_ids: [],
      });

    expect(robotEmbargo.status).toBe(200);
    expect(robotEmbargo.body).toEqual({
      status: 'EMBARGADO',
      tipo_embargo: 'ROBOT',
      robot_id: SEED_IDS.ROBOT_CHATARRA,
      items_removidos: [SEED_IDS.ROBOT_CHATARRA],
      bancarrota: true,
    });

    const botMasterAfter = await request(app).get('/api/v1/jugadores/bot-master');
    expect(botMasterAfter.body.bancarrota).toBe(true);
  });

  it('10. POST /api/v1/jugadores/:id/comprar-item descuenta saldo, agrega pieza de TIENDA/CHATARRERIA y valida fondos', async () => {
    const tiendaRes = await request(app)
      .post('/api/v1/jugadores/piloto-alpha/comprar-item')
      .send({
        origen: 'TIENDA',
        item_id: SEED_IDS.ITEM_CHASIS_PESADO,
        monto: 1200,
        item_meta: {
          nombre: 'Chasis Pesado V2',
          tipo: 'CHASIS',
          fuerza: 40,
          defensa: 35,
          precio_original: 1200,
        },
      });

    expect(tiendaRes.status).toBe(200);
    expect(tiendaRes.body).toMatchObject({
      nuevo_saldo: 100,
      origen: 'TIENDA',
      item_id: SEED_IDS.ITEM_CHASIS_PESADO,
      bancarrota: false,
    });
    expect(tiendaRes.body.item_agregado).toMatchObject({
      item_id: SEED_IDS.ITEM_CHASIS_PESADO,
      nombre: 'Chasis Pesado V2',
      origen: 'TIENDA',
      fuerza: 40,
      defensa: 35,
    });

    // Insufficient funds rejected with 400
    const failRes = await request(app)
      .post('/api/v1/jugadores/piloto-alpha/comprar-item')
      .send({
        origen: 'TIENDA',
        item_id: SEED_IDS.ITEM_LASER_PLASMA,
        monto: 450,
      });
    expect(failRes.status).toBe(400);

    // Purchase from CHATARRERIA within remaining $100
    const chatarraRes = await request(app)
      .post('/api/v1/jugadores/piloto-alpha/comprar-item')
      .send({
        origen: 'CHATARRERIA',
        item_id: 'chatarra-escudo-09',
        monto: 75,
        item_meta: {
          nombre: 'Escudo Reciclado',
          tipo: 'ESCUDO',
          defensa: 50,
          hp_actual: 20,
          precio_original: 600,
        },
      });
    expect(chatarraRes.status).toBe(200);
    expect(chatarraRes.body.nuevo_saldo).toBe(25);
    expect(chatarraRes.body.item_agregado.origen).toBe('CHATARRERIA');
    expect(chatarraRes.body.item_agregado.hp_actual).toBe(20);
  });
});
