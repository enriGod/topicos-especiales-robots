export const EMBARGO_HP_THRESHOLD = 25;
export const PREMIO_VICTORIA_DEFAULT = 300;
export const PREMIO_PARTICIPACION_DEFAULT = 100;

function roundTo(value, decimals = 2) {
  return Number(Number(value).toFixed(decimals));
}

/**
 * Simula un turno individual de ataque con algoritmo probabilístico RNG.
 * Función pura (no muta los objetos atacante ni defensor).
 */
export function simularTurno(
  atacante,
  defensor,
  rngGolpe = Math.random(),
  rngDefensa = Math.random()
) {
  const golpe = Number(rngGolpe);
  const defensa = Number(rngDefensa);
  const fuerza = Number(atacante?.fuerza_total ?? 25);
  const defTotal = Number(defensor?.defensa_total ?? 20);
  const hpAnterior = Number(defensor?.hp_actual ?? 100);

  const dmg_bruto = roundTo(fuerza * golpe, 2);
  const mitigacion = roundTo(defTotal * defensa, 2);
  const dmg_neto = roundTo(Math.max(0, dmg_bruto - mitigacion), 2);
  const hp_restante = roundTo(Math.max(0, hpAnterior - dmg_neto), 2);
  const trigger_embargo = hp_restante < EMBARGO_HP_THRESHOLD;

  return {
    atacante: atacante?.nombre_robot || 'Atacante',
    defensor: defensor?.nombre_robot || 'Defensor',
    certeza_rng: roundTo(golpe, 4),
    defensa_rng: roundTo(defensa, 4),
    dmg_bruto,
    mitigacion,
    dmg_neto,
    hp_anterior: roundTo(hpAnterior, 2),
    hp_restante,
    trigger_embargo,
  };
}

function formatearLogAtaque(turnoNumero, nombreAtacante, resultadoTurno) {
  const golpePct = Math.round(resultadoTurno.certeza_rng * 100);
  const esFallo = resultadoTurno.certeza_rng <= 0.15;
  const golpeTexto = esFallo ? `${golpePct}% - Fallo` : `${golpePct}%`;
  const defEtiqueta =
    resultadoTurno.dmg_neto === 0 && resultadoTurno.mitigacion >= resultadoTurno.dmg_bruto
      ? 'Def Absorbida'
      : 'Def Mitigada';

  return `[Turno ${turnoNumero}] ${nombreAtacante} ataca (RNG Golpe: ${golpeTexto}) - Dmg Bruto: ${resultadoTurno.dmg_bruto} | ${defEtiqueta}: ${resultadoTurno.mitigacion.toFixed(1)} -> Dmg Neto: ${resultadoTurno.dmg_neto}`;
}

/**
 * Simula un asalto completo (Turno 1: R1 -> R2, Turno 2: R2 -> R1).
 * Función pura que devuelve daños, HP resultante, triggers de embargo y eventos formateados.
 */
export function simularAsalto(robot1, robot2, numeroAsalto = 1, rngOverride = {}) {
  const t1Golpe = rngOverride?.t1_golpe ?? Math.random();
  const t1Defensa = rngOverride?.t1_defensa ?? Math.random();
  const t2Golpe = rngOverride?.t2_golpe ?? Math.random();
  const t2Defensa = rngOverride?.t2_defensa ?? Math.random();

  const turno1 = simularTurno(robot1, robot2, t1Golpe, t1Defensa);
  const turno2 = simularTurno(robot2, robot1, t2Golpe, t2Defensa);

  const hpR2 = turno1.hp_restante;
  const hpR1 = turno2.hp_restante;

  let ganadorAsalto = 'EMPATE';
  if (hpR2 <= 0 && hpR1 > 0) {
    ganadorAsalto = 'J1';
  } else if (hpR1 <= 0 && hpR2 > 0) {
    ganadorAsalto = 'J2';
  } else if (turno1.dmg_neto > turno2.dmg_neto) {
    ganadorAsalto = 'J1';
  } else if (turno2.dmg_neto > turno1.dmg_neto) {
    ganadorAsalto = 'J2';
  } else if (hpR1 > hpR2) {
    ganadorAsalto = 'J1';
  } else if (hpR2 > hpR1) {
    ganadorAsalto = 'J2';
  }

  const turnoBase = (Number(numeroAsalto) - 1) * 2 + 1;
  const r1Nombre = robot1?.nombre_robot || 'ROBOT-1';
  const r2Nombre = robot2?.nombre_robot || 'ROBOT-2';
  const timestamp = new Date();

  const eventos = [
    {
      turno: turnoBase,
      asalto: Number(numeroAsalto),
      tipo: 'ATAQUE',
      accion: formatearLogAtaque(turnoBase, r1Nombre, turno1),
      certeza_rng: turno1.certeza_rng,
      defensa_rng: turno1.defensa_rng,
      dmg_bruto: turno1.dmg_bruto,
      mitigacion: turno1.mitigacion,
      dmg_neto: turno1.dmg_neto,
      frame_animacion_url:
        turno1.dmg_neto > 0
          ? `/assets/frames/asalto-${numeroAsalto}-t1-impacto.svg`
          : `/assets/frames/asalto-${numeroAsalto}-t1-bloqueo.svg`,
      timestamp,
    },
    {
      turno: turnoBase + 1,
      asalto: Number(numeroAsalto),
      tipo: 'ATAQUE',
      accion: formatearLogAtaque(turnoBase + 1, r2Nombre, turno2),
      certeza_rng: turno2.certeza_rng,
      defensa_rng: turno2.defensa_rng,
      dmg_bruto: turno2.dmg_bruto,
      mitigacion: turno2.mitigacion,
      dmg_neto: turno2.dmg_neto,
      frame_animacion_url:
        turno2.dmg_neto > 0
          ? `/assets/frames/asalto-${numeroAsalto}-t2-impacto.svg`
          : `/assets/frames/asalto-${numeroAsalto}-t2-bloqueo.svg`,
      timestamp,
    },
  ];

  if (turno1.trigger_embargo) {
    eventos.push({
      turno: turnoBase + 1,
      asalto: Number(numeroAsalto),
      tipo: 'ALERTA',
      accion: `[ALERTA] ${r2Nombre} HP cayó a ${hpR2}% (<25%). Disparando evento POST /recepcion-desecho -> Chatarrería.`,
      certeza_rng: null,
      defensa_rng: null,
      dmg_bruto: null,
      mitigacion: null,
      dmg_neto: null,
      frame_animacion_url: '/assets/frames/alerta-embargo-j2.svg',
      timestamp,
    });
  }

  if (turno2.trigger_embargo) {
    eventos.push({
      turno: turnoBase + 1,
      asalto: Number(numeroAsalto),
      tipo: 'ALERTA',
      accion: `[ALERTA] ${r1Nombre} HP cayó a ${hpR1}% (<25%). Disparando evento POST /recepcion-desecho -> Chatarrería.`,
      certeza_rng: null,
      defensa_rng: null,
      dmg_bruto: null,
      mitigacion: null,
      dmg_neto: null,
      frame_animacion_url: '/assets/frames/alerta-embargo-j1.svg',
      timestamp,
    });
  }

  return {
    numero_asalto: Number(numeroAsalto),
    turno_1: turno1,
    turno_2: turno2,
    dmg_j1: turno1.dmg_neto,
    dmg_j2: turno2.dmg_neto,
    hp_r1: hpR1,
    hp_r2: hpR2,
    trigger_embargo_r1: turno2.trigger_embargo,
    trigger_embargo_r2: turno1.trigger_embargo,
    ganador_asalto: ganadorAsalto,
    eventos,
  };
}

/**
 * Calcula nuevos puntajes ELO tras un combate 1v1.
 */
export function calcularNuevoElo(eloGanador, eloPerdedor, kFactor = 32) {
  const ratingG = Number(eloGanador);
  const ratingP = Number(eloPerdedor);
  const k = Number(kFactor);

  const expectedGanador = 1 / (1 + Math.pow(10, (ratingP - ratingG) / 400));
  const expectedPerdedor = 1 - expectedGanador;

  const nuevoEloGanador = Math.round(ratingG + k * (1 - expectedGanador));
  const nuevoEloPerdedor = Math.max(100, Math.round(ratingP + k * (0 - expectedPerdedor)));

  return {
    nuevoEloGanador,
    nuevoEloPerdedor,
  };
}

function obtenerNombresRondas(totalRondas) {
  const mapaPorTamano = {
    1: ['Final'],
    2: ['Semifinal', 'Final'],
    3: ['Cuartos', 'Semifinal', 'Final'],
    4: ['Octavos', 'Cuartos', 'Semifinal', 'Final'],
  };

  if (mapaPorTamano[totalRondas]) {
    return mapaPorTamano[totalRondas];
  }

  const nombres = [];
  for (let i = 1; i <= totalRondas; i += 1) {
    if (i === totalRondas) nombres.push('Final');
    else if (i === totalRondas - 1) nombres.push('Semifinal');
    else if (i === totalRondas - 2) nombres.push('Cuartos');
    else nombres.push(`Ronda ${i}`);
  }
  return nombres;
}

/**
 * Genera la estructura inicial de llaves de un torneo eliminatorio simple.
 */
export function generarLlavesTorneo(nombreTorneo, maxRobots = 8, participantes = []) {
  const solicitados = Math.max(2, Number(maxRobots) || 8);
  let tamanoBracket = 2;
  while (tamanoBracket < solicitados) {
    tamanoBracket *= 2;
  }

  const totalRondas = Math.log2(tamanoBracket);
  const nombresRondas = obtenerNombresRondas(totalRondas);
  const listaParticipantes = Array.isArray(participantes) ? [...participantes] : [];

  const llaves = [];
  for (let r = 0; r < totalRondas; r += 1) {
    const partidosEnRonda = tamanoBracket / Math.pow(2, r + 1);
    const partidos = [];

    for (let m = 0; m < partidosEnRonda; m += 1) {
      let participante1 = 'Por Definir';
      let participante2 = 'Por Definir';

      if (r === 0) {
        participante1 = listaParticipantes[m * 2] || `Cupo #${m * 2 + 1}`;
        participante2 = listaParticipantes[m * 2 + 1] || `Cupo #${m * 2 + 2}`;
      }

      partidos.push({
        llave_id: `R${r + 1}-M${m + 1}`,
        torneo: nombreTorneo,
        participante_1: participante1,
        participante_2: participante2,
        ganador: null,
        estado: 'PENDIENTE',
      });
    }

    llaves.push({
      ronda: nombresRondas[r],
      numero_ronda: r + 1,
      partidos,
    });
  }

  return llaves;
}
