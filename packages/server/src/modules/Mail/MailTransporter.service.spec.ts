import { ConfigService } from '@nestjs/config';
import { UnrecoverableError } from 'bullmq';
import { Mail } from './Mail';
import { MailOutbox, MailOutboxProcessor } from './MailOutbox.service';
import { MailTransporter } from './MailTransporter.service';

const offline = Object.assign(new Error('offline'), { command: 'CONN' });
const refused = Object.assign(new Error('refused'), { command: 'RCPT TO' });

const setup = (
  error?: Error,
  config: object = { office: { enabled: true } },
) => {
  const transporter = {
    sendMail: error
      ? jest.fn().mockRejectedValue(error)
      : jest.fn().mockResolvedValue({}),
  };
  const queue = { add: jest.fn() };
  const service = new MailTransporter(
    transporter as any,
    new ConfigService({ mail: { host: 'smtp.example.com' }, ...config }),
    new MailOutbox(queue as any),
  );
  return { service, transporter, queue };
};
const mail = () =>
  new Mail()
    .setTo('a@example.com')
    .setContent('Habari')
    .setAttachments([{ filename: 'a.pdf', content: Buffer.from('pdf') }]);

describe('MailTransporter', () => {
  it('keeps an email of an office without internet', async () => {
    const { service, queue } = setup(offline);
    await service.send(mail());

    const [, data, options] = queue.add.mock.calls[0];
    expect(data.attachments).toEqual([
      { filename: 'a.pdf', encoding: 'base64', content: 'cGRm' },
    ]);
    expect(options.attempts * options.backoff.delay).toBe(3 * 24 * 3600 * 1000);
  });

  it('does not keep an email that the mail server refuses', async () => {
    const { service, queue } = setup(refused);
    await expect(service.send(mail())).rejects.toBe(refused);
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('does not keep emails of a hosted installation', async () => {
    const { service, queue } = setup(offline, {});
    await expect(service.send(mail())).rejects.toBe(offline);
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('sends nothing for an office without an email account', async () => {
    const { service, transporter } = setup(undefined, {
      office: { enabled: true },
      mail: {},
    });
    await service.send(mail());
    expect(transporter.sendMail).not.toHaveBeenCalled();
  });
});

describe('MailOutboxProcessor', () => {
  it.each([
    [offline, Error],
    [refused, UnrecoverableError],
  ])('tries again only without internet', async (error, type) => {
    const transporter = { sendMail: jest.fn().mockRejectedValue(error) };
    const processor = new MailOutboxProcessor(transporter as any);
    const thrown = await processor
      .process({ data: {} } as any)
      .catch((error) => error);
    expect(thrown.constructor).toBe(type);
  });
});
