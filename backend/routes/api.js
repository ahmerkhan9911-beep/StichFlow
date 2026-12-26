const express = require('express');
const { body } = require('express-validator');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const auth = require('../controllers/authController');
const customers = require('../controllers/customerController');
const tailors = require('../controllers/tailorController');
const designs = require('../controllers/designController');
const measurements = require('../controllers/measurementController');
const orders = require('../controllers/orderController');
const payments = require('../controllers/paymentController');
const production = require('../controllers/productionController');
const reports = require('../controllers/reportController');
const notifications = require('../controllers/notificationController');
const reviews = require('../controllers/reviewController');
const asm = require('../controllers/asmController');

const router = express.Router();

// Health & 8086 Engine Info (public)
router.get('/health', asm.health);

// Auth (simple session tokens, zero JWT/bcrypt)
router.post(
  '/auth/register',
  [
    body('fullName').trim().notEmpty().withMessage('Full name is required.'),
    body('email').isEmail().withMessage('Enter a valid email address.'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters.'),
  ],
  handleValidation,
  auth.register
);
router.post(
  '/auth/login',
  [
    body('email').isEmail().withMessage('Enter a valid email address.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  handleValidation,
  auth.login
);
router.post('/auth/logout', authenticate, auth.logout);
router.get('/auth/me', authenticate, auth.me);
router.put('/auth/profile', authenticate, auth.updateProfile);

// Designs (public/authenticated browse; Admin manages)
router.get('/designs', optionalAuth, designs.listDesigns);
router.get('/designs/:id', optionalAuth, designs.getDesign);
router.post('/designs', authenticate, authorize('Admin'), designs.createDesign);
router.put('/designs/:id', authenticate, authorize('Admin'), designs.updateDesign);
router.delete('/designs/:id', authenticate, authorize('Admin'), designs.deleteDesign);

// Reviews
router.get('/reviews', optionalAuth, reviews.listReviews);
router.post('/reviews', authenticate, authorize('Customer'), reviews.createReview);

// Customers (Admin full CRUD; Tailor assigned order customers only)
router.get('/customers', authenticate, authorize('Admin', 'Tailor'), customers.listCustomers);
router.get('/customers/:id', authenticate, authorize('Admin', 'Tailor', 'Customer'), customers.getCustomer);
router.post(
  '/customers',
  authenticate,
  authorize('Admin'),
  [
    body('name').trim().notEmpty().withMessage('Customer name is required.'),
    body('phone').trim().notEmpty().withMessage('Phone number is required.'),
  ],
  handleValidation,
  customers.createCustomer
);
router.put('/customers/:id', authenticate, authorize('Admin'), customers.updateCustomer);
router.delete('/customers/:id', authenticate, authorize('Admin'), customers.deleteCustomer);

// Tailors (Admin only)
router.get('/tailors', authenticate, authorize('Admin'), tailors.listTailors);
router.get('/tailors/:id', authenticate, authorize('Admin'), tailors.getTailor);
router.post(
  '/tailors',
  authenticate,
  authorize('Admin'),
  [
    body('name').trim().notEmpty().withMessage('Tailor name is required.'),
    body('phone').trim().notEmpty().withMessage('Phone number is required.'),
    body('email').isEmail().withMessage('Valid email is required.'),
  ],
  handleValidation,
  tailors.createTailor
);
router.put('/tailors/:id', authenticate, authorize('Admin'), tailors.updateTailor);
router.patch('/tailors/:id/toggle', authenticate, authorize('Admin'), tailors.toggleTailorStatus);

// Measurements
router.get('/measurements', authenticate, authorize('Admin', 'Tailor', 'Customer'), measurements.listMeasurements);
router.post('/measurements/compare', authenticate, authorize('Admin', 'Tailor', 'Customer'), measurements.compare);
router.get('/measurements/:id', authenticate, authorize('Admin', 'Tailor', 'Customer'), measurements.getMeasurement);
router.post('/measurements', authenticate, authorize('Admin', 'Customer'), measurements.createMeasurement);
router.patch('/measurements/:id/verify', authenticate, authorize('Admin', 'Tailor'), measurements.verifyMeasurement);

// Orders
router.get('/orders', authenticate, authorize('Admin', 'Tailor', 'Customer'), orders.listOrders);
router.get('/orders/:id', authenticate, authorize('Admin', 'Tailor', 'Customer'), orders.getOrder);
router.post('/orders', authenticate, authorize('Admin', 'Customer'), orders.createOrder);
router.put('/orders/:id', authenticate, authorize('Admin'), orders.updateOrder);
router.delete('/orders/:id', authenticate, authorize('Admin'), orders.deleteOrder);
router.patch('/orders/:id/review', authenticate, authorize('Admin'), orders.approveOrReject);
router.patch('/orders/:id/assign', authenticate, authorize('Admin'), orders.assignTailor);
router.patch('/orders/:id/status', authenticate, authorize('Admin', 'Tailor'), orders.updateStatus);

// Payments (Admin all + create; Customer own view + invoice; Tailor blocked)
router.get('/payments', authenticate, authorize('Admin', 'Customer'), payments.listPayments);
router.post('/payments', authenticate, authorize('Admin'), payments.createPayment);
router.get('/payments/invoice/:orderId', authenticate, authorize('Admin', 'Customer'), payments.getInvoice);

// Production (Admin + Tailor)
router.get('/production/summary', authenticate, authorize('Admin', 'Tailor'), production.summary);

// Reports (Admin only)
router.get('/reports/summary', authenticate, authorize('Admin'), reports.summary);

// Notifications
router.get('/notifications', authenticate, notifications.listNotifications);
router.patch('/notifications/read-all', authenticate, notifications.markAllRead);
router.patch('/notifications/:id/read', authenticate, notifications.markRead);

// 8086 Assembly endpoints
router.get('/asm/dashboard', authenticate, asm.dashboard);
router.post('/asm/orders/calculate', authenticate, asm.orderCalculate);
router.post('/asm/payments/calculate', authenticate, authorize('Admin', 'Customer'), asm.paymentCalculate);
router.post('/asm/measurements/compare', authenticate, asm.measurementCompare);
router.get('/asm/production/summary', authenticate, authorize('Admin', 'Tailor'), asm.productionSummary);
router.post('/asm/demo/:module', authenticate, authorize('Admin'), asm.demoModule);

module.exports = router;
