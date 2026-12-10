/** Payment options follow the company codes, as the server: CA cash, PR prepaid, PP postpaid (CR = the old code for postpaid). */
import {
  PAYMENT_OPTIONS,
  clientCodeValid,
  docRequired,
  isPostpaid,
  isPrepaid,
  newClientCode,
  payCode,
} from '../src/screens/pipeline/pipelineHelpers';
import {PAY_LABEL, paymentText} from '../src/screens/pipeline/record/helpers';

const CHEQUE: [string, string, boolean] = ['chq', 'Cancelled cheque', false];

test('the options are the company codes', () => {
  expect(PAYMENT_OPTIONS).toEqual({CA: 'Cash', PR: 'Prepaid', PP: 'Postpaid'});
  expect([PAY_LABEL.PP, PAY_LABEL.PR, PAY_LABEL.CA, PAY_LABEL.CR]).toEqual(['Postpaid', 'Prepaid', 'Cash', 'Postpaid']);
});

test('PP is postpaid, PR prepaid, and the old CR still reads as postpaid', () => {
  expect([isPostpaid('PP'), isPostpaid('CR'), isPostpaid('PR'), isPostpaid('CA'), isPostpaid(null)]).toEqual([true, true, false, false, false]);
  expect([isPrepaid('PR'), isPrepaid('PP')]).toEqual([true, false]);
  expect([payCode('CR'), payCode('pp'), payCode('PR'), payCode(undefined)]).toEqual(['PP', 'PP', 'PR', '']);
});

test('postpaid needs the cancelled cheque and shows its credit limit; prepaid does not', () => {
  expect(docRequired({pay: 'PP'}, CHEQUE)).toBe(true);
  expect(docRequired({pay: 'CR'}, CHEQUE)).toBe(true);
  expect(docRequired({pay: 'PR'}, CHEQUE)).toBe(false);
  expect(paymentText({pay: 'PP', cl: 30000})).toBe('Postpaid · limit ₹30,000');
  expect(paymentText({pay: 'PR', cl: 30000})).toBe('Prepaid');
});

test('the client code ends with the payment code', () => {
  expect(clientCodeValid({code: 'TS123HSPR', pay: 'PR'})).toBe(true);
  expect(clientCodeValid({code: 'TS123HSPP', pay: 'PP'})).toBe(true);
  // A lead still on the old code: its client code may end with either.
  expect(clientCodeValid({code: 'TS123HSPP', pay: 'CR'})).toBe(true);
  expect(clientCodeValid({code: 'TS123HSCR', pay: 'CR'})).toBe(true);
  expect(clientCodeValid({code: 'TS123HSPR', pay: 'PP'})).toBe(false);
  expect(clientCodeValid({code: 'TS123HSPP', pay: ''})).toBe(false);
  expect(newClientCode({s: 'Telangana', t: 'Hospital', pay: 'CR'}).slice(-2)).toBe('PP');
});
