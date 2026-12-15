# Contrato Maestro de Integración — 40 APIs REST

Este documento define las constantes compartidas, IDs de semilla deterministas y firmas de los 4 microservicios autónomos.

## IDs de Semilla Deterministas (MongoDB ObjectId)

Para facilitar pruebas inter-módulo y la navegación inmediata entre los 4 frontends sin pasos manuales previos:

| Entidad | ID Determinista | Alias / Slug | Descripción |
| :--- | :--- | :--- | :--- |
| PilotoAlpha | `650000000000000000000001` | `piloto-alpha` | Saldo inicial `$1,300`, robot activo `MEGABOT-9000` (Fuerza 110, Defensa 140) |
| BotMaster | `650000000000000000000002` | `bot-master` | Saldo inicial `$1,000`, robot activo `CHATARRA-01` (Chasis Nudo: Fuerza 25, Defensa 20) |
| Robot MEGABOT-9000 | `650000000000000000000101` | — | Chasis base (25 F / 20 D) + `Laser Plasma X` (+85 F) + `Escudo Titan T1` (+120 D) |
| Robot CHATARRA-01 | `650000000000000000000102` | — | Chasis Nudo base (25 F / 20 D, sin accesorios) |
| Item Laser Plasma X | `650000000000000000000201` | — | Arma, `$450`, Fuerza +85, Defensa 0 |
| Item Escudo Titan T1 | `650000000000000000000202` | — | Escudo, `$600`, Fuerza 0, Defensa +120 |
| Item Chasis Pesado V2 | `650000000000000000000203` | — | Chasis, `$1,200`, Fuerza +40, Defensa +35 |

## Puertos y URLs

| Módulo | Backend API | Swagger Docs | Frontend Angular | MongoDB (Host) |
| :--- | :--- | :--- | :--- | :--- |
| 1. Tienda Oficial | `http://localhost:3001` | `/api-docs` | `http://localhost:4201` | `localhost:27018/tienda_db` |
| 2. La Chatarrería | `http://localhost:3002` | `/api-docs` | `http://localhost:4202` | `localhost:27019/chatarreria_db` |
| 3. Garaje y Finanzas | `http://localhost:3003` | `/api-docs` | `http://localhost:4203` | `localhost:27020/jugadores_garaje_db` |
| 4. Arena de Combate | `http://localhost:3004` | `/api-docs` | `http://localhost:4204` | `localhost:27021/arena_combate_db` |

## Reglas de Integración (Patrón 1: HTTP Directo / Webhooks)

1. **Compra en Tienda Oficial (`POST /api/v1/tienda/comprar`)**:
   - Verifica ítem activo y `stock > 0`.
   - Aplica cupón opcional (`codigo_cupon`) si es válido y no expiró.
   - Llama a Garaje `POST /api/v1/jugadores/:jugador_id/comprar-item` con `{ origen: 'TIENDA', item_id, monto, item_meta }`.
   - Si Garaje responde `200`, descuenta stock y registra la transacción. Si Garaje rechaza por fondos insuficientes (`400`), aborta sin alterar stock.

2. **Compra / Rescate en Chatarrería (`POST /api/v1/chatarreria/comprar`)**:
   - Verifica que el ítem de chatarra esté `DISPONIBLE`.
   - Llama a Garaje `POST /api/v1/jugadores/:jugador_id/comprar-item` con `{ origen: 'CHATARRERIA', item_id, monto, item_meta }`.
   - Marca el ítem como `VENDIDO` y actualiza ingresos totales.

3. **Cierre de Combate en Arena (`POST /api/v1/arena/combates/:id/finalizar`)**:
   - Inyecta premios en Garaje:
     - Ganador: `PUT /api/v1/jugadores/:ganador_id/saldo` (`{ tipo_operacion: 'PREMIO_VICTORIA', monto: 300 }`)
     - Participante: `PUT /api/v1/jugadores/:perdedor_id/saldo` (`{ tipo_operacion: 'PREMIO_PARTICIPACION', monto: 100 }`)
   - Si algún robot (o pieza) finaliza con `hp_actual < 25`:
     - Garaje: `POST /api/v1/jugadores/:dueno_id/embargo-piezas` (`{ tipo_embargo: 'ROBOT', robot_id, piezas_afectadas_ids }`)
     - Chatarrería: `POST /api/v1/chatarreria/recepcion-desecho` (`{ origen: 'COMBATE_ARENA', tipo: 'ROBOT', dueno_anterior_id, nombre_robot, hp_final, precio_original, combate_origen, foto_estado_url, fuerza, defensa }`)
     - Chatarrería aplica `precio_chatarra = round2(precio_original * 0.50 * (hp_final / 100))`.
