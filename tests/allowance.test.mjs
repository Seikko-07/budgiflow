import test from 'node:test';
import assert from 'node:assert';
import dayjs from 'dayjs';
import { isAllowanceDue, nextAllowanceDate } from '../src/logic/allowance.ts';

const cases = [
  ['arrives on the day', '2026-12-27', 'Monthly', '2026-12-27', '2027-01-27'],
  ['arrives late and keeps its usual day', '2026-12-24', 'Monthly', '2026-12-27', '2027-01-24'],
  ['arrives a few days early', '2026-12-31', 'Monthly', '2026-12-27', '2027-01-31'],
  ['extra money mid-month does not skip an allowance', '2027-01-14', 'Monthly', '2026-12-27', '2027-01-14'],
  ['three months late', '2026-09-14', 'Monthly', '2026-12-27', '2027-01-14'],
  ['31st falls back in February', '2027-01-31', 'Monthly', '2027-01-31', '2027-02-28'],
  ['31st returns in March', '2027-01-31', 'Monthly', '2027-03-02', '2027-03-31'],
  ['weekly, more than a week late', '2026-12-18', 'Weekly', '2026-12-27', '2027-01-01'],
  ['daily, just before midnight', '2026-12-27', 'Daily', '2026-12-27T23:50', '2026-12-28'],
  ['no date set yet', null, 'Monthly', '2026-12-27', '2027-01-27'],
];

for (const [name, due, frequency, today, expected] of cases) {
  test(name, () => assert.equal(nextAllowanceDate(due, frequency, dayjs(today)), expected));
}

test('an allowance is due once its date has passed', () => {
  assert.equal(isAllowanceDue('2026-12-20', 'Monthly', dayjs('2026-12-27')), true);
  assert.equal(isAllowanceDue('2027-01-14', 'Monthly', dayjs('2026-12-27')), false);
});
