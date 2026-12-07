import { Global, Module } from '@nestjs/common';
import { DocumentPolicyService } from './document-policy.service';

@Global()
@Module({
  providers: [DocumentPolicyService],
  exports: [DocumentPolicyService],
})
export class DocumentPolicyModule {}
