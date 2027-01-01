import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Command, Option } from 'nest-commander';
import { hashPassword } from '@/modules/Auth/Auth.utils';
import { BaseCommand } from './BaseCommand';

/**
 * Sets a new password, for an installation that can't send the email of a
 * forgotten one. Run on the server only. The password comes from the
 * environment, since other users of the computer can read arguments.
 */
@Injectable()
@Command({
  name: 'users:password:set',
  description: 'Set the password of a user to the one in NEW_PASSWORD.',
})
export class UsersPasswordSetCommand extends BaseCommand {
  constructor(configService: ConfigService) {
    super(configService);
  }

  @Option({
    flags: '-e, --email <email>',
    description: 'Email address of the user.',
    required: true,
  })
  parseEmail(value: string): string {
    return value;
  }

  async run(_params: string[], { email }: { email?: string }): Promise<void> {
    const password = process.env.NEW_PASSWORD ?? '';

    if (password.length < 8) {
      this.exit('The password needs 8 letters or more.');
    }
    const knex = this.initSystemKnex();
    const count = await knex('users')
      .where('email', email)
      .update({ password: await hashPassword(password) });
    await knex.destroy();

    if (count === 0) this.exit(`No user with the email ${email}.`);
    this.success(`The password of ${email} is changed.`);
  }
}
