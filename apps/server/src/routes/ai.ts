import { Router } from 'express';
import { aiAnalyzeRequestSchema } from '@civicpulse/shared';
import { getRepository } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { computeGeographicClusters, findPossibleDuplicates } from '../services/ai/deterministic.js';
import { analyzeComplaintIntelligence } from '../services/ai/service.js';

export const aiRouter = Router();

aiRouter.use(requireAuth);

aiRouter.post('/analyze', async (req, res, next) => {
  try {
    const input = aiAnalyzeRequestSchema.parse(req.body);
    const repo = await getRepository();
    const result = await analyzeComplaintIntelligence(repo, req.user!.organizationId, input);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

aiRouter.get('/clusters', async (req, res, next) => {
  try {
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const complaints = await repo.listAllComplaints(orgId);

    // Recompute live geographic clusters from real coordinate-bearing records
    const computed = computeGeographicClusters(complaints, orgId, 1200);
    const clusters = await repo.replaceClusters(orgId, computed);

    // Compute possible duplicate pairs transparently
    const duplicateGroups: Array<{
      primaryTicketId: string;
      primaryId: string;
      primaryTitle: string;
      category: string;
      locationText: string;
      candidates: ReturnType<typeof findPossibleDuplicates>;
    }> = [];
    const seenPairs = new Set<string>();

    for (const c of complaints) {
      if (c.status === 'rejected') continue;
      const others = complaints.filter((o) => o.id !== c.id);
      const matches = findPossibleDuplicates(
        {
          description: `${c.title} ${c.description}`,
          category: c.category,
          locationText: c.locationText,
          latitude: c.latitude,
          longitude: c.longitude,
        },
        others,
        3
      ).filter((m) => m.similarityScore >= 0.45);

      if (matches.length > 0) {
        const pairKey = [c.id, matches[0].id].sort().join(':');
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        duplicateGroups.push({
          primaryTicketId: c.ticketId,
          primaryId: c.id,
          primaryTitle: c.title,
          category: c.category,
          locationText: c.locationText,
          candidates: matches,
        });
      }
    }

    res.json({
      clusters,
      duplicateGroups,
      isDemoData: await repo.isDemoOnlyDataset(orgId),
    });
  } catch (err) {
    next(err);
  }
});
