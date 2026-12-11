/** 金额统一按「分」存，展示时换算成两位小数的元；负数写成 -¥12.34 */
export function formatMoney(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  return `${sign}¥${(Math.abs(cents) / 100).toFixed(2)}`;
}

/** 把用户输入的「元」转成整数分，非法输入返回 null */
export function parseYuanToCents(input: string): number | null {
  const text = input.replace(/[^\d.]/g, "");
  if (!text) return null;
  const parts = text.split(".");
  if (parts.length > 2) return null;
  const [yuan, fraction = ""] = parts;
  if (fraction.length > 2) return null;
  const cents = Number(yuan || "0") * 100 + Number(fraction.padEnd(2, "0") || "0");
  if (!Number.isFinite(cents) || cents <= 0) return null;
  return Math.round(cents);
}
