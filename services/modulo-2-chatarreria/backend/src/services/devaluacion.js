/**
 * Lógica pura de devaluación, reacondicionamiento y desguace de La Chatarrería.
 */

export function calcularDevaluacion(precioOriginal, hpFinal) {
  const base = Number(precioOriginal);
  const hpRaw = Number(hpFinal);

  if (!Number.isFinite(base) || base < 0) {
    throw new Error('precioOriginal debe ser un número mayor o igual a 0');
  }
  if (!Number.isFinite(hpRaw)) {
    throw new Error('hpFinal debe ser un número válido');
  }

  const hp = Number(Math.max(0, Math.min(100, hpRaw)).toFixed(2));
  const precio = Number((base * 0.5 * (hp / 100)).toFixed(2));
  const formula = `$${base} x 50% (base) x ${hp}% HP = $${precio}`;

  return { precio, formula };
}

export function calcularReacondicionamiento(item, porcentajeAReparar) {
  if (!item || typeof item !== 'object') {
    throw new Error('Se requiere un ítem válido para reacondicionar');
  }

  const hpActual = Number(item.hp_restante ?? 0);
  const precioOriginal = Number(item.precio_original ?? 500);
  const solicitado = Number(porcentajeAReparar);

  if (!Number.isFinite(solicitado) || solicitado <= 0) {
    throw new Error('porcentajeAReparar debe ser un número mayor a 0');
  }
  if (!Number.isFinite(hpActual) || hpActual < 0 || hpActual > 100) {
    throw new Error('hp_restante del ítem debe estar entre 0 y 100');
  }

  const maximoReparable = Math.max(0, 100 - hpActual);
  const efectivo = Number(Math.min(solicitado, maximoReparable).toFixed(2));
  const nuevaVida = Number((hpActual + efectivo).toFixed(2));
  const costo =
    efectivo === 0
      ? 0
      : Number(Math.max(5, precioOriginal * 0.006 * efectivo).toFixed(2));
  const { precio: nuevoPrecio, formula } = calcularDevaluacion(precioOriginal, nuevaVida);

  return {
    efectivo,
    nuevaVida,
    costo,
    nuevoPrecio,
    formula,
  };
}

export function generarPiezasDesguace(item) {
  if (!item || typeof item !== 'object') {
    throw new Error('Se requiere un ítem válido para desguazar');
  }

  const nombreOrigen = item.nombre || 'Unidad Embargada';
  const precioOriginalBase = Math.max(50, Number(item.precio_original ?? 500));
  const hpBase = Math.max(5, Math.min(100, Number(item.hp_restante ?? 10)));
  const fuerzaBase = Math.max(10, Number(item.fuerza ?? 20));
  const defensaBase = Math.max(10, Number(item.defensa ?? 15));

  const definiciones = [
    {
      nombre: `Chasis Recuperado (${nombreOrigen})`,
      tipo: 'CHASIS',
      factorPrecio: 0.45,
      factorHp: 1.0,
      fuerza: Math.max(5, Math.round(fuerzaBase * 0.3)),
      defensa: Math.max(5, Math.round(defensaBase * 0.45)),
    },
    {
      nombre: `Núcleo de Armamento (${nombreOrigen})`,
      tipo: 'ARMA',
      factorPrecio: 0.35,
      factorHp: 0.9,
      fuerza: Math.max(5, Math.round(fuerzaBase * 0.6)),
      defensa: 0,
    },
    {
      nombre: `Placas de Blindaje (${nombreOrigen})`,
      tipo: 'ESCUDO',
      factorPrecio: 0.25,
      factorHp: 0.85,
      fuerza: 0,
      defensa: Math.max(5, Math.round(defensaBase * 0.6)),
    },
  ];

  return definiciones.map((def) => {
    const precioOriginalPieza = Number((precioOriginalBase * def.factorPrecio).toFixed(2));
    const hpPieza = Number(Math.max(5, Math.min(100, hpBase * def.factorHp)).toFixed(2));
    const { precio, formula } = calcularDevaluacion(precioOriginalPieza, hpPieza);

    return {
      nombre: def.nombre,
      tipo: def.tipo,
      precio_original: precioOriginalPieza,
      precio,
      hp_restante: hpPieza,
      foto_estado_url: item.foto_estado_url || '',
      orig: 'DESGUACE',
      dueno_anterior_id: item.dueno_anterior_id || null,
      dueno_anterior: item.dueno_anterior || 'Chatarrería (Desguace)',
      combate_origen: item.combate_origen || null,
      devaluacion_formula: formula,
      fuerza: def.fuerza,
      defensa: def.defensa,
      estado: 'DISPONIBLE',
    };
  });
}
