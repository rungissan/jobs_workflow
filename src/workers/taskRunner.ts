import { Repository } from 'typeorm';
import { getJobForTaskType } from '../jobs/JobFactory';
import { Result } from "../models/Result";
import { Task } from '../models/Task';
import { Workflow } from "../models/Workflow";
import { WorkflowStatus } from "../workflows/WorkflowFactory";

export enum TaskStatus {
    Queued = 'queued',
    InProgress = 'in_progress',
    Completed = 'completed',
    Failed = 'failed'
}

export class TaskRunner {
    constructor(
        private taskRepository: Repository<Task>,
    ) {}

    /**
     * Runs the appropriate job based on the task's type, managing the task's status.
     * @param task - The task entity that determines which job to run.
     * @throws If the job fails, it rethrows the error.
     */
    async run(task: Task): Promise<void> {
        let dependencyOutputString: string | undefined;
        if (task.dependencyTaskId) {
            const dependency = await this.taskRepository.findOne({ where: { taskId: task.dependencyTaskId } });
            if (!dependency) {
                task.status = TaskStatus.Failed;
                task.progress = null;
                task.output = JSON.stringify({ error: 'Dependency task not found', dependencyTaskId: task.dependencyTaskId });
                await this.taskRepository.save(task);
                return;
            }

            if (dependency.status === TaskStatus.Failed) {
                task.status = TaskStatus.Failed;
                task.progress = null;
                task.output = JSON.stringify({ error: 'Dependency task failed', dependencyTaskId: task.dependencyTaskId });
                await this.taskRepository.save(task);
                return;
            }

            if (dependency.status !== TaskStatus.Completed) {
                task.progress = 'waiting for dependency task to complete...';
                await this.taskRepository.save(task);
                return;
            }

            dependencyOutputString = dependency.output ?? undefined;
        }

        if (task.taskType === 'reportGeneration') {
            const workflowId = task.workflow?.workflowId;
            if (workflowId) {
                const unfinishedPredecessors = await this.taskRepository
                    .createQueryBuilder('t')
                    .where('t.workflowWorkflowId = :workflowId', { workflowId })
                    .andWhere('t.stepNumber < :stepNumber', { stepNumber: task.stepNumber })
                    .andWhere('t.status NOT IN (:...terminal)', { terminal: [TaskStatus.Completed, TaskStatus.Failed] })
                    .getCount();

                if (unfinishedPredecessors > 0) {
                    task.progress = `waiting for ${unfinishedPredecessors} preceding task(s) to finish...`;
                    await this.taskRepository.save(task);
                    return;
                }
            }
        }

        task.status = TaskStatus.InProgress;
        task.progress = 'starting job...';
        task.output = null;
        await this.taskRepository.save(task);
        const job = getJobForTaskType(task.taskType);

        try {
            console.log(`Starting job ${task.taskType} for task ${task.taskId}...`);
            const resultRepository = this.taskRepository.manager.getRepository(Result);
            const taskResult = await job.run(task, dependencyOutputString);
            console.log(`Job ${task.taskType} for task ${task.taskId} completed successfully.`);
            const result = new Result();
            result.taskId = task.taskId!;
            result.data = JSON.stringify(taskResult ?? {});
            await resultRepository.save(result);
            task.resultId = result.resultId!;
            task.output = result.data;
            task.status = TaskStatus.Completed;
            task.progress = null;
            await this.taskRepository.save(task);

        } catch (error: any) {
            console.error(`Error running job ${task.taskType} for task ${task.taskId}:`, error);

            task.status = TaskStatus.Failed;
            task.progress = null;
            task.output = JSON.stringify({
                error: error.message || 'Unknown error',
                taskType: task.taskType
            });
            await this.taskRepository.save(task);

            throw error;
        }

        const workflowRepository = this.taskRepository.manager.getRepository(Workflow);
        const currentWorkflow = await workflowRepository.findOne({ where: { workflowId: task.workflow.workflowId }, relations: ['tasks'] });

        if (currentWorkflow) {
            const previousStatus = currentWorkflow.status;
            const allCompleted = currentWorkflow.tasks.every(t => t.status === TaskStatus.Completed);
            const anyFailed = currentWorkflow.tasks.some(t => t.status === TaskStatus.Failed);

            if (anyFailed) {
                currentWorkflow.status = WorkflowStatus.Failed;
                
                // Aggregate partial results with failure information
                const allTaskResults = currentWorkflow.tasks.map(t => ({
                    taskId: t.taskId,
                    taskType: t.taskType,
                    stepNumber: t.stepNumber,
                    status: t.status,
                    output: t.output
                }));
                currentWorkflow.finalResult = JSON.stringify({
                    workflowId: currentWorkflow.workflowId,
                    status: 'failed',
                    tasks: allTaskResults
                });
            } else if (allCompleted) {
                currentWorkflow.status = WorkflowStatus.Completed;
                
                // Use report generation output as finalResult
                const reportTask = currentWorkflow.tasks.find(t => t.taskType === 'reportGeneration');
                if (reportTask && reportTask.output) {
                    currentWorkflow.finalResult = reportTask.output;
                }
            } else {
                currentWorkflow.status = WorkflowStatus.InProgress;
            }

            await workflowRepository.save(currentWorkflow);

            if (previousStatus !== currentWorkflow.status) {
                const completedTasks = currentWorkflow.tasks.filter(t => t.status === TaskStatus.Completed).length;
                const totalTasks = currentWorkflow.tasks.length;
                console.log(
                    `Workflow ${currentWorkflow.workflowId} status changed after ${task.taskType} (${task.taskId}): ${previousStatus} -> ${currentWorkflow.status} (${completedTasks}/${totalTasks} completed)`
                );
            }
        }
    }
}