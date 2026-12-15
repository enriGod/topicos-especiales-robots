import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

import { createApp } from '../src/app.js';
import { Combate } from '../src/models/Combate.js';
import { Torneo } from '../src/models/Torneo.js';
import { PilotoElo } from '../src/models/PilotoElo.js';
import {
  simularTurno,
  simularAsalto,
  calcularNuevoElo,
  generarLlavesTorneo,
} from '../src/services/combatEngine.js';
import { seedDatabase, SEED_IDS } from '../src/seed.js';

describe('Módulo 4: Arena de Combate — Motor RNG (Pruebas Unitarias)', () => {
  it('reproduce exactamente el ejemplo numérico del PDF (110/140 vs 25/20, RNG 0.85/0.40 y 0.10/0.90)', () => {
    const robot1 = {
      robot_id: SEED_IDS.ROBOT_MEGABOT_9000,
      nombre_robot: 'MEGABOT-9000',
      fuerza_total: 110,
      defensa_total: 140,
      hp_actual: 100,
    };
    const robot2 = {
      robot_id: SEED_IDS.ROBOT_CHATARRA_01,
      nombre_robot: 'CHATARRA-01',
      fuerza_total: 25,
      defensa_total: 20,
      hp_actual: 100,
    };

    const turno1 = simularTurno(robot1, robot2, 0.85, 0.4);
    expect(turno1.dmg_bruto).toBe(93.5);
    expect(turno1.mitigacion).toBe(8);
    expect(turno1.dmg_neto).toBe(85.5);
    expect(turno1.hp_restante).toBe(14.5);
    expect(turno1.trigger_embargo).toBe(true);

    const turno2 = simularTurno(robot2, robot1, 0.1, 0.9);
    expect(turno2.dmg_bruto).toBe(2.5);
    expect(turno2.mitigacion).toBe(126);
    expect(turno2.dmg_neto).toBe(0);
    expect(turno2.hp_restante).toBe(100);
    expect(turno2.trigger_embargo).toBe(false);

    const asalto = simularAsalto(robot1, robot2, 1, {
      t1_golpe: 0.85,
      t1_defensa: 0.4,
      t2_golpe: 0.1,
      t2_defensa: 0.9,
    });

    expect(asalto.dmg_j1).toBe(85.5);
    expect(asalto.dmg_j2).toBe(0);
    expect(asalto.hp_r1).toBe(100);
    expect(asalto.hp_r2).toBe(14.5);
    expect(asalto.trigger_embargo_r1).toBe(false);
    expect(asalto.trigger_embargo_r2).toBe(true);
    expect(asalto.ganador_asalto).toBe('J1');
    expect(asalto.eventos.some((e) => e.tipo === 'ALERTA' && e.accion.includes('14.5%'))).toBe(
      true
    );
  });

  it('respeta el umbral estricto de embargo (< 25% HP) y limita HP mínimo a 0', () => {
    const atacante = { nombre_robot: 'A', fuerza_total: 100 };
    const defensorBordeSeguro = { nombre_robot: 'B', defensa_total: 0, hp_actual: 100 };
    const resExacto25 = simularTurno(atacante, defensorBordeSeguro, 0.75, 0);
    expect(resExacto25.hp_restante).toBe(25);
    expect(resExacto25.trigger_embargo).toBe(false);

    const defensorKO = { nombre_robot: 'C', defensa_total: 0, hp_actual: 30 };
    const resKO = simularTurno(atacante, defensorKO, 1.0, 0);
    expect(resKO.hp_restante).toBe(0);
    expect(resKO.trigger_embargo).toBe(true);
  });

  it('calcula correctamente la variación de puntaje ELO', () => {
    const empateInicial = calcularNuevoElo(1200, 1200, 32);
    expect(empateInicial.nuevoEloGanador).toBe(1216);
    expect(empateInicial.nuevoEloPerdedor).toBe(1184);

    const sorpresa = calcularNuevoElo(1000, 1400, 32);
    const esperado = calcularNuevoElo(1400, 1000, 32);
    expect(sorpresa.nuevoEloGanador - 1000).toBeGreaterThan(esperado.nuevoEloGanador - 1400);
  });

  it('genera llaves eliminatorias de Cuartos, Semifinal y Final para 8 robots', () => {
    const llaves = generarLlavesTorneo('Copa Acero', 8, ['PilotoAlpha', 'BotMaster']);
    expect(llaves).toHaveLength(3);
    expect(llaves[0].ronda).toBe('Cuartos');
    expect(llaves[0].partidos).toHaveLength(4);
    expect(llaves[0].partidos[0].participante_1).toBe('PilotoAlpha');
    expect(llaves[0].partidos[0].participante_2).toBe('BotMaster');
    expect(llaves[1].ronda).toBe('Semifinal');
    expect(llaves[1].partidos).toHaveLength(2);
    expect(llaves[2].ronda).toBe('Final');
    expect(llaves[2].partidos).toHaveLength(1);
  });
});

describe('Módulo 4: Arena de Combate — 10 APIs REST e Integración de Webhooks', () => {
  let mongoServer;
  let app;
  let mockExternalClients;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
  }, 30000);

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await Promise.all([
      Combate.deleteMany({}),
      Torneo.deleteMany({}),
      PilotoElo.deleteMany({}),
    ]);

    mockExternalClients = {
      obtenerJugadorYRobot: vi.fn(async (jugadorId, robotId) => {
        if (robotId === SEED_IDS.ROBOT_MEGABOT_9000) {
          return {
            ok: true,
            status: 200,
            jugador: { _id: jugadorId, nombre: 'PilotoAlpha' },
            robot: {
              robot_id: SEED_IDS.ROBOT_MEGABOT_9000,
              nombre_robot: 'MEGABOT-9000',
              tipo_chasis: 'Chasis Base + Equipamiento',
              fuerza_total: 110,
              defensa_total: 140,
              hp_actual: 100,
              precio_original: 1550,
              imagen_url: '/assets/robots/megabot-9000.svg',
              piezas_equipadas: [
                { item_id: SEED_IDS.ITEM_LASER_PLASMA_X, nombre: 'Laser Plasma X' },
                { item_id: SEED_IDS.ITEM_ESCUDO_TITAN_T1, nombre: 'Escudo Titan T1' },
              ],
            },
          };
        }
        return {
          ok: true,
          status: 200,
          jugador: { _id: jugadorId, nombre: 'BotMaster' },
          robot: {
            robot_id: robotId,
            nombre_robot: 'CHATARRA-01',
            tipo_chasis: 'Nudo',
            fuerza_total: 25,
            defensa_total: 20,
            hp_actual: 100,
            precio_original: 500,
            imagen_url: '/assets/robots/chatarra-01.svg',
            piezas_equipadas: [],
          },
        };
      }),
      inyectarSaldo: vi.fn(async (jugadorId, tipoOperacion, monto) => ({
        servicio: 'GARAJE',
        metodo: 'PUT',
        endpoint: `http://garaje-mock/api/v1/jugadores/${jugadorId}/saldo`,
        ok: true,
        status: 200,
        payload: { tipo_operacion: tipoOperacion, monto },
        data: { nuevo_saldo: 1000 + monto },
        error: null,
      })),
      notificarEmbargoGaraje: vi.fn(async (jugadorId, payload) => ({
        servicio: 'GARAJE',
        metodo: 'POST',
        endpoint: `http://garaje-mock/api/v1/jugadores/${jugadorId}/embargo-piezas`,
        ok: true,
        status: 200,
        payload,
        data: { status: 'EMBARGADO' },
        error: null,
      })),
      notificarDesechoChatarreria: vi.fn(async (payload) => ({
        servicio: 'CHATARRERIA',
        metodo: 'POST',
        endpoint: 'http://chatarreria-mock/api/v1/chatarreria/recepcion-desecho',
        ok: true,
        status: 201,
        payload,
        data: { status: 'DISPONIBLE', precio_chatarra: 36.25 },
        error: null,
      })),
    };

    app = createApp({ externalClients: mockExternalClients });
  });

  it('expone /health y la especificación OpenAPI en /api-docs.json con las 10 rutas', async () => {
    const healthRes = await request(app).get('/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    const docsRes = await request(app).get('/api-docs.json');
    expect(docsRes.status).toBe(200);
    expect(Object.keys(docsRes.body.paths)).toHaveLength(10);
  });

  it('ejecuta el flujo completo de las 10 APIs REST y dispara los webhooks esperados al finalizar', async () => {
    // 1. POST /api/v1/arena/combates/crear
    const crearRes = await request(app).post('/api/v1/arena/combates/crear').send({
      jugador_1_id: SEED_IDS.PILOTO_ALPHA,
      jugador_2_id: SEED_IDS.BOT_MASTER,
      jugador_1_nombre: 'PilotoAlpha',
      jugador_2_nombre: 'BotMaster',
      formato: 'BEST_OF_3',
    });
    expect(crearRes.status).toBe(201);
    expect(crearRes.body.estado).toBe('ESPERANDO_ALINEACION');
    expect(crearRes.body.formato).toBe('BEST_OF_3');
    const combateId = crearRes.body.combate_id;
    expect(combateId).toBeTruthy();

    // 2. POST /api/v1/arena/combates/:id/seleccionar-alineacion (J1 desde Garaje, J2 con snapshot)
    const alinJ1 = await request(app)
      .post(`/api/v1/arena/combates/${combateId}/seleccionar-alineacion`)
      .send({
        jugador_id: SEED_IDS.PILOTO_ALPHA,
        robots_seleccionados_ids: [SEED_IDS.ROBOT_MEGABOT_9000],
      });
    expect(alinJ1.status).toBe(200);
    expect(alinJ1.body.listo).toBe(true);
    expect(alinJ1.body.estado_combate).toBe('ESPERANDO_ALINEACION');
    expect(alinJ1.body.robot_asignado.fuerza_total).toBe(110);
    expect(mockExternalClients.obtenerJugadorYRobot).toHaveBeenCalledWith(
      SEED_IDS.PILOTO_ALPHA,
      SEED_IDS.ROBOT_MEGABOT_9000
    );

    const alinJ2 = await request(app)
      .post(`/api/v1/arena/combates/${combateId}/seleccionar-alineacion`)
      .send({
        jugador_id: SEED_IDS.BOT_MASTER,
        robots_seleccionados_ids: [SEED_IDS.ROBOT_CHATARRA_01],
        robots_snapshot: [
          {
            robot_id: SEED_IDS.ROBOT_CHATARRA_01,
            nombre_robot: 'CHATARRA-01',
            tipo_chasis: 'Nudo',
            fuerza_total: 25,
            defensa_total: 20,
            hp_actual: 100,
            precio_original: 500,
            imagen_url: '/assets/robots/chatarra-01.svg',
            piezas_equipadas: [],
          },
        ],
      });
    expect(alinJ2.status).toBe(200);
    expect(alinJ2.body.listo).toBe(true);
    expect(alinJ2.body.estado_combate).toBe('EN_CURSO');

    // 3. GET /api/v1/arena/combates/activos
    const activosRes = await request(app).get('/api/v1/arena/combates/activos');
    expect(activosRes.status).toBe(200);
    expect(activosRes.body).toHaveLength(1);
    expect(activosRes.body[0].combate_id).toBe(combateId);
    expect(activosRes.body[0].estado).toBe('EN_CURSO');

    // 4. GET /api/v1/arena/combates/:id
    const detalleRes = await request(app).get(`/api/v1/arena/combates/${combateId}`);
    expect(detalleRes.status).toBe(200);
    expect(detalleRes.body.robot_j1.nombre_robot).toBe('MEGABOT-9000');
    expect(detalleRes.body.robot_j2.nombre_robot).toBe('CHATARRA-01');
    expect(detalleRes.body.ronda_actual).toBe(1);

    // 5. POST /api/v1/arena/combates/:id/ejecutar-asalto (Asalto 1 — ejemplo exacto PDF)
    const asalto1Res = await request(app)
      .post(`/api/v1/arena/combates/${combateId}/ejecutar-asalto`)
      .send({
        numero_asalto: 1,
        rng_override: {
          t1_golpe: 0.85,
          t1_defensa: 0.4,
          t2_golpe: 0.1,
          t2_defensa: 0.9,
        },
      });
    expect(asalto1Res.status).toBe(200);
    expect(asalto1Res.body.dmg_j1).toBe(85.5);
    expect(asalto1Res.body.dmg_j2).toBe(0);
    expect(asalto1Res.body.hp_j1).toBe(100);
    expect(asalto1Res.body.hp_j2).toBe(14.5);
    expect(asalto1Res.body.ganador_asalto).toBe('J1');
    expect(asalto1Res.body.rondas_ganadas_j1).toBe(1);
    expect(asalto1Res.body.rondas_ganadas_j2).toBe(0);
    expect(asalto1Res.body.trigger_embargo_j1).toBe(false);
    expect(asalto1Res.body.trigger_embargo_j2).toBe(true);
    expect(asalto1Res.body.combate_listo_para_finalizar).toBe(false);

    // También verifica compatibilidad con el campo numero_asfalto (Asalto 2)
    const asalto2Res = await request(app)
      .post(`/api/v1/arena/combates/${combateId}/ejecutar-asalto`)
      .send({
        numero_asfalto: 2,
        rng_override: {
          t1_golpe: 0.2,
          t1_defensa: 0.9,
          t2_golpe: 0.1,
          t2_defensa: 0.8,
        },
      });
    expect(asalto2Res.status).toBe(200);
    expect(asalto2Res.body.numero_asalto).toBe(2);
    expect(asalto2Res.body.hp_j2).toBe(10.5);
    expect(asalto2Res.body.rondas_ganadas_j1).toBe(2);
    expect(asalto2Res.body.combate_listo_para_finalizar).toBe(true);

    // 7. GET /api/v1/arena/combates/:id/log-eventos (antes de finalizar)
    const logAntesRes = await request(app).get(`/api/v1/arena/combates/${combateId}/log-eventos`);
    expect(logAntesRes.status).toBe(200);
    expect(logAntesRes.body.length).toBeGreaterThanOrEqual(5);
    expect(logAntesRes.body[0].accion).toContain('MEGABOT-9000 ataca');
    expect(logAntesRes.body.some((e) => e.tipo === 'ALERTA')).toBe(true);

    // 6. POST /api/v1/arena/combates/:id/finalizar
    const finalizarRes = await request(app).post(`/api/v1/arena/combates/${combateId}/finalizar`);
    expect(finalizarRes.status).toBe(200);
    expect(finalizarRes.body.ganador).toBe(SEED_IDS.PILOTO_ALPHA);
    expect(finalizarRes.body.perdedor).toBe(SEED_IDS.BOT_MASTER);
    expect(finalizarRes.body.premio_victoria).toBe(300);
    expect(finalizarRes.body.premio_participacion).toBe(100);
    expect(finalizarRes.body.embargos).toBe(true);
    expect(finalizarRes.body.embargos_detalle).toHaveLength(1);
    expect(finalizarRes.body.embargos_detalle[0].robot_id).toBe(SEED_IDS.ROBOT_CHATARRA_01);
    expect(finalizarRes.body.embargos_detalle[0].hp_final).toBe(10.5);
    expect(finalizarRes.body.webhooks_resultados).toHaveLength(4);

    // Verifica exactamente los 4 webhooks HTTP (premios + embargo Garaje + desecho Chatarrería)
    expect(mockExternalClients.inyectarSaldo).toHaveBeenNthCalledWith(
      1,
      SEED_IDS.PILOTO_ALPHA,
      'PREMIO_VICTORIA',
      300
    );
    expect(mockExternalClients.inyectarSaldo).toHaveBeenNthCalledWith(
      2,
      SEED_IDS.BOT_MASTER,
      'PREMIO_PARTICIPACION',
      100
    );
    expect(mockExternalClients.notificarEmbargoGaraje).toHaveBeenCalledWith(SEED_IDS.BOT_MASTER, {
      tipo_embargo: 'ROBOT',
      robot_id: SEED_IDS.ROBOT_CHATARRA_01,
      piezas_afectadas_ids: [],
    });
    expect(mockExternalClients.notificarDesechoChatarreria).toHaveBeenCalledWith({
      origen: 'COMBATE_ARENA',
      tipo: 'ROBOT',
      dueno_anterior_id: SEED_IDS.BOT_MASTER,
      nombre_robot: 'CHATARRA-01',
      hp_final: 10.5,
      precio_original: 500,
      combate_origen: combateId,
      foto_estado_url: '/assets/robots/chatarra-01.svg',
      fuerza: 25,
      defensa: 20,
    });

    // No debe permitir finalizar dos veces
    const finalizarDuplicado = await request(app).post(
      `/api/v1/arena/combates/${combateId}/finalizar`
    );
    expect(finalizarDuplicado.status).toBe(409);

    // Verifica que el log-eventos incluya las trazas [API WEBHOOK]
    const logDespuesRes = await request(app).get(
      `/api/v1/arena/combates/${combateId}/log-eventos`
    );
    expect(logDespuesRes.status).toBe(200);
    expect(logDespuesRes.body.some((e) => e.tipo === 'API_WEBHOOK')).toBe(true);

    // Combates activos ahora vacío, pero incluir_finalizados=true devuelve el duelo
    const activosPost = await request(app).get('/api/v1/arena/combates/activos');
    expect(activosPost.body).toHaveLength(0);
    const todosPost = await request(app).get(
      '/api/v1/arena/combates/activos?incluir_finalizados=true'
    );
    expect(todosPost.body).toHaveLength(1);
    expect(todosPost.body[0].estado).toBe('FINALIZADO');

    // 8. POST /api/v1/arena/torneos/crear
    const torneoRes = await request(app)
      .post('/api/v1/arena/torneos/crear')
      .send({
        nombre_torneo: 'Torneo Relámpago Arena',
        max_robots: 8,
        participantes: ['PilotoAlpha', 'BotMaster', 'CyberValkyrie', 'IronScrap'],
      });
    expect(torneoRes.status).toBe(201);
    expect(torneoRes.body.torneo_id).toBeTruthy();
    expect(torneoRes.body.estado).toBe('ABIERTO');
    expect(torneoRes.body.llaves).toHaveLength(3);
    expect(torneoRes.body.llaves[0].ronda).toBe('Cuartos');

    // 9. GET /api/v1/arena/leaderboard
    const leaderboardRes = await request(app).get('/api/v1/arena/leaderboard');
    expect(leaderboardRes.status).toBe(200);
    expect(leaderboardRes.body).toHaveLength(2);
    expect(leaderboardRes.body[0]).toMatchObject({
      posicion: 1,
      jugador_id: SEED_IDS.PILOTO_ALPHA,
      piloto_nombre: 'PilotoAlpha',
      victorias: 1,
      derrotas: 0,
      elo_score: 1216,
    });
    expect(leaderboardRes.body[1]).toMatchObject({
      posicion: 2,
      jugador_id: SEED_IDS.BOT_MASTER,
      piloto_nombre: 'BotMaster',
      victorias: 0,
      derrotas: 1,
      elo_score: 1184,
    });

    // 10. GET /api/v1/arena/estadisticas/combates
    const statsRes = await request(app).get('/api/v1/arena/estadisticas/combates');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body).toMatchObject({
      total_peleas: 1,
      peleas_finalizadas: 1,
      peleas_activas: 0,
      piezas_destruidas_total: 1,
    });
    expect(statsRes.body.dmg_promedio).toBeGreaterThan(0);
  });

  it('seedDatabase() es idempotente y siembra 4 pilotos ELO + duelo activo Figura 4 (100% vs 14.5% HP)', async () => {
    await seedDatabase();
    await seedDatabase();

    const leaderboardRes = await request(app).get('/api/v1/arena/leaderboard');
    expect(leaderboardRes.status).toBe(200);
    expect(leaderboardRes.body).toHaveLength(4);
    expect(leaderboardRes.body[0].piloto_nombre).toBe('PilotoAlpha');

    const activosRes = await request(app).get('/api/v1/arena/combates/activos');
    expect(activosRes.status).toBe(200);
    expect(activosRes.body).toHaveLength(1);
    expect(activosRes.body[0].combate_id).toBe(SEED_IDS.SHOWCASE_COMBATE);
    expect(activosRes.body[0].robot_j1.hp_actual).toBe(100);
    expect(activosRes.body[0].robot_j2.hp_actual).toBe(14.5);
    expect(activosRes.body[0].ronda_actual).toBe(2);
    expect(activosRes.body[0].rondas_ganadas_j1).toBe(1);
    expect(activosRes.body[0].embargos_detectados).toHaveLength(1);
  });
});
