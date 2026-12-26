const { readDb, writeDb, nextId, findById } = require('../services/dataStore');
const { calcPayment } = require('../services/asmService');
const { notify } = require('../services/notificationService');

function listPayments(req, res) {
  const db = readDb();
  const isCustomer = req.user.role === 'Customer';
  const orders = isCustomer
    ? db.orders.filter((o) => Number(o.customerId) === Number(req.user.customerId))
    : db.orders;
  const payments = (isCustomer
    ? db.payments.filter((p) => Number(p.customerId) === Number(req.user.customerId))
    : db.payments)
    .map((p) => {
      const ord = findById(db.orders, p.orderId);
      const cust = findById(db.customers, p.customerId || ord?.customerId);
      return {
        ...p,
        orderNumber: ord?.orderNumber || '-',
        customerName: cust?.name || '-',
      };
    })
    .sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || '') || b.id - a.id);

  const orderSummaries = orders.map((o) => {
    const oPays = db.payments.filter((p) => Number(p.orderId) === Number(o.id));
    const paidAmount = oPays.reduce((a, p) => a + Number(p.amount || 0), 0);
    const balance = Math.max(0, Number(o.totalAmount || 0) - paidAmount);
    return {
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: findById(db.customers, o.customerId)?.name || 'Unknown',
      totalAmount: o.totalAmount,
      paidAmount,
      balance,
      progressPercent: o.totalAmount > 0 ? Math.min(100, Math.trunc((paidAmount * 100) / o.totalAmount)) : 0,
      status: o.status,
      deliveryDate: o.deliveryDate,
    };
  });

  // Genuine 8086 Assembly calculation for payment totals (payment.asm)
  const totalOrderVal = orders.filter((o) => o.status !== 'Rejected').reduce((a, o) => a + Number(o.totalAmount || 0), 0);
  const asmTotals = calcPayment({
    totalAmount: totalOrderVal,
    existingPayments: payments.map((p) => p.amount),
    newAmount: 0,
  });

  return res.json({
    payments,
    orderSummaries,
    totals: {
      totalCollected: asmTotals.totalPaid,
      outstandingBalance: asmTotals.balance,
      progressPercent: asmTotals.progressPercent,
      ordersWithBalance: orderSummaries.filter((s) => s.balance > 0 && s.status !== 'Rejected').length,
    },
    asm: asmTotals.asm,
  });
}

function createPayment(req, res) {
  const db = readDb();
  const { orderId, amount, method = 'Cash', paymentDate, note = '' } = req.body || {};
  const order = findById(db.orders, orderId);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const existing = db.payments.filter((p) => Number(p.orderId) === Number(order.id));
  const numericAmt = Number(amount) || 0;

  // Genuine 8086 Assembly validation & 32-bit balance calculation (payment.asm)
  const asmCheck = calcPayment({
    totalAmount: order.totalAmount,
    existingPayments: existing.map((p) => p.amount),
    newAmount: numericAmt,
  });

  if (!asmCheck.paymentValid) {
    if (numericAmt <= 0) {
      return res.status(400).json({ error: 'Amount must be greater than zero. (Verified by 8086 OR/JZ)' });
    }
    return res.status(400).json({
      error: `Amount cannot exceed Rs. ${asmCheck.balance.toLocaleString('en-US')}. (Verified by 8086 CMP/JA)`,
    });
  }

  const payment = {
    id: nextId(db.payments),
    orderId: order.id,
    customerId: order.customerId,
    amount: numericAmt,
    method,
    paymentDate: paymentDate || new Date().toISOString().slice(0, 10),
    note,
    recordedBy: req.user.id,
  };
  db.payments.push(payment);
  writeDb(db);

  const updatedAsm = calcPayment({
    totalAmount: order.totalAmount,
    existingPayments: [...existing.map((p) => p.amount), numericAmt],
    newAmount: 0,
  });

  const cust = findById(db.customers, order.customerId);
  if (cust?.userId) {
    notify({
      recipientUserId: cust.userId,
      recipientRole: 'Customer',
      category: 'Payment',
      level: 'success',
      title: `Payment Received (${order.orderNumber})`,
      message: `Rs. ${numericAmt.toLocaleString('en-US')} received via ${method}. Remaining balance: Rs. ${updatedAsm.balance.toLocaleString('en-US')}.`,
      link: `/Payments/Invoice/${order.id}`,
    });
  }

  return res.status(201).json({
    payment,
    calculation: updatedAsm,
    message: `Payment recorded. Remaining balance: Rs. ${updatedAsm.balance.toLocaleString('en-US')}.`,
  });
}

function getInvoice(req, res) {
  const db = readDb();
  const order = findById(db.orders, req.params.orderId);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  if (req.user.role === 'Customer' && Number(order.customerId) !== Number(req.user.customerId)) {
    return res.status(403).json({ error: 'Access denied.' });
  }
  const customer = findById(db.customers, order.customerId);
  const design = findById(db.designs, order.designId);
  const payments = db.payments
    .filter((p) => Number(p.orderId) === Number(order.id))
    .sort((a, b) => (a.paymentDate || '').localeCompare(b.paymentDate || ''));
  const calculation = calcPayment({
    totalAmount: order.totalAmount,
    existingPayments: payments.map((p) => p.amount),
    newAmount: 0,
  });

  return res.json({
    order: { ...order, customer, design },
    payments,
    calculation,
  });
}

module.exports = { listPayments, createPayment, getInvoice };
