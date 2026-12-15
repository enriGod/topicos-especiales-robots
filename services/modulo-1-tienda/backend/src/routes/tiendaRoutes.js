import crypto from 'node:crypto';
import { Router } from 'express';
import mongoose from 'mongoose';
import { Item } from '../models/Item.js';
import { Transaccion } from '../models/Transaccion.js';
import { Promocion } from '../models/Promocion.js';
import { calcularPrecioConCupon, validarStock } from '../services/tiendaLogic.js';
import { defaultGarajeClient } from '../services/garajeClient.js';

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatCatalogoItem(item) {
  return {
    _id: item._id,
    nombre: item.nombre,
    tipo: item.tipo,
    precio: item.precio,
    fuerza: item.fuerza,
    defensa: item.defensa,
    stock: item.stock,
    descripcion: item.descripcion,
    imagen_url: item.imagen_url,
    tags: item.tags,
  };
}

function formatDetalleItem(item) {
  return {
    _id: item._id,
    nombre: item.nombre,
    tipo: item.tipo,
    precio: item.precio,
    stock: item.stock,
    descripcion: item.descripcion,
    atributos: {
      fuerza: item.fuerza,
      defensa: item.defensa,
    },
    imagen_url: item.imagen_url,
    tags: item.tags,
  };
}

function generateOrdenId() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ORD-${ts}-${rand}`;
}

export function createTiendaRoutes({ garajeClient = defaultGarajeClient } = {}) {
  const router = Router();

  // 1. GET /api/v1/tienda/items
  router.get(
    '/items',
    asyncHandler(async (req, res) => {
      const filter = { activo: true };

      if (typeof req.query.tipo === 'string' && req.query.tipo.trim()) {
        filter.tipo = req.query.tipo.trim().toUpperCase();
      }

      if (typeof req.query.tag === 'string' && req.query.tag.trim()) {
        filter.tags = {
          $regex: new RegExp(`^${escapeRegex(req.query.tag.trim())}$`, 'i'),
        };
      }

      if (typeof req.query.q === 'string' && req.query.q.trim()) {
        const regex = new RegExp(escapeRegex(req.query.q.trim()), 'i');
        filter.$or = [{ nombre: regex }, { descripcion: regex }, { tags: regex }];
      }

      const items = await Item.find(filter).sort({ _id: 1 }).lean();
      return res.status(200).json(items.map(formatCatalogoItem));
    })
  );

  // 2. GET /api/v1/tienda/items/:id
  router.get(
    '/items/:id',
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ error: 'ID de ítem inválido' });
      }

      const item = await Item.findById(id).lean();
      if (!item) {
        return res.status(404).json({ error: 'Ítem no encontrado' });
      }

      return res.status(200).json(formatDetalleItem(item));
    })
  );

  // 3. POST /api/v1/tienda/items
  router.post(
    '/items',
    asyncHandler(async (req, res) => {
      const {
        nombre,
        tipo,
        precio,
        fuerza,
        defensa,
        stock,
        imagen_url,
        descripcion,
        tags,
        activo,
        atributos,
      } = req.body || {};

      const payload = {
        nombre,
        tipo: typeof tipo === 'string' ? tipo.trim().toUpperCase() : tipo,
        precio,
        fuerza: fuerza ?? atributos?.fuerza ?? 0,
        defensa: defensa ?? atributos?.defensa ?? 0,
        stock: stock ?? 10,
        imagen_url: imagen_url ?? '',
        descripcion: descripcion ?? '',
        tags: Array.isArray(tags)
          ? tags.map((t) => String(t).trim()).filter(Boolean)
          : [],
        activo: activo ?? true,
      };

      const item = await Item.create(payload);
      return res.status(201).json(formatCatalogoItem(item));
    })
  );

  // 4. PUT /api/v1/tienda/items/:id
  router.put(
    '/items/:id',
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ error: 'ID de ítem inválido' });
      }

      const body = req.body || {};
      const allowedFields = [
        'precio',
        'stock',
        'imagen_url',
        'descripcion',
        'nombre',
        'fuerza',
        'defensa',
        'tags',
        'activo',
      ];

      const updates = {};
      for (const field of allowedFields) {
        if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
          updates[field] = body[field];
        }
      }

      if (body.atributos && typeof body.atributos === 'object') {
        if (updates.fuerza === undefined && body.atributos.fuerza !== undefined) {
          updates.fuerza = body.atributos.fuerza;
        }
        if (updates.defensa === undefined && body.atributos.defensa !== undefined) {
          updates.defensa = body.atributos.defensa;
        }
      }

      if (Array.isArray(updates.tags)) {
        updates.tags = updates.tags.map((t) => String(t).trim()).filter(Boolean);
      }

      if (Object.keys(updates).length === 0) {
        return res
          .status(400)
          .json({ error: 'No se proporcionaron campos válidos para actualizar' });
      }

      const item = await Item.findByIdAndUpdate(
        id,
        { $set: updates },
        { new: true, runValidators: true }
      ).lean();

      if (!item) {
        return res.status(404).json({ error: 'Ítem no encontrado' });
      }

      return res.status(200).json({
        ...formatCatalogoItem(item),
        activo: item.activo,
      });
    })
  );

  // 5. DELETE /api/v1/tienda/items/:id
  router.delete(
    '/items/:id',
    asyncHandler(async (req, res) => {
      const { id } = req.params;
      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ error: 'ID de ítem inválido' });
      }

      const item = await Item.findByIdAndUpdate(
        id,
        { $set: { activo: false } },
        { new: true }
      ).lean();

      if (!item) {
        return res.status(404).json({ error: 'Ítem no encontrado' });
      }

      return res.status(200).json({
        mensaje: 'Item desactivado',
        item_id: String(item._id),
      });
    })
  );

  // 6. POST /api/v1/tienda/comprar
  router.post(
    '/comprar',
    asyncHandler(async (req, res) => {
      const { jugador_id, item_id, codigo_cupon } = req.body || {};

      if (typeof jugador_id !== 'string' || !jugador_id.trim()) {
        return res.status(400).json({ error: 'jugador_id es requerido' });
      }

      if (typeof item_id !== 'string' || !mongoose.isValidObjectId(item_id)) {
        return res.status(400).json({ error: 'item_id inválido o faltante' });
      }

      const item = await Item.findById(item_id).lean();
      const stockCheck = validarStock(item);
      if (!stockCheck.valido) {
        return res.status(stockCheck.status).json({ error: stockCheck.error });
      }

      let promocion = null;
      if (typeof codigo_cupon === 'string' && codigo_cupon.trim()) {
        const codigoNormalizado = codigo_cupon.trim().toUpperCase();
        promocion = await Promocion.findOne({ codigo: codigoNormalizado }).lean();
        if (!promocion) {
          return res.status(400).json({ error: 'Cupón promocional no encontrado' });
        }
      }

      const calculo = calcularPrecioConCupon(item.precio, promocion);
      if (!calculo.valido) {
        return res.status(400).json({ error: calculo.motivo });
      }

      // Decremento atómico de stock para prevenir sobreventa concurrente
      const itemReservado = await Item.findOneAndUpdate(
        { _id: item._id, activo: true, stock: { $gt: 0 } },
        { $inc: { stock: -1 } },
        { new: true }
      ).lean();

      if (!itemReservado) {
        return res
          .status(400)
          .json({ error: 'Stock agotado o ítem no disponible para la venta' });
      }

      let resultadoGaraje;
      try {
        resultadoGaraje = await garajeClient.procesarCompra({
          jugadorId: jugador_id.trim(),
          itemId: String(itemReservado._id),
          monto: calculo.montoFinal,
          itemMeta: {
            nombre: itemReservado.nombre,
            tipo: itemReservado.tipo,
            fuerza: itemReservado.fuerza,
            defensa: itemReservado.defensa,
            precio_original: itemReservado.precio,
            imagen_url: itemReservado.imagen_url,
            descripcion: itemReservado.descripcion,
            hp_actual: 100,
          },
        });
      } catch (err) {
        // Reversión atómica del stock si Garaje rechaza o falla
        await Item.findByIdAndUpdate(itemReservado._id, { $inc: { stock: 1 } });

        const rawStatus = err?.status || err?.statusCode;
        const status =
          typeof rawStatus === 'number' && rawStatus >= 400 && rawStatus < 500
            ? rawStatus
            : 502;

        return res.status(status).json({
          error:
            err?.message || 'Error al procesar el pago en el servicio de Garaje',
          ...(err?.details ? { detalle: err.details } : {}),
        });
      }

      const transaccion = await Transaccion.create({
        orden_id: generateOrdenId(),
        jugador_id: jugador_id.trim(),
        item_id: String(itemReservado._id),
        item_nombre: itemReservado.nombre,
        monto: calculo.montoFinal,
        descuento_aplicado: calculo.descuentoAplicado,
        codigo_cupon: calculo.codigoCupon,
        estado: 'COMPLETADA',
        fecha: new Date(),
      });

      const nuevoSaldo =
        resultadoGaraje?.nuevo_saldo ??
        resultadoGaraje?.saldo ??
        resultadoGaraje?.saldo_actual ??
        null;

      return res.status(201).json({
        orden_id: transaccion.orden_id,
        estado: transaccion.estado,
        monto_cobrado: transaccion.monto,
        descuento_aplicado: transaccion.descuento_aplicado,
        item_nombre: itemReservado.nombre,
        nuevo_saldo: nuevoSaldo,
      });
    })
  );

  // 7. GET /api/v1/tienda/transacciones
  router.get(
    '/transacciones',
    asyncHandler(async (req, res) => {
      const query = Transaccion.find({}).sort({ fecha: -1, _id: -1 });
      const parsedLimit = Number.parseInt(req.query.limit, 10);
      if (Number.isInteger(parsedLimit) && parsedLimit > 0) {
        query.limit(Math.min(parsedLimit, 500));
      }

      const transacciones = await query.lean();
      return res.status(200).json(transacciones);
    })
  );

  // 8. GET /api/v1/tienda/transacciones/jugador/:id
  router.get(
    '/transacciones/jugador/:id',
    asyncHandler(async (req, res) => {
      const transacciones = await Transaccion.find({ jugador_id: req.params.id })
        .sort({ fecha: -1, _id: -1 })
        .lean();
      return res.status(200).json(transacciones);
    })
  );

  // 9. POST /api/v1/tienda/promociones
  router.post(
    '/promociones',
    asyncHandler(async (req, res) => {
      const { codigo, porcentaje, valido_hasta, activa } = req.body || {};

      if (typeof codigo !== 'string' || !codigo.trim()) {
        return res.status(400).json({ error: 'El código de promoción es requerido' });
      }

      const porcentajeNum = Number(porcentaje);
      if (!Number.isFinite(porcentajeNum) || porcentajeNum < 1 || porcentajeNum > 90) {
        return res
          .status(400)
          .json({ error: 'El porcentaje debe ser un número entre 1 y 90' });
      }

      const fechaExpiracion = new Date(valido_hasta);
      if (!valido_hasta || Number.isNaN(fechaExpiracion.getTime())) {
        return res
          .status(400)
          .json({ error: 'La fecha valido_hasta es requerida y debe ser válida' });
      }

      const codigoNormalizado = codigo.trim().toUpperCase();
      const existente = await Promocion.findOne({ codigo: codigoNormalizado }).lean();
      if (existente) {
        return res
          .status(409)
          .json({ error: 'Ya existe una promoción con ese código' });
      }

      try {
        const promocion = await Promocion.create({
          codigo: codigoNormalizado,
          porcentaje: porcentajeNum,
          valido_hasta: fechaExpiracion,
          activa: activa ?? true,
        });

        return res.status(201).json(promocion);
      } catch (err) {
        if (err?.code === 11000) {
          return res
            .status(409)
            .json({ error: 'Ya existe una promoción con ese código' });
        }
        throw err;
      }
    })
  );

  // 10. GET /api/v1/tienda/estadisticas/top
  router.get(
    '/estadisticas/top',
    asyncHandler(async (req, res) => {
      const parsedLimit = Number.parseInt(req.query.limit, 10);
      const limit =
        Number.isInteger(parsedLimit) && parsedLimit > 0
          ? Math.min(parsedLimit, 100)
          : 10;

      const top = await Transaccion.aggregate([
        { $match: { estado: 'COMPLETADA' } },
        { $sort: { fecha: 1 } },
        {
          $group: {
            _id: '$item_id',
            nombre: { $last: '$item_nombre' },
            total_vendidos: { $sum: 1 },
            ingresos_totales: { $sum: '$monto' },
          },
        },
        { $sort: { total_vendidos: -1, ingresos_totales: -1, _id: 1 } },
        { $limit: limit },
        {
          $project: {
            _id: 0,
            item_id: '$_id',
            nombre: { $ifNull: ['$nombre', 'Ítem desconocido'] },
            total_vendidos: 1,
            ingresos_totales: { $round: ['$ingresos_totales', 2] },
          },
        },
      ]);

      return res.status(200).json(top);
    })
  );

  return router;
}

export default createTiendaRoutes;
