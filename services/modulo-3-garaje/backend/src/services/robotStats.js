const CHASIS_NUDO_FUERZA_MIN = 20;
const CHASIS_NUDO_FUERZA_MAX = 30;
const CHASIS_NUDO_FUERZA_DEFAULT = 25;

const CHASIS_NUDO_DEFENSA_MIN = 15;
const CHASIS_NUDO_DEFENSA_MAX = 25;
const CHASIS_NUDO_DEFENSA_DEFAULT = 20;

export function round2(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100) / 100;
}

function parseOptionalNumber(value) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Normaliza las estadísticas base de un chasis.
 * Para el Chasis Nudo ('NUDO' o tipo omitido), garantiza fuerza entre 20..30 (default 25)
 * y defensa entre 15..25 (default 20). Permite valores mayores para chasis pesados adquiridos.
 */
export function normalizarChasisBase(tipoChasis, fuerzaBase, defensaBase) {
  const tipo =
    tipoChasis && String(tipoChasis).trim().length > 0
      ? String(tipoChasis).trim().toUpperCase()
      : 'NUDO';

  const parsedFuerza = parseOptionalNumber(fuerzaBase);
  const parsedDefensa = parseOptionalNumber(defensaBase);

  if (tipo === 'NUDO') {
    const fuerza =
      parsedFuerza === null
        ? CHASIS_NUDO_FUERZA_DEFAULT
        : clamp(parsedFuerza, CHASIS_NUDO_FUERZA_MIN, CHASIS_NUDO_FUERZA_MAX);
    const defensa =
      parsedDefensa === null
        ? CHASIS_NUDO_DEFENSA_DEFAULT
        : clamp(parsedDefensa, CHASIS_NUDO_DEFENSA_MIN, CHASIS_NUDO_DEFENSA_MAX);

    return {
      tipo_chasis: 'NUDO',
      fuerza_base: round2(fuerza),
      defensa_base: round2(defensa),
    };
  }

  const fuerza = parsedFuerza === null ? CHASIS_NUDO_FUERZA_DEFAULT : Math.max(0, parsedFuerza);
  const defensa =
    parsedDefensa === null ? CHASIS_NUDO_DEFENSA_DEFAULT : Math.max(0, parsedDefensa);

  return {
    tipo_chasis: tipo,
    fuerza_base: round2(fuerza),
    defensa_base: round2(defensa),
  };
}

/**
 * Calcula los atributos totales de un robot sumando la base del chasis y todas sus piezas equipadas.
 */
export function calcularAtributosTotales(fuerzaBase, defensaBase, piezasEquipadas = []) {
  const baseFuerza = Number.isFinite(Number(fuerzaBase)) ? Number(fuerzaBase) : 0;
  const baseDefensa = Number.isFinite(Number(defensaBase)) ? Number(defensaBase) : 0;
  const piezas = Array.isArray(piezasEquipadas) ? piezasEquipadas : [];

  const bonusFuerza = piezas.reduce((acc, pieza) => {
    const val = Number(pieza?.fuerza ?? 0);
    return acc + (Number.isFinite(val) ? val : 0);
  }, 0);

  const bonusDefensa = piezas.reduce((acc, pieza) => {
    const val = Number(pieza?.defensa ?? 0);
    return acc + (Number.isFinite(val) ? val : 0);
  }, 0);

  return {
    fuerza_total: round2(baseFuerza + bonusFuerza),
    defensa_total: round2(baseDefensa + bonusDefensa),
  };
}

/**
 * Evalúa si un jugador se encuentra en estado de bancarrota.
 * Retorna true si (saldo <= 0 y sin robots activos) o (saldo < 50, sin robots activos y sin piezas).
 */
export function evaluarBancarrota(saldo, robotsActivosCount, piezasCount = 0) {
  const saldoNum = Number.isFinite(Number(saldo)) ? Number(saldo) : 0;
  const robots = Number.isFinite(Number(robotsActivosCount)) ? Number(robotsActivosCount) : 0;
  const piezas = Number.isFinite(Number(piezasCount)) ? Number(piezasCount) : 0;

  if (saldoNum <= 0 && robots === 0) {
    return true;
  }
  if (saldoNum < 50 && robots === 0 && piezas === 0) {
    return true;
  }
  return false;
}

/**
 * Calcula el reembolso por descarte voluntario de un robot (40% de precio_original, redondeado a 2 decimales).
 */
export function calcularReembolsoDescarte(robot) {
  const precio =
    typeof robot === 'number' ? robot : Number(robot?.precio_original ?? 0);
  if (!Number.isFinite(precio) || precio <= 0) return 0;
  return round2(precio * 0.4);
}
