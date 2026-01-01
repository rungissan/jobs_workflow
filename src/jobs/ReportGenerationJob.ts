import { AppDataSource } from '../data-source';
import { Task } from '../models/Task';
import { TaskStatus } from '../workers/taskRunner';
import { Job } from './Job';

type ReportTaskEntry = {
    taskId: string;
    type: string;
    status: TaskStatus;
    output: unknown | null;
    error?: string;
};

export class ReportGenerationJob implements Job {
    async run(task: Task, _dependencyOutputString?: string): Promise<{ workflowId: string; tasks: ReportTaskEntry[]; finalReport: string }> {
        const workflowId = task.workflow?.workflowId;
        if (!workflowId) {
            throw new Error('ReportGenerationJob requires task.workflow.workflowId');
        }

        const taskRepository = AppDataSource.getRepository(Task);

        const precedingTasks = await taskRepository.find({
            where: {
                workflow: { workflowId },
            },
            relations: ['workflow'],
        });

        const priorSteps = precedingTasks
            .filter(t => t.stepNumber < task.stepNumber)
            .sort((a, b) => a.stepNumber - b.stepNumber);

        const notFinished = priorSteps.filter(
            t => t.status !== TaskStatus.Completed && t.status !== TaskStatus.Failed
        );

        const tasks: ReportTaskEntry[] = priorSteps.map(t => {
            let parsedOutput: unknown | null = null;
            if (t.output) {
                try {
                    parsedOutput = JSON.parse(t.output);
                } catch {
                    parsedOutput = t.output;
                }
            }

            const entry: ReportTaskEntry = {
                taskId: t.taskId,
                type: t.taskType,
                status: t.status,
                output: parsedOutput,
            };

            if (t.status === TaskStatus.Failed) {
                entry.error = 'Task failed';
            }

            return entry;
        });

        return {
            workflowId,
            tasks,
            finalReport: notFinished.length > 0
                ? `Report not ready: ${notFinished.length} preceding task(s) still in progress.`
                : 'Aggregated data and results',
        };
    }
}
