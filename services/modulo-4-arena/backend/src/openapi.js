export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Módulo 4: Arena de Combate API (Italo Visconti)',
    version: '1.0.0',
    description:
      'Microservicio autónomo de la Arena Virtual de Combate 1v1 (Best of 3), motor probabilístico RNG, detección de embargos (< 25% HP), orquestador de webhooks HTTP hacia Garaje (Módulo 3) y Chatarrería (Módulo 2), generación de torneos y ranking global ELO.',
  },
  servers: [
    {
      url: 'http://localhost:3004',
      description: 'Servidor local Módulo 4 - Arena de Combate',
    },
  ],
  tags: [
    { name: 'Combates', description: 'Gestión de salas 1v1, alineaciones, asaltos RNG y cierre con webhooks' },
    { name: 'Torneos', description: 'Creación y llaves de torneos eliminatorios' },
    { name: 'Ranking y Estadísticas', description: 'Leaderboard global ELO y métricas del motor de juego' },
  ],
  paths: {
    '/api/v1/arena/combates/crear': {
      post: {
        tags: ['Combates'],
        summary: '1. Crear sala de combate 1v1 PvP',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['jugador_1_id', 'jugador_2_id'],
                properties: {
                  jugador_1_id: { type: 'string', example: '650000000000000000000001' },
                  jugador_2_id: { type: 'string', example: '650000000000000000000002' },
                  formato: { type: 'string', default: 'BEST_OF_3', example: 'BEST_OF_3' },
                  jugador_1_nombre: { type: 'string', example: 'PilotoAlpha' },
                  jugador_2_nombre: { type: 'string', example: 'BotMaster' },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Combate creado en estado ESPERANDO_ALINEACION',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    combate_id: { type: 'string' },
                    estado: { type: 'string', example: 'ESPERANDO_ALINEACION' },
                    formato: { type: 'string', example: 'BEST_OF_3' },
                    jugador_1_id: { type: 'string' },
                    jugador_2_id: { type: 'string' },
                    jugador_1_nombre: { type: 'string' },
                    jugador_2_nombre: { type: 'string' },
                  },
                },
              },
            },
          },
          400: { description: 'Datos inválidos', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/v1/arena/combates/{id}/seleccionar-alineacion': {
      post: {
        tags: ['Combates'],
        summary: '2. Confirmar robot(s) elegidos para el combate',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'ID del combate' },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['jugador_id'],
                properties: {
                  jugador_id: { type: 'string', example: '650000000000000000000001' },
                  robots_seleccionados_ids: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['650000000000000000000101'],
                  },
                  robots_snapshot: {
                    type: 'array',
                    items: { $ref: '#/components/schemas/RobotEnCombate' },
                    description: 'Opcional: snapshot de atributos del robot (evita consulta remota al Garaje)',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Alineación confirmada',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    listo: { type: 'boolean', example: true },
                    estado_combate: { type: 'string', enum: ['ESPERANDO_ALINEACION', 'EN_CURSO'] },
                    robot_asignado: { $ref: '#/components/schemas/RobotEnCombate' },
                  },
                },
              },
            },
          },
          400: { description: 'Solicitud inválida', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          404: { description: 'Combate o robot no encontrado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          409: { description: 'Combate ya finalizado', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/v1/arena/combates/activos': {
      get: {
        tags: ['Combates'],
        summary: '3. Listar combates activos (o historial completo)',
        parameters: [
          {
            name: 'incluir_finalizados',
            in: 'query',
            required: false,
            schema: { type: 'string', enum: ['true', 'false'] },
            description: 'Si es true, incluye combates finalizados',
          },
        ],
        responses: {
          200: {
            description: 'Lista de combates',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/Combate' },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/arena/combates/{id}': {
      get: {
        tags: ['Combates'],
        summary: '4. Consultar estado completo, marcadores y alertas de embargo de un combate',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'ID del combate' },
        ],
        responses: {
          200: {
            description: 'Detalle del combate',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Combate' },
              },
            },
          },
          400: { description: 'ID inválido' },
          404: { description: 'Combate no encontrado' },
        },
      },
    },
    '/api/v1/arena/combates/{id}/ejecutar-asalto': {
      post: {
        tags: ['Combates'],
        summary: '5. Simular un asalto con el algoritmo probabilístico RNG',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'ID del combate' },
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  numero_asalto: { type: 'integer', example: 1 },
                  numero_asfalto: { type: 'integer', description: 'Alias de compatibilidad con la especificación original' },
                  rng_override: {
                    type: 'object',
                    description: 'Opcional: valores deterministas [0..1] para pruebas reproducibles',
                    properties: {
                      t1_golpe: { type: 'number', example: 0.85 },
                      t1_defensa: { type: 'number', example: 0.4 },
                      t2_golpe: { type: 'number', example: 0.1 },
                      t2_defensa: { type: 'number', example: 0.9 },
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Resultado del asalto simulado',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    numero_asalto: { type: 'integer' },
                    dmg_j1: { type: 'number' },
                    dmg_j2: { type: 'number' },
                    hp_j1: { type: 'number' },
                    hp_j2: { type: 'number' },
                    ganador_asalto: { type: 'string', enum: ['J1', 'J2', 'EMPATE'] },
                    rondas_ganadas_j1: { type: 'integer' },
                    rondas_ganadas_j2: { type: 'integer' },
                    trigger_embargo_j1: { type: 'boolean' },
                    trigger_embargo_j2: { type: 'boolean' },
                    eventos_asalto: { type: 'array', items: { $ref: '#/components/schemas/EventoCombate' } },
                    combate_listo_para_finalizar: { type: 'boolean' },
                  },
                },
              },
            },
          },
          400: { description: 'Combate sin alineación confirmada o parámetro inválido' },
          404: { description: 'Combate no encontrado' },
          409: { description: 'Combate ya finalizado' },
        },
      },
    },
    '/api/v1/arena/combates/{id}/finalizar': {
      post: {
        tags: ['Combates'],
        summary: '6. Finalizar duelo, actualizar ELO y disparar webhooks (+$300/+$100 y embargos <25% HP)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'ID del combate' },
        ],
        responses: {
          200: {
            description: 'Combate finalizado y webhooks orquestados',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    combate_id: { type: 'string' },
                    ganador: { type: 'string' },
                    perdedor: { type: 'string' },
                    premio_victoria: { type: 'number', example: 300 },
                    premio_participacion: { type: 'number', example: 100 },
                    embargos: { type: 'boolean' },
                    embargos_detalle: { type: 'array', items: { $ref: '#/components/schemas/EmbargoDetectado' } },
                    webhooks_resultados: { type: 'array', items: { type: 'object' } },
                  },
                },
              },
            },
          },
          400: { description: 'Combate sin alineación confirmada' },
          404: { description: 'Combate no encontrado' },
          409: { description: 'Combate ya finalizado' },
        },
      },
    },
    '/api/v1/arena/combates/{id}/log-eventos': {
      get: {
        tags: ['Combates'],
        summary: '7. Obtener log paso a paso de eventos RNG y API Webhooks para animación',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' }, description: 'ID del combate' },
        ],
        responses: {
          200: {
            description: 'Lista cronológica de eventos del combate',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/EventoCombate' },
                },
              },
            },
          },
          400: { description: 'ID inválido' },
          404: { description: 'Combate no encontrado' },
        },
      },
    },
    '/api/v1/arena/torneos/crear': {
      post: {
        tags: ['Torneos'],
        summary: '8. Crear torneo eliminatorio y generar llaves iniciales',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['nombre_torneo'],
                properties: {
                  nombre_torneo: { type: 'string', example: 'Copa Acero 2026' },
                  max_robots: { type: 'integer', default: 8, example: 8 },
                  participantes: {
                    type: 'array',
                    items: { type: 'string' },
                    example: ['PilotoAlpha', 'BotMaster', 'CyberValkyrie', 'IronScrap'],
                  },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Torneo creado con llaves generadas',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Torneo' },
              },
            },
          },
          400: { description: 'Datos inválidos' },
        },
      },
    },
    '/api/v1/arena/leaderboard': {
      get: {
        tags: ['Ranking y Estadísticas'],
        summary: '9. Consultar ranking global ELO de pilotos',
        responses: {
          200: {
            description: 'Ranking ordenado por elo_score descendente',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/PilotoElo' },
                },
              },
            },
          },
        },
      },
    },
    '/api/v1/arena/estadisticas/combates': {
      get: {
        tags: ['Ranking y Estadísticas'],
        summary: '10. Consultar métricas agregadas del motor de combates',
        responses: {
          200: {
            description: 'Estadísticas globales de la Arena',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EstadisticasCombates' },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      RobotEnCombate: {
        type: 'object',
        properties: {
          robot_id: { type: 'string' },
          nombre_robot: { type: 'string' },
          tipo_chasis: { type: 'string' },
          fuerza_total: { type: 'number' },
          defensa_total: { type: 'number' },
          hp_actual: { type: 'number' },
          hp_inicial: { type: 'number' },
          precio_original: { type: 'number' },
          imagen_url: { type: 'string' },
          piezas_equipadas: { type: 'array', items: { type: 'object' } },
        },
      },
      EmbargoDetectado: {
        type: 'object',
        properties: {
          jugador_id: { type: 'string' },
          robot_id: { type: 'string' },
          nombre_robot: { type: 'string' },
          hp_final: { type: 'number' },
          precio_original: { type: 'number' },
          fuerza: { type: 'number' },
          defensa: { type: 'number' },
          imagen_url: { type: 'string' },
        },
      },
      EventoCombate: {
        type: 'object',
        properties: {
          turno: { type: 'integer' },
          asalto: { type: 'integer' },
          tipo: { type: 'string', example: 'ATAQUE' },
          accion: { type: 'string' },
          certeza_rng: { type: 'number', nullable: true },
          defensa_rng: { type: 'number', nullable: true },
          dmg_bruto: { type: 'number', nullable: true },
          mitigacion: { type: 'number', nullable: true },
          dmg_neto: { type: 'number', nullable: true },
          frame_animacion_url: { type: 'string' },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
      Combate: {
        type: 'object',
        properties: {
          combate_id: { type: 'string' },
          jugador_1_id: { type: 'string' },
          jugador_2_id: { type: 'string' },
          jugador_1_nombre: { type: 'string' },
          jugador_2_nombre: { type: 'string' },
          formato: { type: 'string' },
          estado: { type: 'string', enum: ['ESPERANDO_ALINEACION', 'EN_CURSO', 'FINALIZADO'] },
          alineacion_j1_lista: { type: 'boolean' },
          alineacion_j2_lista: { type: 'boolean' },
          robot_j1: { $ref: '#/components/schemas/RobotEnCombate' },
          robot_j2: { $ref: '#/components/schemas/RobotEnCombate' },
          ronda_actual: { type: 'integer' },
          rondas_ganadas_j1: { type: 'integer' },
          rondas_ganadas_j2: { type: 'integer' },
          ganador_id: { type: 'string', nullable: true },
          perdedor_id: { type: 'string', nullable: true },
          embargos_detectados: { type: 'array', items: { $ref: '#/components/schemas/EmbargoDetectado' } },
          log_eventos: { type: 'array', items: { $ref: '#/components/schemas/EventoCombate' } },
          webhooks_resultados: { type: 'array', items: { type: 'object' } },
        },
      },
      Torneo: {
        type: 'object',
        properties: {
          torneo_id: { type: 'string' },
          nombre_torneo: { type: 'string' },
          max_robots: { type: 'integer' },
          participantes: { type: 'array', items: { type: 'string' } },
          llaves: { type: 'array', items: { type: 'object' } },
          estado: { type: 'string', enum: ['ABIERTO', 'EN_CURSO', 'FINALIZADO'] },
        },
      },
      PilotoElo: {
        type: 'object',
        properties: {
          posicion: { type: 'integer' },
          jugador_id: { type: 'string' },
          piloto_nombre: { type: 'string' },
          victorias: { type: 'integer' },
          derrotas: { type: 'integer' },
          elo_score: { type: 'integer' },
          piezas_destruidas: { type: 'integer' },
        },
      },
      EstadisticasCombates: {
        type: 'object',
        properties: {
          total_peleas: { type: 'integer' },
          peleas_finalizadas: { type: 'integer' },
          peleas_activas: { type: 'integer' },
          piezas_destruidas_total: { type: 'integer' },
          dmg_promedio: { type: 'number' },
        },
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
