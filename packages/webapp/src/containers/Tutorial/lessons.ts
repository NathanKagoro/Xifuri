import intl from 'react-intl-universal';
import {
  AbilitySubject,
  CustomerAction,
  ExpenseAction,
  ItemAction,
  PaymentReceiveAction,
  PayrollAction,
  PreferencesAbility,
  ReportsAction,
  SaleInvoiceAction,
} from '@/constants/abilityOption';
import { tx } from '@/lang/locale';

export interface TutorialStep {
  /** Its text is `tutorial.<lesson>.<id>`. */
  id: string;
  /** The page it is on. Without one it stays on the page before it. */
  path?: string;
  /** What the ring is around. */
  target?: () => Element | null | undefined;
  /** The step is done when this becomes true. */
  until?: () => boolean;
  /** The names of buttons and fields in the text. */
  labels?: () => Record<string, string>;
}

export interface TutorialLesson {
  id: string;
  permission: { subject: string; ability: string };
  steps: TutorialStep[];
  /** Steps that only an office computer has. */
  officeSteps?: TutorialStep[];
}

const DIALOG = '.bp6-dialog';

const find = (selector: string) => () => document.querySelector(selector);

const isVisible = (element: Element) => element.getClientRects().length > 0;

const findButtons = (label: string) =>
  // Not `textContent`, which also has the hidden names of icons.
  [...document.querySelectorAll<HTMLElement>('button, a.bp6-button')]
    .filter((button) => button.innerText.trim() === label)
    .filter(isVisible);

/** The last one, since dialogs and drawers come after the page. */
const findButton = (label: () => string) => () => findButtons(label()).pop();

/** The box from the discount down to the amount that is due. */
const findTotals = () => {
  let box = document.querySelector('input[name="discount"]')?.parentElement;
  while (box && box.clientHeight < 150) box = box.parentElement;
  return box;
};

const isAt = (path: RegExp) => () => path.test(window.location.pathname);
const isOpen = (selector: string) => () => !!document.querySelector(selector);
const isGone = (selector: string) => () => !document.querySelector(selector);

const text = (key: string) => () => intl.get(key);

const save = text('save');
const newTaxRate = () => tx('New Tax Rate');
const markAsPaid = text('payment_proof.mark_as_paid');

export const LESSONS: TutorialLesson[] = [
  {
    id: 'company',
    permission: {
      subject: AbilitySubject.Preferences,
      ability: PreferencesAbility.Mutate,
    },
    steps: [
      {
        id: 'details',
        path: '/preferences/general',
        target: find('input[name="taxNumber"]'),
        labels: () => ({ save: save() }),
      },
      {
        id: 'logo',
        path: '/preferences/branding',
        target: findButton(() => tx('Upload File')),
        labels: () => ({ save: tx('Submit') }),
      },
      {
        id: 'vat',
        path: '/tax-rates',
        target: findButton(newTaxRate),
        until: isOpen(DIALOG),
        labels: () => ({ button: newTaxRate() }),
      },
      { id: 'vat_form', target: find(DIALOG), until: isGone(DIALOG) },
    ],
  },
  {
    id: 'customer',
    permission: {
      subject: AbilitySubject.Customer,
      ability: CustomerAction.Create,
    },
    steps: [
      {
        id: 'name',
        path: '/customers/new',
        target: find('[data-testid="customer-company-name-input"]'),
        labels: () => ({ field: intl.get('display_name') }),
      },
      { id: 'contact', target: find('input[name="email"]') },
      {
        id: 'save',
        target: findButton(save),
        until: isAt(/^\/customers$/),
        labels: () => ({ save: save() }),
      },
    ],
  },
  {
    id: 'item',
    permission: { subject: AbilitySubject.Item, ability: ItemAction.Create },
    steps: [
      {
        id: 'name',
        path: '/items/new',
        target: find('input[name="name"]'),
      },
      { id: 'price', target: find('input[name="sellPrice"]') },
      {
        id: 'purchase',
        target: () =>
          document
            .querySelector('input[name="purchasable"]')
            ?.closest('.bp6-control'),
      },
      {
        id: 'save',
        target: findButton(save),
        until: isAt(/^\/items$/),
        labels: () => ({ save: save() }),
      },
    ],
  },
  {
    id: 'invoice',
    permission: {
      subject: AbilitySubject.Invoice,
      ability: SaleInvoiceAction.Create,
    },
    steps: [
      {
        id: 'customer',
        path: '/invoices/new',
        target: find('[data-testid="invoice-customer-select"]'),
      },
      {
        id: 'tax',
        target: () =>
          [...document.querySelectorAll('.bp6-form-group')].find((group) =>
            group
              .querySelector('label')
              ?.textContent?.startsWith(tx('Amounts are')),
          ),
        labels: () => ({
          exclusive: tx('Exclusive of Tax'),
          inclusive: tx('Inclusive of Tax'),
        }),
      },
      {
        id: 'items',
        target: () =>
          document.querySelector(
            `input[placeholder="${intl.get('enter_an_item')}"]`,
          ),
      },
      { id: 'total', target: findTotals },
      {
        id: 'save',
        target: findButton(text('save_and_deliver')),
        until: isAt(/^\/invoices$/),
        labels: () => ({
          save: intl.get('save_and_deliver'),
          draft: intl.get('save_as_draft'),
        }),
      },
    ],
  },
  {
    id: 'payment',
    permission: {
      subject: AbilitySubject.PaymentReceive,
      ability: PaymentReceiveAction.Create,
    },
    steps: [
      {
        id: 'open',
        path: '/invoices',
        target: find('[data-testid="invoice-row"]'),
        until: () => !!findButton(() => 'WhatsApp')(),
      },
      { id: 'send', target: findButton(() => 'WhatsApp') },
      {
        id: 'mark',
        target: findButton(text('add_payment')),
        until: isOpen(DIALOG),
        labels: () => ({ button: intl.get('add_payment') }),
      },
      {
        id: 'form',
        target: find(DIALOG),
        until: isGone(DIALOG),
        labels: () => ({
          deposit: intl.get('deposit_to'),
          reference: intl.get('payment_proof.reference'),
          proof: intl.get('payment_proof.proof'),
        }),
      },
    ],
  },
  {
    id: 'expense',
    permission: {
      subject: AbilitySubject.Expense,
      ability: ExpenseAction.Create,
    },
    steps: [
      {
        id: 'account',
        path: '/expenses/new',
        target: find('[data-testid="expense-payment-account-select"]'),
      },
      {
        id: 'amount',
        target: () =>
          document.querySelector(`input[placeholder="${intl.get('search')}"]`),
      },
      {
        id: 'save',
        target: findButton(text('save_publish')),
        until: isAt(/^\/expenses$/),
        labels: () => ({ save: intl.get('save_publish') }),
      },
    ],
  },
  {
    id: 'payroll',
    permission: {
      subject: AbilitySubject.Payroll,
      ability: PayrollAction.Edit,
    },
    steps: [
      {
        id: 'employee',
        path: '/payroll/employees',
        target: findButton(text('payroll.new_employee')),
        until: isOpen(DIALOG),
        labels: () => ({ button: intl.get('payroll.new_employee') }),
      },
      { id: 'employee_form', target: find(DIALOG), until: isGone(DIALOG) },
      {
        id: 'start',
        path: '/payroll',
        target: findButton(text('payroll.start')),
        until: isAt(/^\/payroll\/\d+$/),
        labels: () => ({ button: intl.get('payroll.start') }),
      },
      { id: 'check', target: find('main table, .dashboard-content table') },
      {
        id: 'approve',
        target: findButton(text('payroll.approve')),
        until: () => !!findButton(markAsPaid)(),
        labels: () => ({
          button: intl.get('payroll.approve'),
          delete: intl.get('payroll.delete'),
        }),
      },
      {
        id: 'pay',
        target: () => findButtons(markAsPaid())[0],
        labels: () => ({ button: markAsPaid() }),
      },
    ],
  },
  {
    id: 'reports',
    permission: {
      subject: AbilitySubject.Report,
      ability: ReportsAction.READ_PROFIT_LOSS,
    },
    steps: [
      {
        id: 'all',
        path: '/financial-reports',
        labels: () => ({
          profit: intl.get('profit_loss_report'),
          owed: intl.get('receivable_aging_summary'),
        }),
      },
      {
        id: 'vat',
        path: '/financial-reports/sales-tax-liability-summary',
        target: findButton(text('customize_report')),
        labels: () => ({ button: intl.get('customize_report') }),
      },
    ],
  },
  {
    id: 'team',
    permission: {
      subject: AbilitySubject.Preferences,
      ability: PreferencesAbility.Mutate,
    },
    steps: [
      {
        id: 'invite',
        path: '/preferences/users',
        target: findButton(text('invite_user')),
        labels: () => ({ button: intl.get('invite_user') }),
      },
    ],
    officeSteps: [
      { id: 'address', path: '/preferences/office' },
      { id: 'backup' },
    ],
  },
];
