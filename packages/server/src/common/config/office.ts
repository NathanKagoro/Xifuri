import { registerAs } from '@nestjs/config';

/** The installation on one computer of an office, without internet. */
export default registerAs('office', () => ({
  enabled: process.env.OFFICE_INSTALL === 'true',
  dataDir: process.env.OFFICE_DATA_DIR,
  port: parseInt(process.env.PORT, 10) || 3000,
}));
