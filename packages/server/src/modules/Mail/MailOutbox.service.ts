import { readFile } from 'fs/promises';
import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Injectable } from '@nestjs/common';
import { Job, Queue, UnrecoverableError } from 'bullmq';
import { SendMailOptions, Transporter } from 'nodemailer';
import { MAIL_OUTBOX_QUEUE, MAIL_TRANSPORTER_PROVIDER } from './Mail.constants';

const MINUTE = 60 * 1000;
const TRIES = (3 * 24 * 60) / 5;

/** Whether an email failed before anything was sent, as without internet. */
export const isOffline = (error: { command?: string; code?: string }) =>
  error.command === 'CONN' || error.code === 'EDNS';

/**
 * Holds the emails of an office computer while there is no internet. They are
 * tried again every five minutes, for three days.
 */
@Injectable()
export class MailOutbox {
  constructor(
    @InjectQueue(MAIL_OUTBOX_QUEUE)
    private readonly queue: Queue<SendMailOptions>,
  ) {}

  public async add(mail: SendMailOptions): Promise<void> {
    // The files can be gone by the time that the email leaves.
    const attachments = await Promise.all(
      (mail.attachments ?? []).map(async ({ path, content, ...rest }) => ({
        ...rest,
        encoding: 'base64',
        content: Buffer.from(
          path ? await readFile(String(path)) : (content as Buffer),
        ).toString('base64'),
      })),
    );
    await this.queue.add(
      'send',
      { ...mail, attachments },
      {
        delay: 5 * MINUTE,
        attempts: TRIES,
        backoff: { type: 'fixed', delay: 5 * MINUTE },
        removeOnComplete: true,
        removeOnFail: 100,
      },
    );
  }

  public count(): Promise<number> {
    return this.queue.getJobCountByTypes('waiting', 'delayed', 'active');
  }
}

@Processor(MAIL_OUTBOX_QUEUE)
export class MailOutboxProcessor extends WorkerHost {
  constructor(
    @Inject(MAIL_TRANSPORTER_PROVIDER)
    private readonly transporter: Transporter,
  ) {
    super();
  }

  async process({ data }: Job<SendMailOptions>): Promise<void> {
    try {
      await this.transporter.sendMail(data);
    } catch (error) {
      // Trying again could send it twice, or fails the same way.
      throw isOffline(error) ? error : new UnrecoverableError(error.message);
    }
  }
}
