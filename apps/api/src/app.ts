import express from 'express';
import cors from 'cors';
import { createPurchaseOrderRouter, type PurchaseOrderStore } from './purchase-orders.js';

export function createApp(store: PurchaseOrderStore) {
  const app = express();

  app.use(cors({ origin: 'http://localhost:5173' }));
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'stockroom-api' });
  });

  app.use('/purchase-orders', createPurchaseOrderRouter(store));
  return app;
}
