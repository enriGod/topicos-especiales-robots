export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Módulo 2: La Chatarrería (Reciclaje & Desguace) API',
    version: '1.0.0',
    description:
      'Microservicio autónomo de reciclaje, recepción de embargos por daño (<25% HP), devaluación automática (-50% base + HP restante), reacondicionamiento, subastas y desguace.',
  },
  servers: [
    {
      url: 'http://localhost:3002',
      description: 'Servidor local Módulo 2',
    },
  ],
  tags: [
    { name: 'Sistema', description: 'Salud y estado del servicio' },
    { name: 'Inventario', description: 'Consulta de remates y piezas recicladas' },
    { name: 'Embargos', description: 'Recepción de desechos y trazabilidad de embargos' },
    { name: 'Operaciones', description: 'Rescate, reacondicionamiento y desguace' },
    { name: 'Subastas', description: 'Subastas activas de robots embargados' },
    { name: 'Estadísticas', description: 'Métricas globales de reciclaje e ingresos' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Sistema'],
        summary: 'Verificación de salud del microservicio',
        responses: {
          200: {
            description: 'Servicio operativo',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'ok' },
                    service: { type: 'string', example: 'modulo-2-chatarreria' },
                    timestamp: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/chatarreria/inventario': {
      get: {
        tags: ['Inventario'],
        summary: 'Listar desecho/remates disponibles en La Chatarrería',
        parameters: [
          {
            name: 'tipo',
            in: 'query',
            description: 'Filtrar por tipo de ítem (ARMA, ESCUDO, CHASIS, ROBOT, PIEZA)',
            schema: {
              type: 'string',
              enum: ['ARMA', 'ESCUDO', 'CHASIS', 'ROBOT', 'PIEZA'],
            },
          },
          {
            name: 'q',
            in: 'query',
            description: 'Búsqueda por nombre, ex-dueño u origen',
            schema: { type: 'string' },
          },
          {
            name: 'incluir_todos',
            in: 'query',
            description: 'Si es true, incluye ítems VENDIDO, DESGUAZADO y EN_SUBASTA',
            schema: { type: 'boolean', default: false },
          },
        ],
        responses: {
          200: {
            description: 'Lista de ítems de chatarra',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/ChatarraItem' },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/chatarreria/inventario/{id}': {
      get: {
        tags: ['Inventario'],
        summary: 'Consultar historial técnico detallado de una pieza usada',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'ObjectId del ítem en La Chatarrería',
            schema: { type: 'string', example: '650000000000000000000301' },
          },
        ],
        responses: {
          200: {
            description: 'Historial técnico del ítem',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ChatarraItemDetalle' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/v1/chatarreria/recepcion-desecho': {
      post: {
        tags: ['Embargos'],
        summary: 'Webhook receptor de embargo por HP < 25% o bancarrota',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RecepcionDesechoRequest' },
            },
          },
        },
        responses: {
          201: {
            description: 'Desecho recibido, devaluado e ingresado a La Chatarrería',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RecepcionDesechoResponse' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/v1/chatarreria/comprar': {
      post: {
        tags: ['Operaciones'],
        summary: 'Rescatar/comprar una pieza o robot usado',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ComprarRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Ítem rescatado y cobrado vía Módulo 3 (Garaje)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ComprarResponse' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
          502: { $ref: '#/components/responses/BadGateway' },
        },
      },
    },
    '/api/v1/chatarreria/reacondicionar': {
      post: {
        tags: ['Operaciones'],
        summary: 'Pagar tarifa para reparar porcentaje de HP y recalcular valor',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ReacondicionarRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Ítem reacondicionado exitosamente',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ReacondicionarResponse' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/v1/chatarreria/subastas': {
      get: {
        tags: ['Subastas'],
        summary: 'Listar robots embargados en subasta activa',
        parameters: [
          {
            name: 'incluir_todas',
            in: 'query',
            description: 'Si es true, incluye también subastas finalizadas',
            schema: { type: 'boolean', default: false },
          },
        ],
        responses: {
          200: {
            description: 'Listado de subastas activas',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/SubastaResumen' },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/chatarreria/subastas/pujar': {
      post: {
        tags: ['Subastas'],
        summary: 'Realizar una oferta por un robot en subasta',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/PujarRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Puja registrada como nueva oferta más alta',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PujarResponse' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/v1/chatarreria/historial-embargos': {
      get: {
        tags: ['Embargos'],
        summary: 'Consultar trazabilidad de bienes perdidos y embargos',
        responses: {
          200: {
            description: 'Historial de embargos ordenado descendentemente por fecha',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/HistorialEmbargo' },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/chatarreria/desguazar/{id}': {
      delete: {
        tags: ['Operaciones'],
        summary: 'Desarmar robot o ítem embargado y convertirlo en piezas reciclables',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'ObjectId del ítem o robot a desguazar',
            schema: { type: 'string', example: '650000000000000000000302' },
          },
        ],
        responses: {
          200: {
            description: 'Unidad desguazada y piezas convertidas al inventario',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/DesguazarResponse' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
          409: { $ref: '#/components/responses/Conflict' },
        },
      },
    },
    '/api/v1/chatarreria/estadisticas': {
      get: {
        tags: ['Estadísticas'],
        summary: 'Métricas globales de reciclaje, ingresos, embargos y subastas',
        responses: {
          200: {
            description: 'Métricas agregadas de La Chatarrería',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EstadisticasResponse' },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      ChatarraItem: {
        type: 'object',
        properties: {
          _id: { type: 'string', example: '650000000000000000000301' },
          nombre: { type: 'string', example: 'Laser Usado (Danado)' },
          tipo: { type: 'string', enum: ['ARMA', 'ESCUDO', 'CHASIS', 'ROBOT', 'PIEZA'] },
          precio: { type: 'number', example: 52.5 },
          precio_original: { type: 'number', example: 840 },
          hp_restante: { type: 'number', example: 12.5 },
          foto_estado_url: { type: 'string' },
          orig: { type: 'string', example: 'COMBATE_ARENA' },
          dueno_anterior: { type: 'string', example: 'PilotoAlpha' },
          dueno_anterior_id: { type: 'string', nullable: true, example: '650000000000000000000001' },
          fuerza: { type: 'number', example: 55 },
          defensa: { type: 'number', example: 0 },
          estado: { type: 'string', enum: ['DISPONIBLE', 'VENDIDO', 'DESGUAZADO', 'EN_SUBASTA'] },
        },
      },
      ChatarraItemDetalle: {
        allOf: [
          { $ref: '#/components/schemas/ChatarraItem' },
          {
            type: 'object',
            properties: {
              combate_origen: { type: 'string', nullable: true, example: 'CMB-ARENA-001' },
              devaluacion_formula: {
                type: 'string',
                example: '$840 x 50% (base) x 12.5% HP = $52.5',
              },
            },
          },
        ],
      },
      RecepcionDesechoRequest: {
        type: 'object',
        required: ['nombre_robot', 'hp_final'],
        properties: {
          origen: { type: 'string', example: 'COMBATE_ARENA' },
          tipo: {
            type: 'string',
            enum: ['ARMA', 'ESCUDO', 'CHASIS', 'ROBOT', 'PIEZA'],
            example: 'ROBOT',
          },
          dueno_anterior_id: { type: 'string', example: '650000000000000000000002' },
          dueno_anterior: { type: 'string', example: 'BotMaster' },
          nombre_robot: { type: 'string', example: 'CHATARRA-01' },
          hp_final: { type: 'number', minimum: 0, maximum: 100, example: 14.5 },
          foto_estado_url: { type: 'string' },
          precio_original: { type: 'number', default: 500, example: 500 },
          combate_origen: { type: 'string', example: 'CMB-ARENA-099' },
          fuerza: { type: 'number', example: 25 },
          defensa: { type: 'number', example: 20 },
          subastar: { type: 'boolean', default: false },
        },
      },
      RecepcionDesechoResponse: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          chatarra_id: { type: 'string' },
          item: { $ref: '#/components/schemas/ChatarraItemDetalle' },
          precio_chatarra: { type: 'number', example: 36.25 },
          devaluacion_formula: {
            type: 'string',
            example: '$500 x 50% (base) x 14.5% HP = $36.25',
          },
          subasta: { $ref: '#/components/schemas/SubastaResumen', nullable: true },
        },
      },
      ComprarRequest: {
        type: 'object',
        required: ['jugador_id', 'chatarra_id'],
        properties: {
          jugador_id: { type: 'string', example: '650000000000000000000001' },
          chatarra_id: { type: 'string', example: '650000000000000000000301' },
        },
      },
      ComprarResponse: {
        type: 'object',
        properties: {
          status: { type: 'string', example: 'RESCATADO' },
          monto_pagado: { type: 'number', example: 52.5 },
          chatarra_id: { type: 'string' },
          item: { $ref: '#/components/schemas/ChatarraItemDetalle' },
          nuevo_saldo: { type: 'number', nullable: true, example: 1247.5 },
        },
      },
      ReacondicionarRequest: {
        type: 'object',
        required: ['chatarra_id'],
        properties: {
          chatarra_id: { type: 'string', example: '650000000000000000000301' },
          porcentaje_a_reparar: { type: 'number', example: 30 },
          '%_a_reparar': { type: 'number', example: 30 },
          jugador_id: { type: 'string', example: '650000000000000000000001' },
        },
      },
      ReacondicionarResponse: {
        type: 'object',
        properties: {
          chatarra_id: { type: 'string' },
          nueva_vida: { type: 'number', example: 42.5 },
          costo: { type: 'number', example: 151.2 },
          nuevo_precio: { type: 'number', example: 178.5 },
        },
      },
      SubastaResumen: {
        type: 'object',
        properties: {
          subasta_id: { type: 'string' },
          chatarra_id: { type: 'string', nullable: true },
          nombre_robot: { type: 'string', example: 'IRON-CRUSHER MK2' },
          hp_restante: { type: 'number', example: 14.5 },
          puja_actual: { type: 'number', example: 95 },
          postor_actual_id: { type: 'string', nullable: true },
          avatar_url: { type: 'string' },
          pujas_count: { type: 'integer', example: 2 },
          estado: { type: 'string', enum: ['ACTIVA', 'FINALIZADA'] },
          cierra_en: { type: 'string', format: 'date-time' },
        },
      },
      PujarRequest: {
        type: 'object',
        required: ['subasta_id', 'jugador_id', 'monto_puja'],
        properties: {
          subasta_id: { type: 'string', example: '650000000000000000000401' },
          jugador_id: { type: 'string', example: '650000000000000000000002' },
          monto_puja: { type: 'number', example: 120 },
        },
      },
      PujarResponse: {
        type: 'object',
        properties: {
          subasta_id: { type: 'string' },
          puja_actual: { type: 'number', example: 120 },
          postor_actual_id: { type: 'string', example: '650000000000000000000002' },
          mensaje: { type: 'string', example: 'Puja registrada exitosamente' },
        },
      },
      HistorialEmbargo: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          fecha: { type: 'string', format: 'date-time' },
          jugador_afectado: { type: 'string', example: 'PilotoAlpha' },
          item_nombre: { type: 'string', example: 'Laser Usado (Danado)' },
          tipo: { type: 'string', example: 'ARMA' },
          origen: { type: 'string', example: 'COMBATE_ARENA' },
          hp_final: { type: 'number', example: 12.5 },
          combate_origen: { type: 'string', nullable: true, example: 'CMB-ARENA-001' },
          precio_asignado: { type: 'number', example: 52.5 },
        },
      },
      DesguazarResponse: {
        type: 'object',
        properties: {
          piezas_obtenidas: {
            type: 'array',
            items: { $ref: '#/components/schemas/ChatarraItemDetalle' },
          },
          convertidas_a_inventario: { type: 'boolean', example: true },
        },
      },
      EstadisticasResponse: {
        type: 'object',
        properties: {
          piezas_recicladas_total: { type: 'integer', example: 3 },
          ingresos_totales: { type: 'number', example: 245.5 },
          embargos_recibidos: { type: 'integer', example: 3 },
          subastas_activas: { type: 'integer', example: 2 },
          disponibles_actuales: { type: 'integer', example: 3 },
        },
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string' },
        },
      },
    },
    responses: {
      BadRequest: {
        description: 'Solicitud inválida',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        },
      },
      NotFound: {
        description: 'Recurso no encontrado',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        },
      },
      Conflict: {
        description: 'Conflicto de estado del recurso',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        },
      },
      BadGateway: {
        description: 'Error al comunicarse con el microservicio Garaje',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
          },
        },
      },
    },
  },
};

export default openApiSpec;
