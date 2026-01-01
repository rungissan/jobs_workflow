import { AppDataSource } from '../data-source';
import { Task } from '../models/Task';
import { TaskRunner, TaskStatus } from './taskRunner';

export async function taskWorker() {
    const taskRepository = AppDataSource.getRepository(Task);
    const taskRunner = new TaskRunner(taskRepository);

    while (true) {
        const queuedTasks = await taskRepository.find({
            where: { status: TaskStatus.Queued },
            order: { stepNumber: 'ASC' },
            relations: ['workflow'],
            take: 50,
        });

        let ranTask = false;
        for (const task of queuedTasks) {
            const workflowId = task.workflow?.workflowId;
            if (!workflowId) {
                continue;
            }

            if (task.dependencyTaskId) {
                const dependency = await taskRepository.findOne({ where: { taskId: task.dependencyTaskId } });
                if (!dependency || dependency.status !== TaskStatus.Completed) {
                    continue;
                }
            }

            if (task.taskType === 'reportGeneration') {
                const unfinishedOthers = await taskRepository
                    .createQueryBuilder('t')
                    .where('t.workflowWorkflowId = :workflowId', { workflowId })
                    .andWhere('t.taskId != :taskId', { taskId: task.taskId })
                    .andWhere('t.status NOT IN (:...terminal)', {
                        terminal: [TaskStatus.Completed, TaskStatus.Failed],
                    })
                    .getCount();

                if (unfinishedOthers > 0) {
                    continue;
                }
            }

            const unfinishedPredecessors = await taskRepository
                .createQueryBuilder('t')
                .where('t.workflowWorkflowId = :workflowId', { workflowId })
                .andWhere('t.stepNumber < :stepNumber', { stepNumber: task.stepNumber })
                .andWhere('t.status NOT IN (:...terminal)', {
                    terminal: [TaskStatus.Completed, TaskStatus.Failed],
                })
                .getCount();

            if (unfinishedPredecessors > 0) {
                continue;
            }

            console.log(
                `Worker picked queued task ${task.taskId} (${task.taskType}) for workflow ${workflowId}`
            );
            try {
                await taskRunner.run(task);
            } catch (error) {
                console.error('Task execution failed. Task status has already been updated by TaskRunner.');
                console.error(error);
            }
            ranTask = true;
            break;
        }

        if (!ranTask && queuedTasks.length > 0) {
            // All queued tasks are waiting on predecessors; retry on next poll.
        }

        // Wait before checking for the next task again
        await new Promise(resolve => setTimeout(resolve, 5000));
    }
}