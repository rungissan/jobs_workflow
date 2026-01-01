import { Task } from '../models/Task';
import { Job } from './Job';

export class EmailNotificationJob implements Job {
    async run(task: Task, _dependencyOutputString?: string): Promise<void> {
        console.log(`Sending email notification for task ${task.taskId}...`);
        // Perform notification work
        await new Promise(resolve => setTimeout(resolve, 500));
        console.log('Email sent!');
    }
}