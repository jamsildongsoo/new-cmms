import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveInventoryItemNote1795419100000
  implements MigrationInterface
{
  name = 'RemoveInventoryItemNote1795419100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "inventory_item" DROP COLUMN IF EXISTS "note"',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "inventory_item" ADD COLUMN IF NOT EXISTS "note" text',
    );
  }
}
