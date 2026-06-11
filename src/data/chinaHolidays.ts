export type HolidayKind = 'holiday' | 'workday' | 'festival';

export type ChinaHoliday = {
  date: string;
  name: string;
  label: string;
  kind: HolidayKind;
};

const holidays2026: ChinaHoliday[] = [
  { date: '2026-01-01', name: '元旦', label: '放假', kind: 'holiday' },
  { date: '2026-02-15', name: '春节', label: '放假', kind: 'holiday' },
  { date: '2026-02-16', name: '春节', label: '放假', kind: 'holiday' },
  { date: '2026-02-17', name: '春节', label: '放假', kind: 'holiday' },
  { date: '2026-02-18', name: '春节', label: '放假', kind: 'holiday' },
  { date: '2026-02-19', name: '春节', label: '放假', kind: 'holiday' },
  { date: '2026-02-20', name: '春节', label: '放假', kind: 'holiday' },
  { date: '2026-02-21', name: '春节', label: '放假', kind: 'holiday' },
  { date: '2026-02-22', name: '春节', label: '放假', kind: 'holiday' },
  { date: '2026-02-14', name: '春节调休', label: '调休', kind: 'workday' },
  { date: '2026-02-28', name: '春节调休', label: '调休', kind: 'workday' },
  { date: '2026-04-04', name: '清明节', label: '放假', kind: 'holiday' },
  { date: '2026-04-05', name: '清明节', label: '放假', kind: 'holiday' },
  { date: '2026-04-06', name: '清明节', label: '放假', kind: 'holiday' },
  { date: '2026-05-01', name: '劳动节', label: '放假', kind: 'holiday' },
  { date: '2026-05-02', name: '劳动节', label: '放假', kind: 'holiday' },
  { date: '2026-05-03', name: '劳动节', label: '放假', kind: 'holiday' },
  { date: '2026-05-04', name: '劳动节', label: '放假', kind: 'holiday' },
  { date: '2026-05-05', name: '劳动节', label: '放假', kind: 'holiday' },
  { date: '2026-05-09', name: '劳动节调休', label: '调休', kind: 'workday' },
  { date: '2026-06-19', name: '端午节', label: '放假', kind: 'holiday' },
  { date: '2026-06-20', name: '端午节', label: '放假', kind: 'holiday' },
  { date: '2026-06-21', name: '端午节', label: '放假', kind: 'holiday' },
  { date: '2026-09-25', name: '中秋节', label: '放假', kind: 'holiday' },
  { date: '2026-09-26', name: '中秋节', label: '放假', kind: 'holiday' },
  { date: '2026-09-27', name: '中秋节', label: '放假', kind: 'holiday' },
  { date: '2026-10-01', name: '国庆节', label: '放假', kind: 'holiday' },
  { date: '2026-10-02', name: '国庆节', label: '放假', kind: 'holiday' },
  { date: '2026-10-03', name: '国庆节', label: '放假', kind: 'holiday' },
  { date: '2026-10-04', name: '国庆节', label: '放假', kind: 'holiday' },
  { date: '2026-10-05', name: '国庆节', label: '放假', kind: 'holiday' },
  { date: '2026-10-06', name: '国庆节', label: '放假', kind: 'holiday' },
  { date: '2026-10-07', name: '国庆节', label: '放假', kind: 'holiday' },
  { date: '2026-10-10', name: '国庆节调休', label: '调休', kind: 'workday' },
];

const holidayMap = new Map(holidays2026.map((holiday) => [holiday.date, holiday]));

export function getChinaHoliday(date: string) {
  return holidayMap.get(date);
}

export function getChinaHolidaysForYear(year: number) {
  if (year === 2026) {
    return holidays2026;
  }
  return [];
}
