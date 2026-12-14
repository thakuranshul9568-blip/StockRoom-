CREATE TABLE "PurchaseOrder" (
    "id" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "orderedQuantity" INTEGER NOT NULL,
    "receivedQuantity" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PurchaseOrder_orderedQuantity_check" CHECK ("orderedQuantity" > 0),
    CONSTRAINT "PurchaseOrder_receivedQuantity_check" CHECK (
        "receivedQuantity" >= 0 AND "receivedQuantity" <= "orderedQuantity"
    )
);
