import type { MigrationInterface, QueryRunner } from 'typeorm';

const COLUMN_RENAMES: ReadonlyArray<readonly [string, string, string]> = [
  ['company', 'name', 'companyName'],
  ['site', 'name', 'siteName'],
  ['department', 'name', 'deptName'],
  ['warehouse', 'name', 'warehouseName'],
  ['equipment', 'name', 'equipmentName'],
  ['material', 'name', 'materialName'],
  ['vendor', 'name', 'vendorName'],
  ['role', 'name', 'roleName'],
  ['user', 'name', 'userName'],
  ['user', 'title', 'userTitle'],
  ['code_item', 'name', 'codeItemName'],
  ['preventive_maintenance', 'title', 'pmName'],
  ['work_order', 'title', 'workOrderName'],
  ['work_request', 'title', 'workRequestName'],
  ['purchase_request', 'title', 'purchaseRequestName'],
  ['purchase_order', 'title', 'purchaseOrderName'],
  ['inventory_document', 'title', 'inventoryDocumentName'],
  ['board', 'title', 'boardName'],
  ['approval', 'title', 'approvalName'],
];

export class RenameDomainNameColumns1795419300000 implements MigrationInterface {
  name = 'RenameDomainNameColumns1795419300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const [table, oldName, newName] of COLUMN_RENAMES) {
      if (
        (await queryRunner.hasColumn(table, oldName)) &&
        !(await queryRunner.hasColumn(table, newName))
      ) {
        await queryRunner.renameColumn(table, oldName, newName);
      }
    }
    for (const [table, newKey] of [['work_permit', 'workPermitName'], ['work_permit_request', 'workPermitName']] as const) {
      if (await queryRunner.hasColumn(table, 'data')) {
        await queryRunner.query(`UPDATE "${table}" SET data = (data - 'title') || jsonb_build_object('${newKey}', data->'title') WHERE data ? 'title' AND NOT data ? '${newKey}'`);
      }
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const [table, newKey] of [['work_permit_request', 'workPermitName'], ['work_permit', 'workPermitName']] as const) {
      if (await queryRunner.hasColumn(table, 'data')) {
        await queryRunner.query(`UPDATE "${table}" SET data = (data - '${newKey}') || jsonb_build_object('title', data->'${newKey}') WHERE data ? '${newKey}' AND NOT data ? 'title'`);
      }
    }
    for (const [table, oldName, newName] of [...COLUMN_RENAMES].reverse()) {
      if (
        (await queryRunner.hasColumn(table, newName)) &&
        !(await queryRunner.hasColumn(table, oldName))
      ) {
        await queryRunner.renameColumn(table, newName, oldName);
      }
    }
  }
}
