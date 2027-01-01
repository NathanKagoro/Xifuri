import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MailOutbox } from '@/modules/Mail/MailOutbox.service';
import { SystemUser } from '@/modules/System/models/SystemUser';
import { TenancyContext } from '@/modules/Tenancy/TenancyContext.service';
import { UserInvite } from '@/modules/UsersModule/models/InviteUser.model';
import { OfficeMailDto } from './dtos/Office.dto';
import { OfficeFilesService } from './OfficeFiles.service';

@Injectable()
export class OfficeInstallService {
  constructor(
    private readonly files: OfficeFilesService,
    private readonly tenancyContext: TenancyContext,
    private readonly mailOutbox: MailOutbox,

    @Inject(SystemUser.name)
    private readonly systemUserModel: typeof SystemUser,

    @Inject(UserInvite.name)
    private readonly inviteModel: typeof UserInvite,
  ) {}

  public async getOverview() {
    await this.validateOwner();

    const { password, ...mail } = await this.files.readMail();
    const addresses = this.files.getAddresses();

    return {
      addresses,
      backups: await this.files.getBackups(),
      backupFolder: this.files.getBackupFolder(),
      backupError: await this.files.getBackupError(),
      isBackingUp: this.files.isRequested('backup'),
      mail: mail.host ? { ...mail, hasPassword: !!password } : null,
      waitingEmails: await this.mailOutbox.count(),
      invites: await this.getInvites(addresses[0]),
    };
  }

  public async startBackup() {
    await this.validateOwner();
    await this.files.request('backup');
  }

  public async openBackup(name: string) {
    await this.validateOwner();
    return this.files.openBackup(name);
  }

  /** Saves the email account, and restarts the server to use it. */
  public async saveMail({ password, ...mail }: OfficeMailDto) {
    await this.validateOwner();
    const saved = await this.files.readMail();

    // A saved password only goes to the server it was typed for.
    const isSameAccount =
      saved.host === mail.host && saved.username === mail.username;

    await this.files.writeMail({
      ...mail,
      password: password || (isSameAccount ? saved.password : undefined),
    });
    await this.files.request('restart');
  }

  /**
   * The invites that were not accepted yet. Without an email account, the
   * links are copied from here.
   */
  private async getInvites(address?: string) {
    const { tenantId } = await this.tenancyContext.getSystemUser();
    const invites = await this.inviteModel
      .query()
      .modify('notExpired')
      .where({ tenantId })
      .orderBy('createdAt', 'DESC');

    return invites.map(({ email, token }) => ({
      email,
      link: `${address ?? ''}/auth/invite/${token}/accept`,
    }));
  }

  /**
   * A backup holds the books of every company on this computer, so these
   * pages are only for the person who set the computer up.
   */
  private async validateOwner() {
    if (!this.files.isEnabled) throw new NotFoundException();

    const user = await this.tenancyContext.getSystemUser();
    const owner = await this.systemUserModel.query().orderBy('id').first();

    if (!owner || owner.id !== user.id) throw new ForbiddenException();
  }
}
