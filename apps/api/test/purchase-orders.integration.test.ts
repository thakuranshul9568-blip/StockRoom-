import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import type { AddressInfo } from 'node:net';
import { PrismaClient } from '@prisma/client';
import { createApp } from '../src/app.js';
import { PrismaPurchaseOrderStore } from '../src/prisma-purchase-order-store.js';

test('concurrent receipts prevent over-receiving', async () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;

  assert.ok(databaseUrl, 'TEST_DATABASE_URL is required');
  assert.notEqual(databaseUrl, process.env.DATABASE_URL);

  const prisma = new PrismaClient({
    datasources: {
      db: { url: databaseUrl },
    },
  });

  const store = new PrismaPurchaseOrderStore(prisma);
  const server = createServer(createApp(store));

  let orderId: string | undefined;

  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');

    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const order = await store.create('Concurrency Test', 5);
    orderId = order.id;

    const receive = () =>
      fetch(`${baseUrl}/purchase-orders/${order.id}/receipts`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({ quantity: 3 }),
      });

    const responses = await Promise.all([
      receive(),
      receive(),
    ]);

    const statuses = responses
      .map(response => response.status)
      .sort((a, b) => a - b);

    assert.deepEqual(statuses, [201, 409]);

    const finalOrder = await prisma.purchaseOrder.findUnique({
      where: { id: order.id },
    });

    assert.ok(finalOrder);
    assert.equal(finalOrder.receivedQuantity, 3);

    assert.ok(
      finalOrder.receivedQuantity <= finalOrder.orderedQuantity,
    );

    assert.equal(
      finalOrder.orderedQuantity - finalOrder.receivedQuantity,
      2,
    );
  } finally {
    try {
      if (server.listening) {
        await new Promise<void>((resolve, reject) => {
          server.close(error => {
            if (error) reject(error);
            else resolve();
          });
        });
      }

      if (orderId) {
        await prisma.purchaseOrder.deleteMany({
          where: { id: orderId },
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  }
});

test('transaction rolls back on failure', async () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;

  assert.ok(databaseUrl, 'TEST_DATABASE_URL is required');
  assert.notEqual(databaseUrl, process.env.DATABASE_URL);
  assert.equal(new URL(databaseUrl).pathname, '/stockroom_test');

  const prisma = new PrismaClient({
    datasources: {
      db: { url: databaseUrl },
    },
  });

  let orderId: string | undefined;

  try {
    const order = await prisma.purchaseOrder.create({
      data: {
        description: 'Rollback Test',
        orderedQuantity: 10,
        receivedQuantity: 0,
      },
    });

    orderId = order.id;

    await assert.rejects(
      prisma.$transaction(async (tx) => {
        await tx.purchaseOrder.update({
          where: { id: order.id },
          data: {
            receivedQuantity: { increment: 4 },
          },
        });

        throw new Error('Simulated transaction failure');
      }),
      /Simulated transaction failure/,
    );

    const finalOrder = await prisma.purchaseOrder.findUnique({
      where: { id: order.id },
    });

    assert.ok(finalOrder);
    assert.equal(finalOrder.receivedQuantity, 0);
    assert.equal(finalOrder.orderedQuantity, 10);

  } finally {
    try {
      if (orderId) {
        await prisma.purchaseOrder.deleteMany({
          where: { id: orderId },
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  }
});
test('receive rolls back when failure occurs after update', async () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;

  assert.ok(databaseUrl, 'TEST_DATABASE_URL is required');
  assert.notEqual(databaseUrl, process.env.DATABASE_URL);
  assert.equal(new URL(databaseUrl).pathname, '/stockroom_test');

  const prisma = new PrismaClient({
    datasources: {
      db: { url: databaseUrl },
    },
  });

  const store = new PrismaPurchaseOrderStore(
    prisma,
    () => {
      throw new Error('Simulated receipt failure');
    },
  );

  let orderId: string | undefined;

  try {
    const order = await store.create('Actual Rollback Test', 10);
    orderId = order.id;

    await assert.rejects(
      store.receive(order.id, 4),
      /Simulated receipt failure/,
    );

    const finalOrder = await store.find(order.id);

    assert.ok(finalOrder);
    assert.equal(finalOrder.receivedQuantity, 0);
    assert.equal(finalOrder.orderedQuantity, 10);
  } finally {
    try {
      if (orderId) {
        await prisma.purchaseOrder.deleteMany({
          where: { id: orderId },
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  }
});


test('rejects zero and negative receipt quantities', async () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;

  assert.ok(databaseUrl, 'TEST_DATABASE_URL is required');
  assert.notEqual(databaseUrl, process.env.DATABASE_URL);
  assert.equal(new URL(databaseUrl).pathname, '/stockroom_test');

  const prisma = new PrismaClient({
    datasources: {
      db: { url: databaseUrl },
    },
  });

  const store = new PrismaPurchaseOrderStore(prisma);

  let orderId: string | undefined;

  try {
    const order = await store.create('Invalid Quantity Test', 10);
    orderId = order.id;

    assert.equal(await store.receive(order.id, 0), null);
    assert.equal(await store.receive(order.id, -5), null);

    const finalOrder = await store.find(order.id);

    assert.ok(finalOrder);
    assert.equal(finalOrder.receivedQuantity, 0);
    assert.equal(finalOrder.orderedQuantity, 10);
  } finally {
    try {
      if (orderId) {
        await prisma.purchaseOrder.deleteMany({
          where: { id: orderId },
        });
      }
    } finally {
      await prisma.$disconnect();
    }
  }
});
