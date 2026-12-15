const DEFAULT_TIMEOUT_MS = 5000;

function trimTrailingSlash(url) {
  return String(url || '').replace(/\/+$/, '');
}

async function parseJsonSafe(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

/**
 * Crea el orquestador HTTP de webhooks (Patrón 1: HTTP Directo / Webhooks).
 * Diseñado como una interfaz limpia (EventPublisher / externalClients) para
 * inyectar mocks en pruebas o migrar sin fricción al Patrón 2 (Redis/RabbitMQ).
 */
export function createExternalClients({
  garajeBaseUrl,
  chatarreriaBaseUrl,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) {
  const resolveGarajeUrl = () =>
    trimTrailingSlash(garajeBaseUrl || process.env.GARAJE_SERVICE_URL || 'http://localhost:3003');
  const resolveChatarreriaUrl = () =>
    trimTrailingSlash(
      chatarreriaBaseUrl || process.env.CHATARRERIA_SERVICE_URL || 'http://localhost:3002'
    );

  async function requestJson({ servicio, metodo, url, payload }) {
    try {
      const options = {
        method: metodo,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(timeoutMs),
      };

      if (payload !== undefined) {
        options.body = JSON.stringify(payload);
      }

      const response = await fetchImpl(url, options);
      const data = await parseJsonSafe(response);

      return {
        servicio,
        metodo,
        endpoint: url,
        ok: response.ok,
        status: response.status,
        payload,
        data,
        error: response.ok ? null : data?.error || data?.mensaje || `HTTP ${response.status}`,
      };
    } catch (error) {
      return {
        servicio,
        metodo,
        endpoint: url,
        ok: false,
        status: 0,
        payload,
        data: null,
        error: error?.message || 'Error de conexión con servicio externo',
      };
    }
  }

  return {
    /**
     * Consulta los datos de un jugador y su robot en el Módulo 3 (Garaje).
     */
    async obtenerJugadorYRobot(jugadorId, robotId) {
      const base = resolveGarajeUrl();
      const jugadorUrl = `${base}/api/v1/jugadores/${encodeURIComponent(jugadorId)}`;
      const robotUrl = robotId
        ? `${base}/api/v1/jugadores/${encodeURIComponent(jugadorId)}/robots/${encodeURIComponent(robotId)}`
        : `${base}/api/v1/jugadores/${encodeURIComponent(jugadorId)}/garaje`;

      const [jugadorRes, robotRes] = await Promise.all([
        requestJson({ servicio: 'GARAJE', metodo: 'GET', url: jugadorUrl }),
        requestJson({ servicio: 'GARAJE', metodo: 'GET', url: robotUrl }),
      ]);

      const robotData = Array.isArray(robotRes.data) ? robotRes.data[0] || null : robotRes.data;

      if (!robotRes.ok || !robotData) {
        return {
          ok: false,
          status: robotRes.status || jugadorRes.status || 0,
          jugador: jugadorRes.ok ? jugadorRes.data : null,
          robot: null,
          error: robotRes.error || 'No se pudo obtener el robot desde el Garaje',
        };
      }

      return {
        ok: true,
        status: 200,
        jugador: jugadorRes.ok ? jugadorRes.data : null,
        robot: robotData,
        error: null,
      };
    },

    /**
     * Inyecta premio de victoria (+$300) o participación (+$100) en el Módulo 3 (Garaje).
     */
    async inyectarSaldo(jugadorId, tipoOperacion, monto) {
      const base = resolveGarajeUrl();
      const url = `${base}/api/v1/jugadores/${encodeURIComponent(jugadorId)}/saldo`;
      const payload = {
        tipo_operacion: tipoOperacion,
        monto: Number(monto),
      };

      return requestJson({
        servicio: 'GARAJE',
        metodo: 'PUT',
        url,
        payload,
      });
    },

    /**
     * Notifica embargo por HP < 25% al Módulo 3 (Garaje) para remoción inmediata del inventario.
     */
    async notificarEmbargoGaraje(jugadorId, payload) {
      const base = resolveGarajeUrl();
      const url = `${base}/api/v1/jugadores/${encodeURIComponent(jugadorId)}/embargo-piezas`;

      return requestJson({
        servicio: 'GARAJE',
        metodo: 'POST',
        url,
        payload,
      });
    },

    /**
     * Registra el robot o pieza embargada en el Módulo 2 (La Chatarrería).
     */
    async notificarDesechoChatarreria(payload) {
      const base = resolveChatarreriaUrl();
      const url = `${base}/api/v1/chatarreria/recepcion-desecho`;

      return requestJson({
        servicio: 'CHATARRERIA',
        metodo: 'POST',
        url,
        payload,
      });
    },
  };
}

export const defaultExternalClients = createExternalClients();
export default defaultExternalClients;
