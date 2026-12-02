/** 一天的 12 节课。时间可以在这里统一改，表格与弹窗都读这份数据。 */
export const PERIODS = [
  { index: 1, start: "08:30", end: "09:15" },
  { index: 2, start: "09:20", end: "10:05" },
  { index: 3, start: "10:25", end: "11:15" },
  { index: 4, start: "11:20", end: "12:00" },
  { index: 5, start: "13:30", end: "14:15" },
  { index: 6, start: "14:20", end: "15:05" },
  { index: 7, start: "15:20", end: "16:05" },
  { index: 8, start: "16:10", end: "16:50" },
  { index: 9, start: "18:30", end: "19:15" },
  { index: 10, start: "19:20", end: "20:05" },
  { index: 11, start: "20:10", end: "20:55" },
  { index: 12, start: "21:00", end: "21:45" },
] as const;

export const WEEKDAYS = [
  { value: 1, label: "周一", weekend: false },
  { value: 2, label: "周二", weekend: false },
  { value: 3, label: "周三", weekend: false },
  { value: 4, label: "周四", weekend: false },
  { value: 5, label: "周五", weekend: false },
  { value: 6, label: "周六", weekend: true },
  { value: 7, label: "周日", weekend: true },
] as const;

export const PERIOD_COUNT = PERIODS.length;
