export function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function validarStock(item) {
  if (!item) {
    return {
      valido: false,
      status: 404,
      error: 'Ítem no encontrado',
    };
  }

  if (item.activo === false) {
    return {
      valido: false,
      status: 400,
      error: 'El ítem no está activo para la venta',
    };
  }

  if (typeof item.stock !== 'number' || Number.isNaN(item.stock) || item.stock <= 0) {
    return {
      valido: false,
      status: 400,
      error: 'Stock agotado para este ítem',
    };
  }

  return {
    valido: true,
    status: 200,
    error: null,
  };
}

export function calcularPrecioConCupon(precio, promocion, now = new Date()) {
  if (typeof precio !== 'number' || Number.isNaN(precio) || precio < 0) {
    throw new Error('El precio debe ser un número mayor o igual a 0');
  }

  const precioBase = round2(precio);

  if (!promocion) {
    return {
      valido: true,
      montoFinal: precioBase,
      descuentoAplicado: 0,
      porcentaje: 0,
      codigoCupon: null,
      motivo: null,
    };
  }

  const codigoCupon = promocion.codigo
    ? String(promocion.codigo).trim().toUpperCase()
    : null;

  if (promocion.activa === false) {
    return {
      valido: false,
      montoFinal: precioBase,
      descuentoAplicado: 0,
      porcentaje: 0,
      codigoCupon,
      motivo: 'El cupón promocional está inactivo',
    };
  }

  const fechaReferencia = now instanceof Date ? now : new Date(now);
  const fechaExpiracion = new Date(promocion.valido_hasta);

  if (
    Number.isNaN(fechaExpiracion.getTime()) ||
    fechaExpiracion.getTime() < fechaReferencia.getTime()
  ) {
    return {
      valido: false,
      montoFinal: precioBase,
      descuentoAplicado: 0,
      porcentaje: 0,
      codigoCupon,
      motivo: 'El cupón promocional ha expirado',
    };
  }

  const porcentaje = Number(promocion.porcentaje);
  if (!Number.isFinite(porcentaje) || porcentaje < 1 || porcentaje > 90) {
    return {
      valido: false,
      montoFinal: precioBase,
      descuentoAplicado: 0,
      porcentaje: 0,
      codigoCupon,
      motivo: 'Porcentaje de descuento inválido',
    };
  }

  const descuentoAplicado = round2((precioBase * porcentaje) / 100);
  const montoFinal = round2(Math.max(0, precioBase - descuentoAplicado));

  return {
    valido: true,
    montoFinal,
    descuentoAplicado,
    porcentaje,
    codigoCupon,
    motivo: null,
  };
}
