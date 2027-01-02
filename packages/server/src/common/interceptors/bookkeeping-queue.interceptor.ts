import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { from, lastValueFrom, Observable } from 'rxjs';

const WRITES = ['POST', 'PUT', 'PATCH', 'DELETE'];

/** Creating, changing or deleting one of these. Not its mails or prints. */
const BOOKKEEPING =
  /^(\/api)?\/(sale-invoices|sale-receipts|sale-estimates|credit-notes|vendor-credits|payments-received|bills|bill-payments|expenses|manual-journals|banking\/transactions|inventory-adjustments|warehouse-transfers)(\/\d+)?\/?$/;
const PAYROLL = /^(\/api)?\/payroll\/runs\//;

/**
 * Saves of one company take turns. Each one reads the next document number and
 * raises account balances, so two at once would get the same number or block
 * each other in the database.
 */
@Injectable()
export class BookkeepingQueueInterceptor implements NestInterceptor {
  private readonly lastSaves = new Map<string, Promise<unknown>>();

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const request = context.switchToHttp().getRequest<Request>();
    const organizationId = request.get('organization-id');

    if (
      !organizationId ||
      !WRITES.includes(request.method) ||
      !(BOOKKEEPING.test(request.path) || PAYROLL.test(request.path))
    ) {
      return next.handle();
    }
    return from(
      this.waitForTurn(organizationId, () =>
        lastValueFrom(next.handle(), { defaultValue: undefined }),
      ),
    );
  }

  private async waitForTurn<T>(
    organizationId: string,
    save: () => Promise<T>,
  ): Promise<T> {
    const previous = this.lastSaves.get(organizationId);
    const current = (async () => {
      // Whether the one before worked is not the concern of this one.
      await previous?.catch(() => undefined);
      return save();
    })();
    this.lastSaves.set(organizationId, current);

    try {
      return await current;
    } finally {
      if (this.lastSaves.get(organizationId) === current) {
        this.lastSaves.delete(organizationId);
      }
    }
  }
}
