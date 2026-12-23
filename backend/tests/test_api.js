// End-to-end HTTP API test suite for StitchFlow Pro (8086 Assembly + Express Backend)
const assert = require('assert');
const { spawn } = require('child_process');
const path = require('path');

const PORT = 5055;
const BASE = `http://localhost:${PORT}/api`;

async function waitForServer(retries = 25) {
  for (let i = 0; i < retries; i++) {
    try {
      const r = await fetch(`${BASE}/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((res) => setTimeout(res, 200));
  }
  throw new Error('Backend server did not start in time.');
}

async function req(p, opts = {}) {
  const res = await fetch(`${BASE}${p}`, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  const body = await res.json();
  return { status: res.status, body };
}

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'pipe',
  });

  let passed = 0;
  async function test(name, fn) {
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${name}:`, err.message);
      process.exitCode = 1;
    }
  }

  try {
    await waitForServer();
    console.log('=== StitchFlow Pro End-to-End API Verification ===');

    await test('GET /api/health reports real FASM + 8086 engine ready', async () => {
      const { status, body } = await req('/health');
      assert.strictEqual(status, 200);
      assert.strictEqual(body.engine.ready, true);
    });

    await test('GET /api/db loads seed data + 8086 summary + production', async () => {
      const { status, body } = await req('/db');
      assert.strictEqual(status, 200);
      assert.strictEqual(body.db.customers.length, 8);
      assert.strictEqual(body.summary.totalOrders, 10);
      assert.strictEqual(body.production.cuttingQueue, 2);
      assert.ok(body.summary.asm.machineCodeBytes > 0);
      assert.ok(body.summary.asm.instructionsExecuted > 0);
    });

    await test('POST /api/auth/login succeeds & rejects wrong credentials', async () => {
      const ok = await req('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'admin@stitchflow.pk', password: 'Admin@123', role: 'Admin' }),
      });
      assert.strictEqual(ok.status, 200);
      assert.strictEqual(ok.body.user.name, 'Hamza Rafiq');

      const bad = await req('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'admin@stitchflow.pk', password: 'wrong', role: 'Admin' }),
      });
      assert.strictEqual(bad.status, 401);
    });

    await test('POST /api/asm/orders/calculate executes orders.asm', async () => {
      const { status, body } = await req('/asm/orders/calculate', {
        method: 'POST',
        body: JSON.stringify({ totalAmount: 25000, advancePayment: 10000, status: 'Cutting' }),
      });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.balance, 15000);
      assert.strictEqual(body.advancePercent, 40);
      assert.strictEqual(body.advanceValid, true);
    });

    await test('POST /api/orders creates order & rejects advance > total via 8086', async () => {
      const bad = await req('/orders', {
        method: 'POST',
        body: JSON.stringify({ customerId: 1, garmentType: 'Kurta', totalAmount: 5000, advancePayment: 9000 }),
      });
      assert.strictEqual(bad.status, 400);
      assert.ok(bad.body.error.includes('8086'));

      const ok = await req('/orders', {
        method: 'POST',
        body: JSON.stringify({ customerId: 1, garmentType: 'Kurta', totalAmount: 8000, advancePayment: 2000 }),
      });
      assert.strictEqual(ok.status, 201);
      assert.strictEqual(ok.body.calculation.balance, 6000);

      // Clean up by creating valid payment then rejecting overpayment
      const payOk = await req('/payments', {
        method: 'POST',
        body: JSON.stringify({ orderId: ok.body.order.id, amount: 3000, method: 'Cash', note: 'Test installment' }),
      });
      assert.strictEqual(payOk.status, 201);
      assert.strictEqual(payOk.body.calculation.balance, 3000);

      const payBad = await req('/payments', {
        method: 'POST',
        body: JSON.stringify({ orderId: ok.body.order.id, amount: 5000, method: 'Cash', note: 'Too much' }),
      });
      assert.strictEqual(payBad.status, 400);
      assert.ok(payBad.body.error.includes('8086'));
    });

    await test('POST /api/asm/measurements/compare runs measurements.asm', async () => {
      const { status, body } = await req('/asm/measurements/compare', {
        method: 'POST',
        body: JSON.stringify({ fromId: 1, toId: 2 }),
      });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.changedCount, 5);
      assert.strictEqual(body.differences[2].field, 'Waist');
      assert.strictEqual(body.differences[2].diff, 1.5);
    });

    await test('POST /api/asm/demo/arithmetic runs arithmetic.asm', async () => {
      const { status, body } = await req('/asm/demo/arithmetic', {
        method: 'POST',
        body: JSON.stringify({ a: 20, b: 6, sa: -12, sb: 3 }),
      });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.values.ADD, '26');
      assert.strictEqual(body.values.MUL, '120');
      assert.strictEqual(body.values.IMUL, '-36');
    });

    await test('POST /api/db/reset restores clean sample data', async () => {
      const { status, body } = await req('/db/reset', { method: 'POST' });
      assert.strictEqual(status, 200);
      assert.strictEqual(body.db.orders.length, 10);
      assert.strictEqual(body.db.payments.length, 14);
    });

    await test('GET /api/unknown returns 404 JSON error', async () => {
      const { status, body } = await req('/does-not-exist');
      assert.strictEqual(status, 404);
      assert.ok(body.error);
    });

    console.log(`\nAPI Result: ${passed} passed.`);
  } finally {
    server.kill();
  }
})();
