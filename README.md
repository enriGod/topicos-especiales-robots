# Módulo 3: Garaje, Jugador y Finanzas — Luis Fuentes

Microservicio autónomo correspondiente al **Módulo 3** del *Sistema Distribuido de Batallas de Robots Virtuales en Línea*, desarrollado con **Node.js (Express + Mongoose)**, **Angular 19**, **MongoDB (`jugadores_garaje_db`)** y **Docker Compose**, diseñado para integrarse de forma transparente con los módulos desarrollados por el resto del equipo:

- **Módulo 1 — Tienda Oficial** (Yisheng)
- **Módulo 2 — La Chatarrería** (Integrante 2)
- **Módulo 4 — Arena de Combate** (Italo Visconti)

## Puertos y Servicios

| Servicio | Contenedor | Puerto | Descripción |
| :--- | :--- | :--- | :--- |
| **Frontend Angular 19** | `robots-garaje-web` | `http://localhost:4203` | Panel del Piloto, Billetera, Ensamblador 2D/3D e Integración |
| **Backend Node.js (10 APIs)** | `robots-garaje-api` | `http://localhost:3003` | API REST + Swagger UI (`/api-docs`) + Health (`/health`) |
| **Base de Datos MongoDB** | `robots-mongo-garaje` | `localhost:27020` | Base de datos independiente `jugadores_garaje_db` |

## Arranque Rápido con Docker

```bash
docker compose up --build -d
```

Luego abre:
- **Interfaz del Garaje:** http://localhost:4203
- **Documentación interactiva Swagger (10 APIs):** http://localhost:3003/api-docs
- **Healthcheck:** http://localhost:3003/health

Para detener los contenedores:

```bash
docker compose down
```

## Cómo Unirlo con los Módulos de tus Compañeros

1. **Red Docker compartida:** este `docker-compose.yml` crea la red nombrada `robots-net`. Si tus compañeros conectan sus servicios (`tienda-api:3001`, `chatarreria-api:3002`, `arena-api:3004`) a `robots-net`, el proxy reverso y las llamadas HTTP inter-módulo funcionan automáticamente.
2. **En máquinas distintas (LAN / URLs externas):**
   - Copia `.env.example` a `.env` y define `TIENDA_SERVICE_URL`, `CHATARRERIA_SERVICE_URL` y `ARENA_SERVICE_URL`.
   - En la interfaz web (`http://localhost:4203`), pulsa **Integración** en la cabecera para configurar en caliente las URLs de los frontends de Tienda, Chatarrería y Arena sin recompilar; los enlaces conservan automáticamente `?jugador_id=<id>`.
3. **Contrato formal para el equipo:** consulta todos los endpoints, payloads, códigos HTTP y ejemplos `curl` en [docs/CONTRATO_API_MODULO_3.md](docs/CONTRATO_API_MODULO_3.md).

## Las 10 APIs REST del Módulo 3

| # | Método | Endpoint | Consumidor principal |
| :-: | :--- | :--- | :--- |
| 1 | `POST` | `/api/v1/jugadores/registro` | Frontend Garaje |
| 2 | `GET` | `/api/v1/jugadores/:id` | Garaje, Tienda, Chatarrería, Arena |
| 3 | `PUT` | `/api/v1/jugadores/:id/saldo` | Arena (`+$300` / `+$100`), Chatarrería (`REPARACION`), Garaje |
| 4 | `GET` | `/api/v1/jugadores/:id/garaje` | Garaje, Arena (selección de alineación) |
| 5 | `POST` | `/api/v1/jugadores/:id/robots` | Frontend Garaje |
| 6 | `GET` | `/api/v1/jugadores/:id/robots/:r_id` | Garaje, Arena (estadísticas para RNG) |
| 7 | `POST` | `/api/v1/jugadores/:id/robots/:r_id/equipar` | Frontend Garaje |
| 8 | `DELETE` | `/api/v1/jugadores/:id/robots/:r_id` | Frontend Garaje |
| 9 | `POST` | `/api/v1/jugadores/:id/embargo-piezas` | Arena (webhook automático por `HP < 25%`) |
| 10 | `POST` | `/api/v1/jugadores/:id/comprar-item` | Tienda Oficial y La Chatarrería (hub de cobro e inventario) |

## Pruebas Automatizadas y Compilación Local

```bash
# Pruebas unitarias, de las 10 APIs y de contratos de integración externa
npm test

# Compilación de producción del frontend Angular 19
npm run build:frontend
```
