import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.js';
import type { PurchaseOrder, PurchaseOrderStore } from '../src/purchase-orders.js';

class InMemoryPurchaseOrderStore implements PurchaseOrderStore {
  private readonly orders = new Map<string, PurchaseOrder>();

  async create(description: string, orderedQuantity: number): Promise<PurchaseOrder> {
    const now = new Date();
    const order = {
      id: 'po-1',
      description,
      orderedQuantity,
      receivedQuantity: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.orders.set(order.id, order);
    return order;
  }

  async find(id: string): Promise<PurchaseOrder | null> {
    return this.orders.get(id) ?? null;
  }

  async receive(id: string, quantity: number): Promise<PurchaseOrder | null> {
    const order = await this.find(id);
    if (!order || quantity > order.orderedQuantity - order.receivedQuantity) {
      return null;
    }
    const updated = { ...order, receivedQuantity: order.receivedQuantity + quantity };
    this.orders.set(id, updated);
    return updated;
  }
}

const server = createServer(createApp(new InMemoryPurchaseOrderStore()));
let baseUrl: string;

before(async () => {
  server.listen(0);
  await once(server, 'listening');
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(() => {
  server.close();
});

test('part receipt saves and reports the remaining ordered quantity', async () => {
  const createResponse = await fetch(`${baseUrl}/purchase-orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ description: 'Widgets', orderedQuantity: 5 }),
  });
  assert.equal(createResponse.status, 201);
  const order = await createResponse.json();

  const receiptResponse = await fetch(`${baseUrl}/purchase-orders/${order.id}/receipts`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ quantity: 3 }),
  });
  assert.equal(receiptResponse.status, 201);
  assert.deepEqual(
    (({ receivedQuantity, remainingQuantity }) => ({ receivedQuantity, remainingQuantity }))(
      await receiptResponse.json(),
    ),
    { receivedQuantity: 3, remainingQuantity: 2 },
  );
});

test('receipt that exceeds the ordered quantity is rejected without changing the order', async () => {
  const createResponse = await fetch(`${baseUrl}/purchase-orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ description: 'Widgets', orderedQuantity: 5 }),
  });
  const order = await createResponse.json();
  await fetch(`${baseUrl}/purchase-orders/${order.id}/receipts`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ quantity: 3 }),
  });

  const overReceiptResponse = await fetch(`${baseUrl}/purchase-orders/${order.id}/receipts`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ quantity: 3 }),
  });
  assert.equal(overReceiptResponse.status, 409);

  const getResponse = await fetch(`${baseUrl}/purchase-orders/${order.id}`);
  assert.equal((await getResponse.json()).remainingQuantity, 2);
});
test('purchase order status changes from Pending to Completed', async () => {
  const createResponse = await fetch(`${baseUrl}/purchase-orders`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      description: 'Mobile Phones',
      orderedQuantity: 5,
    }),
  });

  assert.equal(createResponse.status, 201);
  const order = await createResponse.json();
  assert.equal(order.status, 'Pending');

  const partialResponse = await fetch(
    `${baseUrl}/purchase-orders/${order.id}/receipts`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ quantity: 3 }),
    },
  );

  assert.equal(partialResponse.status, 201);
  const partial = await partialResponse.json();
  assert.equal(partial.status, 'Pending');

  const finalResponse = await fetch(
    `${baseUrl}/purchase-orders/${order.id}/receipts`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ quantity: 2 }),
    },
  );

  assert.equal(finalResponse.status, 201);
  const completed = await finalResponse.json();
  assert.equal(completed.status, 'Completed');
  assert.equal(completed.remainingQuantity, 0);
});