import { Task } from '../../models/Task';
import { Workflow } from '../../models/Workflow';
import { PolygonAreaJob } from '../PolygonAreaJob';

describe('PolygonAreaJob', () => {
    let job: PolygonAreaJob;
    let mockTask: Task;

    beforeEach(() => {
        job = new PolygonAreaJob();
        mockTask = {
            taskId: 'test-task-id',
            clientId: 'test-client',
            geoJson: '',
            status: 'queued',
            taskType: 'polygonArea',
            stepNumber: 1,
            workflow: new Workflow(),
        } as Task;
    });

    describe('run', () => {
        it('should calculate area for valid polygon GeoJSON', async () => {
            const validPolygon = {
                type: 'Polygon',
                coordinates: [
                    [
                        [-63.624885020050996, -10.311050368263523],
                        [-63.624885020050996, -10.367865108370523],
                        [-63.61278302732815, -10.367865108370523],
                        [-63.61278302732815, -10.311050368263523],
                        [-63.624885020050996, -10.311050368263523],
                    ],
                ],
            };

            mockTask.geoJson = JSON.stringify(validPolygon);

            const result = await job.run(mockTask);

            expect(result).toHaveProperty('areaSqMeters');
            expect(typeof result.areaSqMeters).toBe('number');
            expect(result.areaSqMeters).toBeGreaterThan(0);
        });

        it('should throw error for invalid JSON', async () => {
            mockTask.geoJson = 'invalid-json';

            await expect(job.run(mockTask)).rejects.toThrow(
                'Invalid GeoJSON in task.geoJson: not valid JSON'
            );
        });

        it('should throw error for non-object GeoJSON', async () => {
            mockTask.geoJson = JSON.stringify('not-an-object');

            await expect(job.run(mockTask)).rejects.toThrow(
                'Invalid GeoJSON in task.geoJson: missing type'
            );
        });

        it('should throw error for non-Polygon GeoJSON type', async () => {
            const pointGeoJson = {
                type: 'Point',
                coordinates: [-63.624885020050996, -10.311050368263523],
            };

            mockTask.geoJson = JSON.stringify(pointGeoJson);

            await expect(job.run(mockTask)).rejects.toThrow(
                'Unsupported GeoJSON type: Point'
            );
        });

        it('should throw error for missing type property', async () => {
            const invalidGeoJson = {
                coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
            };

            mockTask.geoJson = JSON.stringify(invalidGeoJson);

            await expect(job.run(mockTask)).rejects.toThrow(
                'Invalid GeoJSON in task.geoJson: missing type'
            );
        });

        it('should calculate area for large Polygon', async () => {
            const largePolygon = {
                type: 'Polygon',
                coordinates: [
                    [
                        [-63.624885020050996, -10.311050368263523],
                        [-63.624885020050996, -10.367865108370523],
                        [-63.61278302732815, -10.367865108370523],
                        [-63.61278302732815, -10.311050368263523],
                        [-63.624885020050996, -10.311050368263523],
                    ],
                ],
            };

            mockTask.geoJson = JSON.stringify(largePolygon);

            const result = await job.run(mockTask);

            expect(result).toHaveProperty('areaSqMeters');
            expect(result.areaSqMeters).toBeGreaterThan(0);
        });

        it('should work with dependency output parameter', async () => {
            const validPolygon = {
                type: 'Polygon',
                coordinates: [
                    [
                        [-63.624885020050996, -10.311050368263523],
                        [-63.624885020050996, -10.367865108370523],
                        [-63.61278302732815, -10.367865108370523],
                        [-63.61278302732815, -10.311050368263523],
                        [-63.624885020050996, -10.311050368263523],
                    ],
                ],
            };

            mockTask.geoJson = JSON.stringify(validPolygon);
            const dependencyOutput = '{"someData": "value"}';

            const result = await job.run(mockTask, dependencyOutput);

            expect(result).toHaveProperty('areaSqMeters');
            expect(result.areaSqMeters).toBeGreaterThan(0);
        });
    });
});
