import { DocumentPolicyService } from '../../common/policy/document-policy.service';
import { applyTypedSearch } from '../../common/utils/typed-search.util';
import { SearchPermitDto } from '../work-permit/dto/search-permit.dto';
import { normalizePaginationQuery } from '../../common/utils/pagination.util';
import { DocumentStatus } from '../../common/constants/document-status';
import type { EntityManager } from 'typeorm';
/** 허가요청은 작성자 초안에서 신청 완료로 확정하며 전자결재와 분리한다. */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Site } from '../../organization/sites/entities/site.entity';
import { Department } from '../../organization/departments/entities/department.entity';
import { UserContext } from '../../auth/types/user-context.type';
import { validatePermitData } from '../work-permit/permit-validation';
import { WorkPermitRequest } from './entities/work-permit-request.entity';
import {
  CreatePermitRequestDto,
  SavePermitRequestDto,
} from './dto/work-permit-request.dto';
@Injectable()
export class WorkPermitRequestService {
  async options(user: UserContext) {
    const [sites, departments] = await Promise.all([
      this.repository.manager.getRepository(Site).find({ where: { companyId: user.companyId, deleteYn: 'N' } }),
      this.repository.manager.getRepository(Department).find({ where: { companyId: user.companyId, deleteYn: 'N' } }),
    ]);
    return {
      sites: sites.map(({ siteId, siteName }) => ({ value: siteId, label: siteName })),
      departments: departments.map(({ deptId, deptName }) => ({ value: deptId, label: deptName })),
    };
  }
  withManager(manager: EntityManager): WorkPermitRequestService {
    return new WorkPermitRequestService(
      manager.getRepository(WorkPermitRequest),
      this.documentPolicy,
    );
  }

  constructor(
    @InjectRepository(WorkPermitRequest)
    private readonly repository: Repository<WorkPermitRequest>,
    private readonly documentPolicy: DocumentPolicyService = new DocumentPolicyService(),
  ) {}
  private query(user: UserContext) {
    // 이 모듈의 조회 정책이다. 기본 조건 뒤에는 andWhere로 업무 조건을 추가한다.
    const query = this.repository.createQueryBuilder('r');
    query
      .where('r.companyId = :companyId', { companyId: user.companyId })
      .andWhere('r.deleteYn = :deleteYn', { deleteYn: 'N' });
    return this.documentPolicy.applyDocumentScope(query, 'r', user);
  }
  async findAll(user: UserContext, filter: SearchPermitDto = {}) {
    const { page, limit, offset } = normalizePaginationQuery(filter);
    const query = this.query(user).select([
      'r.workPermitRequestId',
      'r.documentNo',
      'r.data',
      'r.siteId',
      'r.deptId',
      'r.status',
    ]);
    // 설비번호는 직접 입력 참고값이다. 검색 대상은 문서번호·관리번호·작업명만 둔다.
    applyTypedSearch(query, filter.searchType, filter.searchVal, { id: 'r.workPermitRequestId', documentNo: 'r.documentNo', workPermitRequestName: "r.data->>'workPermitName'", createdBy: 'r.createdBy' });
    const [rows, total] = await query
      .orderBy('r.createdAt', 'DESC')
      .addOrderBy('r.workPermitRequestId', 'DESC')
      .skip(offset)
      .take(limit)
      .getManyAndCount();
    return {
      items: rows.map((row) => ({
        workPermitRequestId: row.workPermitRequestId,
        documentNo: row.documentNo,
        workPermitRequestName: row.data.workPermitName,
        equipmentName: row.data.equipmentName ?? '',
        requestDate: row.data.applicationDate,
        siteId: row.siteId,
        deptId: row.deptId,
        applicantName: row.data.applicantName,
        status: row.status,
      })),
      total,
      page,
      limit,
    };
  }
  async findOne(user: UserContext, id: string) {
    const row = await this.query(user)
      .andWhere('r.workPermitRequestId = :id', { id })
      .getOne();
    if (!row) throw new NotFoundException('허가 요청서가 없습니다.');
    return row;
  }
  async create(user: UserContext, dto: CreatePermitRequestDto) {
    if (!user.siteId) throw new BadRequestException('사업장이 지정된 사용자만 허가요청을 작성할 수 있습니다.');
    validatePermitData(dto.data);
    if (
      await this.repository.findOneBy({
        companyId: user.companyId,
        workPermitRequestId: dto.workPermitRequestId,
      })
    )
      throw new ConflictException('이미 존재합니다.');
    return this.repository.save(
      this.repository.create({
        companyId: user.companyId,
        workPermitRequestId: dto.workPermitRequestId,
        documentNo: dto.documentNo?.trim() ?? '',
        data: dto.data,
        formData: dto.formData ?? {},
        formTemplate: dto.formTemplate ?? {},
        attachmentId: dto.attachmentId ?? null,
        siteId: user.siteId,
        deptId: user.deptId || null,
        status: DocumentStatus.DRAFT,
        deleteYn: 'N',
        createdBy: user.userId,
      }),
    );
  }
  async update(user: UserContext, id: string, dto: SavePermitRequestDto) {
    const row = await this.findOne(user, id);
    this.documentPolicy.assertDraft(row);
    this.documentPolicy.assertOwner(row, user.userId);
    validatePermitData(dto.data);
    Object.assign(row, {
      documentNo: dto.documentNo?.trim() ?? '',
      data: dto.data,
      formData: dto.formData ?? {},
      formTemplate: dto.formTemplate ?? {},
      attachmentId: dto.attachmentId ?? null,
      updatedBy: user.userId,
      updatedAt: new Date(),
    });
    return this.repository.save(row);
  }
  async remove(user: UserContext, id: string) {
    const row = await this.findOne(user, id);
    this.documentPolicy.assertDraft(row);
    this.documentPolicy.assertOwner(row, user.userId);
    row.deleteYn = 'Y';
    row.updatedBy = user.userId;
    row.updatedAt = new Date();
    return this.repository.save(row);
  }
  async submit(user: UserContext, id: string) {
    const row = await this.findOne(user, id);
    this.documentPolicy.assertDraft(row);
    this.documentPolicy.assertOwner(row, user.userId);
    validatePermitData(row.data);
    // 신청 자체가 요청 내용의 확정이다. 작업허가서의 발행·결재와 분리한다.
    row.status = DocumentStatus.CONFIRMED;
    row.updatedBy = user.userId;
    row.updatedAt = new Date();
    return this.repository.save(row);
  }
}
