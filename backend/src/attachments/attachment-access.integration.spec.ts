import { DataSource } from 'typeorm';
import { postgresTestDatabase } from '../../test/support/pglite';
import type { UserContext } from '../auth/types/user-context.type';
import { DocumentStatus } from '../common/constants/document-status';
import { WorkRequest } from '../maintenance/work-order-request/entities/work-order-request.entity';
import { Department } from '../organization/departments/entities/department.entity';
import { AttachmentAccessService } from './attachment-access.service';
import { Attachment } from './entities/attachment.entity';

jest.setTimeout(90000);
let db: DataSource, close: () => Promise<void>;
beforeAll(async () => {
  const fixture = await postgresTestDatabase([
    WorkRequest,
    Department,
    Attachment,
  ]);
  db = fixture.dataSource;
  close = fixture.close;
});
afterAll(async () => {
  if (close) await close();
});

it('authorizes a child department document and rejects a sibling, foreign company, and non-owner writes', async () => {
  const departments = db.getRepository(Department);
  for (const [deptId, parentDeptId] of [
    ['root', null],
    ['child', 'root'],
    ['sibling', null],
  ] as const)
    await departments.save({
      companyId: 'A',
      deptId,
      parentDeptId,
      deptName: deptId,
      deleteYn: 'N',
      createdBy: 'admin',
    });
  const attachment = await db.getRepository(Attachment).save({
    companyId: 'A',
    attachmentId: 'group',
    refModule: 'WRKREQ',
    refId: 'document',
    deleteYn: 'N',
    createdBy: 'owner',
  });
  await db.getRepository(WorkRequest).save({
    companyId: 'A',
    workRequestId: 'document',
    documentNo: '',
    workRequestName: 'Request',
    equipmentId: 'eq',
    occurredDate: '20261128',
    content: 'content',
    requesterId: 'owner',
    siteId: 'site',
    deptId: 'child',
    attachmentId: 'group',
    status: DocumentStatus.DRAFT,
    deleteYn: 'N',
    createdBy: 'owner',
  });
  const access = new AttachmentAccessService(db);
  const user = (deptId: string, userId = 'owner', companyId = 'A') =>
    ({
      companyId,
      userId,
      deptId,
      siteId: 'site',
      accessScope: 'OWN_DEPARTMENT',
      permissions: ['WRKREQ:read', 'WRKREQ:update'],
    }) as UserContext;
  await expect(
    access.assert(user('root'), attachment, 'read'),
  ).resolves.toBeUndefined();
  await expect(
    access.assert(user('sibling'), attachment, 'read'),
  ).rejects.toThrow('department');
  await expect(
    access.assert(user('root', 'other'), attachment, 'update'),
  ).rejects.toThrow('owner');
  await expect(
    access.assert(user('root', 'owner', 'B'), attachment, 'read'),
  ).rejects.toThrow('not found');
});
