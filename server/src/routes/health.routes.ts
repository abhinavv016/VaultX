import { Router } from 'express';
import { checkHealth } from '../controllers/health.controller.js';

const healthRouter = Router();

healthRouter.get('/', checkHealth);

export default healthRouter;
