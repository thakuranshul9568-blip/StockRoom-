import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { createApp } from './app.js';
import { PrismaPurchaseOrderStore } from './prisma-purchase-order-store.js';

const port = Number(process.env.PORT ?? 4000);
const prisma = new PrismaClient();
const app = createApp(new PrismaPurchaseOrderStore(prisma));

app.listen(port, () => {
  console.log(`StockRoom API listening on http://localhost:${port}`);
});
