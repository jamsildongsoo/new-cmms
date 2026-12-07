import { ConflictException, ForbiddenException } from '@nestjs/common';
import { DocumentPolicyService } from '../../common/policy/document-policy.service';
import { WorkOrderResultService } from './work-order-result.service';

const user = { companyId: 'C1', userId: 'U1', siteId: 'S1', deptId: 'D1', accessScope: 'OWN_SITE' } as any;

function fixture(status = 'C', existing: any = null) {
  const workOrder = { companyId: 'C1', workOrderId: 'WO1', siteId: 'S1', status, deleteYn: 'N' };
  const builder = { where: () => builder, andWhere: () => builder, getOne: async () => workOrder } as any;
  const workOrderRepository = { createQueryBuilder: () => builder } as any;
  const resultRepository = { findOneBy: async () => existing, create: (value: any) => value, save: async (value: any) => value } as any;
  const policy = { applyDocumentScope: () => builder, assertConfirmed: (document: any) => new DocumentPolicyService().assertConfirmed(document) } as unknown as DocumentPolicyService;
  return { service: new WorkOrderResultService(workOrderRepository, resultRepository, policy) };
}

describe('WorkOrderResultService', () => {
  it('allows result create for a scoped confirmed work order without owner matching', async () => {
    const { service } = fixture();
    const result = await service.save(user, 'WO1', { content: '', cost: 10, labor: 2 });
    expect(result).toMatchObject({ companyId: 'C1', workOrderId: 'WO1', content: null, cost: 10, labor: 2, closeYn: false, createdBy: 'U1' });
  });

  it('rejects result access when parent work order is not confirmed', async () => {
    const { service } = fixture('D');
    await expect(service.findOne(user, 'WO1')).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects changes after result close', async () => {
    const { service } = fixture('C', { companyId: 'C1', workOrderId: 'WO1', closeYn: true });
    await expect(service.save(user, 'WO1', { content: 'change' })).rejects.toBeInstanceOf(ForbiddenException);
  });
});
