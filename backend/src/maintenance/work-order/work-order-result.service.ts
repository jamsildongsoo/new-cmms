import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DocumentPolicyService } from '../../common/policy/document-policy.service';
import type { UserContext } from '../../auth/types/user-context.type';
import { WorkOrder } from './entities/work-order.entity';
import { WorkOrderResult } from './entities/work-order-result.entity';
import { UpdateWorkOrderResultDto } from './dto/update-work-order-result.dto';

@Injectable()
export class WorkOrderResultService {
  constructor(
    @InjectRepository(WorkOrder) private readonly workOrderRepository: Repository<WorkOrder>,
    @InjectRepository(WorkOrderResult) private readonly resultRepository: Repository<WorkOrderResult>,
    private readonly documentPolicy: DocumentPolicyService,
  ) {}

  private async confirmedWorkOrder(user: UserContext, workOrderId: string): Promise<WorkOrder> {
    const query = this.documentPolicy.applyDocumentScope(
      this.workOrderRepository.createQueryBuilder('wo')
        .where('wo.deleteYn = :deleteYn', { deleteYn: 'N' })
        .andWhere('wo.workOrderId = :workOrderId', { workOrderId }),
      'wo', user,
    );
    const workOrder = await query.getOne();
    if (!workOrder) throw new NotFoundException('Work order not found');
    this.documentPolicy.assertConfirmed(workOrder);
    return workOrder;
  }

  async findOne(user: UserContext, workOrderId: string) {
    await this.confirmedWorkOrder(user, workOrderId);
    return this.resultRepository.findOneBy({ companyId: user.companyId, workOrderId });
  }

  async save(user: UserContext, workOrderId: string, dto: UpdateWorkOrderResultDto) {
    await this.confirmedWorkOrder(user, workOrderId);
    let result = await this.resultRepository.findOneBy({ companyId: user.companyId, workOrderId });
    if (result?.closeYn) throw new ForbiddenException('Closed work order results cannot be changed');
    if (!result) {
      result = this.resultRepository.create({
        companyId: user.companyId,
        workOrderId,
        content: null,
        attachmentId: null,
        cost: 0,
        labor: 0,
        closeYn: false,
        createdBy: user.userId,
      });
    }
    if (dto.content !== undefined) result.content = dto.content?.trim() || null;
    if (dto.attachmentId !== undefined) result.attachmentId = dto.attachmentId?.trim() || null;
    if (dto.cost !== undefined) result.cost = dto.cost;
    if (dto.labor !== undefined) result.labor = dto.labor;
    if (dto.closeYn !== undefined) result.closeYn = dto.closeYn;
    result.updatedBy = user.userId;
    result.updatedAt = new Date();
    return this.resultRepository.save(result);
  }
}
