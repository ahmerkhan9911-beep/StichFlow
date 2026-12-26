// Automated test suite verifying REAL 8086 Assembly compilation (EMU8086 FASM.EXE)
// and execution on our 16-bit Intel 8086 CPU emulator (cpu8086.js).
const assert = require('assert');
const asm = require('../services/asmService');
const { readDb } = require('../services/dataStore');
const { getEngineStatus } = require('../emulator/runner');
const { daysFromToday } = require('../utils/dates');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error('        ', err.message);
    process.exitCode = 1;
  }
}

console.log('=== StitchFlow Pro 8086 Assembly Verification ===');
const status = getEngineStatus();
console.log('Engine:', status.mode);
console.log('FASM  :', status.assembler);
console.log('');

test('orders.asm: valid order (balance, advance %, date, CMPSB status)', () => {
  const r = asm.calcOrder({
    totalAmount: 12000,
    advancePayment: 3000,
    orderDate: daysFromToday(-5),
    deliveryDate: daysFromToday(1),
    status: 'Fitting',
  });
  assert.strictEqual(r.balance, 9000);
  assert.strictEqual(r.advanceValid, true);
  assert.strictEqual(r.dateValid, true);
  assert.strictEqual(r.advancePercent, 25);
  assert.strictEqual(r.isOverdue, false);
  assert.strictEqual(r.isDue48, true);
  assert.strictEqual(r.isDelivered, false);
});

test('orders.asm: 32-bit amount (>65535) & invalid advance rejected', () => {
  const r1 = asm.calcOrder({
    totalAmount: 150000,
    advancePayment: 60000,
    orderDate: daysFromToday(-2),
    deliveryDate: daysFromToday(-1),
    status: 'Stitching',
  });
  assert.strictEqual(r1.balance, 90000);
  assert.strictEqual(r1.advanceValid, true);
  assert.strictEqual(r1.isOverdue, true);

  const r2 = asm.calcOrder({
    totalAmount: 5000,
    advancePayment: 7000,
    orderDate: daysFromToday(0),
    deliveryDate: daysFromToday(5),
    status: 'Delivered',
  });
  assert.strictEqual(r2.advanceValid, false);
  assert.strictEqual(r2.isDelivered, true);
  assert.strictEqual(r2.isOverdue, false);
});

test('payment.asm: 32-bit ADD/ADC sum, SUB/SBB balance, MUL/DIV %, validation', () => {
  const r = asm.calcPayment({
    totalAmount: 55000,
    existingPayments: [25000, 15000],
    newAmount: 15000,
  });
  assert.strictEqual(r.totalPaid, 40000);
  assert.strictEqual(r.balance, 15000);
  assert.strictEqual(r.progressPercent, 72);
  assert.strictEqual(r.paymentValid, true);
  assert.strictEqual(r.fullyPaid, false);

  const bad = asm.calcPayment({
    totalAmount: 55000,
    existingPayments: [50000],
    newAmount: 6000,
  });
  assert.strictEqual(bad.paymentValid, false);
  assert.strictEqual(bad.balance, 5000);

  const big = asm.calcPayment({
    totalAmount: 120000,
    existingPayments: [50000, 40000, 30000],
    newAmount: 0,
  });
  assert.strictEqual(big.totalPaid, 120000);
  assert.strictEqual(big.balance, 0);
  assert.strictEqual(big.fullyPaid, true);
  assert.strictEqual(big.paymentValid, false);
});

test('measurements.asm: signed quarter-inch diffs (SUB/NEG/JG/JL/JE)', () => {
  const from = { Shoulder: 18, Chest: 40, Waist: 34, Hips: 40, SleeveLength: 24, ShirtLength: 42, TrouserLength: 40, Neck: 15.5, Armhole: 20 };
  const to   = { Shoulder: 18.5, Chest: 41, Waist: 35.5, Hips: 39.75, SleeveLength: 24, ShirtLength: 42, TrouserLength: 40, Neck: 15.5, Armhole: 20.5 };
  const r = asm.compareMeasurements(from, to);
  assert.strictEqual(r.differences[0].diff, 0.5);
  assert.strictEqual(r.differences[1].diff, 1);
  assert.strictEqual(r.differences[2].diff, 1.5);
  assert.strictEqual(r.differences[3].diff, -0.25);
  assert.strictEqual(r.changedCount, 5);
  assert.strictEqual(r.increasedCount, 4);
  assert.strictEqual(r.decreasedCount, 1);
});

test('production.asm: LOOP counting and completion % (12-status workflow)', () => {
  const orders = [
    { status: 'Pending' },
    { status: 'Approved' },
    { status: 'Rejected' },
    { status: 'Assigned' },
    { status: 'Measurements Review' },
    { status: 'Cutting' },
    { status: 'Stitching' },
    { status: 'Fitting' },
    { status: 'Quality Check' },
    { status: 'Ready for Delivery' },
    { status: 'Delivered' },
    { status: 'Completed' },
  ];
  const r = asm.calcProduction(orders);
  assert.strictEqual(r.totalOrders, 12);
  assert.strictEqual(r.cuttingQueue, 3); // Assigned, Measurements Review, Cutting
  assert.strictEqual(r.stitchingQueue, 1);
  assert.strictEqual(r.fittingQueue, 2); // Fitting, Quality Check
  assert.strictEqual(r.wipCount, 4); // Cutting..Quality Check
  assert.strictEqual(r.readyCount, 1);
  assert.strictEqual(r.completedWork, 3); // Ready, Delivered, Completed
  assert.strictEqual(r.deliveredCount, 2); // Delivered, Completed
  assert.strictEqual(r.pendingOrders, 9); // 11 active - 2 delivered/completed
});

test('reports.asm: 32-bit revenue (>130k!) & 12-status histogram', () => {
  const orders = [
    { totalAmount: 65000, status: 'Stitching', deliveryDate: daysFromToday(-1) },
    { totalAmount: 85000, status: 'Delivered', deliveryDate: daysFromToday(-3) },
    { totalAmount: 10000, status: 'Rejected', deliveryDate: daysFromToday(-2) },
    { totalAmount: 20000, status: 'Pending', deliveryDate: daysFromToday(1) },
  ];
  const payments = [{ amount: 50000 }, { amount: 40000 }, { amount: 45000 }];
  const r = asm.calcReports({ orders, payments, customersCount: 6 });
  assert.strictEqual(r.totalCustomers, 6);
  assert.strictEqual(r.totalOrders, 4);
  assert.strictEqual(r.pendingOrders, 2); // excludes Rejected & Delivered
  assert.strictEqual(r.completedOrders, 1);
  assert.strictEqual(r.totalRevenue, 135000);
  assert.strictEqual(r.totalOrderValue, 170000); // excludes Rejected
  assert.strictEqual(r.outstandingBalance, 35000);
  assert.strictEqual(r.statusCounts.Delivered, 1);
  assert.strictEqual(r.statusCounts.Stitching, 1);
  assert.strictEqual(r.statusCounts.Rejected, 1);
  assert.strictEqual(r.overdueOrders, 1);
  assert.strictEqual(r.due48Orders, 1);
});

test('arithmetic.asm: ADD, ADC, SUB, SBB, INC, DEC, NEG, CMP, MUL, IMUL, DIV, IDIV', () => {
  const r = asm.runDemoModule('arithmetic', { a: 120, b: 35, sa: -15, sb: 4 });
  assert.strictEqual(Number(r.values.ADD), 155);
  assert.strictEqual(Number(r.values.ADC), 156);
  assert.strictEqual(Number(r.values.SUB), 85);
  assert.strictEqual(Number(r.values.SBB), 84);
  assert.strictEqual(Number(r.values.INC), 121);
  assert.strictEqual(Number(r.values.DEC), 119);
  assert.strictEqual(Number(r.values.NEG), 15);
  assert.strictEqual(Number(r.values.CMP_eq), 0);
  assert.strictEqual(Number(r.values.MUL), 4200);
  assert.strictEqual(Number(r.values.IMUL), -60);
  assert.strictEqual(Number(r.values.DIV_q), 3);
  assert.strictEqual(Number(r.values.DIV_r), 15);
  assert.strictEqual(Number(r.values.IDIV_q), -3);
});

test('comparison.asm: all conditional jumps', () => {
  const r = asm.runDemoModule('comparison', { a: 50, b: 30, sa: -5, sb: 10 });
  assert.strictEqual(r.values.JE, '0');
  assert.strictEqual(r.values.JNE, '1');
  assert.strictEqual(r.values.JA, '1');
  assert.strictEqual(r.values.JB, '0');
  assert.strictEqual(r.values.JL, '1');
  assert.strictEqual(r.values.JG, '0');
  assert.strictEqual(r.values.JS, '1');
});

test('logical.asm: AND, OR, XOR, NOT, TEST', () => {
  const r = asm.runDemoModule('logical', { a: 12, b: 10 });
  assert.strictEqual(Number(r.values.AND), 8);
  assert.strictEqual(Number(r.values.OR), 14);
  assert.strictEqual(Number(r.values.XOR), 6);
  assert.strictEqual(Number(r.values.NOT), 65523);
  assert.strictEqual(r.values.TEST_zero, '0');
});

test('bitwise.asm: SHL, SAL, SHR, SAR, ROL, ROR, RCL, RCR', () => {
  const r = asm.runDemoModule('bitwise', { a: 16, shift: 2 });
  assert.strictEqual(Number(r.values.SHL), 64);
  assert.strictEqual(Number(r.values.SAL), 64);
  assert.strictEqual(Number(r.values.SHR), 4);
  assert.strictEqual(Number(r.values.SAR), 4);
  assert.strictEqual(Number(r.values.ROL), 64);
  assert.strictEqual(Number(r.values.ROR), 4);
  assert.strictEqual(Number(r.values.RCL), 33);
  assert.strictEqual(Number(r.values.RCR), 32776);
});

test('strings_loops.asm: MOVSB/W, CMPSB/W, SCASB, LODSB/W, STOSB/W, LOOP/E/NE, JCXZ', () => {
  const r = asm.runDemoModule('strings_loops');
  assert.strictEqual(r.values.MOVSB_copy, 'STITCHFLOW');
  assert.strictEqual(r.values.CMPSB_equal, '1');
  assert.strictEqual(r.values.CMPSW_equal, '1');
  assert.strictEqual(r.values.SCASB_found, '1');
  assert.strictEqual(r.values.LODSB_first, 'S');
  assert.strictEqual(Number(r.values.LODSW_sum), 100);
  assert.strictEqual(r.values.STOSB_fill, '******');
  assert.strictEqual(Number(r.values.STOSW_val), 1234);
  assert.strictEqual(Number(r.values.LOOP_sum), 15);
  assert.strictEqual(Number(r.values.LOOPE_left), 0);
  assert.strictEqual(Number(r.values.LOOPNE_left), 0);
  assert.strictEqual(r.values.JCXZ_skipped, '1');
});

test('flags_interrupts.asm: CLC, STC, CMC, CLD, STD, CLI, STI, INT 21H 01/02/08/09/0A/4C', () => {
  const r = asm.runDemoModule('flags_interrupts', { stdin: 'XYHello\n' });
  assert.strictEqual(r.values.STC_CF, '1');
  assert.strictEqual(r.values.CLC_CF, '0');
  assert.strictEqual(r.values.CMC_CF, '1');
  assert.strictEqual(r.values.STD_DF, '1');
  assert.strictEqual(r.values.CLD_DF, '0');
  assert.strictEqual(r.values.CLI_IF, '0');
  assert.strictEqual(r.values.STI_IF, '1');
  assert.strictEqual(r.values.INT21_09H, 'OK');
  assert.strictEqual(r.values.INT21_01H_echo, 'X');
  assert.strictEqual(r.values.INT21_08H_silent, 'Y');
  assert.strictEqual(r.values.INT21_0AH_len, '5');
});

test('datatypes_transfer.asm: DB, DW, DD, DQ, DT, EQU, DUP, MOV, PUSH, POP, XCHG, LEA', () => {
  const r = asm.runDemoModule('datatypes_transfer');
  assert.strictEqual(r.values.DB, '25');
  assert.strictEqual(r.values.DW, '1234');
  assert.strictEqual(r.values.EQU, '500');
  assert.strictEqual(r.values.DD_low, '22136'); // 0x5678
  assert.strictEqual(r.values.XCHG_AX, '222');
  assert.strictEqual(r.values.XCHG_BX, '111');
  assert.strictEqual(r.values.PUSH_POP, '999');
  assert.strictEqual(r.values.LEA_offset_nonzero, '1');
});

console.log(`\nResult: ${passed} passed.`);
