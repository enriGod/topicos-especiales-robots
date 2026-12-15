import express from 'express';
import mongoose from 'mongoose';
import { Combate } from '../models/Combate.js';
import { Torneo } from '../models/Torneo.js';
import { PilotoElo } from '../models/PilotoElo.js';
import {
  EMBARGO_HP_THRESHOLD,
  PREMIO_PARTICIPACION_DEFAULT,
  PREMIO_VICTORIA_DEFAULT,
  calcularNuevoElo,
  generarLlavesTorneo,
  simularAsalto,
} from '../services/combatEngine.js';

const ROBOTS_FALLBACK_CONOCIDOS = {
  '650000000000000000000101': {
    robot_id: '650000000000000000000101',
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
        item_id: '650000000000000000000201',
        nombre: 'Laser Plasma X',
        tipo: 'ARMA',
        fuerza: 85,
        defensa: 0,
        precio: 450,
      },
      {
        item_id: '650000000000000000000202',
        nombre: 'Escudo Titan T1',
        tipo: 'ESCUDO',
        fuerza: 0,
        defensa: 120,
        precio: 600,
      },
    ],
  },
  '650000000000000000000102': {
    robot_id: '650000000000000000000102',
    nombre_robot: 'CHATARRA-01',
    tipo_chasis: 'Nudo',
    fuerza_total: 25,
    defensa_total: 20,
    hp_actual: 100,
    hp_inicial: 100,
    precio_original: 500,
    imagen_url: '/assets/robots/chatarra-01.svg',
    piezas_equipadas: [],
  },
};

function validarObjectId(id, res) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    res.status(400).json({ error: `Identificador inválido: ${id}` });
    return false;
  }
  return true;
}

function normalizarRobot(raw, fallbackId = 'robot-generico') {
  const hpActual = Number(raw?.hp_actual ?? raw?.hp ?? 100);
  const piezas = Array.isArray(raw?.piezas_equipadas) ? raw.piezas_equipadas : [];
  const sumaPiezas = piezas.reduce((acc, p) => acc + Number(p?.precio ?? p?.precio_original ?? 0), 0);
  const precioBase = raw?.precio_original ?? raw?.precio ?? (sumaPiezas > 0 ? 500 + sumaPiezas : 500);

  return {
    robot_id: String(raw?.robot_id || raw?._id || raw?.id || fallbackId),
    nombre_robot: String(raw?.nombre_robot || raw?.nombre || `Robot-${String(fallbackId).slice(-4)}`),
    tipo_chasis: String(raw?.tipo_chasis || (piezas.length === 0 ? 'Nudo' : 'Equipado')),
    fuerza_total: Number(raw?.fuerza_total ?? raw?.fuerza ?? raw?.fuerza_base ?? 25),
    defensa_total: Number(raw?.defensa_total ?? raw?.defensa ?? raw?.defensa_base ?? 20),
    hp_actual: hpActual,
    hp_inicial: Number(raw?.hp_inicial ?? hpActual),
    precio_original: Number(precioBase),
    imagen_url: String(raw?.imagen_url || ''),
    piezas_equipadas: piezas,
  };
}

function extraerIdsPiezas(robot) {
  if (!robot || !Array.isArray(robot.piezas_equipadas)) return [];
  return robot.piezas_equipadas
    .map((p) => {
      if (typeof p === 'string') return p;
      return p?.item_id || p?._id || p?.id || null;
    })
    .filter(Boolean)
    .map(String);
}

function registrarOActualizarEmbargo(combate, jugadorId, robot) {
  const existente = combate.embargos_detectados.find((e) => e.robot_id === robot.robot_id);
  const datos = {
    jugador_id: jugadorId,
    robot_id: robot.robot_id,
    nombre_robot: robot.nombre_robot,
    hp_final: robot.hp_actual,
    precio_original: Number(robot.precio_original ?? 500),
    fuerza: Number(robot.fuerza_total ?? 25),
    defensa: Number(robot.defensa_total ?? 20),
    imagen_url: robot.imagen_url || '',
  };

  if (existente) {
    Object.assign(existente, datos);
  } else {
    combate.embargos_detectados.push(datos);
  }
}

function evaluarListoParaFinalizar(combate, numeroAsalto) {
  const hpJ1 = combate.robot_j1?.hp_actual ?? 0;
  const hpJ2 = combate.robot_j2?.hp_actual ?? 0;
  if (hpJ1 <= 0 || hpJ2 <= 0) return true;

  const formato = String(combate.formato || 'BEST_OF_3').toUpperCase();
  if (formato === 'SINGLE_ROUND') return true;
  if (formato === 'BEST_OF_5') {
    return combate.rondas_ganadas_j1 >= 3 || combate.rondas_ganadas_j2 >= 3 || numeroAsalto >= 5;
  }
  return combate.rondas_ganadas_j1 >= 2 || combate.rondas_ganadas_j2 >= 2 || numeroAsalto >= 3;
}

function serializarCombateResumen(c) {
  return {
    combate_id: String(c._id),
    _id: c._id,
    jugador_1: c.jugador_1_nombre,
    jugador_2: c.jugador_2_nombre,
    jugador_1_id: c.jugador_1_id,
    jugador_2_id: c.jugador_2_id,
    jugador_1_nombre: c.jugador_1_nombre,
    jugador_2_nombre: c.jugador_2_nombre,
    formato: c.formato,
    estado: c.estado,
    alineacion_j1_lista: c.alineacion_j1_lista,
    alineacion_j2_lista: c.alineacion_j2_lista,
    ronda_actual: c.ronda_actual,
    rondas_ganadas_j1: c.rondas_ganadas_j1,
    rondas_ganadas_j2: c.rondas_ganadas_j2,
    robot_j1: c.robot_j1,
    robot_j2: c.robot_j2,
    ganador_id: c.ganador_id,
    perdedor_id: c.perdedor_id,
    embargos_detectados: c.embargos_detectados,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

export function createArenaRouter(externalClients) {
  const router = express.Router();

  /**
   * 1. POST /api/v1/arena/combates/crear
   * Crear sala 1v1 PvP
   */
  router.post('/combates/crear', async (req, res, next) => {
    try {
      const {
        jugador_1_id,
        jugador_2_id,
        formato = 'BEST_OF_3',
        jugador_1_nombre,
        jugador_2_nombre,
      } = req.body || {};

      if (!jugador_1_id || !jugador_2_id) {
        return res.status(400).json({
          error: 'Se requieren jugador_1_id y jugador_2_id para crear un combate',
        });
      }

      if (String(jugador_1_id) === String(jugador_2_id)) {
        return res.status(400).json({
          error: 'Un piloto no puede enfrentarse contra sí mismo',
        });
      }

      const [eloJ1, eloJ2] = await Promise.all([
        PilotoElo.findOne({ jugador_id: String(jugador_1_id) }).lean(),
        PilotoElo.findOne({ jugador_id: String(jugador_2_id) }).lean(),
      ]);

      const combate = await Combate.create({
        jugador_1_id: String(jugador_1_id),
        jugador_2_id: String(jugador_2_id),
        jugador_1_nombre: jugador_1_nombre || eloJ1?.piloto_nombre || String(jugador_1_id),
        jugador_2_nombre: jugador_2_nombre || eloJ2?.piloto_nombre || String(jugador_2_id),
        formato: String(formato || 'BEST_OF_3'),
        estado: 'ESPERANDO_ALINEACION',
      });

      return res.status(201).json({
        combate_id: String(combate._id),
        estado: combate.estado,
        formato: combate.formato,
        jugador_1_id: combate.jugador_1_id,
        jugador_2_id: combate.jugador_2_id,
        jugador_1_nombre: combate.jugador_1_nombre,
        jugador_2_nombre: combate.jugador_2_nombre,
      });
    } catch (err) {
      return next(err);
    }
  });

  /**
   * 2. POST /api/v1/arena/combates/:id/seleccionar-alineacion
   * Confirmar robots elegidos (consulta estadísticas al Garaje si no se envía robots_snapshot)
   */
  router.post('/combates/:id/seleccionar-alineacion', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!validarObjectId(id, res)) return;

      const combate = await Combate.findById(id);
      if (!combate) {
        return res.status(404).json({ error: 'Combate no encontrado' });
      }

      if (combate.estado === 'FINALIZADO') {
        return res.status(409).json({
          error: 'No se puede modificar la alineación de un combate finalizado',
        });
      }

      const { jugador_id, robots_seleccionados_ids = [], robots_snapshot } = req.body || {};

      if (!jugador_id) {
        return res.status(400).json({ error: 'Se requiere jugador_id' });
      }

      const jugadorIdStr = String(jugador_id);
      const esJ1 = jugadorIdStr === combate.jugador_1_id;
      const esJ2 = jugadorIdStr === combate.jugador_2_id;

      if (!esJ1 && !esJ2) {
        return res.status(400).json({
          error: 'El jugador_id no pertenece a este combate',
        });
      }

      const tieneSnapshot = Array.isArray(robots_snapshot) && robots_snapshot.length > 0;
      const tieneIds =
        Array.isArray(robots_seleccionados_ids) && robots_seleccionados_ids.length > 0;

      if (!tieneSnapshot && !tieneIds) {
        return res.status(400).json({
          error: 'Debe especificar al menos un robot en robots_seleccionados_ids o robots_snapshot',
        });
      }

      let robotAsignado;
      let nombrePilotoRemoto = null;

      if (tieneSnapshot) {
        const snap = robots_snapshot[0];
        robotAsignado = normalizarRobot(snap, robots_seleccionados_ids[0] || snap?.robot_id);
      } else {
        const robotId = String(robots_seleccionados_ids[0]);
        const resultadoGaraje = await externalClients.obtenerJugadorYRobot(jugadorIdStr, robotId);

        if (resultadoGaraje?.ok && resultadoGaraje.robot) {
          robotAsignado = normalizarRobot(resultadoGaraje.robot, robotId);
          nombrePilotoRemoto =
            resultadoGaraje.jugador?.nombre || resultadoGaraje.jugador?.nombre_usuario || null;
        } else if (resultadoGaraje?.status === 404) {
          return res.status(404).json({
            error: resultadoGaraje.error || 'Robot no encontrado en el Garaje',
          });
        } else if (ROBOTS_FALLBACK_CONOCIDOS[robotId]) {
          robotAsignado = normalizarRobot(ROBOTS_FALLBACK_CONOCIDOS[robotId], robotId);
        } else {
          robotAsignado = normalizarRobot(
            {
              robot_id: robotId,
              nombre_robot: `CHASIS-${robotId.slice(-4).toUpperCase()}`,
              tipo_chasis: 'Nudo',
              fuerza_total: 25,
              defensa_total: 20,
              hp_actual: 100,
              precio_original: 500,
            },
            robotId
          );
        }
      }

      if (esJ1) {
        combate.robot_j1 = robotAsignado;
        combate.alineacion_j1_lista = true;
        if (nombrePilotoRemoto && combate.jugador_1_nombre === combate.jugador_1_id) {
          combate.jugador_1_nombre = nombrePilotoRemoto;
        }
      } else {
        combate.robot_j2 = robotAsignado;
        combate.alineacion_j2_lista = true;
        if (nombrePilotoRemoto && combate.jugador_2_nombre === combate.jugador_2_id) {
          combate.jugador_2_nombre = nombrePilotoRemoto;
        }
      }

      if (combate.alineacion_j1_lista && combate.alineacion_j2_lista) {
        combate.estado = 'EN_CURSO';
      }

      await combate.save();

      return res.status(200).json({
        listo: true,
        estado_combate: combate.estado,
        robot_asignado: esJ1 ? combate.robot_j1 : combate.robot_j2,
      });
    } catch (err) {
      return next(err);
    }
  });

  /**
   * 3. GET /api/v1/arena/combates/activos
   * Listar peleas activas (o todas con ?incluir_finalizados=true)
   */
  router.get('/combates/activos', async (req, res, next) => {
    try {
      const incluirFinalizados = req.query.incluir_finalizados === 'true';
      const filtro = incluirFinalizados
        ? {}
        : { estado: { $in: ['ESPERANDO_ALINEACION', 'EN_CURSO'] } };

      const combates = await Combate.find(filtro).sort({ createdAt: -1 }).lean();

      return res.status(200).json(combates.map(serializarCombateResumen));
    } catch (err) {
      return next(err);
    }
  });

  /**
   * 4. GET /api/v1/arena/combates/:id
   * Estado completo y marcadores de asaltos
   */
  router.get('/combates/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!validarObjectId(id, res)) return;

      const combate = await Combate.findById(id).lean();
      if (!combate) {
        return res.status(404).json({ error: 'Combate no encontrado' });
      }

      return res.status(200).json({
        ...serializarCombateResumen(combate),
        log_eventos: combate.log_eventos || [],
        webhooks_resultados: combate.webhooks_resultados || [],
      });
    } catch (err) {
      return next(err);
    }
  });

  /**
   * 5. POST /api/v1/arena/combates/:id/ejecutar-asalto
   * Simular asalto con algoritmo RNG (acepta numero_asalto y alias numero_asfalto)
   */
  router.post('/combates/:id/ejecutar-asalto', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!validarObjectId(id, res)) return;

      const combate = await Combate.findById(id);
      if (!combate) {
        return res.status(404).json({ error: 'Combate no encontrado' });
      }

      if (combate.estado === 'FINALIZADO') {
        return res.status(409).json({ error: 'El combate ya ha finalizado' });
      }

      if (combate.estado !== 'EN_CURSO' || !combate.robot_j1 || !combate.robot_j2) {
        return res.status(400).json({
          error: 'Ambos pilotos deben confirmar su alineación antes de ejecutar un asalto',
        });
      }

      const body = req.body || {};
      const numeroAsaltoRaw = body.numero_asalto ?? body.numero_asfalto ?? combate.ronda_actual;
      const numeroAsalto = Number(numeroAsaltoRaw);

      if (!Number.isInteger(numeroAsalto) || numeroAsalto < 1) {
        return res.status(400).json({ error: 'numero_asalto debe ser un entero positivo' });
      }

      const resultado = simularAsalto(
        combate.robot_j1,
        combate.robot_j2,
        numeroAsalto,
        body.rng_override || {}
      );

      combate.robot_j1.hp_actual = resultado.hp_r1;
      combate.robot_j2.hp_actual = resultado.hp_r2;

      if (resultado.ganador_asalto === 'J1') {
        combate.rondas_ganadas_j1 += 1;
      } else if (resultado.ganador_asalto === 'J2') {
        combate.rondas_ganadas_j2 += 1;
      }

      if (resultado.trigger_embargo_r1) {
        registrarOActualizarEmbargo(combate, combate.jugador_1_id, combate.robot_j1);
      }
      if (resultado.trigger_embargo_r2) {
        registrarOActualizarEmbargo(combate, combate.jugador_2_id, combate.robot_j2);
      }

      combate.log_eventos.push(...resultado.eventos);
      combate.ronda_actual = numeroAsalto + 1;

      const combateListoParaFinalizar = evaluarListoParaFinalizar(combate, numeroAsalto);

      await combate.save();

      return res.status(200).json({
        numero_asalto: resultado.numero_asalto,
        dmg_j1: resultado.dmg_j1,
        dmg_j2: resultado.dmg_j2,
        hp_j1: resultado.hp_r1,
        hp_j2: resultado.hp_r2,
        ganador_asalto: resultado.ganador_asalto,
        rondas_ganadas_j1: combate.rondas_ganadas_j1,
        rondas_ganadas_j2: combate.rondas_ganadas_j2,
        trigger_embargo_j1: resultado.trigger_embargo_r1,
        trigger_embargo_j2: resultado.trigger_embargo_r2,
        eventos_asalto: resultado.eventos,
        combate_listo_para_finalizar: combateListoParaFinalizar,
      });
    } catch (err) {
      return next(err);
    }
  });

  /**
   * 6. POST /api/v1/arena/combates/:id/finalizar
   * Concluir duelo, actualizar ELO y disparar webhooks hacia Garaje y Chatarrería
   */
  router.post('/combates/:id/finalizar', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!validarObjectId(id, res)) return;

      const combate = await Combate.findById(id);
      if (!combate) {
        return res.status(404).json({ error: 'Combate no encontrado' });
      }

      if (combate.estado === 'FINALIZADO') {
        return res.status(409).json({
          error: 'El combate ya fue finalizado previamente',
          combate_id: String(combate._id),
          ganador: combate.ganador_id,
        });
      }

      if (combate.estado === 'ESPERANDO_ALINEACION' || !combate.robot_j1 || !combate.robot_j2) {
        return res.status(400).json({
          error: 'No se puede finalizar un combate sin alineaciones confirmadas',
        });
      }

      // Determinar ganador y perdedor por rondas ganadas o HP restante
      let ganadorEsJ1 = true;
      if (combate.rondas_ganadas_j1 > combate.rondas_ganadas_j2) {
        ganadorEsJ1 = true;
      } else if (combate.rondas_ganadas_j2 > combate.rondas_ganadas_j1) {
        ganadorEsJ1 = false;
      } else {
        ganadorEsJ1 = (combate.robot_j1.hp_actual ?? 0) >= (combate.robot_j2.hp_actual ?? 0);
      }

      const ganadorId = ganadorEsJ1 ? combate.jugador_1_id : combate.jugador_2_id;
      const ganadorNombre = ganadorEsJ1 ? combate.jugador_1_nombre : combate.jugador_2_nombre;
      const perdedorId = ganadorEsJ1 ? combate.jugador_2_id : combate.jugador_1_id;
      const perdedorNombre = ganadorEsJ1 ? combate.jugador_2_nombre : combate.jugador_1_nombre;

      // Sincronizar lista definitiva de embargos (< 25% HP)
      const embargosDetalle = [];
      const candidatos = [
        { jugadorId: combate.jugador_1_id, robot: combate.robot_j1 },
        { jugadorId: combate.jugador_2_id, robot: combate.robot_j2 },
      ];

      for (const { jugadorId, robot } of candidatos) {
        if (robot && Number(robot.hp_actual) < EMBARGO_HP_THRESHOLD) {
          registrarOActualizarEmbargo(combate, jugadorId, robot);
          embargosDetalle.push({
            jugador_id: jugadorId,
            robot_id: robot.robot_id,
            nombre_robot: robot.nombre_robot,
            hp_final: robot.hp_actual,
            precio_original: Number(robot.precio_original ?? 500),
            fuerza: Number(robot.fuerza_total ?? 25),
            defensa: Number(robot.defensa_total ?? 20),
            imagen_url: robot.imagen_url || '',
            piezas_afectadas_ids: extraerIdsPiezas(robot),
          });
        }
      }

      // Actualizar Leaderboard ELO
      let [eloGanadorDoc, eloPerdedorDoc] = await Promise.all([
        PilotoElo.findOne({ jugador_id: ganadorId }),
        PilotoElo.findOne({ jugador_id: perdedorId }),
      ]);

      if (!eloGanadorDoc) {
        eloGanadorDoc = new PilotoElo({
          jugador_id: ganadorId,
          piloto_nombre: ganadorNombre,
          elo_score: 1200,
        });
      }
      if (!eloPerdedorDoc) {
        eloPerdedorDoc = new PilotoElo({
          jugador_id: perdedorId,
          piloto_nombre: perdedorNombre,
          elo_score: 1200,
        });
      }

      const eloGanadorAnterior = eloGanadorDoc.elo_score;
      const eloPerdedorAnterior = eloPerdedorDoc.elo_score;
      const { nuevoEloGanador, nuevoEloPerdedor } = calcularNuevoElo(
        eloGanadorAnterior,
        eloPerdedorAnterior
      );

      const embargosSufridosPorPerdedor = embargosDetalle.filter(
        (e) => e.jugador_id === perdedorId
      ).length;
      const embargosSufridosPorGanador = embargosDetalle.filter(
        (e) => e.jugador_id === ganadorId
      ).length;

      eloGanadorDoc.victorias += 1;
      eloGanadorDoc.elo_score = nuevoEloGanador;
      eloGanadorDoc.piezas_destruidas += embargosSufridosPorPerdedor;

      eloPerdedorDoc.derrotas += 1;
      eloPerdedorDoc.elo_score = nuevoEloPerdedor;
      eloPerdedorDoc.piezas_destruidas += embargosSufridosPorGanador;

      await Promise.all([eloGanadorDoc.save(), eloPerdedorDoc.save()]);

      // Orquestar webhooks HTTP (Patrón 1)
      const webhooksResultados = [];
      const ultimoTurno =
        combate.log_eventos.length > 0
          ? combate.log_eventos[combate.log_eventos.length - 1].turno
          : 0;
      let turnoLog = ultimoTurno;
      const asaltoCierre = Math.max(1, combate.ronda_actual - 1);

      const resPremioGanador = await externalClients.inyectarSaldo(
        ganadorId,
        'PREMIO_VICTORIA',
        PREMIO_VICTORIA_DEFAULT
      );
      webhooksResultados.push({
        evento: 'PREMIO_VICTORIA',
        jugador_id: ganadorId,
        ...resPremioGanador,
      });

      const resPremioPerdedor = await externalClients.inyectarSaldo(
        perdedorId,
        'PREMIO_PARTICIPACION',
        PREMIO_PARTICIPACION_DEFAULT
      );
      webhooksResultados.push({
        evento: 'PREMIO_PARTICIPACION',
        jugador_id: perdedorId,
        ...resPremioPerdedor,
      });

      turnoLog += 1;
      combate.log_eventos.push({
        turno: turnoLog,
        asalto: asaltoCierre,
        tipo: 'API_WEBHOOK',
        accion: `[API WEBHOOK] Inyectando premios en Garaje PUT /saldo (+$${PREMIO_VICTORIA_DEFAULT} ${ganadorNombre}, +$${PREMIO_PARTICIPACION_DEFAULT} ${perdedorNombre}).`,
        frame_animacion_url: '/assets/frames/webhook-premios.svg',
        timestamp: new Date(),
      });

      for (const embargo of embargosDetalle) {
        const embargoGarajePayload = {
          tipo_embargo: 'ROBOT',
          robot_id: embargo.robot_id,
          piezas_afectadas_ids: embargo.piezas_afectadas_ids,
        };
        const resEmbargoGaraje = await externalClients.notificarEmbargoGaraje(
          embargo.jugador_id,
          embargoGarajePayload
        );
        webhooksResultados.push({
          evento: 'EMBARGO_GARAJE',
          jugador_id: embargo.jugador_id,
          robot_id: embargo.robot_id,
          ...resEmbargoGaraje,
        });

        turnoLog += 1;
        combate.log_eventos.push({
          turno: turnoLog,
          asalto: asaltoCierre,
          tipo: 'API_WEBHOOK',
          accion: `[API WEBHOOK] Notificando a Garaje POST /embargo-piezas para remoción inmediata (${embargo.nombre_robot}).`,
          frame_animacion_url: '/assets/frames/webhook-embargo-garaje.svg',
          timestamp: new Date(),
        });

        const desechoChatarreriaPayload = {
          origen: 'COMBATE_ARENA',
          tipo: 'ROBOT',
          dueno_anterior_id: embargo.jugador_id,
          nombre_robot: embargo.nombre_robot,
          hp_final: embargo.hp_final,
          precio_original: embargo.precio_original,
          combate_origen: String(combate._id),
          foto_estado_url: embargo.imagen_url || '',
          fuerza: embargo.fuerza,
          defensa: embargo.defensa,
        };
        const resChatarreria = await externalClients.notificarDesechoChatarreria(
          desechoChatarreriaPayload
        );
        webhooksResultados.push({
          evento: 'RECEPCION_DESECHO_CHATARRERIA',
          jugador_id: embargo.jugador_id,
          robot_id: embargo.robot_id,
          ...resChatarreria,
        });

        turnoLog += 1;
        combate.log_eventos.push({
          turno: turnoLog,
          asalto: asaltoCierre,
          tipo: 'API_WEBHOOK',
          accion: `[API WEBHOOK] Enviado a Chatarrería POST /recepcion-desecho (${embargo.nombre_robot}, HP final: ${embargo.hp_final}%).`,
          frame_animacion_url: '/assets/frames/webhook-chatarreria.svg',
          timestamp: new Date(),
        });
      }

      combate.estado = 'FINALIZADO';
      combate.ganador_id = ganadorId;
      combate.perdedor_id = perdedorId;
      combate.webhooks_resultados = webhooksResultados;

      await combate.save();

      return res.status(200).json({
        combate_id: String(combate._id),
        ganador: ganadorId,
        ganador_nombre: ganadorNombre,
        perdedor: perdedorId,
        perdedor_nombre: perdedorNombre,
        premio_victoria: PREMIO_VICTORIA_DEFAULT,
        premio_participacion: PREMIO_PARTICIPACION_DEFAULT,
        elo_actualizado: {
          ganador: { anterior: eloGanadorAnterior, nuevo: nuevoEloGanador },
          perdedor: { anterior: eloPerdedorAnterior, nuevo: nuevoEloPerdedor },
        },
        embargos: embargosDetalle.length > 0,
        embargos_detalle: embargosDetalle,
        webhooks_resultados: webhooksResultados,
      });
    } catch (err) {
      return next(err);
    }
  });

  /**
   * 7. GET /api/v1/arena/combates/:id/log-eventos
   * Log paso a paso de eventos RNG y API Webhooks para animación
   */
  router.get('/combates/:id/log-eventos', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!validarObjectId(id, res)) return;

      const combate = await Combate.findById(id).select('log_eventos').lean();
      if (!combate) {
        return res.status(404).json({ error: 'Combate no encontrado' });
      }

      return res.status(200).json(combate.log_eventos || []);
    } catch (err) {
      return next(err);
    }
  });

  /**
   * 8. POST /api/v1/arena/torneos/crear
   * Crear llave de torneo eliminatorio
   */
  router.post('/torneos/crear', async (req, res, next) => {
    try {
      const { nombre_torneo, max_robots = 8, participantes = [] } = req.body || {};

      if (!nombre_torneo || typeof nombre_torneo !== 'string' || !nombre_torneo.trim()) {
        return res.status(400).json({ error: 'Se requiere nombre_torneo' });
      }

      const maxRobotsNum = Number(max_robots);
      if (!Number.isInteger(maxRobotsNum) || maxRobotsNum < 2) {
        return res.status(400).json({ error: 'max_robots debe ser un entero mayor o igual a 2' });
      }

      const listaParticipantes = Array.isArray(participantes) ? participantes.map(String) : [];
      const llaves = generarLlavesTorneo(nombre_torneo.trim(), maxRobotsNum, listaParticipantes);

      const torneo = await Torneo.create({
        nombre_torneo: nombre_torneo.trim(),
        max_robots: maxRobotsNum,
        estado: 'ABIERTO',
        participantes: listaParticipantes,
        llaves,
      });

      return res.status(201).json({
        torneo_id: String(torneo._id),
        nombre_torneo: torneo.nombre_torneo,
        max_robots: torneo.max_robots,
        participantes: torneo.participantes,
        llaves: torneo.llaves,
        estado: torneo.estado,
      });
    } catch (err) {
      return next(err);
    }
  });

  /**
   * 9. GET /api/v1/arena/leaderboard
   * Ranking global ELO ordenado descendentemente
   */
  router.get('/leaderboard', async (_req, res, next) => {
    try {
      const pilotos = await PilotoElo.find()
        .sort({ elo_score: -1, victorias: -1, piloto_nombre: 1 })
        .lean();

      const ranking = pilotos.map((piloto, index) => ({
        posicion: index + 1,
        jugador_id: piloto.jugador_id,
        piloto_nombre: piloto.piloto_nombre,
        victorias: piloto.victorias,
        derrotas: piloto.derrotas,
        elo_score: piloto.elo_score,
        piezas_destruidas: piloto.piezas_destruidas,
      }));

      return res.status(200).json(ranking);
    } catch (err) {
      return next(err);
    }
  });

  /**
   * 10. GET /api/v1/arena/estadisticas/combates
   * Métricas agregadas del motor de juego
   */
  router.get('/estadisticas/combates', async (_req, res, next) => {
    try {
      const combates = await Combate.find()
        .select('estado embargos_detectados log_eventos')
        .lean();

      const totalPeleas = combates.length;
      let peleasFinalizadas = 0;
      let peleasActivas = 0;
      let piezasDestruidasTotal = 0;
      let sumaDmgNeto = 0;
      let conteoAtaques = 0;

      for (const combate of combates) {
        if (combate.estado === 'FINALIZADO') {
          peleasFinalizadas += 1;
        } else {
          peleasActivas += 1;
        }

        piezasDestruidasTotal += Array.isArray(combate.embargos_detectados)
          ? combate.embargos_detectados.length
          : 0;

        if (Array.isArray(combate.log_eventos)) {
          for (const ev of combate.log_eventos) {
            if (ev.tipo === 'ATAQUE' && typeof ev.dmg_neto === 'number') {
              sumaDmgNeto += ev.dmg_neto;
              conteoAtaques += 1;
            }
          }
        }
      }

      const dmgPromedio =
        conteoAtaques > 0 ? Number((sumaDmgNeto / conteoAtaques).toFixed(2)) : 0;

      return res.status(200).json({
        total_peleas: totalPeleas,
        peleas_finalizadas: peleasFinalizadas,
        peleas_activas: peleasActivas,
        piezas_destruidas_total: piezasDestruidasTotal,
        dmg_promedio: dmgPromedio,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

export default createArenaRouter;
