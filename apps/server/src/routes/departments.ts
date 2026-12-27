import { Router } from 'express';
import { createDepartmentSchema, updateDepartmentSchema } from '@civicpulse/shared';
import { getRepository } from '../db/index.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/error.js';

export const departmentsRouter = Router();

departmentsRouter.use(requireAuth);

departmentsRouter.get('/', async (req, res, next) => {
  try {
    const repo = await getRepository();
    const departments = await repo.listDepartments(req.user!.organizationId);
    res.json({ data: departments });
  } catch (err) {
    next(err);
  }
});

departmentsRouter.post('/', requireRole('super_admin', 'org_admin'), async (req, res, next) => {
  try {
    const input = createDepartmentSchema.parse(req.body);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;

    const existing = await repo.getDepartmentByCode(orgId, input.code);
    if (existing) {
      throw new AppError(409, `Department code "${input.code}" already exists`, 'DUPLICATE_CODE');
    }

    const dept = await repo.createDepartment({
      organizationId: orgId,
      cityId: input.cityId ?? null,
      code: input.code,
      name: input.name,
      description: input.description,
      categories: input.categories,
      contactEmail: input.contactEmail || null,
      slaHours: input.slaHours,
      isActive: input.isActive,
      isDemo: false,
    });

    await repo.addAuditLog({
      organizationId: orgId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'DEPARTMENT_CREATED',
      entityType: 'department',
      entityId: dept.id,
      details: { code: dept.code, name: dept.name, categories: dept.categories },
    });

    res.status(201).json(dept);
  } catch (err) {
    next(err);
  }
});

departmentsRouter.patch('/:id', requireRole('super_admin', 'org_admin'), async (req, res, next) => {
  try {
    const input = updateDepartmentSchema.parse(req.body);
    const repo = await getRepository();
    const orgId = req.user!.organizationId;

    const updated = await repo.updateDepartment(orgId, String(req.params.id), {
      ...input,
      contactEmail: input.contactEmail === '' ? null : input.contactEmail,
    });
    if (!updated) {
      throw new AppError(404, 'Department not found', 'NOT_FOUND');
    }

    await repo.addAuditLog({
      organizationId: orgId,
      actorUserId: req.user!.id,
      actorLabel: req.user!.fullName,
      action: 'DEPARTMENT_UPDATED',
      entityType: 'department',
      entityId: updated.id,
      details: input as Record<string, unknown>,
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});
