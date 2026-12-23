const express = require('express');
const data = require('../controllers/dataController');
const asm = require('../controllers/asmController');

const router = express.Router();

// Health & 8086 Engine Info
router.get('/health', asm.health);

// Full State & Reset
router.get('/db', data.getDb);
router.post('/db/reset', data.handleReset);

// Auth
router.post('/auth/login', data.login);
router.post('/auth/register', data.register);

// CRUD Modules
router.post('/customers', data.createCustomer);
router.put('/customers/:id', data.updateCustomer);
router.delete('/customers/:id', data.deleteCustomer);

router.post('/measurements', data.createMeasurement);

router.post('/designs', data.createDesign);
router.delete('/designs/:id', data.deleteDesign);

router.post('/orders', data.createOrder);
router.put('/orders/:id', data.updateOrder);
router.delete('/orders/:id', data.deleteOrder);

router.post('/payments', data.createPayment);

router.post('/production/:id/advance', data.advanceProduction);

router.post('/fitfix', data.createFitFix);
router.patch('/fitfix/:id/status', data.updateFitFixStatus);

// Real 8086 Assembly Endpoints
router.get('/asm/dashboard', asm.dashboard);
router.post('/asm/orders/calculate', asm.orderCalculate);
router.post('/asm/payments/calculate', asm.paymentCalculate);
router.post('/asm/measurements/compare', asm.measurementCompare);
router.get('/asm/production/summary', asm.productionSummary);
router.post('/asm/demo/:module', asm.demoModule);

module.exports = router;
