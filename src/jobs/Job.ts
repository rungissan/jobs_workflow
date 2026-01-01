import { Task } from "../models/Task";


export interface Job {
    run(task: Task, dependencyOutputString?: string): Promise<any>;
}