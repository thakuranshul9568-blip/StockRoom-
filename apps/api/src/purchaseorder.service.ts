export function receivePurchaseOrder(
  orderedQuantity: number,
  receivedQuantity: number,
  incomingQuantity: number
) {
  if (
    !Number.isInteger(incomingQuantity) ||
    incomingQuantity <= 0
  ) {
    throw new Error("Receipt quantity must be a positive integer");
  }

  if (receivedQuantity + incomingQuantity > orderedQuantity) {
    throw new Error("Received quantity cannot exceed ordered quantity");
  }

  const newReceivedQuantity =
    receivedQuantity + incomingQuantity;

  return {
    orderedQuantity,
    receivedQuantity: newReceivedQuantity,
    remainingQuantity: orderedQuantity - newReceivedQuantity,
  };
}
