import { NextFunction, Request, Response } from 'express';
import { body, param, validationResult } from 'express-validator';

// Validation middleware to check for errors
export const handleValidationErrors = (req: Request, res: Response, next: NextFunction) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        res.status(400).json({ 
            message: 'Validation failed',
            errors: errors.array() 
        });
        return;
    }
    next();
};

// Validation rules for POST /analysis
export const validateAnalysisRequest = [
    body('clientId')
        .isString()
        .notEmpty()
        .withMessage('clientId is required and must be a string')
        .trim(),
    
    body('geoJson')
        .notEmpty()
        .withMessage('geoJson is required')
        .isObject()
        .withMessage('geoJson must be an object'),
    
    body('geoJson.type')
        .isString()
        .notEmpty()
        .withMessage('geoJson.type is required and must be a string'),
    
    body('geoJson.coordinates')
        .isArray()
        .withMessage('geoJson.coordinates must be an array')
        .notEmpty()
        .withMessage('geoJson.coordinates cannot be empty'),
    
    handleValidationErrors
];

// Validation rules for GET /workflow/:id/status and /workflow/:id/results
export const validateWorkflowId = [
    param('id')
        .isUUID()
        .withMessage('Workflow ID must be a valid UUID'),
    
    handleValidationErrors
];
