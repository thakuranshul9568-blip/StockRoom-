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