import express, { Express } from 'express';
import request from 'supertest';
import { AppDataSource } from '../../data-source';
import { TaskStatus } from '../../workers/taskRunner';
import workflowRoutes from '../workflowRoutes';

// Mock the AppDataSource
jest.mock('../../data-source', () => ({
    AppDataSource: {
        getRepository: jest.fn(),
    },
}));

describe('Workflow Routes', () => {
    let app: Express;
    let mockWorkflowRepository: any;

    beforeEach(() => {
        app = express();
        app.use(express.json());
        app.use('/workflow', workflowRoutes);

        mockWorkflowRepository = {
            findOne: jest.fn(),
        };

        (AppDataSource.getRepository as jest.Mock).mockReturnValue(mockWorkflowRepository);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('GET /workflow/:id/status', () => {
        it('should return workflow status with task counts', async () => {
            const mockWorkflow = {
                workflowId: '3433c76d-f226-4c91-afb5-7dfc7accab24',
                status: 'in_progress',
                tasks: [
                    { taskId: 'task-1', status: TaskStatus.Completed },
                    { taskId: 'task-2', status: TaskStatus.Completed },
                    { taskId: 'task-3', status: TaskStatus.InProgress },
                    { taskId: 'task-4', status: TaskStatus.Queued },
                ],
            };

            mockWorkflowRepository.findOne.mockResolvedValue(mockWorkflow);

            const response = await request(app)
                .get('/workflow/3433c76d-f226-4c91-afb5-7dfc7accab24/status')
                .expect(200);

            expect(response.body).toEqual({
                workflowId: '3433c76d-f226-4c91-afb5-7dfc7accab24',
                status: 'in_progress',
                completedTasks: 2,
                totalTasks: 4,
            });

            expect(mockWorkflowRepository.findOne).toHaveBeenCalledWith({
                where: { workflowId: '3433c76d-f226-4c91-afb5-7dfc7accab24' },
                relations: ['tasks'],
            });
        });

        it('should return 404 if workflow not found', async () => {
            mockWorkflowRepository.findOne.mockResolvedValue(null);

            const response = await request(app)
                .get('/workflow/12345678-1234-4234-8234-123456789012/status')
                .expect(404);

            expect(response.body).toEqual({
                message: 'Workflow not found',
            });
        });

        it('should return 400 for invalid UUID format', async () => {
            const response = await request(app)
                .get('/workflow/invalid-uuid/status')
                .expect(400);

            expect(response.body).toHaveProperty('message', 'Validation failed');
            expect(response.body).toHaveProperty('errors');
        });

        it('should handle workflow with no tasks', async () => {
            const mockWorkflow = {
                workflowId: 'abcd1234-5678-40ab-8def-1234567890ab',
                status: 'initial',
                tasks: [],
            };

            mockWorkflowRepository.findOne.mockResolvedValue(mockWorkflow);

            const response = await request(app)
                .get('/workflow/abcd1234-5678-40ab-8def-1234567890ab/status')
                .expect(200);

            expect(response.body).toEqual({
                workflowId: 'abcd1234-5678-40ab-8def-1234567890ab',
                status: 'initial',
                completedTasks: 0,
                totalTasks: 0,
            });
        });

        it('should handle workflow with all completed tasks', async () => {
            const mockWorkflow = {
                workflowId: 'aaaabbbb-cccc-4ddd-8eee-ffffaaaa1111',
                status: 'completed',
                tasks: [
                    { taskId: 'task-1', status: TaskStatus.Completed },
                    { taskId: 'task-2', status: TaskStatus.Completed },
                    { taskId: 'task-3', status: TaskStatus.Completed },
                ],
            };

            mockWorkflowRepository.findOne.mockResolvedValue(mockWorkflow);

            const response = await request(app)
                .get('/workflow/aaaabbbb-cccc-4ddd-8eee-ffffaaaa1111/status')
                .expect(200);

            expect(response.body).toEqual({
                workflowId: 'aaaabbbb-cccc-4ddd-8eee-ffffaaaa1111',
                status: 'completed',
                completedTasks: 3,
                totalTasks: 3,
            });
        });

        it('should return 500 on database error', async () => {
            mockWorkflowRepository.findOne.mockRejectedValue(new Error('Database error'));

            const response = await request(app)
                .get('/workflow/11112222-3333-4444-8555-666677778888/status')
                .expect(500);

            expect(response.body).toEqual({
                message: 'Failed to fetch workflow status',
            });
        });
    });

    describe('GET /workflow/:id/results', () => {
        it('should return workflow results for completed workflow', async () => {
            const mockWorkflow = {
                workflowId: 'bbbbcccc-dddd-4eee-8fff-aaaa11112222',
                status: 'completed',
                finalResult: JSON.stringify({
                    workflowId: 'bbbbcccc-dddd-4eee-8fff-aaaa11112222',
                    tasks: [
                        { taskId: 'task-1', output: { data: 'result1' } },
                        { taskId: 'task-2', output: { data: 'result2' } },
                    ],
                }),
            };

            mockWorkflowRepository.findOne.mockResolvedValue(mockWorkflow);

            const response = await request(app)
                .get('/workflow/bbbbcccc-dddd-4eee-8fff-aaaa11112222/results')
                .expect(200);

            expect(response.body).toEqual({
                workflowId: 'bbbbcccc-dddd-4eee-8fff-aaaa11112222',
                status: 'completed',
                finalResult: mockWorkflow.finalResult,
            });

            expect(mockWorkflowRepository.findOne).toHaveBeenCalledWith({
                where: { workflowId: 'bbbbcccc-dddd-4eee-8fff-aaaa11112222' },
            });
        });

        it('should return 404 if workflow not found', async () => {
            mockWorkflowRepository.findOne.mockResolvedValue(null);

            const response = await request(app)
                .get('/workflow/22223333-4444-4555-8666-777788889999/results')
                .expect(404);

            expect(response.body).toEqual({
                message: 'Workflow not found',
            });
        });

        it('should return 400 if workflow is not completed', async () => {
            const mockWorkflow = {
                workflowId: '33334444-5555-4666-8777-888899990000',
                status: 'in_progress',
                finalResult: null,
            };

            mockWorkflowRepository.findOne.mockResolvedValue(mockWorkflow);

            const response = await request(app)
                .get('/workflow/33334444-5555-4666-8777-888899990000/results')
                .expect(400);

            expect(response.body).toEqual({
                message: 'Workflow is not yet completed',
            });
        });

        it('should return 400 for invalid UUID format', async () => {
            const response = await request(app)
                .get('/workflow/invalid-uuid/results')
                .expect(400);

            expect(response.body).toHaveProperty('message', 'Validation failed');
            expect(response.body).toHaveProperty('errors');
        });

        it('should handle completed workflow with null finalResult', async () => {
            const mockWorkflow = {
                workflowId: '44445555-6666-4777-8888-999900001111',
                status: 'completed',
                finalResult: null,
            };

            mockWorkflowRepository.findOne.mockResolvedValue(mockWorkflow);

            const response = await request(app)
                .get('/workflow/44445555-6666-4777-8888-999900001111/results')
                .expect(200);

            expect(response.body).toEqual({
                workflowId: '44445555-6666-4777-8888-999900001111',
                status: 'completed',
                finalResult: null,
            });
        });

        it('should return 400 for failed workflow', async () => {
            const mockWorkflow = {
                workflowId: '55556666-7777-4888-8999-000011112222',
                status: 'failed',
                finalResult: JSON.stringify({ error: 'Some task failed' }),
            };

            mockWorkflowRepository.findOne.mockResolvedValue(mockWorkflow);

            const response = await request(app)
                .get('/workflow/55556666-7777-4888-8999-000011112222/results')
                .expect(400);

            expect(response.body).toEqual({
                message: 'Workflow is not yet completed',
            });
        });

        it('should return 500 on database error', async () => {
            mockWorkflowRepository.findOne.mockRejectedValue(new Error('Database error'));

            const response = await request(app)
                .get('/workflow/66667777-8888-4999-8000-111122223333/results')
                .expect(500);

            expect(response.body).toEqual({
                message: 'Failed to fetch workflow results',
            });
        });
    });
});
