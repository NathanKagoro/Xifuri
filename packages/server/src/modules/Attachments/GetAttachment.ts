import { LocalAttachmentStorage } from './LocalAttachmentStorage';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3_CLIENT } from '../S3/S3.module';
import { TenantModelProxy } from '../System/models/TenantBaseModel';
import { DocumentModel } from './models/Document.model';

@Injectable()
export class GetAttachment {
  constructor(
    private readonly configService: ConfigService,
    private readonly localStorage: LocalAttachmentStorage,

    @Inject(S3_CLIENT)
    private readonly s3: S3Client,

    @Inject(DocumentModel.name)
    private readonly documentModel: TenantModelProxy<typeof DocumentModel>,
  ) {}

  /**
   * Retrieves data of the given document key.
   * @param {string} filekey
   */
  async getAttachment(filekey: string) {
    const document = await this.documentModel()
      .query()
      .findOne('key', filekey)
      .throwIfNotFound();

    if (this.localStorage.isEnabled) {
      const content = await this.localStorage.read(filekey);

      return {
        ContentType: document.mimeType,
        Body: { transformToByteArray: async () => content },
      };
    }

    const params = {
      Bucket: this.configService.get('s3.bucket'),
      Key: filekey,
    };
    const data = await this.s3.send(new GetObjectCommand(params));

    return data;
  }
}
