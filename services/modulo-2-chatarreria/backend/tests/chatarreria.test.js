import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { seedDatabase, SEED_IDS } from '../src/seed.js';
import ChatarraItem from '../src/models/ChatarraItem.js';
import Subasta from '../src/models/Subasta.js';
import HistorialEmbargo from '../src/models/HistorialEmbargo.js';
import RegistroIngreso from '../src/models/RegistroIngreso.js';
import {
  calcularDevaluacion,
  calcularReacondicionamiento,
  generarPiezasDesguace,
} from '../src/services/devaluacion.js';

describe('Servicios puros de devaluación, reacondicionamiento y desguace', () => {
  it('calcula correctamente la devaluación para $500 con 14.5% HP = $36.25', () => {
    const res = calcularDevaluacion(500, 14.5);
    expect(res.precio).toBe(36.25);
    expect(res.formula).toBe('$500 x 50% (base) x 14.5% HP = $36.25');
  });

  it('valida los cálculos de devaluación de la Figura 2', () => {
    expect(calcularDevaluacion(840, 12.5).precio).toBe(52.5);
    expect(calcularDevaluacion(2000, 18.0).precio).toBe(180);
    expect(calcularDevaluacion(875, 8.0).precio).toBe(35);
    expect(calcularDevaluacion(500, 0).precio).toBe(0);
  });

  it('rechaza valores inválidos en calcularDevaluacion', () => {
    expect(() => calcularDevaluacion(-100, 10)).toThrow();
    expect(() => calcularDevaluacion(500, Number.NaN)).toThrow();
  });

  it('calcula reacondicionamiento normal, tope en 100% HP y costo mínimo $5', () => {
    const normal = calcularReacondicionamiento({ hp_restante: 12.5, precio_original: 840 }, 50);
    expect(normal.efectivo).toBe(50);
    expect(normal.nuevaVida).toBe(62.5);
    expect(normal.costo).toBe(252);
    expect(normal.nuevoPrecio).toBe(262.5);

    const conTope = calcularReacondicionamiento({ hp_restante: 85, precio_original: 500 }, 40);
    expect(conTope.efectivo).toBe(15);
    expect(conTope.nuevaVida).toBe(100);
    expect(conTope.costo).toBe(45);
    expect(conTope.nuevoPrecio).toBe(250);

    const costoMinimo = calcularReacondicionamiento({ hp_restante: 10, precio_original: 100 }, 1);
    expect(costoMinimo.costo).toBe(5);
  });

  it('genera 3 piezas rescatables al desguazar un robot o ítem embargado', () => {
    const piezas = generarPiezasDesguace({
      nombre: 'CHATARRA-01',
      precio_original: 1000,
      hp_restante: 14.5,
      fuerza: 50,
      defensa: 40,
      dueno_anterior_id: SEED_IDS.BOT_MASTER,
      dueno_anterior: 'BotMaster',
      combate_origen: 'CMB-999',
    });

    expect(piezas).toHaveLength(3);
    expect(piezas.map((p) => p.nombre)).toEqual([
      'Chasis Recuperado (CHATARRA-01)',
      'Núcleo de Armamento (CHATARRA-01)',
      'Placas de Blindaje (CHATARRA-01)',
    ]);
    expect(piezas.map((p) => p.tipo)).toEqual(['CHASIS', 'ARMA', 'ESCUDO']);
    for (const pieza of piezas) {
      expect(pieza.estado).toBe('DISPONIBLE');
      expect(pieza.orig).toBe('DESGUACE');
      expect(pieza.precio).toBeGreaterThan(0);
      expect(pieza.devaluacion_formula).toContain('x 50% (base)');
    }
  });
});

describe('Módulo 2: La Chatarrería — 10 APIs REST', () => {
  let mongoServer;
  let app;
  let mockGarajeClient;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await Promise.all([
      ChatarraItem.deleteMany({}),
      Subasta.deleteMany({}),
      HistorialEmbargo.deleteMany({}),
      RegistroIngreso.deleteMany({}),
    ]);

    await seedDatabase();

    mockGarajeClient = {
      procesarCompra: vi.fn().mockResolvedValue({ nuevo_saldo: 1247.5 }),
      actualizarSaldo: vi.fn().mockResolvedValue({ nuevo_saldo: 1150 }),
    };

    app = createApp({ garajeClient: mockGarajeClient });
  });

  it('expone /health y /api-docs.json con las 10 rutas REST documentadas', async () => {
    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');
    expect(health.body.service).toBe('modulo-2-chatarreria');

    const docs = await request(app).get('/api-docs.json');
    expect(docs.status).toBe(200);
    expect(docs.body.openapi).toBe('3.0.3');

    const paths = Object.keys(docs.body.paths).filter((p) => p.startsWith('/api/v1/chatarreria'));
    expect(paths).toHaveLength(10);
  });

  it('seedDatabase() es idempotente al ejecutarse múltiples veces', async () => {
    const secondRun = await seedDatabase();
    expect(secondRun).toEqual({ seededItems: 0, seededSubastas: 0, seededEmbargos: 0 });
    expect(await ChatarraItem.countDocuments()).toBe(3);
    expect(await Subasta.countDocuments()).toBe(2);
    expect(await HistorialEmbargo.countDocuments()).toBe(3);
  });

  it('1. GET /api/v1/chatarreria/inventario lista los 3 ítems de la Figura 2 y soporta filtros', async () => {
    const res = await request(app).get('/api/v1/chatarreria/inventario');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);

    const byName = Object.fromEntries(res.body.map((item) => [item.nombre, item]));
    expect(byName['Laser Usado (Danado)'].precio).toBe(52.5);
    expect(byName['Laser Usado (Danado)'].hp_restante).toBe(12.5);
    expect(byName['Laser Usado (Danado)'].dueno_anterior).toBe('PilotoAlpha');

    expect(byName['Chasis Destructor'].precio).toBe(180);
    expect(byName['Chasis Destructor'].hp_restante).toBe(18);
    expect(byName['Chasis Destructor'].orig).toBe('EMBARGADO BANCARROTA');

    expect(byName['Escudo Golpeado'].precio).toBe(35);
    expect(byName['Escudo Golpeado'].hp_restante).toBe(8);
    expect(byName['Escudo Golpeado'].dueno_anterior).toBe('BotMaster');

    const soloArmas = await request(app).get('/api/v1/chatarreria/inventario?tipo=ARMA');
    expect(soloArmas.status).toBe(200);
    expect(soloArmas.body).toHaveLength(1);
    expect(soloArmas.body[0].nombre).toBe('Laser Usado (Danado)');

    const busqueda = await request(app).get('/api/v1/chatarreria/inventario?q=BotMaster');
    expect(busqueda.status).toBe(200);
    expect(busqueda.body).toHaveLength(1);
    expect(busqueda.body[0].nombre).toBe('Escudo Golpeado');
  });

  it('2. GET /api/v1/chatarreria/inventario/:id retorna historial técnico completo', async () => {
    const res = await request(app).get(
      `/api/v1/chatarreria/inventario/${SEED_IDS.ITEM_LASER_USADO}`
    );
    expect(res.status).toBe(200);
    expect(res.body._id).toBe(SEED_IDS.ITEM_LASER_USADO);
    expect(res.body.dueno_anterior).toBe('PilotoAlpha');
    expect(res.body.combate_origen).toBe('CMB-ARENA-001');
    expect(res.body.devaluacion_formula).toBe('$840 x 50% (base) x 12.5% HP = $52.5');

    const badId = await request(app).get('/api/v1/chatarreria/inventario/id-invalido');
    expect(badId.status).toBe(400);

    const notFound = await request(app).get(
      '/api/v1/chatarreria/inventario/650000000000000000009999'
    );
    expect(notFound.status).toBe(404);
  });

  it('3. POST /api/v1/chatarreria/recepcion-desecho registra embargo, aplica devaluación y abre subasta opcional', async () => {
    const res = await request(app).post('/api/v1/chatarreria/recepcion-desecho').send({
      origen: 'COMBATE_ARENA',
      tipo: 'ROBOT',
      dueno_anterior_id: SEED_IDS.BOT_MASTER,
      nombre_robot: 'CHATARRA-01',
      hp_final: 14.5,
      combate_origen: 'CMB-ARENA-100',
      fuerza: 25,
      defensa: 20,
    });

    expect(res.status).toBe(201);
    expect(res.body.precio_chatarra).toBe(36.25);
    expect(res.body.devaluacion_formula).toBe('$500 x 50% (base) x 14.5% HP = $36.25');
    expect(res.body.item.dueno_anterior).toBe('BotMaster');
    expect(res.body.item.estado).toBe('DISPONIBLE');

    // Con subastar: true en tipo ROBOT también abre una Subasta activa
    const resSubasta = await request(app).post('/api/v1/chatarreria/recepcion-desecho').send({
      origen: 'COMBATE_ARENA',
      tipo: 'ROBOT',
      dueno_anterior_id: SEED_IDS.PILOTO_ALPHA,
      nombre_robot: 'TITAN-CAIDO',
      hp_final: 10,
      precio_original: 1200,
      subastar: true,
    });

    expect(resSubasta.status).toBe(201);
    expect(resSubasta.body.precio_chatarra).toBe(60);
    expect(resSubasta.body.item.estado).toBe('EN_SUBASTA');
    expect(resSubasta.body.subasta).toBeDefined();
    expect(resSubasta.body.subasta.nombre_robot).toBe('TITAN-CAIDO');
    expect(resSubasta.body.subasta.puja_actual).toBe(60);
  });

  it('4. POST /api/v1/chatarreria/comprar integra con Garaje, marca VENDIDO y maneja fondos insuficientes', async () => {
    const res = await request(app).post('/api/v1/chatarreria/comprar').send({
      jugador_id: SEED_IDS.PILOTO_ALPHA,
      chatarra_id: SEED_IDS.ITEM_LASER_USADO,
    });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('RESCATADO');
    expect(res.body.monto_pagado).toBe(52.5);
    expect(res.body.chatarra_id).toBe(SEED_IDS.ITEM_LASER_USADO);
    expect(res.body.item.estado).toBe('VENDIDO');
    expect(res.body.nuevo_saldo).toBe(1247.5);
    expect(mockGarajeClient.procesarCompra).toHaveBeenCalledTimes(1);

    // No permite comprar dos veces el mismo ítem
    const segundoIntento = await request(app).post('/api/v1/chatarreria/comprar').send({
      jugador_id: SEED_IDS.BOT_MASTER,
      chatarra_id: SEED_IDS.ITEM_LASER_USADO,
    });
    expect(segundoIntento.status).toBe(409);

    // Si Garaje rechaza por fondos insuficientes, el ítem permanece DISPONIBLE
    const fondosError = new Error('Fondos insuficientes');
    fondosError.status = 400;
    mockGarajeClient.procesarCompra.mockRejectedValueOnce(fondosError);

    const rechazo = await request(app).post('/api/v1/chatarreria/comprar').send({
      jugador_id: SEED_IDS.BOT_MASTER,
      chatarra_id: SEED_IDS.ITEM_ESCUDO_GOLPEADO,
    });
    expect(rechazo.status).toBe(400);

    const escudo = await ChatarraItem.findById(SEED_IDS.ITEM_ESCUDO_GOLPEADO);
    expect(escudo.estado).toBe('DISPONIBLE');

    // Verifica que incluir_todos=true muestre también el ítem VENDIDO
    const soloDisp = await request(app).get('/api/v1/chatarreria/inventario');
    expect(soloDisp.body).toHaveLength(2);
    const todos = await request(app).get('/api/v1/chatarreria/inventario?incluir_todos=true');
    expect(todos.body).toHaveLength(3);
  });

  it('5. POST /api/v1/chatarreria/reacondicionar acepta porcentaje_a_reparar y %_a_reparar', async () => {
    const res1 = await request(app).post('/api/v1/chatarreria/reacondicionar').send({
      chatarra_id: SEED_IDS.ITEM_LASER_USADO,
      porcentaje_a_reparar: 20,
    });

    expect(res1.status).toBe(200);
    expect(res1.body.chatarra_id).toBe(SEED_IDS.ITEM_LASER_USADO);
    expect(res1.body.nueva_vida).toBe(32.5);
    expect(res1.body.costo).toBe(100.8);
    expect(res1.body.nuevo_precio).toBe(136.5);
    expect(mockGarajeClient.actualizarSaldo).not.toHaveBeenCalled();

    // Segunda llamada usando la clave '%_a_reparar' y cobro en billetera con jugador_id
    const res2 = await request(app).post('/api/v1/chatarreria/reacondicionar').send({
      chatarra_id: SEED_IDS.ITEM_ESCUDO_GOLPEADO,
      '%_a_reparar': 10,
      jugador_id: SEED_IDS.PILOTO_ALPHA,
    });

    expect(res2.status).toBe(200);
    expect(res2.body.nueva_vida).toBe(18);
    expect(res2.body.costo).toBe(52.5);
    expect(res2.body.nuevo_precio).toBe(78.75);
    expect(res2.body.nuevo_saldo).toBe(1150);
    expect(mockGarajeClient.actualizarSaldo).toHaveBeenCalledWith({
      jugadorId: SEED_IDS.PILOTO_ALPHA,
      tipoOperacion: 'REPARACION',
      monto: 52.5,
    });
  });

  it('6 y 7. GET /subastas y POST /subastas/pujar listan subastas activas y validan pujas', async () => {
    const listRes = await request(app).get('/api/v1/chatarreria/subastas');
    expect(listRes.status).toBe(200);
    expect(listRes.body).toHaveLength(2);
    expect(listRes.body[0]).toMatchObject({
      subasta_id: SEED_IDS.SUBASTA_IRON_CRUSHER,
      nombre_robot: 'IRON-CRUSHER MK2',
      puja_actual: 95,
      pujas_count: 2,
      estado: 'ACTIVA',
    });

    // Puja menor o igual debe ser rechazada
    const pujaBaja = await request(app).post('/api/v1/chatarreria/subastas/pujar').send({
      subasta_id: SEED_IDS.SUBASTA_IRON_CRUSHER,
      jugador_id: SEED_IDS.BOT_MASTER,
      monto_puja: 95,
    });
    expect(pujaBaja.status).toBe(400);

    // Puja superior debe actualizar puja_actual y postor_actual_id
    const pujaValida = await request(app).post('/api/v1/chatarreria/subastas/pujar').send({
      subasta_id: SEED_IDS.SUBASTA_IRON_CRUSHER,
      jugador_id: SEED_IDS.BOT_MASTER,
      monto_puja: 150,
    });
    expect(pujaValida.status).toBe(200);
    expect(pujaValida.body.puja_actual).toBe(150);
    expect(pujaValida.body.postor_actual_id).toBe(SEED_IDS.BOT_MASTER);
    expect(pujaValida.body.mensaje).toBeTruthy();

    const afterBid = await request(app).get('/api/v1/chatarreria/subastas');
    const updated = afterBid.body.find((s) => s.subasta_id === SEED_IDS.SUBASTA_IRON_CRUSHER);
    expect(updated.puja_actual).toBe(150);
    expect(updated.pujas_count).toBe(3);
  });

  it('8. GET /api/v1/chatarreria/historial-embargos retorna trazabilidad ordenada descendentemente', async () => {
    await request(app).post('/api/v1/chatarreria/recepcion-desecho').send({
      origen: 'COMBATE_ARENA',
      tipo: 'ROBOT',
      dueno_anterior_id: SEED_IDS.BOT_MASTER,
      nombre_robot: 'CHATARRA-NUEVO',
      hp_final: 14.5,
      combate_origen: 'CMB-LATEST',
    });

    const res = await request(app).get('/api/v1/chatarreria/historial-embargos');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(4);
    expect(res.body[0].item_nombre).toBe('CHATARRA-NUEVO');
    expect(res.body[0].precio_asignado).toBe(36.25);

    const timestamps = res.body.map((e) => new Date(e.fecha).getTime());
    for (let i = 1; i < timestamps.length; i += 1) {
      expect(timestamps[i - 1]).toBeGreaterThanOrEqual(timestamps[i]);
    }
  });

  it('9. DELETE /api/v1/chatarreria/desguazar/:id marca DESGUAZADO y crea 3 piezas en inventario', async () => {
    const res = await request(app).delete(
      `/api/v1/chatarreria/desguazar/${SEED_IDS.ITEM_CHASIS_DESTRUCTOR}`
    );

    expect(res.status).toBe(200);
    expect(res.body.convertidas_a_inventario).toBe(true);
    expect(res.body.piezas_obtenidas).toHaveLength(3);

    const original = await ChatarraItem.findById(SEED_IDS.ITEM_CHASIS_DESTRUCTOR);
    expect(original.estado).toBe('DESGUAZADO');

    // No se puede volver a desguazar
    const repetido = await request(app).delete(
      `/api/v1/chatarreria/desguazar/${SEED_IDS.ITEM_CHASIS_DESTRUCTOR}`
    );
    expect(repetido.status).toBe(409);

    // 2 disponibles originales + 3 nuevas piezas desguazadas = 5 disponibles
    const inventario = await request(app).get('/api/v1/chatarreria/inventario');
    expect(inventario.body).toHaveLength(5);
  });

  it('10. GET /api/v1/chatarreria/estadisticas agrega métricas reales tras operaciones', async () => {
    const inicial = await request(app).get('/api/v1/chatarreria/estadisticas');
    expect(inicial.status).toBe(200);
    expect(inicial.body).toEqual({
      piezas_recicladas_total: 3,
      ingresos_totales: 0,
      embargos_recibidos: 3,
      subastas_activas: 2,
      disponibles_actuales: 3,
    });

    // Comprar Laser Usado ($52.5)
    await request(app).post('/api/v1/chatarreria/comprar').send({
      jugador_id: SEED_IDS.PILOTO_ALPHA,
      chatarra_id: SEED_IDS.ITEM_LASER_USADO,
    });

    // Reacondicionar Escudo Golpeado (+10% HP => costo $52.5)
    await request(app).post('/api/v1/chatarreria/reacondicionar').send({
      chatarra_id: SEED_IDS.ITEM_ESCUDO_GOLPEADO,
      porcentaje_a_reparar: 10,
    });

    // Recibir desecho + abrir subasta (+1 item EN_SUBASTA, +1 embargo, +1 subasta)
    await request(app).post('/api/v1/chatarreria/recepcion-desecho').send({
      origen: 'COMBATE_ARENA',
      tipo: 'ROBOT',
      dueno_anterior_id: SEED_IDS.BOT_MASTER,
      nombre_robot: 'MECHA-ROTO',
      hp_final: 12,
      subastar: true,
    });

    // Desguazar Chasis Destructor (-1 disponible, +3 piezas disponibles)
    await request(app).delete(
      `/api/v1/chatarreria/desguazar/${SEED_IDS.ITEM_CHASIS_DESTRUCTOR}`
    );

    const finalStats = await request(app).get('/api/v1/chatarreria/estadisticas');
    expect(finalStats.status).toBe(200);
    expect(finalStats.body).toEqual({
      piezas_recicladas_total: 7, // 3 iniciales + 1 embargo + 3 piezas desguace
      ingresos_totales: 105, // 52.5 venta + 52.5 reacondicionamiento
      embargos_recibidos: 4, // 3 iniciales + 1 nuevo
      subastas_activas: 3, // 2 iniciales + 1 nueva
      disponibles_actuales: 4, // Escudo Golpeado + 3 piezas de desguace
    });
  });
});
