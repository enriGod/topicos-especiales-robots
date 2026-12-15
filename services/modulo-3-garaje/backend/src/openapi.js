export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Módulo 3: Garaje, Jugador y Finanzas API',
    version: '1.0.0',
    description:
      'Microservicio autónomo encargado del perfil de jugadores, billetera financiera, inventario de piezas, ensamblaje de robots, descartes, embargos de Arena y hub de compras inter-módulo.',
  },
  servers: [
    {
      url: 'http://localhost:3003',
      description: 'Servidor local de Garaje y Finanzas',
    },
  ],
  tags: [
    { name: 'Jugadores', description: 'Registro y consulta de perfil de jugadores' },
    { name: 'Finanzas', description: 'Gestión de saldo, transacciones y hub de compras' },
    { name: 'Garaje y Robots', description: 'Creación, equipamiento, consulta y descarte de robots' },
    { name: 'Webhooks', description: 'Integración directa desde Arena de Combate' },
  ],
  paths: {
    '/api/v1/jugadores/registro': {
      post: {
        tags: ['Jugadores'],
        summary: '1. Registrar un nuevo jugador',
        description:
          'Crea un jugador con saldo inicial de $1,000 y un Chasis Nudo de reserva en su inventario.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombre_usuario'],
                properties: {
                  nombre_usuario: { type: 'string', example: 'MechaPilot' },
                  avatar_url: {
                    type: 'string',
                    example: 'https://api.dicebear.com/7.x/bottts/svg?seed=MechaPilot',
                  },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Jugador registrado exitosamente',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    jugador_id: { type: 'string' },
                    slug: { type: 'string' },
                    nombre_usuario: { type: 'string' },
                    saldo_inicial: { type: 'number', example: 1000 },
                    avatar_url: { type: 'string' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
        },
      },
    },
    '/api/v1/jugadores/{id}': {
      get: {
        tags: ['Jugadores'],
        summary: '2. Obtener perfil completo del jugador',
        description: 'Acepta ObjectId de MongoDB, slug (ej. piloto-alpha) o nombre_usuario.',
        parameters: [{ $ref: '#/components/parameters/JugadorId' }],
        responses: {
          200: {
            description: 'Perfil, inventario de piezas e historial financiero del jugador',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/JugadorPerfil' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/v1/jugadores/{id}/saldo': {
      put: {
        tags: ['Finanzas'],
        summary: '3. Actualizar saldo de billetera (abonos, premios o cobros)',
        description:
          'Aplica créditos (ABONO, INYECCION, PREMIO_VICTORIA, PREMIO_PARTICIPACION, REEMBOLSO) o débitos (COBRO, COMPRA, REPARACION, PUJA). Rechaza débitos sin fondos.',
        parameters: [{ $ref: '#/components/parameters/JugadorId' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['tipo_operacion', 'monto'],
                properties: {
                  tipo_operacion: {
                    type: 'string',
                    enum: [
                      'ABONO',
                      'INYECCION',
                      'PREMIO_VICTORIA',
                      'PREMIO_PARTICIPACION',
                      'REEMBOLSO',
                      'COBRO',
                      'COMPRA',
                      'REPARACION',
                      'PUJA',
                    ],
                    example: 'PREMIO_VICTORIA',
                  },
                  monto: { type: 'number', example: 300 },
                  detalle: { type: 'string', example: 'Premio combate Arena #12' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Saldo actualizado',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    nuevo_saldo: { type: 'number', example: 1600 },
                    bancarrota: { type: 'boolean', example: false },
                    tipo_operacion: { type: 'string', example: 'PREMIO_VICTORIA' },
                    monto: { type: 'number', example: 300 },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/v1/jugadores/{id}/garaje': {
      get: {
        tags: ['Garaje y Robots'],
        summary: '4. Listar robots activos en el garaje del jugador',
        parameters: [{ $ref: '#/components/parameters/JugadorId' }],
        responses: {
          200: {
            description: 'Arreglo de robots en estado ACTIVO',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/RobotGaraje' },
                },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/v1/jugadores/{id}/robots': {
      post: {
        tags: ['Garaje y Robots'],
        summary: '5. Crear un nuevo robot en el garaje',
        description:
          'Normaliza los atributos del Chasis Nudo (F:20..30, D:15..25) o permite chasis pesados adquiridos.',
        parameters: [{ $ref: '#/components/parameters/JugadorId' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombre_robot'],
                properties: {
                  nombre_robot: { type: 'string', example: 'TITAN-MK2' },
                  tipo_chasis: { type: 'string', example: 'NUDO' },
                  fuerza_base: { type: 'number', example: 25 },
                  defensa_base: { type: 'number', example: 20 },
                  imagen_url: { type: 'string' },
                  precio_original: { type: 'number', example: 500 },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Robot creado exitosamente',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RobotDetalle' },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/v1/jugadores/{id}/robots/{r_id}': {
      get: {
        tags: ['Garaje y Robots'],
        summary: '6. Consultar detalle completo de un robot',
        parameters: [
          { $ref: '#/components/parameters/JugadorId' },
          { $ref: '#/components/parameters/RobotId' },
        ],
        responses: {
          200: {
            description: 'Detalle completo del robot',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RobotDetalle' },
              },
            },
          },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
      delete: {
        tags: ['Garaje y Robots'],
        summary: '8. Descartar/vender voluntariamente un robot',
        description:
          'Marca el robot como DESCARTADO, devuelve piezas equipadas al inventario, acredita 40% de precio_original y recalcula bancarrota.',
        parameters: [
          { $ref: '#/components/parameters/JugadorId' },
          { $ref: '#/components/parameters/RobotId' },
        ],
        responses: {
          200: {
            description: 'Robot descartado y reembolso acreditado',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    mensaje: { type: 'string', example: 'Robot descartado' },
                    reembolso_monto: { type: 'number', example: 200 },
                    nuevo_saldo: { type: 'number', example: 1200 },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/v1/jugadores/{id}/robots/{r_id}/equipar': {
      post: {
        tags: ['Garaje y Robots'],
        summary: '7. Equipar o desequipar una pieza en un robot',
        description:
          'Mueve la pieza entre el inventario del jugador y el robot, evitando duplicados, y recalcula fuerza_total y defensa_total.',
        parameters: [
          { $ref: '#/components/parameters/JugadorId' },
          { $ref: '#/components/parameters/RobotId' },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['item_id', 'accion'],
                properties: {
                  item_id: { type: 'string', example: '650000000000000000000201' },
                  accion: { type: 'string', enum: ['EQUIPAR', 'DESEQUIPAR'] },
                  item_meta: {
                    type: 'object',
                    description: 'Metadatos opcionales para pruebas aisladas sin pieza previa en inventario',
                    properties: {
                      nombre: { type: 'string' },
                      tipo: { type: 'string' },
                      fuerza: { type: 'number' },
                      defensa: { type: 'number' },
                      hp_actual: { type: 'number' },
                      slot: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Equipamiento actualizado y estadísticas recalculadas',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    robot_id: { type: 'string' },
                    nueva_fuerza: { type: 'number' },
                    nueva_defensa: { type: 'number' },
                    piezas_equipadas: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/PiezaEquipada' },
                    },
                    inventario_piezas: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/PiezaInventario' },
                    },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/v1/jugadores/{id}/embargo-piezas': {
      post: {
        tags: ['Webhooks'],
        summary: '9. Webhook de embargo por daño crítico (HP < 25%) desde Arena',
        description:
          'Embarga un robot completo o remueve piezas afectadas de un robot y recalcula totales y bancarrota.',
        parameters: [{ $ref: '#/components/parameters/JugadorId' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['robot_id'],
                properties: {
                  tipo_embargo: {
                    type: 'string',
                    enum: ['ROBOT', 'PIEZA', 'AMBOS'],
                    example: 'ROBOT',
                  },
                  robot_id: { type: 'string', example: '650000000000000000000101' },
                  piezas_afectadas_ids: {
                    type: 'array',
                    items: { type: 'string' },
                    example: [],
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Embargo ejecutado',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: { type: 'string', example: 'EMBARGADO' },
                    tipo_embargo: { type: 'string', example: 'ROBOT' },
                    robot_id: { type: 'string' },
                    items_removidos: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                    bancarrota: { type: 'boolean' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
    '/api/v1/jugadores/{id}/comprar-item': {
      post: {
        tags: ['Finanzas'],
        summary: '10. Hub de compra de ítems (Tienda Oficial / La Chatarrería)',
        description:
          'Valida fondos suficientes, descuenta el monto de la billetera, agrega la pieza al inventario y actualiza estado de bancarrota.',
        parameters: [{ $ref: '#/components/parameters/JugadorId' }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['origen', 'item_id', 'monto'],
                properties: {
                  origen: {
                    type: 'string',
                    enum: ['TIENDA', 'CHATARRERIA'],
                    example: 'TIENDA',
                  },
                  item_id: { type: 'string', example: '650000000000000000000201' },
                  monto: { type: 'number', example: 450 },
                  item_meta: {
                    type: 'object',
                    properties: {
                      nombre: { type: 'string', example: 'Laser Plasma X' },
                      tipo: { type: 'string', example: 'ARMA' },
                      fuerza: { type: 'number', example: 85 },
                      defensa: { type: 'number', example: 0 },
                      hp_actual: { type: 'number', example: 100 },
                      precio_original: { type: 'number', example: 450 },
                      imagen_url: { type: 'string' },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Compra procesada e ítem agregado al inventario',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    nuevo_saldo: { type: 'number', example: 850 },
                    origen: { type: 'string', example: 'TIENDA' },
                    item_id: { type: 'string' },
                    item_agregado: { $ref: '#/components/schemas/PiezaInventario' },
                    bancarrota: { type: 'boolean' },
                  },
                },
              },
            },
          },
          400: { $ref: '#/components/responses/BadRequest' },
          404: { $ref: '#/components/responses/NotFound' },
        },
      },
    },
  },
  components: {
    parameters: {
      JugadorId: {
        name: 'id',
        in: 'path',
        required: true,
        description: 'ObjectId del jugador, slug (ej. piloto-alpha) o nombre_usuario',
        schema: { type: 'string', example: 'piloto-alpha' },
      },
      RobotId: {
        name: 'r_id',
        in: 'path',
        required: true,
        description: 'ObjectId del robot (ej. 650000000000000000000101)',
        schema: { type: 'string', example: '650000000000000000000101' },
      },
    },
    responses: {
      BadRequest: {
        description: 'Solicitud inválida o fondos insuficientes',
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
    },
    schemas: {
      PiezaInventario: {
        type: 'object',
        properties: {
          item_id: { type: 'string' },
          nombre: { type: 'string' },
          tipo: { type: 'string' },
          fuerza: { type: 'number' },
          defensa: { type: 'number' },
          hp_actual: { type: 'number' },
          origen: { type: 'string' },
          precio_original: { type: 'number' },
          imagen_url: { type: 'string' },
        },
      },
      PiezaEquipada: {
        type: 'object',
        properties: {
          item_id: { type: 'string' },
          nombre: { type: 'string' },
          tipo: { type: 'string' },
          fuerza: { type: 'number' },
          defensa: { type: 'number' },
          hp_actual: { type: 'number' },
          slot: { type: 'string' },
        },
      },
      MovimientoFinanciero: {
        type: 'object',
        properties: {
          tipo_operacion: { type: 'string' },
          monto: { type: 'number' },
          saldo_resultante: { type: 'number' },
          detalle: { type: 'string' },
          fecha: { type: 'string', format: 'date-time' },
        },
      },
      JugadorPerfil: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          slug: { type: 'string' },
          nombre: { type: 'string' },
          nombre_usuario: { type: 'string' },
          saldo: { type: 'number' },
          bancarrota: { type: 'boolean' },
          avatar_url: { type: 'string' },
          inventario_piezas: {
            type: 'array',
            items: { $ref: '#/components/schemas/PiezaInventario' },
          },
          historial_financiero: {
            type: 'array',
            items: { $ref: '#/components/schemas/MovimientoFinanciero' },
          },
        },
      },
      RobotGaraje: {
        type: 'object',
        properties: {
          robot_id: { type: 'string' },
          nombre_robot: { type: 'string' },
          tipo_chasis: { type: 'string' },
          fuerza_base: { type: 'number' },
          defensa_base: { type: 'number' },
          fuerza_total: { type: 'number' },
          defensa_total: { type: 'number' },
          hp_actual: { type: 'number' },
          precio_original: { type: 'number' },
          imagen_url: { type: 'string' },
          piezas_equipadas: {
            type: 'array',
            items: { $ref: '#/components/schemas/PiezaEquipada' },
          },
        },
      },
      RobotDetalle: {
        allOf: [
          { $ref: '#/components/schemas/RobotGaraje' },
          {
            type: 'object',
            properties: {
              estado: {
                type: 'string',
                enum: ['ACTIVO', 'EMBARGADO', 'DESCARTADO'],
              },
            },
          },
        ],
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          error: { type: 'string' },
        },
      },
    },
  },
};

export default openApiSpec;
