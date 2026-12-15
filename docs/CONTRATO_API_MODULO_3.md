# Contrato de Integración — Módulo 3: Garaje, Jugador y Finanzas (Luis Fuentes)

Guía de integración para los equipos de **Módulo 1 (Tienda Oficial)**, **Módulo 2 (La Chatarrería)** y **Módulo 4 (Arena de Combate)**.

- **Base URL local:** `http://localhost:3003`
- **Base URL en red Docker (`robots-net`):** `http://garaje-api:3003`
- **Swagger OpenAPI 3.0:** `http://localhost:3003/api-docs` (JSON en `/api-docs.json`)
- **CORS:** habilitado para cualquier origen (`*`) durante desarrollo e integración.

---

## IDs de Semilla Deterministas

Al arrancar (`SEED_ON_START=true`), `jugadores_garaje_db` crea dos pilotos listos para pruebas inter-módulo (también consultables por `slug`):

| Piloto | `jugador_id` (ObjectId) | Slug | Saldo inicial | Robot activo (`robot_id`) | Stats |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **PilotoAlpha** | `650000000000000000000001` | `piloto-alpha` | `$1,300` | `MEGABOT-9000` (`650000000000000000000101`) | Fuerza `110` (25+85), Defensa `140` (20+120), HP `100%` |
| **BotMaster** | `650000000000000000000002` | `bot-master` | `$1,000` | `CHATARRA-01` (`650000000000000000000102`) | Fuerza `25`, Defensa `20` (Chasis Nudo), HP `100%` |

---

## Endpoints que Deben Consumir los Demás Módulos

### Para Módulo 1 (Tienda Oficial — Yisheng)
1. **Consultar saldo del piloto:** `GET /api/v1/jugadores/:id`
2. **Cobrar compra y enviar ítem al inventario del Garaje:** `POST /api/v1/jugadores/:id/comprar-item`
   ```json
   {
     "origen": "TIENDA",
     "item_id": "650000000000000000000201",
     "monto": 450,
     "item_meta": {
       "nombre": "Laser Plasma X",
       "tipo": "ARMA",
       "fuerza": 85,
       "defensa": 0,
       "hp_actual": 100,
       "precio_original": 450
     }
   }
   ```
   - `200 OK`: `{ "nuevo_saldo": 850, "origen": "TIENDA", "item_id": "...", "item_agregado": {...}, "bancarrota": false }`
   - `400 Bad Request`: fondos insuficientes (la Tienda debe revertir stock).

### Para Módulo 2 (La Chatarrería — Integrante 2)
1. **Cobrar rescate de pieza/robot usado:** `POST /api/v1/jugadores/:id/comprar-item` con `"origen": "CHATARRERIA"`, `monto` devaluado y `item_meta` con el `hp_actual` restante.
2. **Cobrar tarifa de reacondicionamiento (`% HP`):** `PUT /api/v1/jugadores/:id/saldo`
   ```json
   {
     "tipo_operacion": "REPARACION",
     "monto": 52.5,
     "detalle": "Reacondicionamiento +10% HP"
   }
   ```

### Para Módulo 4 (Arena de Combate — Italo Visconti)
1. **Obtener robots del piloto para alineación:** `GET /api/v1/jugadores/:id/garaje` y `GET /api/v1/jugadores/:id/robots/:r_id`
2. **Inyectar premios post-combate (`+$300` ganador / `+$100` participante):** `PUT /api/v1/jugadores/:id/saldo`
   ```json
   {
     "tipo_operacion": "PREMIO_VICTORIA",
     "monto": 300
   }
   ```
   *(Para el participante usar `"tipo_operacion": "PREMIO_PARTICIPACION"` y `"monto": 100`.)*
3. **Notificar embargo automático cuando `HP < 25%`:** `POST /api/v1/jugadores/:id/embargo-piezas`
   ```json
   {
     "tipo_embargo": "ROBOT",
     "robot_id": "650000000000000000000102",
     "piezas_afectadas_ids": []
   }
   ```
   - `200 OK`: `{ "status": "EMBARGADO", "tipo_embargo": "ROBOT", "robot_id": "...", "items_removidos": [...], "bancarrota": false }`

---

## Navegación Cruzada entre Frontends

El frontend del Garaje (`http://localhost:4203`) lee y propaga el parámetro `?jugador_id=<id>` en todos los enlaces hacia los módulos externos y sincroniza el piloto en `localStorage['robots_jugador_id']`.
