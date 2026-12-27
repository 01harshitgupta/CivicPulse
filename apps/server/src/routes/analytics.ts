import { Router } from 'express';
import {
  CATEGORY_META,
  COMPLAINT_CATEGORIES,
  type AnalyticsOverview,
  type CategoryStat,
  type HotspotPoint,
  type TrendPoint,
} from '@civicpulse/shared';
import { getRepository } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);

analyticsRouter.get('/overview', async (req, res, next) => {
  try {
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const [complaints, calls, departments, isDemoData] = await Promise.all([
      repo.listAllComplaints(orgId),
      repo.listCallSessions(orgId, 500),
      repo.listDepartments(orgId),
      repo.isDemoOnlyDataset(orgId),
    ]);

    const total = complaints.length;
    const pending = complaints.filter((c) => c.status === 'reported' || c.status === 'under_review').length;
    const inProgress = complaints.filter((c) => c.status === 'assigned' || c.status === 'in_progress').length;
    const resolved = complaints.filter((c) => c.status === 'resolved').length;
    const rejected = complaints.filter((c) => c.status === 'rejected').length;
    const urgent = complaints.filter((c) => c.priority === 'critical' || c.priority === 'high').length;
    const emergencyFlagged = complaints.filter((c) => c.isEmergencyFlagged).length;

    const overview: AnalyticsOverview = {
      totalComplaints: total,
      pendingComplaints: pending,
      inProgressComplaints: inProgress,
      resolvedComplaints: resolved,
      rejectedComplaints: rejected,
      urgentComplaints: urgent,
      emergencyFlagged,
      totalCalls: calls.length,
      activeDepartments: departments.filter((d) => d.isActive).length,
      resolutionRate: total > 0 ? Math.round((resolved / total) * 100) : 0,
      isDemoData,
      dataModeLabel: isDemoData
        ? 'Demonstration dataset — clearly labelled sample records'
        : repo.mode === 'postgresql'
          ? 'Live PostgreSQL dataset'
          : 'Mixed local dataset (includes demo seed)',
      recentComplaints: complaints.slice(0, 6),
    };

    res.json(overview);
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/categories', async (req, res, next) => {
  try {
    const repo = await getRepository();
    const complaints = await repo.listAllComplaints(req.user!.organizationId);
    const total = complaints.length;

    const stats: CategoryStat[] = COMPLAINT_CATEGORIES.map((category) => {
      const subset = complaints.filter((c) => c.category === category);
      const count = subset.length;
      const resolvedCount = subset.filter((c) => c.status === 'resolved').length;
      const openCount = subset.filter((c) => c.status !== 'resolved' && c.status !== 'rejected').length;
      return {
        category,
        label: CATEGORY_META[category].label,
        color: CATEGORY_META[category].color,
        count,
        openCount,
        resolvedCount,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    }).sort((a, b) => b.count - a.count);

    res.json({ data: stats, total });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/trends', async (req, res, next) => {
  try {
    const repo = await getRepository();
    const complaints = await repo.listAllComplaints(req.user!.organizationId);
    const days = Math.min(30, Math.max(7, Number(req.query.days) || 14));

    const buckets = new Map<string, TrendPoint>();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      buckets.set(key, { date: key, reported: 0, inProgress: 0, resolved: 0 });
    }

    for (const c of complaints) {
      const key = c.createdAt.slice(0, 10);
      const point = buckets.get(key);
      if (point) {
        point.reported += 1;
        if (c.status === 'in_progress' || c.status === 'assigned') point.inProgress += 1;
        if (c.status === 'resolved') point.resolved += 1;
      }
    }

    res.json({ data: Array.from(buckets.values()), days });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/hotspots', async (req, res, next) => {
  try {
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const [complaints, cities] = await Promise.all([
      repo.listAllComplaints(orgId),
      repo.listCities(orgId),
    ]);
    const cityMap = new Map(cities.map((c) => [c.id, c.name]));

    const grouped = new Map<string, HotspotPoint>();
    for (const c of complaints) {
      const areaLabel = c.locationText.split(',')[0].trim();
      const key = `${c.cityId ?? 'none'}|${areaLabel.toLowerCase()}|${c.category}`;
      const existing = grouped.get(key);
      const isUrgent = c.priority === 'high' || c.priority === 'critical';
      if (existing) {
        existing.count += 1;
        if (isUrgent) existing.urgentCount += 1;
      } else {
        grouped.set(key, {
          cityId: c.cityId,
          cityName: (c.cityId && cityMap.get(c.cityId)) || 'Unassigned City',
          areaLabel,
          category: c.category,
          latitude: c.latitude,
          longitude: c.longitude,
          count: 1,
          urgentCount: isUrgent ? 1 : 0,
          isDemo: c.isDemo,
        });
      }
    }

    const data = Array.from(grouped.values()).sort((a, b) => b.count - a.count || b.urgentCount - a.urgentCount);
    res.json({ data });
  } catch (err) {
    next(err);
  }
});
