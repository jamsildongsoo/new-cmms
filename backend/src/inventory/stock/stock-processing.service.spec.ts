import { EntityManager } from 'typeorm';
import { StockProcessingService } from './stock-processing.service';
import { StockBalance } from './entities/stock-balance.entity';
import { InventoryDocument } from '../transactions/entities/inventory-document.entity';
import { InventoryItem } from '../transactions/entities/inventory-item.entity';

it.each([
  ['6', '10000', '6', '1666', '9996', '0', '4'],
  ['1.25', '4', '0.25', '3', '1', '1', '3'],
  ['3', '2', '1', '0', '0', '2', '2'],
])('prices an issue from %s units and restores it on cancellation', async (
  quantity, amount, issue, unitPrice, issueAmount, remainingQuantity, remainingAmount,
) => {
  const balance = { quantity, amount } as StockBalance;
  const repo = {
    findOneBy: jest.fn().mockResolvedValue(balance),
    save: jest.fn().mockImplementation(async (row: StockBalance) => row),
  };
  const manager = { getRepository: () => repo } as unknown as EntityManager;
  const doc = {
    companyId: 'A', siteId: 'S', warehouseId: 'W', type: 'OUT',
  } as InventoryDocument;
  const item = { materialId: 'M', quantity: issue } as InventoryItem;
  const service = new StockProcessingService();

  await service.apply(manager, doc, [item]);
  expect(item.unitPrice).toBe(unitPrice);
  expect(item.amount).toBe(issueAmount);
  expect(balance.quantity).toBe(remainingQuantity);
  expect(balance.amount).toBe(remainingAmount);

  await service.apply(manager, doc, [item], true);
  expect(balance.quantity).toBe(quantity);
  expect(balance.amount).toBe(amount);
});
