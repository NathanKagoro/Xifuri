import { SystemUser } from '@/modules/System/models/SystemUser';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IAuthGetMetaPOJO } from '../Auth.interfaces';

@Injectable()
export class GetAuthMetaService {
  constructor(
    private readonly configService: ConfigService,

    @Inject(SystemUser.name)
    private readonly systemUserModel: typeof SystemUser,
  ) {}
  /**
   * Retrieves the authentication meta for SPA.
   * @returns {Promise<IAuthGetMetaPOJO>}
   */
  public async getAuthMeta(): Promise<IAuthGetMetaPOJO> {
    const isOfficeTaken =
      !!this.configService.get('office.enabled') &&
      (await this.systemUserModel.query().resultSize()) > 0;

    return {
      signupDisabled:
        isOfficeTaken || this.configService.get('signupRestrictions.disabled'),
      googleEnabled: this.configService.get<boolean>('google.enabled') ?? false,
    };
  }
}
