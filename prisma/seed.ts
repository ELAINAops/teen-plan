import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** 计划页默认就放两个计划：财务报表、任务计划。 */
const defaultPlans = [
  {
    title: "任务计划",
    description: "课表之外要做的事，按时间排好，做完就打个勾。",
    category: "study",
  },
  {
    title: "财务报表",
    description: "记录每一笔收支，月底看一份属于你自己的财务报表。",
    category: "life",
    kind: "finance",
  },
];

async function main() {
  const count = await prisma.plan.count();
  if (count > 0) {
    console.log(`数据库已有 ${count} 个计划，跳过 seed。`);
    return;
  }

  for (const plan of defaultPlans) {
    await prisma.plan.create({ data: plan });
  }

  console.log(`已写入 ${defaultPlans.length} 个默认计划：财务报表、任务计划。`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
