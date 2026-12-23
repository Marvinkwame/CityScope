import { Router } from 'express';
import { serveStored } from './storedPayload.js';

export const hoursRouter = Router({ mergeParams: true });

/** The city's supermarket opening hours, as "npm run hours:build" stored them. */
hoursRouter.get('/', (req, res) =>
  serveStored(req, res, { table: 'reach_hours', missing: 'No opening hours for this city' }),
);
