// Business-level service that runs real 8086 Assembly modules via FASM + CPU8086 emulator.
const { runAssemblyFile } = require('../emulator/runner');
const { dateToDay16, today } = require('../utils/dates');
const {
  STATUS_LIST,
  MEAS_FIELDS,
  statusToCode,
  padStatus9,
  splitU32,
  toWordList,
} = require('../utils/validation');

function calcOrder({ totalAmount, advancePayment = 0, orderDate, deliveryDate, status = 'Pending' }) {
  const tot = splitU32(totalAmount);
  const adv = splitU32(advancePayment);
  const run = runAssemblyFile('orders.asm', {
    TOTAL_LO: tot.lo,
    TOTAL_HI: tot.hi,
    ADV_LO: adv.lo,
    ADV_HI: adv.hi,
    STATUS_CODE: statusToCode(status),
    ORD_DAY: dateToDay16(orderDate || today()),
    DEL_DAY: dateToDay16(deliveryDate || today()),
    TODAY_DAY: dateToDay16(today()),
    STATUS_STR: padStatus9(status),
  });
  return {
    balance: Number(run.values.balance ?? 0),
    advanceValid: run.values.advanceValid === '1',
    dateValid: run.values.dateValid === '1',
    advancePercent: Number(run.values.advancePercent ?? 0),
    isOverdue: run.values.isOverdue === '1',
    isDue48: run.values.isDue48 === '1',
    isDelivered: run.values.isDelivered === '1',
    asm: meta(run),
  };
}

function calcPayment({ totalAmount, existingPayments = [], newAmount = 0 }) {
  const tot = splitU32(totalAmount);
  const nw = splitU32(newAmount);
  const loArr = existingPayments.map((a) => splitU32(a).lo);
  const hiArr = existingPayments.map((a) => splitU32(a).hi);
  const run = runAssemblyFile('payment.asm', {
    TOTAL_LO: tot.lo,
    TOTAL_HI: tot.hi,
    NEW_LO: nw.lo,
    NEW_HI: nw.hi,
    PAY_COUNT: existingPayments.length,
    PAY_LO_LIST: toWordList(loArr),
    PAY_HI_LIST: toWordList(hiArr),
  });
  return {
    totalPaid: Number(run.values.totalPaid ?? 0),
    balance: Number(run.values.balance ?? 0),
    progressPercent: Number(run.values.progressPercent ?? 0),
    paymentValid: run.values.paymentValid === '1',
    fullyPaid: run.values.fullyPaid === '1',
    asm: meta(run),
  };
}

function compareMeasurements(fromObj, toObj) {
  const fromQ = MEAS_FIELDS.map((f) => Math.max(0, Math.round((Number(fromObj?.[f]) || 0) * 4)));
  const toQ = MEAS_FIELDS.map((f) => Math.max(0, Math.round((Number(toObj?.[f]) || 0) * 4)));
  const run = runAssemblyFile('measurements.asm', {
    FROM_Q: toWordList(fromQ),
    TO_Q: toWordList(toQ),
  });
  const differences = MEAS_FIELDS.map((field, i) => {
    const qDiff = Number(run.values[`d${i}`] ?? 0);
    return {
      field,
      from: Number(fromObj?.[field]) || 0,
      to: Number(toObj?.[field]) || 0,
      diffQuarterInches: qDiff,
      diff: Number((qDiff / 4).toFixed(2)),
    };
  });
  return {
    differences,
    changedCount: Number(run.values.changedCount ?? 0),
    increasedCount: Number(run.values.increasedCount ?? 0),
    decreasedCount: Number(run.values.decreasedCount ?? 0),
    sumInches: Number(((Number(run.values.sumQuarterInches ?? 0)) / 4).toFixed(2)),
    asm: meta(run),
  };
}

function calcProduction(orders = []) {
  const statusCodes = orders.map((o) => statusToCode(o.status));
  const run = runAssemblyFile('production.asm', {
    ORDER_COUNT: orders.length,
    STATUS_LIST: toWordList(statusCodes),
  });
  return {
    totalOrders: Number(run.values.totalOrders ?? 0),
    cuttingQueue: Number(run.values.cuttingQueue ?? 0),
    stitchingQueue: Number(run.values.stitchingQueue ?? 0),
    fittingQueue: Number(run.values.fittingQueue ?? 0),
    wipCount: Number(run.values.wipCount ?? 0),
    readyCount: Number(run.values.readyCount ?? 0),
    completedWork: Number(run.values.completedWork ?? 0),
    deliveredCount: Number(run.values.deliveredCount ?? 0),
    pendingOrders: Number(run.values.pendingOrders ?? 0),
    completionPercent: Number(run.values.completionPercent ?? 0),
    asm: meta(run),
  };
}

function calcReports(db) {
  const orders = db.orders || [];
  const payments = db.payments || [];
  const ordLo = orders.map((o) => splitU32(o.totalAmount).lo);
  const ordHi = orders.map((o) => splitU32(o.totalAmount).hi);
  const ordStatus = orders.map((o) => statusToCode(o.status));
  const ordDue = orders.map((o) => dateToDay16(o.deliveryDate));
  const payLo = payments.map((p) => splitU32(p.amount).lo);
  const payHi = payments.map((p) => splitU32(p.amount).hi);

  const run = runAssemblyFile('reports.asm', {
    TODAY_DAY: dateToDay16(today()),
    CUST_COUNT: db.customersCount !== undefined ? db.customersCount : (db.customers || []).length,
    ORD_COUNT: orders.length,
    PAY_COUNT: payments.length,
    ORD_LO_LIST: toWordList(ordLo),
    ORD_HI_LIST: toWordList(ordHi),
    ORD_STATUS_LIST: toWordList(ordStatus),
    ORD_DUE_LIST: toWordList(ordDue),
    PAY_LO_LIST: toWordList(payLo),
    PAY_HI_LIST: toWordList(payHi),
  });

  const statusCounts = {};
  STATUS_LIST.forEach((name, idx) => {
    statusCounts[name] = Number(run.values[`status_${idx}`] ?? 0);
  });

  return {
    totalCustomers: Number(run.values.totalCustomers ?? 0),
    totalOrders: Number(run.values.totalOrders ?? 0),
    pendingOrders: Number(run.values.pendingOrders ?? 0),
    completedOrders: Number(run.values.completedOrders ?? 0),
    todaysDeliveries: Number(run.values.todaysDeliveries ?? 0),
    overdueOrders: Number(run.values.overdueOrders ?? 0),
    due48Orders: Number(run.values.due48Orders ?? 0),
    totalRevenue: Number(run.values.totalRevenue ?? 0),
    totalOrderValue: Number(run.values.totalOrderValue ?? 0),
    outstandingBalance: Number(run.values.outstandingBalance ?? 0),
    statusCounts,
    asm: meta(run),
  };
}

function runDemoModule(moduleName, params = {}) {
  const allowed = {
    arithmetic: 'arithmetic.asm',
    comparison: 'comparison.asm',
    logical: 'logical.asm',
    bitwise: 'bitwise.asm',
    strings_loops: 'strings_loops.asm',
    flags_interrupts: 'flags_interrupts.asm',
    datatypes_transfer: 'datatypes_transfer.asm',
  };
  const file = allowed[moduleName];
  if (!file) {
    throw new Error(`Unknown assembly demo module: ${moduleName}. Allowed: ${Object.keys(allowed).join(', ')}`);
  }
  const a = Math.max(0, Math.min(65535, Math.round(Number(params.a ?? 120))));
  const b = Math.max(0, Math.min(65535, Math.round(Number(params.b ?? 35))));
  const sa = Math.max(-32768, Math.min(32767, Math.round(Number(params.sa ?? -15))));
  const sb = Math.max(-32768, Math.min(32767, Math.round(Number(params.sb ?? 4))));
  const shiftCount = Math.max(1, Math.min(8, Math.round(Number(params.shift ?? 2))));
  const stdin = typeof params.stdin === 'string' ? params.stdin : 'ABStitch\n';

  const run = runAssemblyFile(
    file,
    { A: a, B: moduleName === 'bitwise' ? shiftCount : b, SA: sa, SB: sb },
    { stdin }
  );
  return {
    module: moduleName,
    sourceFile: `backend/assembly/${file}`,
    values: run.values,
    output: run.output,
    asm: meta(run),
  };
}

function meta(run) {
  return {
    engine: run.engine,
    assembler: run.assembler,
    program: run.program,
    machineCodeBytes: run.machineCodeBytes,
    instructionsExecuted: run.instructionsExecuted,
    durationMs: run.durationMs,
    exitCode: run.exitCode,
    registers: run.registers,
    flags: run.flags,
    traceSample: run.traceSample,
  };
}

module.exports = { calcOrder, calcPayment, compareMeasurements, calcProduction, calcReports, runDemoModule };
