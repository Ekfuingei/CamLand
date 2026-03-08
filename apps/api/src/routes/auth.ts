/**
 * Auth routes - login, register, me
 */

import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { authenticate, type AuthRequest } from '../middleware/auth.js';

const JWT_SECRET = process.env.JWT_SECRET ?? 'camland-dev-secret-change-in-production';
const JWT_EXPIRES = process.env.JWT_EXPIRES ?? '7d';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const registerSchema = z.object({
  nationalId: z.string().min(5),
  email: z.string().email(),
  phone: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  password: z.string().min(8),
  role: z.enum(['citizen']).default('citizen'),
});

authRouter.post('/login', async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user?.passwordHash) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }
    const token = jwt.sign(
      { userId: user.id, role: user.role, email: user.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES }
    );
    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        nationalId: user.nationalId,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ success: false, error: e.errors });
    }
    res.status(500).json({ success: false, error: 'Login failed' });
  }
});

authRouter.post('/register', async (req, res) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: data.email }, { nationalId: data.nationalId }] },
    });
    if (existing) {
      return res.status(400).json({ success: false, error: 'Email or National ID already registered' });
    }
    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        nationalId: data.nationalId,
        email: data.email,
        phone: data.phone,
        firstName: data.firstName,
        lastName: data.lastName,
        passwordHash,
        role: data.role,
      },
    });
    const token = jwt.sign(
      { userId: user.id, role: user.role, email: user.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES }
    );
    res.status(201).json({
      success: true,
      token,
      user: {
        id: user.id,
        nationalId: user.nationalId,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    });
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ success: false, error: e.errors });
    }
    res.status(500).json({ success: false, error: 'Registration failed' });
  }
});

authRouter.get('/me', authenticate, (req: AuthRequest, res) => {
  res.json({ success: true, user: req.user });
});
