import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../src/auth/password.js';
import { newTicketCode } from '../src/tickets/ticket-code.js';
import { PrismaClient, type UserRole } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// باسورد معروف للتجربة على جهازك بس
const DEMO_PASSWORD = 'demo1234';

/** لو الموظف موجود من الخطوة 1 من غير باسورد، بيضيفهوله. لو عنده باسورد، مش بيلمسه. */
async function ensureUser(name: string, email: string, role: UserRole) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing?.passwordHash) return existing;
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  return prisma.user.upsert({
    where: { email },
    update: { passwordHash, role },
    create: { name, email, role, passwordHash },
  });
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('البيانات دي للتجربة بس، ممنوع تتضاف على production.');
  }

  const sara = await ensureUser('Sara Adel', 'sara@example.com', 'AGENT');
  const omar = await ensureUser('Omar Hany', 'omar@example.com', 'AGENT');
  await ensureUser('Nour Admin', 'admin@example.com', 'ADMIN');
  console.log('الموظفين جاهزين: sara و omar و admin (الإيميل @example.com).');

  if ((await prisma.ticket.count()) > 0) {
    console.log('التذاكر موجودة بالفعل، مفيش حاجة اتغيرت فيها.');
    return;
  }

  // كله في transaction واحدة: يا كله يتضاف يا ولا حاجة
  await prisma.$transaction(async (tx) => {
    const mona = await tx.customer.create({
      data: {
        name: 'Mona Khaled',
        email: 'mona@example.com',
        company: 'Nile Store',
      },
    });
    const ali = await tx.customer.create({
      data: { name: 'Ali Samir', email: 'ali@example.com' },
    });

    await tx.ticket.create({
      data: {
        publicCode: newTicketCode(),
        subject: 'مش عارفة أسجل دخول',
        description: 'بيظهرلي إن كلمة السر غلط مع إني لسه مغيراها.',
        status: 'OPEN',
        priority: 'HIGH',
        customerId: mona.id,
        assignedUserId: sara.id,
      },
    });
    await tx.ticket.create({
      data: {
        publicCode: newTicketCode(),
        subject: 'الفاتورة فيها مبلغ مكرر',
        description: 'فاتورة نوفمبر اتحسبت مرتين.',
        status: 'IN_PROGRESS',
        priority: 'HIGH',
        customerId: mona.id,
        assignedUserId: omar.id,
      },
    });
    await tx.ticket.create({
      data: {
        publicCode: newTicketCode(),
        subject: 'طلب تغيير الإيميل',
        description: 'عايز أغير الإيميل المسجل على حسابي.',
        status: 'RESOLVED',
        priority: 'LOW',
        customerId: ali.id,
        assignedUserId: sara.id,
      },
    });
    await tx.ticket.create({
      data: {
        publicCode: newTicketCode(),
        subject: 'التطبيق بطيء',
        description: 'صفحة الطلبات بتاخد أكتر من 20 ثانية عشان تفتح.',
        status: 'OPEN',
        priority: 'MEDIUM',
        customerId: ali.id,
      },
    });
  });

  console.log('اتضاف 2 عملاء و 4 تذاكر.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
