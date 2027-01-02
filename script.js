const money = (amount) => Math.round(amount).toLocaleString('en-US');
const $ = (selector) => document.querySelector(selector);

/* The invoice, and the entries it makes. */
const sheet = $('.sheet');
const price = $('#price');
const WORDS = {
  en: {
    invoice: 'Invoice', customer: 'Customer', amount: 'Price', before: 'Before VAT', vat: 'VAT 18%', total: 'Total',
    add: 'Add VAT', included: 'VAT is included', pay: 'Mark as paid', undo: 'Undo the payment', paid: 'Paid',
    books: 'In your books', debit: 'Debit', credit: 'Credit', owed: 'Accounts Receivable', sales: 'Sales',
    tax: 'Tax Payable', bank: 'Bank Account', other: 'Kiswahili',
  },
  sw: {
    invoice: 'Ankara', customer: 'Mteja', amount: 'Bei', before: 'Kabla ya VAT', vat: 'VAT 18%', total: 'Jumla',
    add: 'Ongeza VAT', included: 'VAT imo tayari', pay: 'Weka kama imelipwa', undo: 'Tengua malipo', paid: 'Imelipwa',
    books: 'Kwenye vitabu vyako', debit: 'Debiti', credit: 'Krediti', owed: 'Madeni ya Wateja', sales: 'Mauzo',
    tax: 'Kodi Inayodaiwa', bank: 'Akaunti ya Benki', other: 'English',
  },
};
let language = 'en';
let isIncluded = false;
let isPaid = false;

function row(name, debit, credit, isNew) {
  const tr = document.createElement('tr');
  if (isNew) tr.className = 'new';
  const cells = [name, debit, credit].map((value, index) => {
    const td = document.createElement('td');
    td.textContent = index ? (value ? money(value) : '') : value;
    td.className = index ? 'money' : credit ? 'in' : '';
    return td;
  });
  tr.append(...cells);
  return tr;
}

function draw(justPaid = false) {
  const word = WORDS[language];
  const typed = Number(price.value.replace(/\D/g, '').slice(0, 12)) || 0;
  const before = isIncluded ? typed / 1.18 : typed;
  const total = isIncluded ? typed : typed * 1.18;
  const net = Math.round(before);
  const vat = Math.round(total) - net;

  sheet.lang = language;
  sheet.querySelectorAll('[data-word]').forEach((element) => {
    element.textContent = word[element.dataset.word];
  });
  $('.language').lang = language === 'en' ? 'sw' : 'en';
  $('.pay').textContent = isPaid ? word.undo : word.pay;
  sheet.classList.toggle('is-paid', isPaid);
  $('#before').textContent = money(net);
  $('#vat').textContent = money(vat);
  $('#total').textContent = `TZS ${money(total)}`;
  $('#add').setAttribute('aria-pressed', String(!isIncluded));
  $('#included').setAttribute('aria-pressed', String(isIncluded));
  $('#sold').replaceChildren(row(word.owed, total, 0), row(word.sales, 0, net), row(word.tax, 0, vat));
  $('#received').replaceChildren(
    ...(isPaid ? [row(word.bank, total, 0, justPaid), row(word.owed, 0, total, justPaid)] : []),
  );
}

price.addEventListener('input', () => {
  const digits = price.value.replace(/\D/g, '').slice(0, 12);
  price.value = digits ? money(digits) : '';
  draw();
});
$('#add').addEventListener('click', () => { isIncluded = false; draw(); });
$('#included').addEventListener('click', () => { isIncluded = true; draw(); });
$('.pay').addEventListener('click', () => { isPaid = !isPaid; draw(isPaid); });
$('.language').addEventListener('click', () => { language = language === 'en' ? 'sw' : 'en'; draw(); });
draw();

/* The bank balance follows the entry that is being read. */
const balance = $('#balance');
const entries = [...document.querySelectorAll('[data-balance]')];
const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let shown = Number(entries[0].dataset.balance);
let goal = shown;
let frame = 0;

function moveTo(amount) {
  if (amount === goal) return;
  goal = amount;
  cancelAnimationFrame(frame);
  const from = shown;
  const start = performance.now();
  const step = (now) => {
    const part = isCalm ? 1 : Math.min(1, (now - start) / 650);
    shown = from + (amount - from) * (1 - (1 - part) ** 3);
    balance.textContent = money(shown);
    if (part < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}
function follow() {
  const line = innerHeight * 0.55;
  const read = entries.filter((entry) => entry.getBoundingClientRect().top < line).pop();
  moveTo(Number((read ?? entries[0]).dataset.balance));
}
addEventListener('scroll', follow, { passive: true });
addEventListener('resize', follow);
follow();

/* Without internet. */
const office = $('.office');
$('.switch').addEventListener('click', (event) => {
  const isOff = office.classList.toggle('is-off');
  event.currentTarget.textContent = isOff ? 'Turn the internet back on' : 'Turn off the internet';
  $('.state').textContent = isOff
    ? 'Everyone keeps working. Invoices, payroll, reports and printing do not need the internet. Emails wait.'
    : 'Emails leave right away. Everything else stays inside the office.';
});

/* Until a release has its file, the buttons say so instead of failing. */
const downloads = [...document.querySelectorAll('a.button')];
fetch('https://api.github.com/repos/NathanKagoro/Xifuri/releases/latest')
  .then(async (response) => {
    if (!response.ok && response.status !== 404) return;
    const { assets = [] } = response.ok ? await response.json() : {};
    if (assets.some(({ name }) => name === 'Damana-Accounting-Setup.exe')) return;
    downloads.forEach((link) => {
      link.textContent = 'The download opens soon';
      link.removeAttribute('href');
    });
  })
  .catch(() => {});
