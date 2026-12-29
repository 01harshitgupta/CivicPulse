import { Router } from 'express';
import {
  CATEGORY_META,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  PRIORITY_META,
  STATUS_META,
  analyticsFilterSchema,
  type AnalyticsOverview,
  type CategoryStat,
  type Complaint,
  type DepartmentAnalyticsStat,
  type HotspotPoint,
  type TrendPoint,
} from '@civicpulse/shared';
import { getRepository } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);

function applyComplaintFilters(
  complaints: Complaint[],
  filters: { from?: string; to?: string; category?: string; departmentId?: string }
): Complaint[] {
  const fromMs = filters.from ? new Date(filters.from).getTime() : null;
  const toMs = filters.to
    ? new Date(filters.to.length === 10 ? `${filters.to}T23:59:59.999Z` : filters.to).getTime()
    : null;

  return complaints.filter((c) => {
    if (filters.category && c.category !== filters.category) return false;
    if (filters.departmentId && c.departmentId !== filters.departmentId) return false;
    const createdMs = new Date(c.createdAt).getTime();
    if (fromMs !== null && !Number.isNaN(fromMs) && createdMs < fromMs) return false;
    if (toMs !== null && !Number.isNaN(toMs) && createdMs > toMs) return false;
    return true;
  });
}

function calcAvgResolutionHours(complaints: Complaint[]): number | null {
  const durations: number[] = [];
  for (const c of complaints) {
    if ((c.status === 'resolved' || c.status === 'closed') && c.resolvedAt) {
      const hours = (new Date(c.resolvedAt).getTime() - new Date(c.createdAt).getTime()) / 3_600_000;
      if (hours >= 0 && Number.isFinite(hours)) durations.push(hours);
    }
  }
  if (durations.length === 0) return null;
  const avg = durations.reduce((s, v) => s + v, 0) / durations.length;
  return Number(avg.toFixed(1));
}

analyticsRouter.get('/overview', async (req, res, next) => {
  try {
    const filters = analyticsFilterSchema.parse(req.query);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const [allComplaints, calls, departments, isDemoData] = await Promise.all([
      repo.listAllComplaints(orgId),
      repo.listCallSessions(orgId, 500),
      repo.listDepartments(orgId),
      repo.isDemoOnlyDataset(orgId),
    ]);

    const complaints = applyComplaintFilters(allComplaints, filters);

    const total = complaints.length;
    const pending = complaints.filter((c) => c.status === 'reported' || c.status === 'under_review').length;
    const inProgress = complaints.filter((c) => c.status === 'assigned' || c.status === 'in_progress').length;
    const resolved = complaints.filter((c) => c.status === 'resolved').length;
    const closed = complaints.filter((c) => c.status === 'closed').length;
    const reopened = complaints.filter((c) => c.status === 'reopened').length;
    const rejected = complaints.filter((c) => c.status === 'rejected').length;
    const open = complaints.filter(
      (c) => c.status !== 'resolved' && c.status !== 'closed' && c.status !== 'rejected'
    ).length;
    const urgent = complaints.filter((c) => c.priority === 'critical' || c.priority === 'high').length;
    const emergencyFlagged = complaints.filter((c) => c.isEmergencyFlagged).length;
    const duplicateComplaintCount = complaints.filter((c) => Boolean(c.incidentGroupId)).length;
    const avgResolutionHours = calcAvgResolutionHours(complaints);
    const completedCount = resolved + closed;

    const overview: AnalyticsOverview = {
      totalComplaints: total,
      openComplaints: open,
      pendingComplaints: pending,
      inProgressComplaints: inProgress,
      resolvedComplaints: completedCount,
      closedComplaints: closed,
      reopenedComplaints: reopened,
      rejectedComplaints: rejected,
      urgentComplaints: urgent,
      emergencyFlagged,
      duplicateComplaintCount,
      avgResolutionHours,
      totalCalls: calls.length,
      activeDepartments: departments.filter((d) => d.isActive).length,
      resolutionRate: total > 0 ? Math.round((completedCount / total) * 100) : 0,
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
    const filters = analyticsFilterSchema.parse(req.query);
    const repo = await getRepository();
    const allComplaints = await repo.listAllComplaints(req.user!.organizationId);
    const complaints = applyComplaintFilters(allComplaints, filters);
    const total = complaints.length;

    const stats: CategoryStat[] = COMPLAINT_CATEGORIES.map((category) => {
      const subset = complaints.filter((c) => c.category === category);
      const count = subset.length;
      const resolvedCount = subset.filter((c) => c.status === 'resolved' || c.status === 'closed').length;
      const openCount = subset.filter(
        (c) => c.status !== 'resolved' && c.status !== 'closed' && c.status !== 'rejected'
      ).length;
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

analyticsRouter.get('/urgencies', async (req, res, next) => {
  try {
    const filters = analyticsFilterSchema.parse(req.query);
    const repo = await getRepository();
    const allComplaints = await repo.listAllComplaints(req.user!.organizationId);
    const complaints = applyComplaintFilters(allComplaints, filters);
    const total = complaints.length;

    const data = COMPLAINT_PRIORITIES.map((priority) => {
      const count = complaints.filter((c) => c.priority === priority).length;
      return {
        priority,
        label: PRIORITY_META[priority].label,
        color: PRIORITY_META[priority].color,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    });
    res.json({ data, total });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/statuses', async (req, res, next) => {
  try {
    const filters = analyticsFilterSchema.parse(req.query);
    const repo = await getRepository();
    const allComplaints = await repo.listAllComplaints(req.user!.organizationId);
    const complaints = applyComplaintFilters(allComplaints, filters);
    const total = complaints.length;

    const data = COMPLAINT_STATUSES.map((status) => {
      const count = complaints.filter((c) => c.status === status).length;
      return {
        status,
        label: STATUS_META[status].label,
        color: STATUS_META[status].color,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    });
    res.json({ data, total });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/departments', async (req, res, next) => {
  try {
    const filters = analyticsFilterSchema.parse(req.query);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const [allComplaints, departments] = await Promise.all([
      repo.listAllComplaints(orgId),
      repo.listDepartments(orgId),
    ]);
    const complaints = applyComplaintFilters(allComplaints, {
      from: filters.from,
      to: filters.to,
      category: filters.category,
    });
    const nowMs = Date.now();

    const data: DepartmentAnalyticsStat[] = departments
      .filter((d) => (!filters.departmentId ? true : d.id === filters.departmentId))
      .map((dept) => {
        const subset = complaints.filter((c) => c.departmentId === dept.id);
        const totalAssigned = subset.length;
        const openSubset = subset.filter(
          (c) => c.status !== 'resolved' && c.status !== 'closed' && c.status !== 'rejected'
        );
        const resolvedCount = subset.filter((c) => c.status === 'resolved' || c.status === 'closed').length;
        const overdueCount = openSubset.filter((c) => {
          const ageHours = (nowMs - new Date(c.createdAt).getTime()) / 3_600_000;
          return ageHours > dept.slaHours;
        }).length;

        return {
          departmentId: dept.id,
          code: dept.code,
          name: dept.name,
          slaHours: dept.slaHours,
          totalAssigned,
          openCount: openSubset.length,
          resolvedCount,
          overdueCount,
          avgResolutionHours: calcAvgResolutionHours(subset),
          resolutionRate: totalAssigned > 0 ? Math.round((resolvedCount / totalAssigned) * 100) : 0,
          sampleSizeWarning: resolvedCount < 3,
        };
      })
      .sort((a, b) => b.totalAssigned - a.totalAssigned);

    res.json({ data });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/trends', async (req, res, next) => {
  try {
    const filters = analyticsFilterSchema.parse(req.query);
    const repo = await getRepository();
    const allComplaints = await repo.listAllComplaints(req.user!.organizationId);
    const complaints = applyComplaintFilters(allComplaints, filters);
    const days = filters.days;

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
        if (c.status === 'resolved' || c.status === 'closed') point.resolved += 1;
      }
    }

    res.json({ data: Array.from(buckets.values()), days });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/hotspots', async (req, res, next) => {
  try {
    const filters = analyticsFilterSchema.parse(req.query);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;
    const [allComplaints, cities] = await Promise.all([
      repo.listAllComplaints(orgId),
      repo.listCities(orgId),
    ]);
    const complaints = applyComplaintFilters(allComplaints, filters);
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
