import { DataSource } from 'typeorm';
import { postgresTestDatabase } from '../../../test/support/pglite';
import type { UserContext } from '../../auth/types/user-context.type';
import { Department } from './entities/department.entity';
import { DepartmentsService } from './departments.service';

jest.setTimeout(90000);
const actor = (companyId = 'A') =>
  ({ companyId, userId: 'admin' }) as UserContext;
let db: DataSource, service: DepartmentsService, close: () => Promise<void>;
beforeAll(async () => {
  const fixture = await postgresTestDatabase([Department]);
  db = fixture.dataSource;
  close = fixture.close;
  service = new DepartmentsService(db.getRepository(Department));
});
afterAll(async () => {
  if (close) await close();
});
beforeEach(async () => {
  await db.getRepository(Department).clear();
});

it('rejects a missing or foreign parent and a descendant cycle', async () => {
  await service.create(actor('B'), { deptId: 'foreign', deptName: 'Foreign' });
  await expect(
    service.create(actor(), {
      deptId: 'child',
      deptName: 'Child',
      parentDeptId: 'foreign',
    }),
  ).rejects.toThrow('same company');
  await service.create(actor(), { deptId: 'root', deptName: 'Root' });
  await service.create(actor(), {
    deptId: 'child',
    deptName: 'Child',
    parentDeptId: 'root',
  });
  await expect(
    service.update(actor(), 'root', { parentDeptId: 'child' }),
  ).rejects.toThrow('cycle');
});

it('keeps active descendants connected when removing a parent', async () => {
  await service.create(actor(), { deptId: 'root', deptName: 'Root' });
  await service.create(actor(), {
    deptId: 'child',
    deptName: 'Child',
    parentDeptId: 'root',
  });
  await expect(service.remove(actor(), 'root')).rejects.toThrow(
    'child departments',
  );
  await service.remove(actor(), 'child');
  await expect(service.remove(actor(), 'root')).resolves.toMatchObject({
    deleteYn: 'Y',
  });
});
