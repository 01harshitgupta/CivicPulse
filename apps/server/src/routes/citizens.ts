import { Router } from 'express';
import { getRepository } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

export const citizensRouter = Router();

citizensRouter.use(requireAuth);

citizensRouter.get('/', async (req, res, next) => {
  try {
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const [citizens, isDemo] = await Promise.all([
      repo.listCitizens(orgId),
      repo.isDemoOnlyDataset(orgId),
    ]);
    res.json({ data: citizens, isDemoData: isDemo });
  } catch (err) {
    next(err);
  }
});
