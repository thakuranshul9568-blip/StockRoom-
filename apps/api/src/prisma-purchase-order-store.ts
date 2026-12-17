import { PrismaClient } from '@prisma/client';
import type { PurchaseOrder, PurchaseOrderStore } from './purchase-orders.js';

export class PrismaPurchaseOrderStore implements PurchaseOrderStore {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly afterUpdate?: () => void,
  ) {}

  create(description: string, orderedQuantity: number): Promise<PurchaseOrder> {
    return this.prisma.purchaseOrder.create({
      data: { description, orderedQuantity },
    });
  }

  find(id: string): Promise<PurchaseOrder | null> {
    return this.prisma.purchaseOrder.findUnique({
      where: { id },
    });
  }

  async receive(id: string, quantity: number): Promise<PurchaseOrder | null> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.purchaseOrder.findUnique({
        where: { id },
      });

      if (!order || quantity <= 0 || quantity >
         order.orderedQuantity -
          order.receivedQuantity) {
        return null;
      }

      const updated = await tx.purchaseOrder.updateMany({
        where: {
          id,
          receivedQuantity: {
            lte: order.orderedQuantity - quantity,
          },
        },
        data: {
          receivedQuantity: { increment: quantity },
        },
      });

      if (updated.count !== 1) {
        return null;
      }

      this.afterUpdate?.();

      return tx.purchaseOrder.findUnique({
        where: { id },
      });
    });
  }
}