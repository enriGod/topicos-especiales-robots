import { Router } from 'express';
import mongoose from 'mongoose';
import ChatarraItem from '../models/ChatarraItem.js';
import Subasta from '../models/Subasta.js';
import HistorialEmbargo from '../models/HistorialEmbargo.js';
import RegistroIngreso from '../models/RegistroIngreso.js';
import {
  calcularDevaluacion,
  calcularReacondicionamiento,
  generarPiezasDesguace,
} from '../services/devaluacion.js';

const TIPOS_VALIDOS = new Set(['ARMA', 'ESCUDO', 'CHASIS', 'ROBOT', 'PIEZA']);

const PILOTOS_CONOCIDOS = {
  '650000000000000000000001': 'PilotoAlpha',
  '650000000000000000000002': 'BotMaster',
};

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serializeItem(doc) {
  return {
    _id: String(doc._id),
    nombre: doc.nombre,
    tipo: doc.tipo,
    precio: doc.precio,
    precio_original: doc.precio_original,
    hp_restante: doc.hp_restante,
    foto_estado_url: doc.foto_estado_url || '',
    orig: doc.orig,
    dueno_anterior: doc.dueno_anterior,
    dueno_anterior_id: doc.dueno_anterior_id || null,
    fuerza: doc.fuerza,
    defensa: doc.defensa,
    estado: doc.estado,
  };
}

function serializeItemDetalle(doc) {
  return {
    ...serializeItem(doc),
    combate_origen: doc.combate_origen || null,
    devaluacion_formula: doc.devaluacion_formula || '',
  };
}

function serializeSubasta(doc) {
  return {
    subasta_id: String(doc._id),
    chatarra_id: doc.chatarra_id || null,
    nombre_robot: doc.nombre_robot,
    hp_restante: doc.hp_restante,
    puja_actual: doc.puja_actual,
    postor_actual_id: doc.postor_actual_id || null,
    avatar_url: doc.avatar_url || '',
    pujas_count: Array.isArray(doc.pujas) ? doc.pujas.length : 0,
    estado: doc.estado,
    cierra_en: doc.cierra_en,
  };
}

function serializeEmbargo(doc) {
  return {
    _id: String(doc._id),
    fecha: doc.fecha,
    jugador_afectado: doc.jugador_afectado,
    item_nombre: doc.item_nombre,
    tipo: doc.tipo,
    origen: doc.origen,
    hp_final: doc.hp_final,
    combate_origen: doc.combate_origen || null,
    precio_asignado: doc.precio_asignado,
  };
}

export function createChatarreriaRouter({ garajeClient }) {
  const router = Router();

  // 1. GET /api/v1/chatarreria/inventario
  router.get('/inventario', async (req, res, next) => {
    try {
      const { tipo, q, incluir_todos } = req.query;
      const filter = {};

      if (incluir_todos !== 'true') {
        filter.estado = 'DISPONIBLE';
      }

      if (tipo) {
        const tipoNorm = String(tipo).toUpperCase().trim();
        if (!TIPOS_VALIDOS.has(tipoNorm)) {
          return res.status(400).json({
            error: `Tipo inválido '${tipo}'. Valores permitidos: ${[...TIPOS_VALIDOS].join(', ')}`,
          });
        }
        filter.tipo = tipoNorm;
      }

      if (q && String(q).trim()) {
        const regex = new RegExp(escapeRegex(String(q).trim()), 'i');
        filter.$or = [{ nombre: regex }, { dueno_anterior: regex }, { orig: regex }];
      }

      const items = await ChatarraItem.find(filter).sort({ createdAt: -1 }).lean();
      return res.json(items.map(serializeItem));
    } catch (err) {
      return next(err);
    }
  });

  // 2. GET /api/v1/chatarreria/inventario/:id
  router.get('/inventario/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'ID de ítem de chatarra inválido' });
      }

      const item = await ChatarraItem.findById(id).lean();
      if (!item) {
        return res.status(404).json({ error: 'Ítem de chatarra no encontrado' });
      }

      return res.json(serializeItemDetalle(item));
    } catch (err) {
      return next(err);
    }
  });

  // 3. POST /api/v1/chatarreria/recepcion-desecho
  router.post('/recepcion-desecho', async (req, res, next) => {
    try {
      const {
        origen,
        tipo,
        dueno_anterior_id,
        dueno_anterior,
        nombre_robot,
        nombre,
        hp_final,
        foto_estado_url,
        precio_original,
        combate_origen,
        fuerza,
        defensa,
        subastar,
      } = req.body || {};

      const nombreFinal = String(nombre_robot || nombre || '').trim();
      if (!nombreFinal) {
        return res.status(400).json({ error: 'El campo nombre_robot es obligatorio' });
      }

      if (hp_final === undefined || hp_final === null || hp_final === '') {
        return res.status(400).json({ error: 'El campo hp_final es obligatorio' });
      }

      const hpNumerico = Number(hp_final);
      if (!Number.isFinite(hpNumerico) || hpNumerico < 0 || hpNumerico > 100) {
        return res.status(400).json({ error: 'hp_final debe ser un número entre 0 y 100' });
      }

      const tipoFinal = tipo ? String(tipo).toUpperCase().trim() : 'PIEZA';
      if (!TIPOS_VALIDOS.has(tipoFinal)) {
        return res.status(400).json({
          error: `Tipo inválido '${tipo}'. Valores permitidos: ${[...TIPOS_VALIDOS].join(', ')}`,
        });
      }

      const precioOriginalFinal =
        precio_original !== undefined && precio_original !== null && precio_original !== ''
          ? Number(precio_original)
          : 500;

      if (!Number.isFinite(precioOriginalFinal) || precioOriginalFinal < 0) {
        return res.status(400).json({ error: 'precio_original debe ser un número >= 0' });
      }

      const { precio: precioChatarra, formula: devaluacionFormula } = calcularDevaluacion(
        precioOriginalFinal,
        hpNumerico
      );

      const origenFinal = origen ? String(origen).trim() : 'COMBATE_ARENA';
      const duenoIdStr = dueno_anterior_id ? String(dueno_anterior_id) : null;
      const duenoNombre =
        (dueno_anterior && String(dueno_anterior).trim()) ||
        (duenoIdStr && PILOTOS_CONOCIDOS[duenoIdStr]) ||
        duenoIdStr ||
        'Desconocido';

      const abrirSubasta = tipoFinal === 'ROBOT' && subastar === true;

      const item = await ChatarraItem.create({
        nombre: nombreFinal,
        tipo: tipoFinal,
        precio_original: precioOriginalFinal,
        precio: precioChatarra,
        hp_restante: hpNumerico,
        foto_estado_url: foto_estado_url || '',
        orig: origenFinal,
        dueno_anterior_id: duenoIdStr,
        dueno_anterior: duenoNombre,
        combate_origen: combate_origen || null,
        devaluacion_formula: devaluacionFormula,
        fuerza: fuerza !== undefined ? Number(fuerza) : 20,
        defensa: defensa !== undefined ? Number(defensa) : 15,
        estado: abrirSubasta ? 'EN_SUBASTA' : 'DISPONIBLE',
      });

      await HistorialEmbargo.create({
        fecha: new Date(),
        jugador_afectado: duenoNombre,
        item_nombre: nombreFinal,
        tipo: tipoFinal,
        origen: origenFinal,
        hp_final: hpNumerico,
        combate_origen: combate_origen || null,
        precio_asignado: precioChatarra,
      });

      let subastaCreada = null;
      if (abrirSubasta) {
        subastaCreada = await Subasta.create({
          chatarra_id: String(item._id),
          nombre_robot: nombreFinal,
          hp_restante: hpNumerico,
          precio_base: precioChatarra,
          puja_actual: precioChatarra,
          postor_actual_id: null,
          avatar_url: foto_estado_url || '',
          pujas: [],
          estado: 'ACTIVA',
          cierra_en: new Date(Date.now() + 24 * 60 * 60 * 1000),
        });
      }

      const itemDetalle = serializeItemDetalle(item);
      return res.status(201).json({
        ...itemDetalle,
        chatarra_id: itemDetalle._id,
        item: itemDetalle,
        precio_chatarra: precioChatarra,
        devaluacion_formula: devaluacionFormula,
        ...(subastaCreada ? { subasta: serializeSubasta(subastaCreada) } : {}),
      });
    } catch (err) {
      return next(err);
    }
  });

  // 4. POST /api/v1/chatarreria/comprar
  router.post('/comprar', async (req, res, next) => {
    try {
      const { jugador_id, chatarra_id } = req.body || {};

      if (!jugador_id || !chatarra_id) {
        return res
          .status(400)
          .json({ error: 'Los campos jugador_id y chatarra_id son obligatorios' });
      }

      if (!mongoose.Types.ObjectId.isValid(chatarra_id)) {
        return res.status(400).json({ error: 'chatarra_id inválido' });
      }

      const item = await ChatarraItem.findById(chatarra_id);
      if (!item) {
        return res.status(404).json({ error: 'Ítem de chatarra no encontrado' });
      }

      if (item.estado !== 'DISPONIBLE') {
        return res.status(409).json({
          error: `El ítem no está disponible para compra (estado actual: ${item.estado})`,
          estado: item.estado,
        });
      }

      let garajeResponse;
      try {
        garajeResponse = await garajeClient.procesarCompra({
          jugadorId: String(jugador_id),
          itemId: String(item._id),
          monto: item.precio,
          itemMeta: {
            nombre: item.nombre,
            tipo: item.tipo,
            fuerza: item.fuerza,
            defensa: item.defensa,
            hp_restante: item.hp_restante,
            hp_actual: item.hp_restante,
            precio_original: item.precio_original,
            foto_estado_url: item.foto_estado_url,
            imagen_url: item.foto_estado_url,
            origen: 'CHATARRERIA',
          },
        });
      } catch (err) {
        return res.status(err.status || 502).json({
          error: err.message || 'No se pudo procesar el pago en el servicio Garaje',
          ...(err.details ? { details: err.details } : {}),
        });
      }

      item.estado = 'VENDIDO';
      await item.save();

      await RegistroIngreso.create({
        tipo: 'VENTA',
        monto: item.precio,
        chatarra_id: String(item._id),
        jugador_id: String(jugador_id),
      });

      const nuevoSaldo = garajeResponse?.nuevo_saldo ?? garajeResponse?.saldo ?? null;

      return res.json({
        status: 'RESCATADO',
        monto_pagado: item.precio,
        chatarra_id: String(item._id),
        item: serializeItemDetalle(item),
        nuevo_saldo: nuevoSaldo,
      });
    } catch (err) {
      return next(err);
    }
  });

  // 5. POST /api/v1/chatarreria/reacondicionar
  router.post('/reacondicionar', async (req, res, next) => {
    try {
      const { chatarra_id, jugador_id } = req.body || {};
      const porcentajeRaw = req.body?.porcentaje_a_reparar ?? req.body?.['%_a_reparar'];

      if (!chatarra_id) {
        return res.status(400).json({ error: 'El campo chatarra_id es obligatorio' });
      }
      if (!mongoose.Types.ObjectId.isValid(chatarra_id)) {
        return res.status(400).json({ error: 'chatarra_id inválido' });
      }

      const porcentaje = Number(porcentajeRaw);
      if (
        porcentajeRaw === undefined ||
        porcentajeRaw === null ||
        !Number.isFinite(porcentaje) ||
        porcentaje <= 0
      ) {
        return res.status(400).json({
          error: 'Debe indicar porcentaje_a_reparar (o %_a_reparar) mayor a 0',
        });
      }

      const item = await ChatarraItem.findById(chatarra_id);
      if (!item) {
        return res.status(404).json({ error: 'Ítem de chatarra no encontrado' });
      }

      if (item.estado === 'DESGUAZADO') {
        return res
          .status(409)
          .json({ error: 'No se puede reacondicionar un ítem que ya fue desguazado' });
      }

      if (item.hp_restante >= 100) {
        return res.status(400).json({ error: 'El ítem ya se encuentra al 100% de HP' });
      }

      const { efectivo, nuevaVida, costo, nuevoPrecio, formula } = calcularReacondicionamiento(
        item,
        porcentaje
      );

      let nuevoSaldo;
      if (jugador_id) {
        try {
          const saldoFn = garajeClient.actualizarSaldo || garajeClient.cobrarSaldo;
          const garajeRes = await saldoFn({
            jugadorId: String(jugador_id),
            tipoOperacion: 'REPARACION',
            monto: Math.abs(costo),
          });
          nuevoSaldo = garajeRes?.nuevo_saldo ?? garajeRes?.saldo ?? null;
        } catch (err) {
          return res.status(err.status || 502).json({
            error: err.message || 'No se pudo cobrar la tarifa de reacondicionamiento en Garaje',
            ...(err.details ? { details: err.details } : {}),
          });
        }
      }

      item.hp_restante = nuevaVida;
      item.precio = nuevoPrecio;
      item.devaluacion_formula = formula;
      await item.save();

      await RegistroIngreso.create({
        tipo: 'REACONDICIONAMIENTO',
        monto: costo,
        chatarra_id: String(item._id),
        jugador_id: jugador_id ? String(jugador_id) : null,
      });

      return res.json({
        chatarra_id: String(item._id),
        nueva_vida: nuevaVida,
        costo,
        nuevo_precio: nuevoPrecio,
        porcentaje_reparado: efectivo,
        devaluacion_formula: formula,
        ...(nuevoSaldo !== undefined ? { nuevo_saldo: nuevoSaldo } : {}),
      });
    } catch (err) {
      return next(err);
    }
  });

  // 6. GET /api/v1/chatarreria/subastas
  router.get('/subastas', async (req, res, next) => {
    try {
      const { incluir_todas } = req.query;
      const filter = incluir_todas === 'true' ? {} : { estado: 'ACTIVA' };

      const subastas = await Subasta.find(filter).sort({ cierra_en: 1, createdAt: -1 }).lean();
      return res.json(subastas.map(serializeSubasta));
    } catch (err) {
      return next(err);
    }
  });

  // 7. POST /api/v1/chatarreria/subastas/pujar
  router.post('/subastas/pujar', async (req, res, next) => {
    try {
      const { subasta_id, jugador_id, monto_puja } = req.body || {};

      if (!subasta_id || !jugador_id || monto_puja === undefined || monto_puja === null) {
        return res.status(400).json({
          error: 'Los campos subasta_id, jugador_id y monto_puja son obligatorios',
        });
      }

      if (!mongoose.Types.ObjectId.isValid(subasta_id)) {
        return res.status(400).json({ error: 'subasta_id inválido' });
      }

      const monto = Number(Number(monto_puja).toFixed(2));
      if (!Number.isFinite(monto) || monto <= 0) {
        return res.status(400).json({ error: 'monto_puja debe ser un número mayor a 0' });
      }

      const subasta = await Subasta.findById(subasta_id);
      if (!subasta) {
        return res.status(404).json({ error: 'Subasta no encontrada' });
      }

      if (subasta.estado !== 'ACTIVA') {
        return res.status(409).json({ error: 'La subasta ya no está activa' });
      }

      if (subasta.cierra_en && subasta.cierra_en < new Date()) {
        subasta.estado = 'FINALIZADA';
        await subasta.save();
        return res.status(409).json({ error: 'El tiempo de la subasta ha finalizado' });
      }

      if (monto <= subasta.puja_actual) {
        return res.status(400).json({
          error: `El monto_puja ($${monto}) debe superar la puja actual ($${subasta.puja_actual})`,
        });
      }

      subasta.puja_actual = monto;
      subasta.postor_actual_id = String(jugador_id);
      subasta.pujas.push({
        jugador_id: String(jugador_id),
        monto,
        fecha: new Date(),
      });
      await subasta.save();

      return res.json({
        subasta_id: String(subasta._id),
        puja_actual: subasta.puja_actual,
        postor_actual_id: subasta.postor_actual_id,
        pujas_count: subasta.pujas.length,
        mensaje: 'Puja registrada exitosamente',
      });
    } catch (err) {
      return next(err);
    }
  });

  // 8. GET /api/v1/chatarreria/historial-embargos
  router.get('/historial-embargos', async (_req, res, next) => {
    try {
      const embargos = await HistorialEmbargo.find().sort({ fecha: -1, _id: -1 }).lean();
      return res.json(embargos.map(serializeEmbargo));
    } catch (err) {
      return next(err);
    }
  });

  // 9. DELETE /api/v1/chatarreria/desguazar/:id
  router.delete('/desguazar/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'ID de ítem inválido' });
      }

      const item = await ChatarraItem.findById(id);
      if (!item) {
        return res.status(404).json({ error: 'Ítem de chatarra no encontrado' });
      }

      if (item.estado === 'DESGUAZADO') {
        return res.status(409).json({ error: 'El ítem ya fue desguazado anteriormente' });
      }

      if (item.estado === 'VENDIDO') {
        return res.status(409).json({ error: 'No se puede desguazar un ítem ya vendido' });
      }

      item.estado = 'DESGUAZADO';
      await item.save();

      await Subasta.updateMany(
        { chatarra_id: String(item._id), estado: 'ACTIVA' },
        { $set: { estado: 'FINALIZADA' } }
      );

      const piezasData = generarPiezasDesguace(item);
      const piezasCreadas = await ChatarraItem.insertMany(piezasData);

      return res.json({
        item_desguazado_id: String(item._id),
        piezas_obtenidas: piezasCreadas.map(serializeItemDetalle),
        convertidas_a_inventario: true,
      });
    } catch (err) {
      return next(err);
    }
  });

  // 10. GET /api/v1/chatarreria/estadisticas
  router.get('/estadisticas', async (_req, res, next) => {
    try {
      const [
        piezasRecicladasTotal,
        ingresosAgg,
        embargosRecibidos,
        subastasActivas,
        disponiblesActuales,
      ] = await Promise.all([
        ChatarraItem.countDocuments(),
        RegistroIngreso.aggregate([
          {
            $group: {
              _id: null,
              total: { $sum: '$monto' },
            },
          },
        ]),
        HistorialEmbargo.countDocuments(),
        Subasta.countDocuments({ estado: 'ACTIVA' }),
        ChatarraItem.countDocuments({ estado: 'DISPONIBLE' }),
      ]);

      const ingresosTotales = Number((ingresosAgg[0]?.total || 0).toFixed(2));

      return res.json({
        piezas_recicladas_total: piezasRecicladasTotal,
        ingresos_totales: ingresosTotales,
        embargos_recibidos: embargosRecibidos,
        subastas_activas: subastasActivas,
        disponibles_actuales: disponiblesActuales,
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

export default createChatarreriaRouter;
