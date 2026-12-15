export const openapiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Módulo 1: Tienda Oficial API',
    version: '1.0.0',
    description:
      'Microservicio autónomo de la Tienda Oficial de Robots, Armas, Escudos, Chasis y Accesorios. Gestiona catálogo, cupones promocionales, transacciones y estadísticas, integrándose con el Módulo 3 (Garaje y Finanzas) para debitar saldo y asignar ítems al inventario del piloto.',
  },
  servers: [
    {
      url: 'http://localhost:3001',
      description: 'Servidor local Módulo 1 - Tienda Oficial',
    },
  ],
  tags: [
    { name: 'Catálogo', description: 'Gestión CRUD de ítems oficiales' },
    { name: 'Compras', description: 'Proceso de compra integrado con Garaje' },
    { name: 'Transacciones', description: 'Historial global y por piloto' },
    { name: 'Promociones', description: 'Gestión de cupones de descuento' },
    { name: 'Estadísticas', description: 'Métricas de ventas de la tienda' },
  ],
  paths: {
    '/api/v1/tienda/items': {
      get: {
        tags: ['Catálogo'],
        summary: 'Listar ítems activos del catálogo',
        description:
          'Devuelve todos los ítems activos disponibles en la tienda con filtros opcionales por tipo, búsqueda libre y etiqueta.',
        parameters: [
          {
            name: 'tipo',
            in: 'query',
            description: 'Filtrar por categoría de ítem',
            schema: { type: 'string', enum: ['ARMA', 'ESCUDO', 'CHASIS', 'ACCESORIO'] },
          },
          {
            name: 'q',
            in: 'query',
            description: 'Texto de búsqueda por nombre, descripción o etiquetas',
            schema: { type: 'string' },
          },
          {
            name: 'tag',
            in: 'query',
            description: 'Filtrar por etiqueta específica',
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: {
            description: 'Listado de ítems activos',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/ItemCatalogo' },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['Catálogo'],
        summary: 'Crear un nuevo ítem en el catálogo',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ItemInput' },
            },
          },
        },
        responses: {
          201: {
            description: 'Ítem creado correctamente',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ItemCatalogo' },
              },
            },
          },
          400: {
            description: 'Datos inválidos',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/tienda/items/{id}': {
      get: {
        tags: ['Catálogo'],
        summary: 'Obtener detalle de un ítem por ID',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'ObjectId del ítem',
            schema: { type: 'string', example: '650000000000000000000201' },
          },
        ],
        responses: {
          200: {
            description: 'Detalle completo del ítem con bloque de atributos',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ItemDetalle' },
              },
            },
          },
          400: {
            description: 'ID inválido',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          404: {
            description: 'Ítem no encontrado',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
      put: {
        tags: ['Catálogo'],
        summary: 'Actualizar atributos, precio o stock de un ítem',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', example: '650000000000000000000201' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ItemUpdateInput' },
            },
          },
        },
        responses: {
          200: {
            description: 'Ítem actualizado',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ItemCatalogo' },
              },
            },
          },
          400: {
            description: 'Datos o ID inválidos',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          404: {
            description: 'Ítem no encontrado',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
      delete: {
        tags: ['Catálogo'],
        summary: 'Desactivar lógicamente un ítem (soft delete)',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', example: '650000000000000000000201' },
          },
        ],
        responses: {
          200: {
            description: 'Ítem desactivado',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    mensaje: { type: 'string', example: 'Item desactivado' },
                    item_id: { type: 'string', example: '650000000000000000000201' },
                  },
                },
              },
            },
          },
          400: {
            description: 'ID inválido',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          404: {
            description: 'Ítem no encontrado',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/tienda/comprar': {
      post: {
        tags: ['Compras'],
        summary: 'Ejecutar compra de un ítem con integración a Garaje',
        description:
          'Valida ítem activo y stock disponible, aplica cupón opcional válido, reserva stock atómicamente, invoca al Módulo 3 (Garaje) para debitar saldo y registrar el ítem en el inventario, y revierte el stock automáticamente si Garaje rechaza o falla.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CompraInput' },
            },
          },
        },
        responses: {
          201: {
            description: 'Compra completada y registrada',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CompraResponse' },
              },
            },
          },
          400: {
            description: 'Stock agotado, cupón inválido/expirado o saldo insuficiente en Garaje',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          404: {
            description: 'Ítem o piloto no encontrado',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          502: {
            description: 'Fallo de comunicación con el microservicio de Garaje',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/tienda/transacciones': {
      get: {
        tags: ['Transacciones'],
        summary: 'Listar historial global de ventas ordenado descendentemente',
        parameters: [
          {
            name: 'limit',
            in: 'query',
            description: 'Cantidad máxima de registros a devolver',
            schema: { type: 'integer', minimum: 1, maximum: 500 },
          },
        ],
        responses: {
          200: {
            description: 'Historial global de transacciones',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/Transaccion' },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/tienda/transacciones/jugador/{id}': {
      get: {
        tags: ['Transacciones'],
        summary: 'Consultar historial de compras de un piloto',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'ID del jugador/piloto',
            schema: { type: 'string', example: '650000000000000000000001' },
          },
        ],
        responses: {
          200: {
            description: 'Transacciones del piloto ordenadas de más reciente a más antigua',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/Transaccion' },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/tienda/promociones': {
      post: {
        tags: ['Promociones'],
        summary: 'Crear un cupón promocional de descuento',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/PromocionInput' },
            },
          },
        },
        responses: {
          201: {
            description: 'Cupón promocional creado',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Promocion' },
              },
            },
          },
          400: {
            description: 'Datos inválidos (porcentaje fuera de 1..90 o fecha inválida)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          409: {
            description: 'Ya existe un cupón con el mismo código',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/tienda/estadisticas/top': {
      get: {
        tags: ['Estadísticas'],
        summary: 'Ranking de ítems más vendidos (agregación MongoDB)',
        parameters: [
          {
            name: 'limit',
            in: 'query',
            description: 'Número máximo de ítems en el ranking (default 10)',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 },
          },
        ],
        responses: {
          200: {
            description: 'Top ítems por unidades vendidas e ingresos totales',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/TopItemEstadistica' },
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      ItemCatalogo: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '650000000000000000000201' },
          nombre: { type: 'string', example: 'Laser Plasma X' },
          tipo: {
            type: 'string',
            enum: ['ARMA', 'ESCUDO', 'CHASIS', 'ACCESORIO'],
            example: 'ARMA',
          },
          precio: { type: 'number', example: 450 },
          fuerza: { type: 'number', example: 85 },
          defensa: { type: 'number', example: 0 },
          stock: { type: 'integer', example: 15 },
          descripcion: {
            type: 'string',
            example: 'Cañón láser de plasma de alta energía con haz concentrado.',
          },
          imagen_url: {
            type: 'string',
            example: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=laser-plasma-x',
          },
          tags: {
            type: 'array',
            items: { type: 'string' },
            example: ['plasma', 'energia', 'alto-dano'],
          },
        },
      },
      ItemDetalle: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '650000000000000000000201' },
          nombre: { type: 'string', example: 'Laser Plasma X' },
          tipo: {
            type: 'string',
            enum: ['ARMA', 'ESCUDO', 'CHASIS', 'ACCESORIO'],
            example: 'ARMA',
          },
          precio: { type: 'number', example: 450 },
          stock: { type: 'integer', example: 15 },
          descripcion: {
            type: 'string',
            example: 'Cañón láser de plasma de alta energía con haz concentrado.',
          },
          atributos: {
            type: 'object',
            properties: {
              fuerza: { type: 'number', example: 85 },
              defensa: { type: 'number', example: 0 },
            },
          },
          imagen_url: {
            type: 'string',
            example: 'https://api.dicebear.com/9.x/bottts-neutral/svg?seed=laser-plasma-x',
          },
          tags: {
            type: 'array',
            items: { type: 'string' },
            example: ['plasma', 'energia', 'alto-dano'],
          },
        },
      },
      ItemInput: {
        type: 'object',
        required: ['nombre', 'tipo', 'precio'],
        properties: {
          nombre: { type: 'string', example: 'Lanza Electro-Pulso' },
          tipo: {
            type: 'string',
            enum: ['ARMA', 'ESCUDO', 'CHASIS', 'ACCESORIO'],
            example: 'ARMA',
          },
          precio: { type: 'number', minimum: 0, example: 520 },
          fuerza: { type: 'number', minimum: 0, default: 0, example: 92 },
          defensa: { type: 'number', minimum: 0, default: 0, example: 5 },
          stock: { type: 'integer', minimum: 0, default: 10, example: 12 },
          imagen_url: { type: 'string', example: 'https://example.com/lanza.svg' },
          descripcion: { type: 'string', example: 'Arma cuerpo a cuerpo electrificada.' },
          tags: { type: 'array', items: { type: 'string' }, example: ['electrico', 'melee'] },
        },
      },
      ItemUpdateInput: {
        type: 'object',
        properties: {
          nombre: { type: 'string' },
          precio: { type: 'number', minimum: 0 },
          stock: { type: 'integer', minimum: 0 },
          fuerza: { type: 'number', minimum: 0 },
          defensa: { type: 'number', minimum: 0 },
          imagen_url: { type: 'string' },
          descripcion: { type: 'string' },
          tags: { type: 'array', items: { type: 'string' } },
          activo: { type: 'boolean' },
        },
      },
      CompraInput: {
        type: 'object',
        required: ['jugador_id', 'item_id'],
        properties: {
          jugador_id: { type: 'string', example: '650000000000000000000001' },
          item_id: { type: 'string', example: '650000000000000000000201' },
          codigo_cupon: { type: 'string', example: 'ROBOTS15' },
        },
      },
      CompraResponse: {
        type: 'object',
        properties: {
          orden_id: { type: 'string', example: 'ORD-M3K8L1-A4F9C2' },
          estado: { type: 'string', example: 'COMPLETADA' },
          monto_cobrado: { type: 'number', example: 382.5 },
          descuento_aplicado: { type: 'number', example: 67.5 },
          item_nombre: { type: 'string', example: 'Laser Plasma X' },
          nuevo_saldo: { type: 'number', nullable: true, example: 917.5 },
        },
      },
      Transaccion: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          orden_id: { type: 'string', example: 'ORD-SEED-0001' },
          jugador_id: { type: 'string', example: '650000000000000000000001' },
          item_id: { type: 'string', example: '650000000000000000000201' },
          item_nombre: { type: 'string', example: 'Laser Plasma X' },
          monto: { type: 'number', example: 450 },
          descuento_aplicado: { type: 'number', example: 0 },
          codigo_cupon: { type: 'string', nullable: true, example: null },
          estado: { type: 'string', example: 'COMPLETADA' },
          fecha: { type: 'string', format: 'date-time' },
        },
      },
      PromocionInput: {
        type: 'object',
        required: ['codigo', 'porcentaje', 'valido_hasta'],
        properties: {
          codigo: { type: 'string', example: 'ARENA20' },
          porcentaje: { type: 'number', minimum: 1, maximum: 90, example: 20 },
          valido_hasta: {
            type: 'string',
            format: 'date-time',
            example: '2028-12-31T23:59:59.000Z',
          },
          activa: { type: 'boolean', default: true },
        },
      },
      Promocion: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          codigo: { type: 'string', example: 'ROBOTS15' },
          porcentaje: { type: 'number', example: 15 },
          valido_hasta: { type: 'string', format: 'date-time' },
          activa: { type: 'boolean', example: true },
        },
      },
      TopItemEstadistica: {
        type: 'object',
        properties: {
          item_id: { type: 'string', example: '650000000000000000000201' },
          nombre: { type: 'string', example: 'Laser Plasma X' },
          total_vendidos: { type: 'integer', example: 5 },
          ingresos_totales: { type: 'number', example: 2182.5 },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string', example: 'Stock agotado para este ítem' },
          detalle: { type: 'object', nullable: true },
        },
      },
    },
  },
};

export default openapiSpec;
