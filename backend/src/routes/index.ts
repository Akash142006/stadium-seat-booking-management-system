import { Router } from 'express';
import authRoutes from './authRoutes';
import eventRoutes from './eventRoutes';
import stadiumRoutes from './stadiumRoutes';
import bookingRoutes from './bookingRoutes';
import adminRoutes from './adminRoutes';
import demoRoutes from './demoRoutes';

const router = Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      service: 'stadiumx-api',
      status: 'healthy',
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/events', eventRoutes);
router.use('/stadiums', stadiumRoutes);
router.use('/bookings', bookingRoutes);
router.use('/admin', adminRoutes);
router.use('/demo', demoRoutes);

export default router;
