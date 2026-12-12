import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemovePurchaseItemNotes1795419200000
  implements MigrationInterface
{
  name = 'RemovePurchaseItemNotes1795419200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "purchase_request_item" DROP COLUMN IF EXISTS "note"',
    );
    await queryRunner.query(
      'ALTER TABLE "purchase_order_item" DROP COLUMN IF EXISTS "note"',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "purchase_request_item" ADD COLUMN IF NOT EXISTS "note" text',
    );
    await queryRunner.query(
      'ALTER TABLE "purchase_order_item" ADD COLUMN IF NOT EXISTS "note" text',
    );
  }
}
