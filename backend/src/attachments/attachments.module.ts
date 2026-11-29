import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { AttachmentsController } from './attachments.controller';
import { AttachmentsService } from './attachments.service';
import { AttachmentItem } from './entities/attachment-item.entity';
import { Attachment } from './entities/attachment.entity';
import { LocalFileStorageService } from './storage/local-file-storage.service';
import { FILE_STORAGE } from './storage/storage.types';
import { AttachmentAccessService } from './attachment-access.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Attachment, AttachmentItem]),
    MulterModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        // 브라우저 FormData의 multipart 파일명은 UTF-8로 전송된다.
        defParamCharset: 'utf8',
        limits: {
          fileSize: config.getOrThrow<number>('storage.maxSizeBytes'),
          files: config.getOrThrow<number>('storage.maxFilesPerUpload'),
        },
      }),
    }),
  ],
  controllers: [AttachmentsController],
  providers: [
    AttachmentsService,
    AttachmentAccessService,
    LocalFileStorageService,
    { provide: FILE_STORAGE, useExisting: LocalFileStorageService },
  ],
  exports: [AttachmentsService],
})
export class AttachmentsModule {}
