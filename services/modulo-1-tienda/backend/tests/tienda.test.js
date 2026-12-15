import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { Item } from '../src/models/Item.js';
import { Promocion } from '../src/models/Promocion.js';
import { Transaccion } from '../src/models/Transaccion.js';
import { SEED_IDS, seedDatabase } from '../src/seed.js';
import { calcularPrecioConCupon, validarStock } from '../src/services/tiendaLogic.js';
import { GarajeClientError } from '../src/services/garajeClient.js';

describe('Módulo 1: Lógica pura de tiendaLogic', () => {
  describe('validarStock', () => {
    it('rechaza ítem nulo con status 404', () => {
      const res = validarStock(null);
      expect(res.valido).toBe(false);
      expect(res.status).toBe(404);
    });

    it('rechaza ítem inactivo con status 400', () => {
      const res = validarStock({ activo: false, stock: 5 });
      expect(res.valido).toBe(false);
      expect(res.status).toBe(400);
    });

    it('rechaza ítem sin stock disponible', () => {
      const res = validarStock({ activo: true, stock: 0 });
      expect(res.valido).toBe(false);
      expect(res.status).toBe(400);
    });

    it('valida correctamente ítem activo con stock positivo', () => {
      const res = validarStock({ activo: true, stock: 3 });
      expect(res.valido).toBe(true);
      expect(res.status).toBe(200);
    });
  });

  describe('calcularPrecioConCupon', () => {
    const now = new Date('2026-06-01T12:00:00.000Z');

    it('retorna precio completo cuando no hay cupón', () => {
      const res = calcularPrecioConCupon(450, null, now);
      expect(res).toEqual({
        valido: true,
        montoFinal: 450,
        descuentoAplicado: 0,
        porcentaje: 0,
        codigoCupon: null,
        motivo: null,
      });
    });

    it('aplica descuento exacto para cupón activo vigente', () => {
      const res = calcularPrecioConCupon(
        450,
        {
          codigo: 'ROBOTS15',
          porcentaje: 15,
          valido_hasta: new Date('2028-12-31T23:59:59.000Z'),
          activa: true,
        },
        now
      );
      expect(res.valido).toBe(true);
      expect(res.descuentoAplicado).toBe(67.5);
      expect(res.montoFinal).toBe(382.5);
      expect(res.codigoCupon).toBe('ROBOTS15');
    });

    it('rechaza cupón expirado sin aplicar descuento', () => {
      const res = calcularPrecioConCupon(
        600,
        {
          codigo: 'OLD20',
          porcentaje: 20,
          valido_hasta: new Date('2025-01-01T00:00:00.000Z'),
          activa: true,
        },
        now
      );
      expect(res.valido).toBe(false);
      expect(res.montoFinal).toBe(600);
      expect(res.descuentoAplicado).toBe(0);
    });

    it('rechaza cupón inactivo', () => {
      const res = calcularPrecioConCupon(
        600,
        {
          codigo: 'OFF30',
          porcentaje: 30,
          valido_hasta: new Date('2028-01-01T00:00:00.000Z'),
          activa: false,
        },
        now
      );
      expect(res.valido).toBe(false);
      expect(res.descuentoAplicado).toBe(0);
    });

    it('lanza error si el precio es negativo', () => {
      expect(() => calcularPrecioConCupon(-10, null, now)).toThrow();
    });
  });
});

describe('Módulo 1: Tienda Oficial — 10 APIs REST', () => {
  let mongoServer;
  let app;
  const mockGarajeClient = {
    procesarCompra: vi.fn(),
  };

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    await Promise.all([Item.init(), Promocion.init(), Transaccion.init()]);
    app = createApp({ garajeClient: mockGarajeClient });
  }, 60000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await Promise.all([
      Item.deleteMany({}),
      Promocion.deleteMany({}),
      Transaccion.deleteMany({}),
    ]);
    await seedDatabase();
    mockGarajeClient.procesarCompra.mockReset();
  });

  it('seedDatabase es idempotente y carga datos deterministas', async () => {
    const secondRun = await seedDatabase();
    expect(secondRun).toEqual({
      itemsInsertados: 0,
      promocionesInsertadas: 0,
      transaccionesInsertadas: 0,
    });
    expect(await Item.countDocuments()).toBe(6);
    expect(await Promocion.countDocuments()).toBe(1);
    expect(await Transaccion.countDocuments()).toBe(2);
  });

  it('GET /health y GET /api-docs.json responden correctamente con las 10 APIs', async () => {
    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const docs = await request(app).get('/api-docs.json');
    expect(docs.status).toBe(200);
    expect(docs.body.openapi).toBe('3.0.3');
    expect(Object.keys(docs.body.paths)).toEqual(
      expect.arrayContaining([
        '/api/v1/tienda/items',
        '/api/v1/tienda/items/{id}',
        '/api/v1/tienda/comprar',
        '/api/v1/tienda/transacciones',
        '/api/v1/tienda/transacciones/jugador/{id}',
        '/api/v1/tienda/promociones',
        '/api/v1/tienda/estadisticas/top',
      ])
    );
  });

  // 1. GET /api/v1/tienda/items
  it('1. GET /api/v1/tienda/items lista ítems activos y filtra por tipo, q y tag', async () => {
    const allRes = await request(app).get('/api/v1/tienda/items');
    expect(allRes.status).toBe(200);
    expect(allRes.body).toHaveLength(6);
    expect(allRes.body[0]).toMatchObject({
      _id: SEED_IDS.LASER_PLASMA_X,
      nombre: 'Laser Plasma X',
      tipo: 'ARMA',
      precio: 450,
      fuerza: 85,
      defensa: 0,
    });

    const tipoRes = await request(app).get('/api/v1/tienda/items?tipo=ESCUDO');
    expect(tipoRes.status).toBe(200);
    expect(tipoRes.body).toHaveLength(2);
    expect(tipoRes.body.every((i) => i.tipo === 'ESCUDO')).toBe(true);

    const qRes = await request(app).get('/api/v1/tienda/items?q=Chasis');
    expect(qRes.status).toBe(200);
    expect(qRes.body).toHaveLength(1);
    expect(qRes.body[0]._id).toBe(SEED_IDS.CHASIS_PESADO_V2);

    const tagRes = await request(app).get('/api/v1/tienda/items?tag=overclock');
    expect(tagRes.status).toBe(200);
    expect(tagRes.body).toHaveLength(1);
    expect(tagRes.body[0]._id).toBe(SEED_IDS.NUCLEO_OVERCLOCK);
  });

  // 2. GET /api/v1/tienda/items/:id
  it('2. GET /api/v1/tienda/items/:id devuelve detalle con bloque atributos', async () => {
    const res = await request(app).get(`/api/v1/tienda/items/${SEED_IDS.LASER_PLASMA_X}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      _id: SEED_IDS.LASER_PLASMA_X,
      nombre: 'Laser Plasma X',
      tipo: 'ARMA',
      precio: 450,
      stock: 15,
      atributos: {
        fuerza: 85,
        defensa: 0,
      },
    });

    const invalidRes = await request(app).get('/api/v1/tienda/items/no-valido');
    expect(invalidRes.status).toBe(400);

    const notFoundRes = await request(app).get(
      '/api/v1/tienda/items/650000000000000000009999'
    );
    expect(notFoundRes.status).toBe(404);
  });

  // 3. POST /api/v1/tienda/items
  it('3. POST /api/v1/tienda/items crea un nuevo ítem (201) y valida errores (400)', async () => {
    const res = await request(app)
      .post('/api/v1/tienda/items')
      .send({
        nombre: 'Espada Térmica Z',
        tipo: 'ARMA',
        precio: 550,
        fuerza: 95,
        defensa: 10,
        stock: 7,
        descripcion: 'Hoja de corte térmico para duelos cercanos.',
        tags: ['termico', 'melee'],
      });

    expect(res.status).toBe(201);
    expect(res.body._id).toBeDefined();
    expect(res.body).toMatchObject({
      nombre: 'Espada Térmica Z',
      tipo: 'ARMA',
      precio: 550,
      fuerza: 95,
      defensa: 10,
      stock: 7,
    });

    const badRes = await request(app).post('/api/v1/tienda/items').send({
      nombre: 'Inválido',
      tipo: 'NAVE',
      precio: -5,
    });
    expect(badRes.status).toBe(400);
  });

  // 4. PUT /api/v1/tienda/items/:id
  it('4. PUT /api/v1/tienda/items/:id actualiza precio, stock y atributos', async () => {
    const res = await request(app)
      .put(`/api/v1/tienda/items/${SEED_IDS.ESCUDO_TITAN_T1}`)
      .send({
        precio: 650,
        stock: 25,
        defensa: 135,
        descripcion: 'Escudo Titan T1 versión mejorada',
        tags: ['titanio', 'premium'],
      });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      _id: SEED_IDS.ESCUDO_TITAN_T1,
      precio: 650,
      stock: 25,
      defensa: 135,
      descripcion: 'Escudo Titan T1 versión mejorada',
      tags: ['titanio', 'premium'],
    });
  });

  // 5. DELETE /api/v1/tienda/items/:id
  it('5. DELETE /api/v1/tienda/items/:id desactiva lógicamente el ítem y lo oculta del catálogo', async () => {
    const delRes = await request(app).delete(
      `/api/v1/tienda/items/${SEED_IDS.CHASIS_PESADO_V2}`
    );
    expect(delRes.status).toBe(200);
    expect(delRes.body).toEqual({
      mensaje: 'Item desactivado',
      item_id: SEED_IDS.CHASIS_PESADO_V2,
    });

    const listRes = await request(app).get('/api/v1/tienda/items');
    expect(listRes.status).toBe(200);
    expect(listRes.body.some((i) => i._id === SEED_IDS.CHASIS_PESADO_V2)).toBe(false);

    const dbItem = await Item.findById(SEED_IDS.CHASIS_PESADO_V2).lean();
    expect(dbItem.activo).toBe(false);
  });

  // 6. POST /api/v1/tienda/comprar (éxito, cupón, rollback por fondos insuficientes y error 502)
  describe('6. POST /api/v1/tienda/comprar', () => {
    it('procesa compra exitosa con cupón ROBOTS15, descuenta stock y registra transacción', async () => {
      mockGarajeClient.procesarCompra.mockResolvedValueOnce({
        nuevo_saldo: 917.5,
      });

      const res = await request(app).post('/api/v1/tienda/comprar').send({
        jugador_id: SEED_IDS.PILOTO_ALPHA,
        item_id: SEED_IDS.LASER_PLASMA_X,
        codigo_cupon: 'robots15',
      });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        estado: 'COMPLETADA',
        monto_cobrado: 382.5,
        descuento_aplicado: 67.5,
        item_nombre: 'Laser Plasma X',
        nuevo_saldo: 917.5,
      });
      expect(res.body.orden_id).toMatch(/^ORD-/);

      expect(mockGarajeClient.procesarCompra).toHaveBeenCalledTimes(1);
      expect(mockGarajeClient.procesarCompra).toHaveBeenCalledWith(
        expect.objectContaining({
          jugadorId: SEED_IDS.PILOTO_ALPHA,
          itemId: SEED_IDS.LASER_PLASMA_X,
          monto: 382.5,
          itemMeta: expect.objectContaining({
            nombre: 'Laser Plasma X',
            tipo: 'ARMA',
            fuerza: 85,
            defensa: 0,
          }),
        })
      );

      const itemActualizado = await Item.findById(SEED_IDS.LASER_PLASMA_X).lean();
      expect(itemActualizado.stock).toBe(14);

      const tx = await Transaccion.findOne({ orden_id: res.body.orden_id }).lean();
      expect(tx).not.toBeNull();
      expect(tx.codigo_cupon).toBe('ROBOTS15');
      expect(tx.monto).toBe(382.5);
    });

    it('revierte stock automáticamente (rollback) cuando Garaje rechaza por fondos insuficientes (400)', async () => {
      mockGarajeClient.procesarCompra.mockRejectedValueOnce(
        new GarajeClientError('Saldo insuficiente', 400, { saldo_actual: 100 })
      );

      const antes = await Item.findById(SEED_IDS.CHASIS_PESADO_V2).lean();
      const txCountBefore = await Transaccion.countDocuments();

      const res = await request(app).post('/api/v1/tienda/comprar').send({
        jugador_id: SEED_IDS.BOT_MASTER,
        item_id: SEED_IDS.CHASIS_PESADO_V2,
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Saldo insuficiente/i);

      const despues = await Item.findById(SEED_IDS.CHASIS_PESADO_V2).lean();
      expect(despues.stock).toBe(antes.stock);
      expect(await Transaccion.countDocuments()).toBe(txCountBefore);
    });

    it('revierte stock y devuelve 502 cuando Garaje no responde o falla internamente', async () => {
      mockGarajeClient.procesarCompra.mockRejectedValueOnce(
        new GarajeClientError('No se pudo conectar con el servicio de Garaje', 502)
      );

      const antes = await Item.findById(SEED_IDS.ESCUDO_TITAN_T1).lean();

      const res = await request(app).post('/api/v1/tienda/comprar').send({
        jugador_id: SEED_IDS.PILOTO_ALPHA,
        item_id: SEED_IDS.ESCUDO_TITAN_T1,
      });

      expect(res.status).toBe(502);
      const despues = await Item.findById(SEED_IDS.ESCUDO_TITAN_T1).lean();
      expect(despues.stock).toBe(antes.stock);
    });

    it('rechaza compra si el ítem no tiene stock sin llamar a Garaje', async () => {
      await Item.findByIdAndUpdate(SEED_IDS.LASER_PLASMA_X, { $set: { stock: 0 } });

      const res = await request(app).post('/api/v1/tienda/comprar').send({
        jugador_id: SEED_IDS.PILOTO_ALPHA,
        item_id: SEED_IDS.LASER_PLASMA_X,
      });

      expect(res.status).toBe(400);
      expect(mockGarajeClient.procesarCompra).not.toHaveBeenCalled();
    });

    it('rechaza compra si el cupón está expirado sin modificar stock', async () => {
      await Promocion.create({
        codigo: 'EXPIRADO10',
        porcentaje: 10,
        valido_hasta: new Date('2020-01-01T00:00:00.000Z'),
        activa: true,
      });

      const res = await request(app).post('/api/v1/tienda/comprar').send({
        jugador_id: SEED_IDS.PILOTO_ALPHA,
        item_id: SEED_IDS.LASER_PLASMA_X,
        codigo_cupon: 'EXPIRADO10',
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/expirado/i);
      expect(mockGarajeClient.procesarCompra).not.toHaveBeenCalled();
    });
  });

  // 7. GET /api/v1/tienda/transacciones
  it('7. GET /api/v1/tienda/transacciones devuelve historial global ordenado descendentemente', async () => {
    const res = await request(app).get('/api/v1/tienda/transacciones');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0].orden_id).toBe('ORD-SEED-0002');
    expect(res.body[1].orden_id).toBe('ORD-SEED-0001');
  });

  // 8. GET /api/v1/tienda/transacciones/jugador/:id
  it('8. GET /api/v1/tienda/transacciones/jugador/:id filtra transacciones por piloto', async () => {
    mockGarajeClient.procesarCompra.mockResolvedValueOnce({ nuevo_saldo: 680 });
    await request(app).post('/api/v1/tienda/comprar').send({
      jugador_id: SEED_IDS.BOT_MASTER,
      item_id: SEED_IDS.NUCLEO_OVERCLOCK,
    });

    const alphaRes = await request(app).get(
      `/api/v1/tienda/transacciones/jugador/${SEED_IDS.PILOTO_ALPHA}`
    );
    expect(alphaRes.status).toBe(200);
    expect(alphaRes.body).toHaveLength(2);
    expect(alphaRes.body.every((t) => t.jugador_id === SEED_IDS.PILOTO_ALPHA)).toBe(true);

    const botMasterRes = await request(app).get(
      `/api/v1/tienda/transacciones/jugador/${SEED_IDS.BOT_MASTER}`
    );
    expect(botMasterRes.status).toBe(200);
    expect(botMasterRes.body).toHaveLength(1);
    expect(botMasterRes.body[0].item_id).toBe(SEED_IDS.NUCLEO_OVERCLOCK);
  });

  // 9. POST /api/v1/tienda/promociones
  it('9. POST /api/v1/tienda/promociones crea un cupón (201) y rechaza duplicados (409)', async () => {
    const res = await request(app).post('/api/v1/tienda/promociones').send({
      codigo: 'torneo25',
      porcentaje: 25,
      valido_hasta: '2029-01-01T00:00:00.000Z',
    });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      codigo: 'TORNEO25',
      porcentaje: 25,
      activa: true,
    });

    const dupRes = await request(app).post('/api/v1/tienda/promociones').send({
      codigo: 'TORNEO25',
      porcentaje: 20,
      valido_hasta: '2029-01-01T00:00:00.000Z',
    });
    expect(dupRes.status).toBe(409);

    const invalidRes = await request(app).post('/api/v1/tienda/promociones').send({
      codigo: 'MUCHO99',
      porcentaje: 99,
      valido_hasta: '2029-01-01T00:00:00.000Z',
    });
    expect(invalidRes.status).toBe(400);
  });

  // 10. GET /api/v1/tienda/estadisticas/top
  it('10. GET /api/v1/tienda/estadisticas/top agrega ventas e ingresos totales por ítem', async () => {
    mockGarajeClient.procesarCompra.mockResolvedValue({ nuevo_saldo: 500 });

    await request(app).post('/api/v1/tienda/comprar').send({
      jugador_id: SEED_IDS.BOT_MASTER,
      item_id: SEED_IDS.LASER_PLASMA_X,
    });
    await request(app).post('/api/v1/tienda/comprar').send({
      jugador_id: SEED_IDS.PILOTO_ALPHA,
      item_id: SEED_IDS.LASER_PLASMA_X,
      codigo_cupon: 'ROBOTS15',
    });

    const res = await request(app).get('/api/v1/tienda/estadisticas/top');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThanOrEqual(2);
    expect(res.body[0]).toEqual({
      item_id: SEED_IDS.LASER_PLASMA_X,
      nombre: 'Laser Plasma X',
      total_vendidos: 3,
      ingresos_totales: 1282.5,
    });
    expect(res.body[1]).toEqual({
      item_id: SEED_IDS.ESCUDO_TITAN_T1,
      nombre: 'Escudo Titan T1',
      total_vendidos: 1,
      ingresos_totales: 600,
    });
  });
});
