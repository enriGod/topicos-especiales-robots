# Sistema Distribuido de Batallas de Robots Virtuales en Línea

Arquitectura de microservicios compuesta por **4 módulos autónomos** con **Node.js (Express + Mongoose)**, **4 frontends Angular 19**, **4 bases de datos MongoDB independientes** y **40 APIs REST** (exactamente 10 por módulo), completamente orquestada con **Docker Compose**.

## Mapa de Módulos y Puertos

| Módulo | Responsable | Base de Datos | Backend API | Swagger OpenAPI | Frontend Angular |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Tienda Oficial** | Yisheng | `tienda_db` (`localhost:27018`) | `http://localhost:3001` | `http://localhost:3001/api-docs` | `http://localhost:4201` |
| **2. La Chatarrería** | Integrante 2 | `chatarreria_db` (`localhost:27019`) | `http://localhost:3002` | `http://localhost:3002/api-docs` | `http://localhost:4202` |
| **3. Garaje y Finanzas** | Luis Fuentes | `jugadores_garaje_db` (`localhost:27020`) | `http://localhost:3003` | `http://localhost:3003/api-docs` | `http://localhost:4203` |
| **4. Arena de Combate** | Italo Visconti | `arena_combate_db` (`localhost:27021`) | `http://localhost:3004` | `http://localhost:3004/api-docs` | `http://localhost:4204` |

## Arranque Rápido con Docker

```bash
docker compose up --build
```

Para detener y limpiar volúmenes:

```bash
docker compose down -v
```

Al iniciar, cada microservicio ejecuta su semilla idempotente (`SEED_ON_START=true`) con datos listos para probar los 4 portales inmediatamente (`PilotoAlpha` con `MEGABOT-9000` y `BotMaster` con `CHATARRA-01`).

## Pruebas Automatizadas (Unitarias e Integración E2E)

Cada backend utiliza **Vitest + Supertest + mongodb-memory-server**, por lo que toda la suite se ejecuta sin necesidad de levantar MongoDB manualmente:

```bash
# Todas las pruebas unitarias y de APIs de los 4 módulos
npm run test:unit

# Prueba End-to-End inter-módulo (levanta los 4 microservicios reales y valida webhooks HTTP)
npm run test:e2e

# Compilación de producción de los 4 frontends Angular 19
npm run build:frontends
```

## Patrón de Comunicación Inter-Módulo

Se implementa el **Patrón 1 (HTTP Directo / Webhooks síncronos)** encapsulado detrás de clientes inyectables:
- **Tienda / Chatarrería → Garaje:** `POST /api/v1/jugadores/:id/comprar-item` (con validación de saldo y rollback de stock en Tienda si falla el cobro).
- **Arena → Garaje:** `PUT /api/v1/jugadores/:id/saldo` (`+$300` ganador, `+$100` participante) y `POST /api/v1/jugadores/:id/embargo-piezas` si un robot o pieza termina con `HP < 25%`.
- **Arena → Chatarrería:** `POST /api/v1/chatarreria/recepcion-desecho`, aplicando automáticamente la fórmula de devaluación `PrecioBase × 50% × (HP_final / 100)`.

## Contratos y Reglas de Negocio

Consulta el detalle de IDs deterministas, endpoints y flujos en [docs/CONTRATOS_INTEGRACION.md](docs/CONTRATOS_INTEGRACION.md).
