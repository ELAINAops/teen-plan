/** 财务报表「记一笔」里的备注选项：收入按类平铺，支出按大类分组。 */

export const INCOME_NOTES = ["生活费", "助学贷款", "兼职收入", "亲友送礼"] as const;

export const EXPENSE_NOTE_GROUPS: { group: string; items: string[] }[] = [
  { group: "食物类", items: ["早午晚餐", "嘴馋加餐", "饮品", "水果", "零食"] },
  { group: "衣物类", items: ["衣物支出"] },
  { group: "住房类", items: ["宿舍水电", "住宿费"] },
  { group: "通勤类", items: ["共享类车费", "公共交通费", "火车票", "飞机票"] },
  { group: "学业类", items: ["学费", "教材购买", "纸笔砚墨", "辅助工具"] },
  { group: "数码类", items: ["机箱显示器", "鼠标键盘", "手机平板", "耳机音响麦克风", "充电宝", "充电器"] },
  { group: "娱乐训练类", items: ["体育器材", "场地费", "KTV", "台球厅", "电影", "景点门票"] },
];

/** 收支两边允许出现的全部备注，用来判断一条备注是不是预设 */
export const ALL_NOTES: string[] = [
  ...INCOME_NOTES,
  ...EXPENSE_NOTE_GROUPS.flatMap((group) => group.items),
];

export function isPresetNote(note: string): boolean {
  return ALL_NOTES.includes(note);
}

/** 某个类型下拉里应该出现哪些备注（收入平铺，支出分组） */
export function noteGroupsFor(kind: "income" | "expense") {
  if (kind === "income") return [{ group: "", items: [...INCOME_NOTES] }];
  return EXPENSE_NOTE_GROUPS;
}
