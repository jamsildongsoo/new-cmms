/** 시스템 코드 그룹의 하위 항목을 인증 회사별로 관리한다. 항목 PK는 회사+그룹+항목 코드다. */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserContext } from '../../auth/types/user-context.type';
import { isCodeGroupId } from '../../common/constants/code';
import { CodeItemResponseDto } from './dto/code-item-response.dto';
import { CreateCodeItemDto } from './dto/create-code-item.dto';
import { UpdateCodeItemDto } from './dto/update-code-item.dto';
import { CodeItem } from './entities/code-item.entity';

@Injectable()
export class CodeItemsService {
  constructor(
    @InjectRepository(CodeItem)
    private readonly codeItemRepository: Repository<CodeItem>,
  ) {}

  async findByCode(
    userContext: UserContext,
    codeId: string,
  ): Promise<CodeItemResponseDto[]> {
    return this.findItems(
      userContext.companyId,
      this.assertKnownCode(codeId),
    );
  }

  async findOne(
    userContext: UserContext,
    codeId: string,
    codeItemId: string,
  ): Promise<CodeItemResponseDto> {
    const item = await this.findByIdOrThrow(
      userContext.companyId,
      codeId,
      codeItemId,
    );
    return this.toResponse(item);
  }

  async create(
    userContext: UserContext,
    dto: CreateCodeItemDto,
  ): Promise<CodeItemResponseDto> {
    const normalizedCodeId = this.assertKnownCode(dto.codeId);
    const codeItemId = this.requireTrimmedString(dto.codeItemId, 'codeItemId');
    const existingItem = await this.codeItemRepository.findOneBy({
      companyId: userContext.companyId,
      codeId: normalizedCodeId,
      codeItemId,
    });

    if (existingItem) {
      throw new ConflictException('CodeGroup item already exists');
    }

    const item = this.codeItemRepository.create({
      companyId: userContext.companyId,
      codeId: normalizedCodeId,
      codeItemId,
      codeItemName: this.requireTrimmedString(dto.codeItemName, 'codeItemName'),
      sortOrder: this.normalizeSortOrder(dto.sortOrder),
    });

    return this.toResponse(await this.codeItemRepository.save(item));
  }

  async update(
    userContext: UserContext,
    codeId: string,
    codeItemId: string,
    dto: UpdateCodeItemDto,
  ): Promise<CodeItemResponseDto> {
    const item = await this.findByIdOrThrow(
      userContext.companyId,
      codeId,
      codeItemId,
    );

    if (dto.codeItemName !== undefined) {
      item.codeItemName = this.requireTrimmedString(dto.codeItemName, 'codeItemName');
    }
    if (dto.sortOrder !== undefined) {
      item.sortOrder = this.normalizeSortOrder(dto.sortOrder);
    }

    return this.toResponse(await this.codeItemRepository.save(item));
  }

  async remove(
    userContext: UserContext,
    codeId: string,
    codeItemId: string,
  ): Promise<CodeItemResponseDto> {
    const item = await this.findByIdOrThrow(
      userContext.companyId,
      codeId,
      codeItemId,
    );

    await this.codeItemRepository.remove(item);

    return this.toResponse(item);
  }

  async findByIdOrThrow(
    companyId: string,
    codeId: string,
    codeItemId: string,
  ): Promise<CodeItem> {
    const item = await this.codeItemRepository.findOneBy({
      companyId,
      codeId: this.assertKnownCode(codeId),
      codeItemId: this.requireTrimmedString(codeItemId, 'codeItemId'),
    });

    if (!item) {
      throw new NotFoundException('CodeGroup item not found');
    }

    return item;
  }

  private async findItems(
    companyId: string,
    codeId: string,
  ): Promise<CodeItemResponseDto[]> {
    const items = await this.codeItemRepository.find({
      where: {
        companyId,
        codeId,
      },
      order: {
        sortOrder: 'ASC',
        codeItemId: 'ASC',
      },
    });

    return items.map((item) => this.toResponse(item));
  }

  private requireTrimmedString(
    value: string | undefined,
    fieldName: string,
  ): string {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new BadRequestException(`${fieldName} is required`);
    }
    return value.trim();
  }

  private assertKnownCode(codeId: string | undefined): string {
    const normalized = this.requireTrimmedString(codeId, 'codeId');
    if (!isCodeGroupId(normalized)) {
      throw new NotFoundException('Code not found');
    }
    return normalized;
  }

  private normalizeSortOrder(value: number | undefined): number {
    if (value === undefined) {
      return 0;
    }
    if (!Number.isInteger(value)) {
      throw new BadRequestException('sortOrder must be an integer');
    }
    return value;
  }

  private toResponse(item: CodeItem): CodeItemResponseDto {
    return {
      companyId: item.companyId,
      codeId: item.codeId,
      codeItemId: item.codeItemId,
      codeItemName: item.codeItemName,
      sortOrder: item.sortOrder,
    };
  }
}
