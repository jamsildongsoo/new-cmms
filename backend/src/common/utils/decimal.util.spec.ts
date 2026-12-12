import { getMetadataArgsStorage } from 'typeorm';
import { InventoryItem } from '../../inventory/transactions/entities/inventory-item.entity';
import { PurchaseOrderItem } from '../../purchase/purchase-order/entities/purchase-order-item.entity';
import { decimal, inputPrice, inputQuantity, price, qty } from './decimal.util';

it('accepts two quantity decimals and whole won prices but rejects new finer inputs', () => {
  expect(decimal(inputQuantity('1.23'))).toBe('1.23');
  expect(decimal(inputQuantity('-1.23', true))).toBe('-1.23');
  expect(inputPrice('123.00000000')).toBe(price('123'));
  expect(() => inputQuantity('1.234')).toThrow();
  expect(() => inputPrice('1.5')).toThrow();
  expect(() => inputQuantity('-1.23')).toThrow();
});
it('enforces the two-decimal quantity and integer price contracts', () => {
  expect(() => inputQuantity('1.234', false, '1.23')).toThrow();
  expect(() => qty('0.000001')).toThrow();
  expect(price('123')).toBe(123n);
});
it('stores unit and average prices as integers while retaining quantity precision', () => {
  const columns = getMetadataArgsStorage().columns;
  for (const [entity, field] of [
    [InventoryItem, 'unitPrice'],
    [PurchaseOrderItem, 'unitPrice'],
  ] as const) {
    expect(
      columns.find((c) => c.target === entity && c.propertyName === field)
        ?.options,
    ).toMatchObject({ scale: 0 });
  }
  expect(
    columns.find(
      (c) => c.target === InventoryItem && c.propertyName === 'quantity',
    )?.options,
  ).toMatchObject({ precision: 12, scale: 2 });
});
