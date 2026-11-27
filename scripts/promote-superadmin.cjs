const { PrismaClient } = require('@prisma/client');
const id = Number(process.env.OPERATOR_ID);
if (!Number.isSafeInteger(id) || id <= 0) throw new Error('Set OPERATOR_ID explicitly');
const db = new PrismaClient();
db.operators.update({ where: { id }, data: { role: 'SUPER_ADMIN', enabled: true }, select: { id: true, role: true } })
 .then(console.log).catch(() => { console.error('Promotion failed'); process.exitCode = 1; }).finally(() => db.$disconnect());
