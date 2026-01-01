import { Express } from 'express';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

const options: swaggerJsdoc.Options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Workflow Management API',
            version: '1.0.0',
            description: 'API for managing asynchronous workflows with task dependencies',
        },
        servers: [
            {
                url: 'http://localhost:3000',
                description: 'Development server',
            },
        ],
        components: {
            schemas: {
                GeoJSON: {
                    type: 'object',
                    properties: {
                        type: {
                            type: 'string',
                            example: 'Polygon',
                        },
                        coordinates: {
                            type: 'array',
                            items: {
                                type: 'array',
                                items: {
                                    type: 'array',
                                    items: {
                                        type: 'number',
                                    },
                                },
                            },
                        },
                    },
                },
                WorkflowCreate: {
                    type: 'object',
                    required: ['clientId', 'geoJson'],
                    properties: {
                        clientId: {
                            type: 'string',
                            example: 'client123',
                        },
                        geoJson: {
                            $ref: '#/components/schemas/GeoJSON',
                        },
                    },
                },
                WorkflowCreatedResponse: {
                    type: 'object',
                    properties: {
                        workflowId: {
                            type: 'string',
                            format: 'uuid',
                            example: '3433c76d-f226-4c91-afb5-7dfc7accab24',
                        },
                        message: {
                            type: 'string',
                            example: 'Workflow created and tasks queued from YAML definition.',
                        },
                    },
                },
                WorkflowStatusResponse: {
                    type: 'object',
                    properties: {
                        workflowId: {
                            type: 'string',
                            format: 'uuid',
                            example: '3433c76d-f226-4c91-afb5-7dfc7accab24',
                        },
                        status: {
                            type: 'string',
                            enum: ['initial', 'in_progress', 'completed', 'failed'],
                            example: 'in_progress',
                        },
                        completedTasks: {
                            type: 'integer',
                            example: 3,
                        },
                        totalTasks: {
                            type: 'integer',
                            example: 5,
                        },
                    },
                },
                WorkflowResultsResponse: {
                    type: 'object',
                    properties: {
                        workflowId: {
                            type: 'string',
                            format: 'uuid',
                            example: '3433c76d-f226-4c91-afb5-7dfc7accab24',
                        },
                        status: {
                            type: 'string',
                            example: 'completed',
                        },
                        finalResult: {
                            type: 'string',
                            nullable: true,
                            example: '{"workflowId":"3433c76d-f226-4c91-afb5-7dfc7accab24","tasks":[...]}',
                        },
                    },
                },
                ErrorResponse: {
                    type: 'object',
                    properties: {
                        message: {
                            type: 'string',
                            example: 'Error message',
                        },
                    },
                },
            },
        },
    },
    apis: ['./src/routes/*.ts'],
};

const swaggerSpec = swaggerJsdoc(options);

export function setupSwagger(app: Express): void {
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
    console.log('Swagger documentation available at http://localhost:3000/api-docs');
}
