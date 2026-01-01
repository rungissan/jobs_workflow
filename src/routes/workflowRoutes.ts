import { Request, Response, Router } from 'express';
import { AppDataSource } from '../data-source';
import { validateWorkflowId } from '../middleware/validators';
import { Workflow } from '../models/Workflow';
import { TaskStatus } from '../workers/taskRunner';
import { WorkflowStatus } from '../workflows/WorkflowFactory';

const router = Router();

/**
 * @swagger
 * /workflow/{id}/status:
 *   get:
 *     summary: Get workflow status
 *     description: Retrieves the current status of a workflow including completed and total task counts
 *     tags:
 *       - Workflows
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The workflow ID
 *         example: "3433c76d-f226-4c91-afb5-7dfc7accab24"
 *     responses:
 *       200:
 *         description: Workflow status retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WorkflowStatusResponse'
 *       400:
 *         description: Invalid workflow ID format
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Workflow not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to fetch workflow status
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/:id/status', validateWorkflowId, async (req: Request, res: Response) => {
    const workflowId = req.params.id;

    try {
        const workflowRepository = AppDataSource.getRepository(Workflow);
        const workflow = await workflowRepository.findOne({
            where: { workflowId },
            relations: ['tasks'],
        });

        if (!workflow) {
            res.status(404).json({ message: 'Workflow not found' });
            return;
        }

        const totalTasks = workflow.tasks?.length ?? 0;
        const completedTasks = (workflow.tasks ?? []).filter(t => t.status === TaskStatus.Completed).length;

        res.json({
            workflowId: workflow.workflowId,
            status: workflow.status,
            completedTasks,
            totalTasks,
        });
        return;
    } catch (error) {
        console.error('Error fetching workflow status:', error);
        res.status(500).json({ message: 'Failed to fetch workflow status' });
        return;
    }
});

/**
 * @swagger
 * /workflow/{id}/results:
 *   get:
 *     summary: Get workflow results
 *     description: Retrieves the final results of a completed workflow. Returns an error if the workflow is not yet completed.
 *     tags:
 *       - Workflows
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The workflow ID
 *         example: "3433c76d-f226-4c91-afb5-7dfc7accab24"
 *     responses:
 *       200:
 *         description: Workflow results retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WorkflowResultsResponse'
 *       400:
 *         description: Workflow is not yet completed or invalid ID format
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: Workflow not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to fetch workflow results
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.get('/:id/results', validateWorkflowId, async (req: Request, res: Response) => {
    const workflowId = req.params.id;

    try {
        const workflowRepository = AppDataSource.getRepository(Workflow);
        const workflow = await workflowRepository.findOne({ where: { workflowId } });

        if (!workflow) {
            res.status(404).json({ message: 'Workflow not found' });
            return;
        }

        if (workflow.status !== WorkflowStatus.Completed) {
            res.status(400).json({ message: 'Workflow is not yet completed' });
            return;
        }

        res.json({
            workflowId: workflow.workflowId,
            status: workflow.status,
            finalResult: workflow.finalResult ?? null,
        });
        return;
    } catch (error) {
        console.error('Error fetching workflow results:', error);
        res.status(500).json({ message: 'Failed to fetch workflow results' });
        return;
    }
});

export default router;
