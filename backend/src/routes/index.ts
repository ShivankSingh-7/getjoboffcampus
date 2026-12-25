import { Router } from 'express';
import { publicRouter } from './publicRoutes.js';
import { authRouter } from './authRoutes.js';
import { userRouter } from './userRoutes.js';
import { adminRouter } from './adminRoutes.js';

export const apiV1Router = Router();

apiV1Router.use('/', publicRouter);
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/me', userRouter);
apiV1Router.use('/admin', adminRouter);
