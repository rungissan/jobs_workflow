import { AppDataSource } from '../../data-source';
import { Task } from '../../models/Task';
import { Workflow } from '../../models/Workflow';
import { TaskStatus } from '../../workers/taskRunner';
import { ReportGenerationJob } from '../ReportGenerationJob';

// Mock the AppDataSource
jest.mock('../../data-source', () => ({
    AppDataSource: {
        getRepository: jest.fn(),
    },
}));

describe('ReportGenerationJob', () => {
    let job: ReportGenerationJob;
    let mockTask: Task;
    let mockWorkflow: Workflow;
    let mockTaskRepository: any;

    beforeEach(() => {
        job = new ReportGenerationJob();
        
        mockWorkflow = {
            workflowId: 'test-workflow-id',
            status: 'in_progress',
        } as Workflow;

        mockTask = {
            taskId: 'report-task-id',
            clientId: 'test-client',
            geoJson: '',
            status: TaskStatus.Queued,
            taskType: 'reportGeneration',
            stepNumber: 4,
            workflow: mockWorkflow,
        } as Task;

        mockTaskRepository = {
            find: jest.fn(),
        };

        (AppDataSource.getRepository as jest.Mock).mockReturnValue(mockTaskRepository);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('run', () => {
        it('should throw error if workflow is missing', async () => {
            mockTask.workflow = undefined as any;

            await expect(job.run(mockTask)).rejects.toThrow(
                'ReportGenerationJob requires task.workflow.workflowId'
            );
        });

        it('should generate report with all completed tasks', async () => {
            const mockTasks = [
                {
                    taskId: 'task-1',
                    taskType: 'polygonArea',
                    stepNumber: 1,
                    status: TaskStatus.Completed,
                    output: JSON.stringify({ areaSqMeters: 1234.56 }),
                },
                {
                    taskId: 'task-2',
                    taskType: 'analysis',
                    stepNumber: 2,
                    status: TaskStatus.Completed,
                    output: JSON.stringify({ result: 'Polygon is within Brazil' }),
                },
                {
                    taskId: 'task-3',
                    taskType: 'notification',
                    stepNumber: 3,
                    status: TaskStatus.Completed,
                    output: JSON.stringify({ sent: true }),
                },
                {
                    taskId: 'report-task-id',
                    taskType: 'reportGeneration',
                    stepNumber: 4,
                    status: TaskStatus.Queued,
                    output: null,
                },
            ];

            mockTaskRepository.find.mockResolvedValue(mockTasks);

            const result = await job.run(mockTask);

            expect(result).toHaveProperty('workflowId', 'test-workflow-id');
            expect(result).toHaveProperty('tasks');
            expect(result.tasks).toHaveLength(3);
            expect(result).toHaveProperty('finalReport');
            expect(result.finalReport).toBe('Aggregated data and results');
        });

        it('should handle failed tasks in report', async () => {
            const mockTasks = [
                {
                    taskId: 'task-1',
                    taskType: 'polygonArea',
                    stepNumber: 1,
                    status: TaskStatus.Completed,
                    output: JSON.stringify({ areaSqMeters: 1234.56 }),
                },
                {
                    taskId: 'task-2',
                    taskType: 'analysis',
                    stepNumber: 2,
                    status: TaskStatus.Failed,
                    output: JSON.stringify({ error: 'Analysis failed' }),
                },
                {
                    taskId: 'report-task-id',
                    taskType: 'reportGeneration',
                    stepNumber: 3,
                    status: TaskStatus.Queued,
                    output: null,
                },
            ];

            mockTaskRepository.find.mockResolvedValue(mockTasks);

            const result = await job.run(mockTask);

            expect(result.tasks).toHaveLength(3);
            const failedTask = result.tasks.find(t => t.taskId === 'task-2');
            expect(failedTask?.status).toBe(TaskStatus.Failed);
            expect(failedTask).toHaveProperty('error', 'Task failed');
            // Report includes incomplete/failed tasks with warning message
            expect(result.finalReport).toBe('Report not ready: 1 preceding task(s) still in progress.');
        });

        it('should include in-progress tasks in report with message', async () => {
            const mockTasks = [
                {
                    taskId: 'task-1',
                    taskType: 'polygonArea',
                    stepNumber: 1,
                    status: TaskStatus.InProgress,
                    output: null,
                },
                {
                    taskId: 'report-task-id',
                    taskType: 'reportGeneration',
                    stepNumber: 2,
                    status: TaskStatus.Queued,
                    output: null,
                },
            ];

            mockTaskRepository.find.mockResolvedValue(mockTasks);

            const result = await job.run(mockTask);
            
            expect(result.tasks).toHaveLength(2);
            expect(result.finalReport).toContain('Report not ready');
            expect(result.finalReport).toContain('2 preceding task(s) still in progress');
        });

        it('should parse JSON output correctly', async () => {
            const mockTasks = [
                {
                    taskId: 'task-1',
                    taskType: 'polygonArea',
                    stepNumber: 1,
                    status: TaskStatus.Completed,
                    output: JSON.stringify({ areaSqMeters: 5678.90 }),
                },
                {
                    taskId: 'report-task-id',
                    taskType: 'reportGeneration',
                    stepNumber: 2,
                    status: TaskStatus.Queued,
                    output: null,
                },
            ];

            mockTaskRepository.find.mockResolvedValue(mockTasks);

            const result = await job.run(mockTask);

            expect(result.tasks[0].output).toEqual({ areaSqMeters: 5678.90 });
        });

        it('should handle non-JSON output as string', async () => {
            const mockTasks = [
                {
                    taskId: 'task-1',
                    taskType: 'customTask',
                    stepNumber: 1,
                    status: TaskStatus.Completed,
                    output: 'plain text output',
                },
                {
                    taskId: 'report-task-id',
                    taskType: 'reportGeneration',
                    stepNumber: 2,
                    status: TaskStatus.Queued,
                    output: null,
                },
            ];

            mockTaskRepository.find.mockResolvedValue(mockTasks);

            const result = await job.run(mockTask);

            expect(result.tasks[0].output).toBe('plain text output');
        });

        it('should handle null output', async () => {
            const mockTasks = [
                {
                    taskId: 'task-1',
                    taskType: 'customTask',
                    stepNumber: 1,
                    status: TaskStatus.Completed,
                    output: null,
                },
                {
                    taskId: 'report-task-id',
                    taskType: 'reportGeneration',
                    stepNumber: 2,
                    status: TaskStatus.Queued,
                    output: null,
                },
            ];

            mockTaskRepository.find.mockResolvedValue(mockTasks);

            const result = await job.run(mockTask);

            expect(result.tasks[0].output).toBeNull();
        });

        it('should work with dependency output parameter', async () => {
            const mockTasks = [
                {
                    taskId: 'task-1',
                    taskType: 'polygonArea',
                    stepNumber: 1,
                    status: TaskStatus.Completed,
                    output: JSON.stringify({ areaSqMeters: 1234.56 }),
                },
                {
                    taskId: 'report-task-id',
                    taskType: 'reportGeneration',
                    stepNumber: 2,
                    status: TaskStatus.Queued,
                    output: null,
                },
            ];

            mockTaskRepository.find.mockResolvedValue(mockTasks);
            const dependencyOutput = '{"someData": "value"}';

            const result = await job.run(mockTask, dependencyOutput);

            expect(result).toHaveProperty('workflowId');
            expect(result.tasks).toHaveLength(2);
        });
    });
});
