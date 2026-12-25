import { Router } from 'express';
import {
  changePassword,
  deleteMyAccount,
  forgotPassword,
  login,
  logout,
  logoutAll,
  me,
  refresh,
  register,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { changePasswordSchema, loginSchema, registerSchema } from '../validation/schemas.js';

export const authRouter = Router();

authRouter.post('/register', authLimiter, validateBody(registerSchema), register);
authRouter.post('/login', authLimiter, validateBody(loginSchema), login);
authRouter.post('/refresh', authLimiter, refresh);
authRouter.post('/logout', logout);
authRouter.post('/logout-all', requireAuth, logoutAll);
authRouter.post('/forgot-password', authLimiter, forgotPassword);
authRouter.post('/change-password', authLimiter, requireAuth, validateBody(changePasswordSchema), changePassword);
authRouter.get('/me', requireAuth, me);
authRouter.delete('/me', requireAuth, deleteMyAccount);
