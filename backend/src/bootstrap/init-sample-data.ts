/** 회사별 초기 사업장·부서·창고·공통코드를 생성한다. */
import { config as loadEnv } from 'dotenv';
import { NestFactory } from '@nestjs/core';
import { DataSource, Repository } from 'typeorm';
import { createInterface } from 'node:readline/promises';
import { AppModule } from '../app.module';
import { ENV_FILE_PATH } from '../config/env-file';
import { Company } from '../organization/companies/entities/company.entity';
import { Site } from '../organization/sites/entities/site.entity';
import { Department } from '../organization/departments/entities/department.entity';
import { Warehouse } from '../organization/warehouses/entities/warehouse.entity';
import { CodeItem } from '../codes/code-items/entities/code-item.entity';

loadEnv({ path: ENV_FILE_PATH, quiet: true });

const BOOTSTRAP_USER = 'bootstrap';
const SAMPLE_SITE_ID = 'SITE001';
const SAMPLE_DEPT_ID = 'DEPT001';
const SAMPLE_WAREHOUSE_ID = 'WH001';

const CODE_ITEMS: ReadonlyArray<{
  codeId: string;
  items: ReadonlyArray<[string, string]>;
}> = [
  {
    codeId: 'EQUIP_TYPE',
    items: [
      ['POWER_GENERATION', '발전설비'],
      ['ELECTRICAL', '전기설비'],
      ['BUILDING', '건축물'],
      ['FIRE_FIGHTING', '소방설비'],
      ['OTHER', '기타'],
    ],
  },
  {
    codeId: 'MATL_TYPE',
    items: [
      ['EQUIPMENT_PART', '설비품'],
      ['CONSUMABLE', '소모품'],
      ['TOOL', '공구'],
      ['SAFETY', '안전용품'],
      ['OTHER', '기타'],
    ],
  },
  {
    codeId: 'PMAINT_TYPE',
    items: [
      ['REGULAR', '정기점검'],
      ['LEGAL', '법정점검'],
      ['CONDITION', '상태점검'],
      ['INSPECTION', '일반점검'],
    ],
  },
  {
    codeId: 'WRKORD_TYPE',
    items: [
      ['CORRECTIVE', '고장정비'],
      ['PREVENTIVE', '예방정비'],
      ['IMPROVEMENT', '개선정비'],
      ['INSPECTION', '점검·조정'],
    ],
  },
  {
    codeId: 'PURORD_TYPE',
    items: [
      ['EQUIPMENT_PART', '설비품'],
      ['SERVICE', '용역'],
      ['CONSUMABLE', '소모품'],
      ['OTHER', '기타'],
    ],
  },
];

async function readCompanyId(): Promise<string> {
  const configured = process.env.INIT_COMPANY_ID?.trim();
  if (configured) return configured;
  if (!process.stdin.isTTY || !process.stdout.isTTY)
    throw new Error('초기 샘플 데이터 생성은 대화형 터미널 또는 INIT_COMPANY_ID가 필요합니다.');
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const companyId = (await terminal.question('회사 코드: ')).trim();
    if (!companyId || companyId.length > 30)
      throw new Error('회사 코드는 1~30자여야 합니다.');
    return companyId;
  } finally {
    terminal.close();
  }
}

async function ensureCompany(
  repository: Repository<Company>,
  companyId: string,
): Promise<void> {
  const company = await repository.findOneBy({ companyId });
  if (!company) throw new Error(`회사를 찾을 수 없습니다: ${companyId}`);
  if (company.deleteYn !== 'N') throw new Error(`삭제된 회사입니다: ${companyId}`);
}

async function upsertSite(
  repository: Repository<Site>,
  companyId: string,
): Promise<void> {
  const existing = await repository.findOneBy({ companyId, siteId: SAMPLE_SITE_ID });
  if (existing) return;
  await repository.save(repository.create({
    companyId,
    siteId: SAMPLE_SITE_ID,
    siteName: '샘플 사업장',
    deleteYn: 'N',
    createdBy: BOOTSTRAP_USER,
  }));
}

async function upsertDepartment(
  repository: Repository<Department>,
  companyId: string,
): Promise<void> {
  const existing = await repository.findOneBy({ companyId, deptId: SAMPLE_DEPT_ID });
  if (existing) return;
  await repository.save(repository.create({
    companyId,
    deptId: SAMPLE_DEPT_ID,
    deptName: '샘플 부서',
    parentDeptId: null,
    deleteYn: 'N',
    createdBy: BOOTSTRAP_USER,
  }));
}

async function upsertWarehouse(
  repository: Repository<Warehouse>,
  companyId: string,
): Promise<void> {
  const existing = await repository.findOneBy({
    companyId,
    siteId: SAMPLE_SITE_ID,
    warehouseId: SAMPLE_WAREHOUSE_ID,
  });
  if (existing) return;
  await repository.save(repository.create({
    companyId,
    siteId: SAMPLE_SITE_ID,
    warehouseId: SAMPLE_WAREHOUSE_ID,
    warehouseName: '샘플 창고',
    deleteYn: 'N',
    createdBy: BOOTSTRAP_USER,
  }));
}

async function upsertCodeItems(
  repository: Repository<CodeItem>,
  companyId: string,
): Promise<void> {
  for (const group of CODE_ITEMS) {
    for (const [codeItemId, name] of group.items) {
      const existing = await repository.findOneBy({
        companyId,
        codeId: group.codeId,
        codeItemId,
      });
      if (existing) continue;
      await repository.save(repository.create({
        companyId,
        codeId: group.codeId,
        codeItemId,
        codeItemName: name,
        sortOrder: group.items.findIndex(([id]) => id === codeItemId) + 1,
      }));
    }
  }
}

async function initializeSampleData(): Promise<void> {
  const companyId = await readCompanyId();
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  try {
    const dataSource = app.get(DataSource);
    await dataSource.transaction(async (manager) => {
      await manager.query(
        'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
        [`bootstrap:${companyId}`],
      );
      await ensureCompany(manager.getRepository(Company), companyId);
      await upsertSite(manager.getRepository(Site), companyId);
      await upsertDepartment(manager.getRepository(Department), companyId);
      await upsertWarehouse(manager.getRepository(Warehouse), companyId);
      await upsertCodeItems(manager.getRepository(CodeItem), companyId);
    });
    console.log(`Sample data created or already exists: ${companyId}`);
  } finally {
    await app.close();
  }
}

void initializeSampleData().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
