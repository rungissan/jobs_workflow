import area from '@turf/area';
import { GeoJSON } from 'geojson';
import { Task } from '../models/Task';
import { Job } from './Job';

function isGeoJsonObject(value: unknown): value is GeoJSON {

    return typeof value === 'object' && value !== null && 'type' in value;
}

function ensureAreaSupportedGeoJson(value: GeoJSON): GeoJSON {

    // checks for type Polygon
    const type = (value as any).type;


    if (type === 'Polygon') {
        return value;
    }


    throw new Error(`Unsupported GeoJSON type: ${type}`);
}

export class PolygonAreaJob implements Job {

    async run(task: Task, _dependencyOutputString?: string): Promise<{ areaSqMeters: number }> {
        console.log(`Calculating polygon area for task ${task.taskId}...`);


        if (!task.geoJson || typeof task.geoJson !== 'string') {
            throw new Error('Invalid task.geoJson: expected a JSON string');
        }


        let parsed: unknown;
        try {
            parsed = JSON.parse(task.geoJson);
        } catch {
            throw new Error('Invalid GeoJSON in task.geoJson: not valid JSON');
        }


        if (!isGeoJsonObject(parsed)) {
            throw new Error('Invalid GeoJSON in task.geoJson: missing type');
        }


        const supportedGeoJson = ensureAreaSupportedGeoJson(parsed);


        const areaSqMeters = area(supportedGeoJson);
        if (!Number.isFinite(areaSqMeters) || areaSqMeters < 0) {
            throw new Error('Area calculation failed');
        }


        return { areaSqMeters };
    }
}
