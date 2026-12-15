import express from 'express';
import mongoose from 'mongoose';
import Jugador from '../models/Jugador.js';
import Robot from '../models/Robot.js';
import {
  normalizarChasisBase,
  calcularAtributosTotales,
  evaluarBancarrota,
  calcularReembolsoDescarte,
  round2,
} from '../services/robotStats.js';

const router = express.Router();

const HEX_24_REGEX = /^[a-fA-F0-9]{24}$/;

const CREDIT_OPERATIONS = new Set([
  'ABONO',
  'INYECCION',
  'PREMIO_VICTORIA',
  'PREMIO_PARTICIPACION',
  'REEMBOLSO',
]);

const DEBIT_OPERATIONS = new Set(['COBRO', 'COMPRA', 'REPARACION', 'PUJA']);

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function slugify(value) {
  const base = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `piloto-${Date.now()}`;
}

async function generateUniqueSlug(nombreUsuario) {
  const baseSlug = slugify(nombreUsuario);
  let candidate = baseSlug;
  let counter = 2;
  while (await Jugador.exists({ slug: candidate })) {
    candidate = `${baseSlug}-${counter}`;
    counter += 1;
  }
  return candidate;
}

function deriveSlot(tipo) {
  const normalized = String(tipo || 'GENERAL').trim().toUpperCase();
  if (normalized.includes('ARMA') || normalized.includes('LASER')) return 'ARMA';
  if (normalized.includes('ESCUDO') || normalized.includes('BLIND')) return 'ESCUDO';
  if (normalized.includes('CHASIS')) return 'CHASIS';
  if (normalized.includes('MOTOR') || normalized.includes('PROPUL')) return 'MOTOR';
  return normalized || 'GENERAL';
}

export async function resolveJugador(idOrSlug) {
  if (!idOrSlug || typeof idOrSlug !== 'string') return null;
  const trimmed = idOrSlug.trim();
  if (!trimmed) return null;

  if (HEX_24_REGEX.test(trimmed)) {
    const byId = await Jugador.findById(trimmed);
    if (byId) return byId;
  }

  const bySlug = await Jugador.findOne({ slug: trimmed.toLowerCase() });
  if (bySlug) return bySlug;

  return Jugador.findOne({
    nombre_usuario: { $regex: new RegExp(`^${escapeRegex(trimmed)}$`, 'i') },
  });
}

async function resolveRobot(jugadorId, robotIdOrName) {
  if (!robotIdOrName || typeof robotIdOrName !== 'string') return null;
  const trimmed = robotIdOrName.trim();
  if (!trimmed) return null;

  if (HEX_24_REGEX.test(trimmed)) {
    const byId = await Robot.findOne({ _id: trimmed, jugador_id: jugadorId });
    if (byId) return byId;
  }

  return Robot.findOne({
    jugador_id: jugadorId,
    nombre_robot: { $regex: new RegExp(`^${escapeRegex(trimmed)}$`, 'i') },
  });
}

async function syncBancarrota(jugador) {
  const robotsActivosCount = await Robot.countDocuments({
    jugador_id: jugador._id,
    estado: 'ACTIVO',
  });
  const piezasCount = Array.isArray(jugador.inventario_piezas)
    ? jugador.inventario_piezas.length
    : 0;
  jugador.bancarrota = evaluarBancarrota(jugador.saldo, robotsActivosCount, piezasCount);
  return jugador.bancarrota;
}

function serializeRobotGaraje(robot) {
  const plain = typeof robot.toObject === 'function' ? robot.toObject() : robot;
  return {
    robot_id: plain._id.toString(),
    nombre_robot: plain.nombre_robot,
    tipo_chasis: plain.tipo_chasis,
    fuerza_base: plain.fuerza_base,
    defensa_base: plain.defensa_base,
    fuerza_total: plain.fuerza_total,
    defensa_total: plain.defensa_total,
    hp_actual: plain.hp_actual,
    precio_original: plain.precio_original,
    imagen_url: plain.imagen_url,
    piezas_equipadas: plain.piezas_equipadas || [],
  };
}

function serializeRobotDetalle(robot) {
  const plain = typeof robot.toObject === 'function' ? robot.toObject() : robot;
  return {
    robot_id: plain._id.toString(),
    nombre_robot: plain.nombre_robot,
    tipo_chasis: plain.tipo_chasis,
    hp_actual: plain.hp_actual,
    fuerza_base: plain.fuerza_base,
    defensa_base: plain.defensa_base,
    fuerza_total: plain.fuerza_total,
    defensa_total: plain.defensa_total,
    precio_original: plain.precio_original,
    imagen_url: plain.imagen_url,
    piezas_equipadas: plain.piezas_equipadas || [],
    estado: plain.estado,
  };
}

// 1. POST /api/v1/jugadores/registro
router.post('/api/v1/jugadores/registro', async (req, res, next) => {
  try {
    const { nombre_usuario, avatar_url } = req.body || {};

    if (!nombre_usuario || typeof nombre_usuario !== 'string' || !nombre_usuario.trim()) {
      return res.status(400).json({ error: 'nombre_usuario es requerido' });
    }

    const nombreLimpio = nombre_usuario.trim();
    const slug = await generateUniqueSlug(nombreLimpio);
    const avatar =
      typeof avatar_url === 'string' && avatar_url.trim()
        ? avatar_url.trim()
        : `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(nombreLimpio)}`;

    const starterPieceId = `chasis-nudo-${new mongoose.Types.ObjectId().toString().slice(-6)}`;

    const jugador = await Jugador.create({
      slug,
      nombre_usuario: nombreLimpio,
      avatar_url: avatar,
      saldo: 1000,
      bancarrota: false,
      inventario_piezas: [
        {
          item_id: starterPieceId,
          nombre: 'Chasis Nudo Reserva',
          tipo: 'CHASIS',
          fuerza: 25,
          defensa: 20,
          hp_actual: 100,
          origen: 'INICIAL',
          precio_original: 500,
          imagen_url: '',
        },
      ],
      historial_financiero: [
        {
          tipo_operacion: 'INYECCION',
          monto: 1000,
          saldo_resultante: 1000,
          detalle: 'Bono inicial de registro',
          fecha: new Date(),
        },
      ],
    });

    return res.status(201).json({
      jugador_id: jugador._id.toString(),
      slug: jugador.slug,
      nombre_usuario: jugador.nombre_usuario,
      saldo_inicial: 1000,
      avatar_url: jugador.avatar_url,
    });
  } catch (err) {
    return next(err);
  }
});

// 2. GET /api/v1/jugadores/:id
router.get('/api/v1/jugadores/:id', async (req, res, next) => {
  try {
    const jugador = await resolveJugador(req.params.id);
    if (!jugador) {
      return res.status(404).json({ error: 'Jugador no encontrado' });
    }

    const plain = jugador.toObject();
    return res.status(200).json({
      _id: plain._id.toString(),
      slug: plain.slug,
      nombre: plain.nombre_usuario,
      nombre_usuario: plain.nombre_usuario,
      saldo: plain.saldo,
      bancarrota: plain.bancarrota,
      avatar_url: plain.avatar_url,
      inventario_piezas: plain.inventario_piezas || [],
      historial_financiero: plain.historial_financiero || [],
    });
  } catch (err) {
    return next(err);
  }
});

// 3. PUT /api/v1/jugadores/:id/saldo
router.put('/api/v1/jugadores/:id/saldo', async (req, res, next) => {
  try {
    const jugador = await resolveJugador(req.params.id);
    if (!jugador) {
      return res.status(404).json({ error: 'Jugador no encontrado' });
    }

    const { tipo_operacion, monto, detalle } = req.body || {};
    const tipo = String(tipo_operacion || '').trim().toUpperCase();
    const isCredit = CREDIT_OPERATIONS.has(tipo);
    const isDebit = DEBIT_OPERATIONS.has(tipo);

    if (!isCredit && !isDebit) {
      return res.status(400).json({
        error: 'tipo_operacion inválido',
        tipos_permitidos: [...CREDIT_OPERATIONS, ...DEBIT_OPERATIONS],
      });
    }

    const montoNum = Number(monto);
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      return res.status(400).json({ error: 'monto debe ser un número positivo' });
    }

    if (isDebit && jugador.saldo < montoNum) {
      return res.status(400).json({
        error: 'Fondos insuficientes',
        saldo_actual: jugador.saldo,
        monto_solicitado: montoNum,
      });
    }

    jugador.saldo = isCredit
      ? round2(jugador.saldo + montoNum)
      : round2(jugador.saldo - montoNum);

    jugador.historial_financiero.push({
      tipo_operacion: tipo,
      monto: round2(montoNum),
      saldo_resultante: jugador.saldo,
      detalle: typeof detalle === 'string' && detalle.trim() ? detalle.trim() : tipo,
      fecha: new Date(),
    });

    await syncBancarrota(jugador);
    await jugador.save();

    return res.status(200).json({
      nuevo_saldo: jugador.saldo,
      bancarrota: jugador.bancarrota,
      tipo_operacion: tipo,
      monto: round2(montoNum),
    });
  } catch (err) {
    return next(err);
  }
});

// 4. GET /api/v1/jugadores/:id/garaje
router.get('/api/v1/jugadores/:id/garaje', async (req, res, next) => {
  try {
    const jugador = await resolveJugador(req.params.id);
    if (!jugador) {
      return res.status(404).json({ error: 'Jugador no encontrado' });
    }

    const robots = await Robot.find({
      jugador_id: jugador._id,
      estado: 'ACTIVO',
    }).sort({ createdAt: 1 });

    return res.status(200).json(robots.map(serializeRobotGaraje));
  } catch (err) {
    return next(err);
  }
});

// 5. POST /api/v1/jugadores/:id/robots
router.post('/api/v1/jugadores/:id/robots', async (req, res, next) => {
  try {
    const jugador = await resolveJugador(req.params.id);
    if (!jugador) {
      return res.status(404).json({ error: 'Jugador no encontrado' });
    }

    const {
      nombre_robot,
      tipo_chasis,
      fuerza_base,
      defensa_base,
      imagen_url,
      precio_original,
    } = req.body || {};

    if (!nombre_robot || typeof nombre_robot !== 'string' || !nombre_robot.trim()) {
      return res.status(400).json({ error: 'nombre_robot es requerido' });
    }

    const chasis = normalizarChasisBase(tipo_chasis, fuerza_base, defensa_base);
    const totals = calcularAtributosTotales(chasis.fuerza_base, chasis.defensa_base, []);

    const parsedPrecio =
      precio_original !== undefined && precio_original !== null && precio_original !== ''
        ? Number(precio_original)
        : 500;
    const precioFinal = Number.isFinite(parsedPrecio) && parsedPrecio >= 0 ? round2(parsedPrecio) : 500;

    const nombreLimpio = nombre_robot.trim();
    const robot = await Robot.create({
      jugador_id: jugador._id,
      nombre_robot: nombreLimpio,
      tipo_chasis: chasis.tipo_chasis,
      fuerza_base: chasis.fuerza_base,
      defensa_base: chasis.defensa_base,
      fuerza_total: totals.fuerza_total,
      defensa_total: totals.defensa_total,
      hp_actual: 100,
      precio_original: precioFinal,
      imagen_url:
        typeof imagen_url === 'string' && imagen_url.trim()
          ? imagen_url.trim()
          : `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(nombreLimpio)}`,
      piezas_equipadas: [],
      estado: 'ACTIVO',
    });

    await syncBancarrota(jugador);
    await jugador.save();

    return res.status(201).json({
      ...serializeRobotDetalle(robot),
      jugador_id: jugador._id.toString(),
    });
  } catch (err) {
    return next(err);
  }
});

// 6. GET /api/v1/jugadores/:id/robots/:r_id
router.get('/api/v1/jugadores/:id/robots/:r_id', async (req, res, next) => {
  try {
    const jugador = await resolveJugador(req.params.id);
    if (!jugador) {
      return res.status(404).json({ error: 'Jugador no encontrado' });
    }

    const robot = await resolveRobot(jugador._id, req.params.r_id);
    if (!robot) {
      return res.status(404).json({ error: 'Robot no encontrado' });
    }

    return res.status(200).json(serializeRobotDetalle(robot));
  } catch (err) {
    return next(err);
  }
});

// 7. POST /api/v1/jugadores/:id/robots/:r_id/equipar
router.post('/api/v1/jugadores/:id/robots/:r_id/equipar', async (req, res, next) => {
  try {
    const jugador = await resolveJugador(req.params.id);
    if (!jugador) {
      return res.status(404).json({ error: 'Jugador no encontrado' });
    }

    const robot = await resolveRobot(jugador._id, req.params.r_id);
    if (!robot) {
      return res.status(404).json({ error: 'Robot no encontrado' });
    }

    if (robot.estado !== 'ACTIVO') {
      return res
        .status(400)
        .json({ error: 'Solo se pueden equipar o desequipar piezas en robots activos' });
    }

    const { item_id, accion, item_meta } = req.body || {};
    if (!item_id || !String(item_id).trim()) {
      return res.status(400).json({ error: 'item_id es requerido' });
    }

    const itemIdStr = String(item_id).trim();
    const accionNorm = String(accion || '').trim().toUpperCase();

    if (accionNorm !== 'EQUIPAR' && accionNorm !== 'DESEQUIPAR') {
      return res.status(400).json({ error: 'accion debe ser EQUIPAR o DESEQUIPAR' });
    }

    if (accionNorm === 'EQUIPAR') {
      const alreadyEquipped = robot.piezas_equipadas.some((p) => p.item_id === itemIdStr);
      if (alreadyEquipped) {
        return res.status(400).json({ error: 'La pieza ya está equipada en este robot' });
      }

      const invIndex = jugador.inventario_piezas.findIndex((p) => p.item_id === itemIdStr);
      let piezaParaEquipar;

      if (invIndex !== -1) {
        const [fromInv] = jugador.inventario_piezas.splice(invIndex, 1);
        const meta = item_meta && typeof item_meta === 'object' ? item_meta : {};
        const tipo = fromInv.tipo || meta.tipo || 'PIEZA';
        piezaParaEquipar = {
          item_id: fromInv.item_id,
          nombre: fromInv.nombre || meta.nombre || `Pieza ${itemIdStr}`,
          tipo,
          fuerza: Number(fromInv.fuerza ?? meta.fuerza ?? 0),
          defensa: Number(fromInv.defensa ?? meta.defensa ?? 0),
          hp_actual: Number(fromInv.hp_actual ?? meta.hp_actual ?? 100),
          slot: meta.slot || deriveSlot(tipo),
          origen: fromInv.origen || meta.origen || 'INVENTARIO',
          precio_original: Number(fromInv.precio_original ?? meta.precio_original ?? 0),
          imagen_url: fromInv.imagen_url || meta.imagen_url || '',
        };
      } else if (item_meta && typeof item_meta === 'object') {
        const tipo = item_meta.tipo || item_meta.categoria || 'PIEZA';
        piezaParaEquipar = {
          item_id: itemIdStr,
          nombre: item_meta.nombre || `Pieza ${itemIdStr}`,
          tipo,
          fuerza: Number(item_meta.fuerza ?? item_meta.bonus_fuerza ?? 0),
          defensa: Number(item_meta.defensa ?? item_meta.bonus_defensa ?? 0),
          hp_actual: Number(item_meta.hp_actual ?? 100),
          slot: item_meta.slot || deriveSlot(tipo),
          origen: item_meta.origen || 'EXTERNO',
          precio_original: Number(item_meta.precio_original ?? 0),
          imagen_url: item_meta.imagen_url || '',
        };
      } else {
        return res
          .status(404)
          .json({ error: 'Pieza no encontrada en el inventario del jugador' });
      }

      robot.piezas_equipadas.push(piezaParaEquipar);
    } else {
      const eqIndex = robot.piezas_equipadas.findIndex((p) => p.item_id === itemIdStr);
      if (eqIndex === -1) {
        return res.status(404).json({ error: 'Pieza no encontrada en el robot' });
      }

      const [removed] = robot.piezas_equipadas.splice(eqIndex, 1);
      jugador.inventario_piezas.push({
        item_id: removed.item_id,
        nombre: removed.nombre,
        tipo: removed.tipo || 'PIEZA',
        fuerza: Number(removed.fuerza ?? 0),
        defensa: Number(removed.defensa ?? 0),
        hp_actual: Number(removed.hp_actual ?? 100),
        origen: removed.origen || 'DESEQUIPADO',
        precio_original: Number(removed.precio_original ?? 0),
        imagen_url: removed.imagen_url || '',
      });
    }

    const { fuerza_total, defensa_total } = calcularAtributosTotales(
      robot.fuerza_base,
      robot.defensa_base,
      robot.piezas_equipadas
    );

    robot.fuerza_total = fuerza_total;
    robot.defensa_total = defensa_total;

    await robot.save();
    await syncBancarrota(jugador);
    await jugador.save();

    return res.status(200).json({
      robot_id: robot._id.toString(),
      nueva_fuerza: robot.fuerza_total,
      nueva_defensa: robot.defensa_total,
      piezas_equipadas: robot.toObject().piezas_equipadas,
      inventario_piezas: jugador.toObject().inventario_piezas,
    });
  } catch (err) {
    return next(err);
  }
});

// 8. DELETE /api/v1/jugadores/:id/robots/:r_id
router.delete('/api/v1/jugadores/:id/robots/:r_id', async (req, res, next) => {
  try {
    const jugador = await resolveJugador(req.params.id);
    if (!jugador) {
      return res.status(404).json({ error: 'Jugador no encontrado' });
    }

    const robot = await resolveRobot(jugador._id, req.params.r_id);
    if (!robot) {
      return res.status(404).json({ error: 'Robot no encontrado' });
    }

    if (robot.estado !== 'ACTIVO') {
      return res.status(400).json({ error: 'Solo se pueden descartar robots activos' });
    }

    for (const pieza of robot.piezas_equipadas) {
      jugador.inventario_piezas.push({
        item_id: pieza.item_id,
        nombre: pieza.nombre,
        tipo: pieza.tipo || 'PIEZA',
        fuerza: Number(pieza.fuerza ?? 0),
        defensa: Number(pieza.defensa ?? 0),
        hp_actual: Number(pieza.hp_actual ?? 100),
        origen: pieza.origen || 'DESCARTE_ROBOT',
        precio_original: Number(pieza.precio_original ?? 0),
        imagen_url: pieza.imagen_url || '',
      });
    }

    robot.piezas_equipadas = [];
    const baseTotals = calcularAtributosTotales(robot.fuerza_base, robot.defensa_base, []);
    robot.fuerza_total = baseTotals.fuerza_total;
    robot.defensa_total = baseTotals.defensa_total;
    robot.estado = 'DESCARTADO';

    const reembolsoMonto = calcularReembolsoDescarte(robot);
    jugador.saldo = round2(jugador.saldo + reembolsoMonto);
    jugador.historial_financiero.push({
      tipo_operacion: 'REEMBOLSO',
      monto: reembolsoMonto,
      saldo_resultante: jugador.saldo,
      detalle: `Descarte de robot ${robot.nombre_robot}`,
      fecha: new Date(),
    });

    await robot.save();
    await syncBancarrota(jugador);
    await jugador.save();

    return res.status(200).json({
      mensaje: 'Robot descartado',
      reembolso_monto: reembolsoMonto,
      nuevo_saldo: jugador.saldo,
    });
  } catch (err) {
    return next(err);
  }
});

// 9. POST /api/v1/jugadores/:id/embargo-piezas
router.post('/api/v1/jugadores/:id/embargo-piezas', async (req, res, next) => {
  try {
    const jugador = await resolveJugador(req.params.id);
    if (!jugador) {
      return res.status(404).json({ error: 'Jugador no encontrado' });
    }

    const { tipo_embargo, robot_id, piezas_afectadas_ids } = req.body || {};

    if (!robot_id || !String(robot_id).trim()) {
      return res.status(400).json({ error: 'robot_id es requerido' });
    }

    const robot = await resolveRobot(jugador._id, String(robot_id));
    if (!robot) {
      return res.status(404).json({ error: 'Robot no encontrado' });
    }

    const piezasIds = Array.isArray(piezas_afectadas_ids)
      ? piezas_afectadas_ids.map((id) => String(id).trim()).filter(Boolean)
      : [];

    let tipo = tipo_embargo ? String(tipo_embargo).trim().toUpperCase() : null;
    if (tipo && !['ROBOT', 'PIEZA', 'AMBOS'].includes(tipo)) {
      return res.status(400).json({ error: 'tipo_embargo debe ser ROBOT, PIEZA o AMBOS' });
    }

    if (!tipo) {
      tipo = piezasIds.length > 0 ? 'PIEZA' : 'ROBOT';
    }

    const itemsRemovidos = [];

    if (tipo === 'ROBOT' || (tipo === 'PIEZA' && piezasIds.length === 0)) {
      robot.estado = 'EMBARGADO';
      itemsRemovidos.push(robot._id.toString());

      if (piezasIds.length > 0) {
        const idSet = new Set(piezasIds);
        const restantes = [];
        for (const pieza of robot.piezas_equipadas) {
          if (idSet.has(pieza.item_id)) {
            itemsRemovidos.push(pieza.item_id);
          } else {
            restantes.push(pieza);
          }
        }
        robot.piezas_equipadas = restantes;
      }
    } else if (tipo === 'PIEZA') {
      const idSet = new Set(piezasIds);
      const restantes = [];
      for (const pieza of robot.piezas_equipadas) {
        if (idSet.has(pieza.item_id)) {
          itemsRemovidos.push(pieza.item_id);
        } else {
          restantes.push(pieza);
        }
      }
      robot.piezas_equipadas = restantes;
    } else if (tipo === 'AMBOS') {
      robot.estado = 'EMBARGADO';
      itemsRemovidos.push(robot._id.toString());

      if (piezasIds.length > 0) {
        const idSet = new Set(piezasIds);
        const restantes = [];
        for (const pieza of robot.piezas_equipadas) {
          if (idSet.has(pieza.item_id)) {
            itemsRemovidos.push(pieza.item_id);
          } else {
            restantes.push(pieza);
          }
        }
        robot.piezas_equipadas = restantes;
      } else {
        for (const pieza of robot.piezas_equipadas) {
          itemsRemovidos.push(pieza.item_id);
        }
        robot.piezas_equipadas = [];
      }
    }

    const totals = calcularAtributosTotales(
      robot.fuerza_base,
      robot.defensa_base,
      robot.piezas_equipadas
    );
    robot.fuerza_total = totals.fuerza_total;
    robot.defensa_total = totals.defensa_total;

    await robot.save();
    await syncBancarrota(jugador);
    await jugador.save();

    return res.status(200).json({
      status: 'EMBARGADO',
      tipo_embargo: tipo,
      robot_id: robot._id.toString(),
      items_removidos: itemsRemovidos,
      bancarrota: jugador.bancarrota,
    });
  } catch (err) {
    return next(err);
  }
});

// 10. POST /api/v1/jugadores/:id/comprar-item
router.post('/api/v1/jugadores/:id/comprar-item', async (req, res, next) => {
  try {
    const jugador = await resolveJugador(req.params.id);
    if (!jugador) {
      return res.status(404).json({ error: 'Jugador no encontrado' });
    }

    const { origen, item_id, monto, item_meta } = req.body || {};
    const origenNorm = String(origen || '').trim().toUpperCase();

    if (origenNorm !== 'TIENDA' && origenNorm !== 'CHATARRERIA') {
      return res.status(400).json({ error: 'origen debe ser TIENDA o CHATARRERIA' });
    }

    if (!item_id || !String(item_id).trim()) {
      return res.status(400).json({ error: 'item_id es requerido' });
    }

    const montoNum = Number(monto);
    if (!Number.isFinite(montoNum) || montoNum < 0) {
      return res.status(400).json({ error: 'monto debe ser un número mayor o igual a 0' });
    }

    if (jugador.saldo < montoNum) {
      return res.status(400).json({
        error: 'Fondos insuficientes',
        saldo_actual: jugador.saldo,
        monto_solicitado: montoNum,
      });
    }

    const meta = item_meta && typeof item_meta === 'object' ? item_meta : {};
    const itemIdStr = String(item_id).trim();
    const itemAgregado = {
      item_id: itemIdStr,
      nombre: meta.nombre || meta.nombre_robot || `Item ${itemIdStr}`,
      tipo: meta.tipo || meta.categoria || 'PIEZA',
      fuerza: Number(meta.fuerza ?? meta.bonus_fuerza ?? 0),
      defensa: Number(meta.defensa ?? meta.bonus_defensa ?? 0),
      hp_actual: Number(meta.hp_actual ?? meta.hp_final ?? 100),
      origen: origenNorm,
      precio_original: Number(meta.precio_original ?? meta.precio ?? montoNum),
      imagen_url: meta.imagen_url || meta.foto_estado_url || '',
    };

    jugador.saldo = round2(jugador.saldo - montoNum);
    jugador.inventario_piezas.push(itemAgregado);
    jugador.historial_financiero.push({
      tipo_operacion: 'COMPRA',
      monto: round2(montoNum),
      saldo_resultante: jugador.saldo,
      detalle: `Compra en ${origenNorm}: ${itemAgregado.nombre}`,
      fecha: new Date(),
    });

    await syncBancarrota(jugador);
    await jugador.save();

    return res.status(200).json({
      nuevo_saldo: jugador.saldo,
      origen: origenNorm,
      item_id: itemIdStr,
      item_agregado: itemAgregado,
      bancarrota: jugador.bancarrota,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
