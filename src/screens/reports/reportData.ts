/** Employee shown in the "sales" role preview. */
export const EMPLOYEE_NAME = 'Gururaja P Devadiga';

export const PERIODS = [
  'Today',
  'This week',
  'This month',
  'This quarter',
  'This financial year',
  'Custom range',
];

/** [glyph, name, description] */
export type LensRow = [string, string, string];

export const LENSES: LensRow[] = [
  ['◫', 'Company View', 'Every lab, every customer'],
  ['⌖', 'Locality (PIN)', 'State → Region → Area → Territory → PIN'],
  ['☷', 'Customer Wise', 'PCC / PUP accounts'],
  ['☺', 'Sales Manager Wise', 'Owner of the account'],
  ['⚗', 'Lab Wise', 'Processing lab'],
];

export const LINKED_REPORTS: LensRow[] = [
  ['▥', 'Accounts Analysis', 'Pipeline & conversion'],
  ['✓', 'DCR Analysis', 'Field activity'],
  ['⌂', 'Outsource Dashboard', 'Revenue & partners'],
];

/** [glyph, metric, value, badge, [label, value][], footnote] */
export type VitalRow = [string, string, string, string, [string, string][], string];

export const VITALS: VitalRow[] = [
  [
    '₹',
    'Net revenue',
    '₹42.6 L',
    'NO TARGET SET',
    [
      ['Target', '–'],
      ['MoM', '▲ 2.2%'],
      ['YoY', '▼ 5.1%'],
    ],
    'Sum of ServiceGrossAmt over the filter range, for lines the billing system released.',
  ],
  [
    '%',
    'B2C revenue mix',
    '39.9%',
    'BELOW LEADERS',
    [
      ['B2B / B2G', '30%'],
      ['vs Prior', '▲ 6.4 pts'],
      ['Leaders', 'Dr Lal ~74%'],
    ],
    'Segment letters in CUSTOMERID decide the channel.',
  ],
  [
    '↻',
    'Recurring revenue',
    '₹42.1 L',
    'STICKY BASE',
    [
      ['Share', '98.9%'],
      ['NRR', '101%'],
      ['Logos', '80%'],
    ],
    'Revenue from customer codes that also billed in the previous period.',
  ],
  [
    '◔',
    'Revenue / working day',
    '₹1.9 L',
    'RUN-RATE',
    [
      ['Billing days', '23 of 23'],
      ['vs Prior', '▲ 2.2%'],
      ['YoY', '▼ 5.1%'],
    ],
    'Revenue ÷ days that actually carried billing.',
  ],
  [
    '★',
    'New-client revenue',
    '₹45.1 K',
    'WON THIS PERIOD',
    [
      ['Share', '1.1%'],
      ['Accounts', '8'],
      ['Churned', '36'],
    ],
    'Customer codes billing this period that did not bill in the previous one.',
  ],
];

/** [glyph, metric, value, badge] */
export type BasketRow = [string, string, string, string];

export const BASKET: BasketRow[] = [
  ['☺', 'ARPP · avg rev / patient', '₹643', 'DILUTING'],
  ['✎', 'ARPT · avg rev / test', '₹396', 'DILUTING'],
  ['⛁', 'Tests per registration', '1.55', 'CONTRACTING'],
  ['⟳', 'Registrations per patient', '1.05', 'RETURNING PATIENTS'],
  ['▤', 'Revenue per registration', '₹612', 'TICKET SIZE'],
];
