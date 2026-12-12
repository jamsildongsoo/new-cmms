import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserContext } from '../../auth/types/user-context.type';
import { PERMIT_NAMES } from './permit-template';
import { SaveWorkPermitTemplateDto } from './dto/work-permit-template.dto';
import { WorkPermitTemplate } from './entities/work-permit-template.entity';

@Injectable()
export class WorkPermitTemplateService {
  constructor(
    @InjectRepository(WorkPermitTemplate)
    private readonly repository: Repository<WorkPermitTemplate>,
  ) {}

  async findAll(user: UserContext) {
    const rows = await this.repository.find({
      where: { companyId: user.companyId },
      order: { permitType: 'ASC' },
    });
    const byType = new Map(rows.map((row) => [row.permitType, row]));
    return Object.keys(PERMIT_NAMES).map((permitType) => ({
      permitType,
      permitTypeName: PERMIT_NAMES[permitType as keyof typeof PERMIT_NAMES],
      templateJson: byType.get(permitType)?.templateJson ?? { sections: [] },
    }));
  }

  async save(user: UserContext, dto: SaveWorkPermitTemplateDto) {
    if (!PERMIT_NAMES[dto.permitType as keyof typeof PERMIT_NAMES])
      throw new NotFoundException('허가서 종류가 없습니다.');
    this.validateTemplate(dto.templateJson);
    const current = await this.repository.findOneBy({
      companyId: user.companyId,
      permitType: dto.permitType,
    });
    const row = current ?? this.repository.create({
      companyId: user.companyId,
      permitType: dto.permitType,
      createdBy: user.userId,
    });
    row.templateJson = dto.templateJson;
    row.updatedBy = user.userId;
    row.updatedAt = new Date();
    return this.repository.save(row);
  }

  private validateTemplate(value: Record<string, unknown>) {
    const sections = value.sections;
    if (!Array.isArray(sections)) throw new BadRequestException('양식 구역이 올바르지 않습니다.');
    const keys = new Set<string>();
    for (const section of sections) {
      if (!section || typeof section !== 'object' || !Array.isArray((section as { rows?: unknown }).rows))
        throw new BadRequestException('양식 행이 올바르지 않습니다.');
      for (const row of (section as { rows: unknown[] }).rows) {
        if (!row || typeof row !== 'object') throw new BadRequestException('양식 행이 올바르지 않습니다.');
        const columns = (row as { columns?: unknown }).columns;
        const fields = (row as { fields?: unknown }).fields;
        if (!Number.isInteger(columns) || (columns as number) < 2 || (columns as number) > 4 || !Array.isArray(fields))
          throw new BadRequestException('양식 열 수 또는 항목이 올바르지 않습니다.');
        for (const field of fields) {
          if (!field || typeof field !== 'object') throw new BadRequestException('양식 항목이 올바르지 않습니다.');
          const item = field as Record<string, unknown>;
          const key = item.key;
          const span = item.span;
          if (typeof key !== 'string' || !key.trim() || keys.has(key) || typeof item.label !== 'string' || !['input', 'textarea', 'checkbox', 'date', 'number'].includes(String(item.type)) || typeof item.required !== 'boolean' || !Number.isInteger(span) || (span as number) < 1 || (span as number) > (columns as number))
            throw new BadRequestException('양식 항목의 키·유형·열 너비가 올바르지 않습니다.');
          keys.add(key);
        }
      }
    }
  }
}
