import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');

const PORTS = {
  tienda: 4301,
  chatarreria: 4302,
  garaje: 4303,
  arena: 4304,
};

const BASE = {
  tienda: `http://127.0.0.1:${PORTS.tienda}`,
  chatarreria: `http://127.0.0.1:${PORTS.chatarreria}`,
  garaje: `http://127.0.0.1:${PORTS.garaje}`,
  arena: `http://127.0.0.1:${PORTS.arena}`,
};

let mongoServer;
const childProcesses = [];

async function waitForHealth(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/health`);
      if (res.ok) return;
    } catch {
      // Service starting up
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timeout esperando servicio saludable en ${url}/health`);
}

function startService(name, relDir, env) {
  const cwd = path.join(ROOT_DIR, relDir);
  const proc = spawn(process.execPath, ['src/server.js'], {
    cwd,
    env: { ...process.env, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderr = '';
  proc.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
  });
  proc.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[${name}] exited with code ${code}:\n${stderr}`);
    }
  });

  childProcesses.push(proc);
  return proc;
}

async function jsonFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  return { status: res.status, ok: res.ok, body };
}

describe('Integración E2E Inter-Módulo — Sistema Distribuido de Batallas de Robots', () => {
  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const baseMongoUri = mongoServer.getUri();

    startService('garaje-api', 'services/modulo-3-garaje/backend', {
      PORT: String(PORTS.garaje),
      MONGODB_URI: `${baseMongoUri}jugadores_garaje_db`,
      TIENDA_SERVICE_URL: BASE.tienda,
      CHATARRERIA_SERVICE_URL: BASE.chatarreria,
      SEED_ON_START: 'true',
    });

    startService('tienda-api', 'services/modulo-1-tienda/backend', {
      PORT: String(PORTS.tienda),
      MONGODB_URI: `${baseMongoUri}tienda_db`,
      GARAJE_SERVICE_URL: BASE.garaje,
      SEED_ON_START: 'true',
    });

    startService('chatarreria-api', 'services/modulo-2-chatarreria/backend', {
      PORT: String(PORTS.chatarreria),
      MONGODB_URI: `${baseMongoUri}chatarreria_db`,
      GARAJE_SERVICE_URL: BASE.garaje,
      SEED_ON_START: 'true',
    });

    startService('arena-api', 'services/modulo-4-arena/backend', {
      PORT: String(PORTS.arena),
      MONGODB_URI: `${baseMongoUri}arena_combate_db`,
      GARAJE_SERVICE_URL: BASE.garaje,
      CHATARRERIA_SERVICE_URL: BASE.chatarreria,
      SEED_ON_START: 'true',
    });

    await Promise.all([
      waitForHealth(BASE.garaje),
      waitForHealth(BASE.tienda),
      waitForHealth(BASE.chatarreria),
      waitForHealth(BASE.arena),
    ]);
  }, 60000);

  afterAll(async () => {
    for (const proc of childProcesses) {
      proc.kill('SIGTERM');
    }
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('expone las 40 APIs REST documentadas (10 exactas por módulo) y /health en los 4 servicios', async () => {
    const docs = await Promise.all([
      jsonFetch(`${BASE.tienda}/api-docs.json`),
      jsonFetch(`${BASE.chatarreria}/api-docs.json`),
      jsonFetch(`${BASE.garaje}/api-docs.json`),
      jsonFetch(`${BASE.arena}/api-docs.json`),
    ]);

    const countOps = (spec) =>
      Object.entries(spec.paths || {})
        .filter(([p]) => p.startsWith('/api/v1/'))
        .reduce(
          (acc, [, methods]) =>
            acc + Object.keys(methods).filter((m) => ['get', 'post', 'put', 'delete', 'patch'].includes(m)).length,
          0
        );

    const counts = docs.map((d) => {
      expect(d.status).toBe(200);
      return countOps(d.body);
    });

    expect(counts).toEqual([10, 10, 10, 10]);
  });

  it('ejecuta el flujo completo: Registro -> Compra Tienda -> Equipar -> Combate Best of 3 RNG -> Embargo <25% HP -> Premios +$300/+$100 -> Alta y Rescate en Chatarrería', async () => {
    // 1. Registrar 2 pilotos nuevos en Garaje (+$1,000 cada uno)
    const reg1 = await jsonFetch(`${BASE.garaje}/api/v1/jugadores/registro`, {
      method: 'POST',
      body: JSON.stringify({ nombre_usuario: 'E2E_TitanPilot' }),
    });
    expect(reg1.status).toBe(201);
    expect(reg1.body.saldo_inicial).toBe(1000);
    const j1Id = reg1.body.jugador_id;

    const reg2 = await jsonFetch(`${BASE.garaje}/api/v1/jugadores/registro`, {
      method: 'POST',
      body: JSON.stringify({ nombre_usuario: 'E2E_NudoPilot' }),
    });
    expect(reg2.status).toBe(201);
    const j2Id = reg2.body.jugador_id;

    // 2. Piloto 1 compra Laser Plasma X ($450) en Tienda Oficial -> descuenta saldo en Garaje y agrega pieza al inventario
    const compra = await jsonFetch(`${BASE.tienda}/api/v1/tienda/comprar`, {
      method: 'POST',
      body: JSON.stringify({
        jugador_id: j1Id,
        item_id: '650000000000000000000201',
      }),
    });
    expect(compra.status).toBe(201);
    expect(compra.body.monto_cobrado).toBe(450);

    const perfilJ1PostCompra = await jsonFetch(`${BASE.garaje}/api/v1/jugadores/${j1Id}`);
    expect(perfilJ1PostCompra.status).toBe(200);
    expect(perfilJ1PostCompra.body.saldo).toBe(550);

    // 3. Crear robots en Garaje y equipar el Laser Plasma X en Robot 1
    const robot1Res = await jsonFetch(`${BASE.garaje}/api/v1/jugadores/${j1Id}/robots`, {
      method: 'POST',
      body: JSON.stringify({
        nombre_robot: 'Titan-X',
        tipo_chasis: 'NUDO',
        fuerza_base: 25,
        defensa_base: 20,
        precio_original: 1000,
      }),
    });
    expect(robot1Res.status).toBe(201);
    const r1Id = robot1Res.body.robot_id;

    const equipRes = await jsonFetch(`${BASE.garaje}/api/v1/jugadores/${j1Id}/robots/${r1Id}/equipar`, {
      method: 'POST',
      body: JSON.stringify({
        item_id: '650000000000000000000201',
        accion: 'EQUIPAR',
      }),
    });
    expect(equipRes.status).toBe(200);
    expect(equipRes.body.nueva_fuerza).toBe(110); // 25 base + 85 laser

    // Robot 2: Chasis Nudo ($500) -> Fuerza 25, Defensa 20
    const robot2Res = await jsonFetch(`${BASE.garaje}/api/v1/jugadores/${j2Id}/robots`, {
      method: 'POST',
      body: JSON.stringify({
        nombre_robot: 'Chatarra-E2E',
        tipo_chasis: 'NUDO',
        fuerza_base: 25,
        defensa_base: 20,
        precio_original: 500,
      }),
    });
    expect(robot2Res.status).toBe(201);
    const r2Id = robot2Res.body.robot_id;

    // 4. Crear combate 1v1 en Arena y seleccionar alineación (Arena consulta stats reales desde Garaje!)
    const crearCombate = await jsonFetch(`${BASE.arena}/api/v1/arena/combates/crear`, {
      method: 'POST',
      body: JSON.stringify({
        jugador_1_id: j1Id,
        jugador_2_id: j2Id,
        formato: 'BEST_OF_3',
      }),
    });
    expect(crearCombate.status).toBe(201);
    const combateId = crearCombate.body.combate_id;

    const alin1 = await jsonFetch(`${BASE.arena}/api/v1/arena/combates/${combateId}/seleccionar-alineacion`, {
      method: 'POST',
      body: JSON.stringify({ jugador_id: j1Id, robots_seleccionados_ids: [r1Id] }),
    });
    expect(alin1.status).toBe(200);
    expect(alin1.body.listo).toBe(true);

    const alin2 = await jsonFetch(`${BASE.arena}/api/v1/arena/combates/${combateId}/seleccionar-alineacion`, {
      method: 'POST',
      body: JSON.stringify({ jugador_id: j2Id, robots_seleccionados_ids: [r2Id] }),
    });
    expect(alin2.status).toBe(200);
    expect(alin2.body.estado_combate).toBe('EN_CURSO');

    // 5. Ejecutar Asalto 1 reproduciendo el ejemplo numérico del PDF (RNG 0.85/0.40 -> 85.5 daño -> 14.5% HP)
    const asalto1 = await jsonFetch(`${BASE.arena}/api/v1/arena/combates/${combateId}/ejecutar-asalto`, {
      method: 'POST',
      body: JSON.stringify({
        numero_asalto: 1,
        rng_override: { t1_golpe: 0.85, t1_defensa: 0.4, t2_golpe: 0.1, t2_defensa: 0.9 },
      }),
    });
    expect(asalto1.status).toBe(200);
    expect(asalto1.body.dmg_j1).toBe(85.5);
    expect(asalto1.body.hp_j2).toBe(14.5);
    expect(asalto1.body.trigger_embargo_j2).toBe(true);

    // 6. Finalizar combate -> Webhooks automáticos: +$300 J1, +$100 J2, embargo de Chatarra-E2E en Garaje y alta por $36.25 en Chatarrería
    const fin = await jsonFetch(`${BASE.arena}/api/v1/arena/combates/${combateId}/finalizar`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    expect(fin.status).toBe(200);
    expect(fin.body.ganador).toBe(j1Id);
    expect(fin.body.premio_victoria).toBe(300);
    expect(fin.body.premio_participacion).toBe(100);
    expect(fin.body.embargos).toBe(true);

    // 7. Verificar saldos actualizados en Garaje (J1: 550 + 300 = 850, J2: 1000 + 100 = 1100)
    const perfilJ1Final = await jsonFetch(`${BASE.garaje}/api/v1/jugadores/${j1Id}`);
    const perfilJ2Final = await jsonFetch(`${BASE.garaje}/api/v1/jugadores/${j2Id}`);
    expect(perfilJ1Final.body.saldo).toBe(850);
    expect(perfilJ2Final.body.saldo).toBe(1100);

    // Verificar que Chatarra-E2E fue removido del garaje activo de J2 por embargo
    const garajeJ2 = await jsonFetch(`${BASE.garaje}/api/v1/jugadores/${j2Id}/garaje`);
    expect(garajeJ2.body.find((r) => r.robot_id === r2Id)).toBeUndefined();

    // 8. Verificar que Chatarra-E2E ingresó en Chatarrería con precio exacto $36.25 (500 * 50% * 14.5%)
    const invChatarreria = await jsonFetch(`${BASE.chatarreria}/api/v1/chatarreria/inventario`);
    expect(invChatarreria.status).toBe(200);
    const desecho = invChatarreria.body.find((i) => i.nombre === 'Chatarra-E2E');
    expect(desecho).toBeDefined();
    expect(desecho.hp_restante).toBe(14.5);
    expect(desecho.precio).toBe(36.25);

    // 9. Piloto 1 rescata la pieza desde Chatarrería ($36.25) -> saldo J1 pasa de 850 a 813.75
    const rescate = await jsonFetch(`${BASE.chatarreria}/api/v1/chatarreria/comprar`, {
      method: 'POST',
      body: JSON.stringify({ jugador_id: j1Id, chatarra_id: desecho._id }),
    });
    expect(rescate.status).toBe(200);
    expect(rescate.body.monto_pagado).toBe(36.25);

    const perfilJ1PostRescate = await jsonFetch(`${BASE.garaje}/api/v1/jugadores/${j1Id}`);
    expect(perfilJ1PostRescate.body.saldo).toBe(813.75);
  }, 30000);
});
