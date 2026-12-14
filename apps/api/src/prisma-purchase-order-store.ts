import { PrismaClient } from '@prisma/client';
import type { PurchaseOrder, PurchaseOrderStore } from './purchase-orders.js';

export class PrismaPurchaseOrderStore implements PurchaseOrderStore {
  constructor(private readonly prisma: PrismaClient) {}

  create(description: string, orderedQuantity: number): Promise<PurchaseOrder> {
    return this.prisma.purchaseOrder.create({
      data: { description, orderedQuantity },
    });
  }

  find(id: string): Promise<PurchaseOrder | null> {
    return this.prisma.purchaseOrder.findUnique({ where: { id } });
  }

  async receive(id: string, quantity: number): Promise<PurchaseOrder | null> {
    const order = await this.find(id);
    if (!order || quantity > order.orderedQuantity - order.receivedQuantity) {
      return null;
    }

    const updated = await this.prisma.purchaseOrder.updateMany({
      where: {
        id,
        receivedQuantity: { lte: order.orderedQuantity - quantity },
      },
      data: { receivedQuantity: { increment: quantity } },
    });
    if (updated.count !== 1) {
      return null;
    }

    return this.find(id);
  }
}
