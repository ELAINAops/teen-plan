import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const samplePlans = [
  {
    title: "期末冲刺 30 天",
    description: "把五科复习拆成每天可完成的小任务，先难后易。",
    category: "study",
    targetDate: new Date("2026-12-20"),
    tasks: [
      { title: "整理数学错题本（第一章～第三章）", done: true },
      { title: "背完英语 Unit 5 单词", done: true },
      { title: "物理力学专题练习 2 套", done: false },
      { title: "语文古诗文默写 10 篇", done: false },
      { title: "完成一套理综模拟卷", done: false },
    ],
  },
  {
    title: "每周三次篮球训练",
    description: "提升体能和投篮稳定性，坚持到校队选拔。",
    category: "sport",
    targetDate: new Date("2026-12-31"),
    tasks: [
      { title: "周二：运球 + 变向 30 分钟", done: true },
      { title: "周四：定点投篮 100 次", done: false },
      { title: "周六：半场对抗 1 小时", done: false },
    ],
  },
  {
    title: "拍一支校园 vlog",
    description: "自己写脚本、拍摄、剪辑，月末发到社团账号。",
    category: "hobby",
    targetDate: new Date("2026-12-15"),
    tasks: [
      { title: "确定主题和分镜脚本", done: true },
      { title: "借相机、约同学拍摄", done: false },
      { title: "剪辑 3 分钟成片", done: false },
    ],
  },
];

async function main() {
  const count = await prisma.plan.count();
  if (count > 0) {
    console.log(`数据库已有 ${count} 个计划，跳过 seed。`);
    return;
  }

  for (const { tasks, ...plan } of samplePlans) {
    await prisma.plan.create({
      data: {
        ...plan,
        tasks: {
          create: tasks.map((task, index) => ({
            ...task,
            position: index,
          })),
        },
      },
    });
  }

  console.log(`已写入 ${samplePlans.length} 个示例计划。`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
