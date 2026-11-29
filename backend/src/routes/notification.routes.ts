import { Router, Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { store } from '../services/store';

const router = Router();

// GET /api/v1/notifications
router.get('/', authenticateToken, (req: AuthRequest, res: Response) => {
  const notifications = store.getNotifications(req.user!.id);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return res.json({
    notifications,
    unreadCount,
  });
});

// PATCH /api/v1/notifications/:id/read
router.patch('/:id/read', authenticateToken, (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  store.markNotificationRead(id);

  return res.json({
    message: 'Notification marked as read.',
    notificationId: id,
  });
});

// PATCH /api/v1/notifications/read-all
router.patch('/read-all', authenticateToken, (req: AuthRequest, res: Response) => {
  const notifications = store.getNotifications(req.user!.id);
  notifications.forEach((n) => {
    store.markNotificationRead(n.id);
  });

  return res.json({
    message: 'All notifications marked as read.',
    count: notifications.length,
  });
});

export default router;
