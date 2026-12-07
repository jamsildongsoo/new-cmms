import { MigrationInterface, QueryRunner } from 'typeorm';

export class PurchaseWorkflowRefinement1795419000000
  implements MigrationInterface
{
  name = 'PurchaseWorkflowRefinement1795419000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_request" ADD "priorityCode" character varying(50)`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_request" DROP COLUMN "typeCode"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order" DROP COLUMN "deliveryLocation"`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "purchase_order" ADD "deliveryLocation" character varying(300)`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_request" DROP COLUMN "priorityCode"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_request" ADD "typeCode" character varying(50)`,
    );
  }
}
