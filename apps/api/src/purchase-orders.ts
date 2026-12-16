import express, { type Request, type Response } from 'express';

export interface PurchaseOrder {
  id: string;
  description: string;
  orderedQuantity: number;
  receivedQuantity: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface PurchaseOrderStore {
  create(description: string, orderedQuantity: number): Promise<PurchaseOrder>;
  find(id: string): Promise<PurchaseOrder | null>;
  receive(id: string, quantity: number): Promise<PurchaseOrder | null>;
}

function isPositiveInteger(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) > 0;
}

  function orderResponse(order: PurchaseOrder) {
  return {
    ...order,
    remainingQuantity: order.orderedQuantity - order.receivedQuantity,
    status: order.receivedQuantity === order.orderedQuantity
      ? 'Completed'
      : 'Pending',
  };
}
  
  


export function createPurchaseOrderRouter(store: PurchaseOrderStore) {
  const router = express.Router();

  router.post('/', async (req: Request, res: Response) => {
    const { description, orderedQuantity } = req.body ?? {};
    if (typeof description !== 'string' || description.trim().length === 0) {
      res.status(400).json({ error: 'description must be a non-empty string' });
      return;
    }
    if (!isPositiveInteger(orderedQuantity)) {
      res.status(400).json({ error: 'orderedQuantity must be a positive integer' });
      return;
    }

    const order = await store.create(description.trim(), orderedQuantity);
    res.status(201).json(orderResponse(order));
  });

  router.get('/:id', async (req: Request, res: Response) => {
    const order = await store.find(req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Purchase order not found' });
      return;
    }
    res.json(orderResponse(order));
  });

  router.post('/:id/receipts', async (req: Request, res: Response) => {
    const { quantity } = req.body ?? {};
    if (!isPositiveInteger(quantity)) {
      res.status(400).json({ error: 'quantity must be a positive integer' });
      return;
    }

    const order = await store.find(req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Purchase order not found' });
      return;
    }
    if (quantity > order.orderedQuantity - order.receivedQuantity) {
      res.status(409).json({ error: 'Receipt exceeds the remaining ordered quantity' });
      return;
    }

    const updatedOrder = await store.receive(order.id, quantity);
    if (!updatedOrder) {
      res.status(409).json({ error: 'Receipt exceeds the remaining ordered quantity' });
      return;
    }
    res.status(201).json(orderResponse(updatedOrder));
  });

  return router;
}
