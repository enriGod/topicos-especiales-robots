/**
 * Cliente HTTP hacia Módulo 3: Garaje y Finanzas.
 */

export function createGarajeClient(explicitBaseUrl) {
  function resolveBaseUrl() {
    return (explicitBaseUrl || process.env.GARAJE_SERVICE_URL || 'http://localhost:3003').replace(
      /\/+$/,
      ''
    );
  }

  async function requestJson(url, options) {
    let response;
    try {
      response = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {}),
        },
        signal: AbortSignal.timeout(5000),
      });
    } catch (err) {
      const error = new Error(`Error de comunicación con servicio Garaje: ${err.message}`);
      error.status = 502;
      error.code = 'GARAJE_UNREACHABLE';
      throw error;
    }

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      const error = new Error(
        payload.error || payload.mensaje || `Garaje rechazó la operación (HTTP ${response.status})`
      );
      error.status = response.status;
      error.details = payload;
      throw error;
    }

    return payload;
  }

  async function procesarCompra({ jugadorId, itemId, monto, itemMeta }) {
    const baseUrl = resolveBaseUrl();
    const url = `${baseUrl}/api/v1/jugadores/${encodeURIComponent(jugadorId)}/comprar-item`;

    return requestJson(url, {
      method: 'POST',
      body: JSON.stringify({
        origen: 'CHATARRERIA',
        item_id: String(itemId),
        monto: Number(monto),
        item_meta: itemMeta,
      }),
    });
  }

  async function actualizarSaldo({ jugadorId, tipoOperacion = 'REPARACION', monto }) {
    const baseUrl = resolveBaseUrl();
    const url = `${baseUrl}/api/v1/jugadores/${encodeURIComponent(jugadorId)}/saldo`;

    return requestJson(url, {
      method: 'PUT',
      body: JSON.stringify({
        tipo_operacion: tipoOperacion,
        monto: Math.abs(Number(monto)),
      }),
    });
  }

  return {
    procesarCompra,
    actualizarSaldo,
  };
}

export const defaultGarajeClient = createGarajeClient();
export default defaultGarajeClient;
