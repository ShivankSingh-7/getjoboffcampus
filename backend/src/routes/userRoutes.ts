import { Router } from 'express';
import {
  addBookmark,
  getMatchingJobsForUser,
  listBookmarks,
  removeBookmark,
  updatePreferences,
} from '../controllers/userController.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { bookmarkToggleSchema, updatePreferencesSchema } from '../validation/schemas.js';

export const userRouter = Router();

userRouter.use(requireAuth);

userRouter.get('/bookmarks', listBookmarks);
userRouter.post('/bookmarks', validateBody(bookmarkToggleSchema), addBookmark);
userRouter.delete('/bookmarks/:targetType/:targetId', removeBookmark);
userRouter.patch('/preferences', validateBody(updatePreferencesSchema), updatePreferences);
userRouter.get('/matches', getMatchingJobsForUser);
