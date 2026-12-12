import { randomUUID } from 'node:crypto';
import { Injectable, BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, EntityManager } from 'typeorm';
import { applyTypedSearch } from '../../common/utils/typed-search.util';
import { businessDate } from '../../common/utils/date.util';
import { normalizePaginationQuery } from '../../common/utils/pagination.util';
import { WorkRequestService } from '../work-order-request/work-order-request.service';
import { UserContext } from '../../auth/types/user-context.type';
import { DocumentStatus } from '../../common/constants/document-status';
import { DocumentPolicyService } from '../../common/policy/document-policy.service';
import { CodeGroup } from '../../common/constants/code';
import { CodeItem } from '../../codes/code-items/entities/code-item.entity';
import { Equipment } from '../equipment/entities/equipment.entity';
import { Site } from '../../organization/sites/entities/site.entity';
import { Department } from '../../organization/departments/entities/department.entity';
import { CreateWorkOrderDto } from './dto/create-work-order.dto';
import { UpdateWorkOrderDto } from './dto/update-work-order.dto';
import { SearchWorkOrderDto } from './dto/search-work-order.dto';
import { WorkOrder } from './entities/work-order.entity';
import { WorkOrderItem } from './entities/work-order-item.entity';
import { WorkOrderItemDto } from './dto/work-order-item.dto';
import { WorkOrderResult } from './entities/work-order-result.entity';

@Injectable()
export class WorkOrderService {
  withManager(manager: EntityManager): WorkOrderService {
    return new WorkOrderService(
      manager.getRepository(WorkOrder),
      manager.getRepository(WorkOrderItem),
      manager.getRepository(Equipment),
      this.workRequestService.withManager(manager),
      this.documentPolicy,
      manager.getRepository(WorkOrderResult),
    );
  }

  constructor(
    @InjectRepository(WorkOrder) private readonly repository: Repository<WorkOrder>,
    @InjectRepository(WorkOrderItem) private readonly itemRepository: Repository<WorkOrderItem>,
    @InjectRepository(Equipment) private readonly equipmentRepository: Repository<Equipment>,
    private readonly workRequestService: WorkRequestService,
    private readonly documentPolicy: DocumentPolicyService,
    @InjectRepository(WorkOrderResult) private readonly resultRepository: Repository<WorkOrderResult>,
  ) {}

  private scopedQuery(user: UserContext) {
    return this.documentPolicy.applyDocumentScope(
      this.repository.createQueryBuilder('wo')
        .where('wo.companyId = :companyId', { companyId: user.companyId })
        .andWhere('wo.deleteYn = :deleteYn', { deleteYn: 'N' }),
      'wo', user,
    );
  }

  async findAll(user: UserContext, filter: SearchWorkOrderDto = {}) {
    const { page, limit, offset } = normalizePaginationQuery(filter);
    const query = this.scopedQuery(user).select([
      'wo.workOrderId', 'wo.documentNo', 'wo.workOrderName', 'wo.equipmentId',
      'wo.workDate', 'wo.typeCode', 'wo.deptId', 'wo.plannerId', 'wo.status',
      'wo.cost', 'wo.labor',
    ]);
    applyTypedSearch(query, filter.searchType, filter.searchVal,
      { id: 'wo.workOrderId', documentNo: 'wo.documentNo', workOrderName: 'wo.workOrderName', equipmentId: 'wo.equipmentId', createdBy: 'wo.createdBy' });
    const [rows, total] = await query.orderBy('wo.createdAt', 'DESC')
      .addOrderBy('wo.workOrderId', 'DESC').skip(offset).take(limit).getManyAndCount();
    const results = rows.length
      ? await this.resultRepository.findBy({ companyId: user.companyId, workOrderId: In(rows.map((row) => row.workOrderId)) })
      : [];
    const resultByOrder = new Map(results.map((row) => [row.workOrderId, row]));
    return { items: rows.map((row) => Object.assign(this.response(row), { resultCloseYn: resultByOrder.get(row.workOrderId)?.closeYn ?? null })), total, page, limit };
  }

  async findOne(user: UserContext, id: string) {
    const document = await this.findAccessible(user, id);
    return Object.assign(this.response(document), {
      items: await this.items(user.companyId, id),
    });
  }

  async getOptions(user: UserContext) {
    const [equipment, types, requests, sites, departments] = await Promise.all([
      this.equipmentRepository.find({ where: { companyId: user.companyId, deleteYn: 'N' }, order: { equipmentId: 'ASC' } }),
      this.repository.manager.getRepository(CodeItem).find({ where: { companyId: user.companyId, codeId: CodeGroup.WRKORD_TYPE }, order: { sortOrder: 'ASC', codeItemId: 'ASC' } }),
      this.workRequestService.listForPlan(user),
      this.repository.manager.getRepository(Site).find({ where: { companyId: user.companyId, deleteYn: 'N' } }),
      this.repository.manager.getRepository(Department).find({ where: { companyId: user.companyId, deleteYn: 'N' } }),
    ]);
    return {
      sites: sites.map(({ siteId, siteName }) => ({ value: siteId, label: siteName })),
      departments: departments.map(({ deptId, deptName }) => ({ value: deptId, label: deptName })),
      equipment: equipment.map(({ equipmentId, equipmentName }) => ({ value: equipmentId, label: equipmentName })),
      types: types.map(({ codeItemId, codeItemName }) => ({ value: codeItemId, label: codeItemName })),
      requests: requests.map(({ workRequestId, documentNo, workRequestName, status }) => ({ workRequestId, documentNo, workRequestName, status })),
      siteId: user.siteId!,
      deptId: user.deptId || null,
    };
  }

  async create(user: UserContext, dto: CreateWorkOrderDto) {
    const existing = await this.repository.findOneBy({ companyId: user.companyId, workOrderId: dto.workOrderId });
    if (existing) throw new ConflictException('Work order already exists');
    const refModule = this.nullable(dto.refModule);
    const refId = this.nullable(dto.refId);
    await this.checkReference(user, refModule, refId);
    await this.checkEquipment(user.companyId, dto.equipmentId);
    const document = this.repository.create({
      companyId: user.companyId, workOrderId: dto.workOrderId,
      refModule, refId, siteId: user.siteId!, deptId: user.deptId || null,
      documentNo: dto.documentNo?.trim() ?? '', workOrderName: this.required(dto.workOrderName, 'workOrderName'),
      equipmentId: this.required(dto.equipmentId, 'equipmentId'), workDate: this.date(dto.workDate),
      typeCode: this.nullable(dto.typeCode), content: this.nullable(dto.content),
      note: this.nullable(dto.note), attachmentId: this.nullable(dto.attachmentId),
      plannerId: this.nullable(dto.plannerId), status: DocumentStatus.DRAFT,
      cost: 0, labor: 0,
      deleteYn: 'N', createdBy: user.userId,
    });
    const saved = await this.repository.save(document);
    await this.replaceItems(user.companyId, saved.workOrderId, dto.items ?? []);
    return Object.assign(this.response(await this.refreshTotals(saved)), { items: await this.items(user.companyId, saved.workOrderId) });
  }

  async update(user: UserContext, id: string, dto: UpdateWorkOrderDto) {
    const document = await this.findAccessible(user, id);
    this.documentPolicy.assertDraft(document);
    this.documentPolicy.assertOwner(document, user.userId);
    if (dto.refModule !== undefined || dto.refId !== undefined) {
      const refModule = dto.refModule === undefined ? document.refModule : this.nullable(dto.refModule);
      const refId = dto.refId === undefined ? document.refId : this.nullable(dto.refId);
      await this.checkReference(user, refModule, refId);
      document.refModule = refModule; document.refId = refId;
    }
    if (dto.equipmentId !== undefined) { await this.checkEquipment(user.companyId, dto.equipmentId); document.equipmentId = this.required(dto.equipmentId, 'equipmentId'); }
    if (dto.documentNo !== undefined) document.documentNo = dto.documentNo.trim();
    if (dto.workOrderName !== undefined) document.workOrderName = this.required(dto.workOrderName, 'workOrderName');
    if (dto.workDate !== undefined) document.workDate = this.date(dto.workDate);
    if (dto.typeCode !== undefined) document.typeCode = this.nullable(dto.typeCode);
    if (dto.plannerId !== undefined) document.plannerId = this.nullable(dto.plannerId);
    if (dto.content !== undefined) document.content = this.nullable(dto.content);
    if (dto.note !== undefined) document.note = this.nullable(dto.note);
    if (dto.attachmentId !== undefined) document.attachmentId = this.nullable(dto.attachmentId);
    document.updatedBy = user.userId; document.updatedAt = new Date();
    let saved = await this.repository.save(document);
    if (dto.items !== undefined) await this.replaceItems(user.companyId, id, dto.items);
    saved = await this.refreshTotals(saved);
    return Object.assign(this.response(saved), { items: await this.items(user.companyId, id) });
  }

  async remove(user: UserContext, id: string) {
    const document = await this.findAccessible(user, id);
    this.documentPolicy.assertDraft(document);
    this.documentPolicy.assertOwner(document, user.userId);
    document.deleteYn = 'Y'; document.updatedBy = user.userId; document.updatedAt = new Date();
    return this.response(await this.repository.save(document));
  }

  async assertCanSubmit(user: UserContext, id: string) {
    const document = await this.findAccessible(user, id);
    this.documentPolicy.assertDraft(document);
    this.documentPolicy.assertOwner(document, user.userId);
    this.documentPolicy.assertDraft(document);
    await this.checkReference(user, document.refModule, document.refId);
  }

  async syncApprovalStatus(companyId: string, id: string, status: DocumentStatus, updatedBy: string) {
    const document = await this.repository.findOneBy({ companyId, workOrderId: id, deleteYn: 'N' });
    if (!document) throw new NotFoundException('Work order not found');
    document.status = status; document.updatedBy = updatedBy; document.updatedAt = new Date();
    await this.repository.save(document);
  }

  private async findAccessible(user: UserContext, id: string) {
    const document = await this.scopedQuery(user).andWhere('wo.workOrderId = :id', { id }).getOne();
    if (!document) throw new NotFoundException('Work order not found');
    return document;
  }


  private async checkReference(user: UserContext, refModule: string | null, refId: string | null) {
    if (Boolean(refModule) !== Boolean(refId)) throw new BadRequestException('refModule and refId must be provided together');
    if (!refModule || !refId) return;
    if (refModule !== 'WRKREQ') throw new BadRequestException('Work orders can only reference work requests');
    await this.workRequestService.findForPlan(user, refId);
  }

  private async checkEquipment(companyId: string, id: string) {
    if (!(await this.equipmentRepository.findOneBy({ companyId, equipmentId: this.required(id, 'equipmentId'), deleteYn: 'N' }))) throw new NotFoundException('Equipment not found');
  }
  private required(value: string | undefined, field: string) { if (typeof value !== 'string' || !value.trim()) throw new BadRequestException(`${field} is required`); return value.trim(); }
  private nullable(value: string | null | undefined) { return value?.trim() || null; }
  private date(value: string) { return businessDate(this.required(value, 'workDate'), false, 'workDate')!; }
  private items(companyId: string, workOrderId: string) { return this.itemRepository.find({ where: { companyId, workOrderId }, order: { sequence: 'ASC', itemId: 'ASC' } }); }

  private async replaceItems(companyId: string, workOrderId: string, rows: WorkOrderItemDto[]) {
    const existing = await this.itemRepository.find({ where: { companyId, workOrderId } });
    const ids = new Set(existing.map((row) => row.itemId)); const used = new Set<string>();
    const normalized = rows.map((row, index) => {
      if (!row.item?.trim()) throw new BadRequestException('Work order item is required');
      if (row.itemId && (!ids.has(row.itemId) || used.has(row.itemId))) throw new BadRequestException('Invalid work order item id');
      const itemId = row.itemId ?? randomUUID(); used.add(itemId);
      return this.itemRepository.create({ companyId, workOrderId, itemId, sequence: index + 1, item: row.item.trim(), workMethod: row.workMethod?.trim() ?? '', cost: row.cost ?? 0, labor: row.labor ?? 0 });
    });
    await this.itemRepository.delete({ companyId, workOrderId });
    if (normalized.length) await this.itemRepository.save(normalized);
  }
  private async refreshTotals(document: WorkOrder) {
    const rows = await this.itemRepository.find({ where: { companyId: document.companyId, workOrderId: document.workOrderId } });
    document.cost = rows.reduce((sum, row) => sum + row.cost, 0);
    document.labor = rows.reduce((sum, row) => sum + row.labor, 0);
    document.updatedAt = new Date();
    return this.repository.save(document);
  }
  private response(document: WorkOrder) { return Object.assign({}, document); }
}
