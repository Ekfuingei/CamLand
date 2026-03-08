import { Router } from 'express';
import { prisma } from '@camland/database';

export const usersRouter = Router();

usersRouter.get('/', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize as string) || 20));
    const skip = (page - 1) * pageSize;
    const role = req.query.role as string | undefined;

    const where = role ? { role } : {};

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: pageSize,
        select: {
          id: true,
          nationalId: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({
      items: users,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch users',
    });
  }
});

usersRouter.get('/:id', async (req, res) => {
  try {
    const user = await prisma.user.findFirst({
      where: { OR: [{ id: req.params.id }, { nationalId: req.params.id }] },
      select: {
        id: true,
        nationalId: true,
        email: true,
        phone: true,
        firstName: true,
        lastName: true,
        role: true,
        walletAddress: true,
        createdAt: true,
        parcels: { select: { parcelId: true, status: true, region: true, division: true } },
      },
    });
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });
    res.json(user);
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch user',
    });
  }
});
