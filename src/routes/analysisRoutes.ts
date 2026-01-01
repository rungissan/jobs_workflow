import { Request, Response, Router } from 'express';
import path from 'path';
import { AppDataSource } from '../data-source';
import { validateAnalysisRequest } from '../middleware/validators';
import { WorkflowFactory } from '../workflows/WorkflowFactory'; // Create a folder for factories if you prefer

const router = Router();
const workflowFactory = new WorkflowFactory(AppDataSource);

/**
 * @swagger
 * /analysis:
 *   post:
 *     summary: Create a new workflow from GeoJSON data
 *     description: Creates a workflow with tasks defined in the YAML configuration file. Tasks are queued for asynchronous processing.
 *     tags:
 *       - Workflows
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/WorkflowCreate'
 *           example:
 *             clientId: "client123"
 *             geoJson:
 *               type: "Polygon"
 *               coordinates:
 *                 - [
 *                     [-63.624885020050996, -10.311050368263523],
 *                     [-63.624885020050996, -10.367865108370523],
 *                     [-63.61278302732815, -10.367865108370523],
 *                     [-63.61278302732815, -10.311050368263523],
 *                     [-63.624885020050996, -10.311050368263523]
 *                   ]
 *     responses:
 *       202:
 *         description: Workflow created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/WorkflowCreatedResponse'
 *       400:
 *         description: Validation failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       500:
 *         description: Failed to create workflow
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post('/', validateAnalysisRequest, async (req: Request, res: Response) => {
    const { clientId, geoJson } = req.body;
    const workflowFile = path.join(__dirname, '../workflows/example_workflow.yml');

    try {
        const workflow = await workflowFactory.createWorkflowFromYAML(workflowFile, clientId, JSON.stringify(geoJson));

        res.status(202).json({
            workflowId: workflow.workflowId,
            message: 'Workflow created and tasks queued from YAML definition.'
        });
    } catch (error: any) {
        console.error('Error creating workflow:', error);
        res.status(500).json({ message: 'Failed to create workflow' });
    }
});

export default router;