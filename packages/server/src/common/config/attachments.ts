import { registerAs } from '@nestjs/config';

export default registerAs('attachments', () => ({
  // 's3' or 'local'. Without an S3 bucket, files are kept on this server.
  storage:
    process.env.ATTACHMENTS_STORAGE ||
    (process.env.S3_BUCKET ? 's3' : 'local'),
  localPath: process.env.ATTACHMENTS_LOCAL_PATH || './storage/attachments',
}));
