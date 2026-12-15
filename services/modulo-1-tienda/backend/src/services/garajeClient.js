export class GarajeClientError extends Error {
  constructor(message, status = 502, details = null) {
    super(message);
    this.name = 'GarajeClientError';
    this.status = status;
    this.details = details;
  }
}

export function createGarajeClient(baseUrl) {
  return {
    async procesarCompra({ jugadorId, itemId, monto, itemMeta }) {
      const resolvedBaseUrl = (
        baseUrl ||
        process.env.GARAJE_SERVICE_URL ||
        'http://localhost:3003'
      ).replace(/\/+$/, '');

      const url = `${resolvedBaseUrl}/api/v1/jugadores/${encodeURIComponent(
        jugadorId
      )}/comprar-item`;

      let response;
      try {
        response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            origen: 'TIENDA',
            item_id: itemId,
            monto,
            item_meta: itemMeta,
          }),
          signal: AbortSignal.timeout(5000),
        });
      } catch (err) {
        const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
        throw new GarajeClientError(
          isTimeout
            ? 'Tiempo de espera agotado al comunicar con el servicio de Garaje'
            : 'No se pudo conectar con el servicio de Garaje',
          502,
          { cause: err?.message }
        );
      }

      const rawText = await response.text();
      let payload = {};
      if (rawText) {
        try {
          payload = JSON.parse(rawText);
        } catch {
          payload = { mensaje: rawText };
        }
      }

      if (!response.ok) {
        const status =
          response.status >= 400 && response.status < 500 ? response.status : 502;
        const message =
          payload.error ||
          payload.mensaje ||
          `El servicio de Garaje rechazó la operación (HTTP ${response.status})`;
        throw new GarajeClientError(message, status, payload);
      }

      return payload;
    },
  };
}

export const defaultGarajeClient = createGarajeClient();
