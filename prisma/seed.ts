import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // Ensure AppSettings
  await prisma.appSettings.upsert({
    where: { id: 'singleton' },
    update: {},
    create: {
      id: 'singleton'
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    console.log('Development environment detected. Seeding default admins...');
    const defaultPass = 'Kauan1901@';
    const specialPass = 'Yearup123456!';
    
    const adminsToSeed = [
      { email: 'kauanpaiva@kspgroup.com', name: 'Kauan Paiva', pass: defaultPass },
      { email: 'kauanpaivasza@gmail.com', name: 'Kauan Paiva', pass: defaultPass },
      { email: 'kauan@kspdominion.group', name: 'Kauan Admin', pass: 'Kauan1901@' },
      { email: 'joshua@kspdominion.group', name: 'Joshua Admin', pass: specialPass },
      { email: 'vanessa@kspdominion.group', name: 'Vanessa Admin', pass: specialPass },
    ];
    
    for (const admin of adminsToSeed) {
      const hashedPassword = await bcrypt.hash(admin.pass, 10);
      
      await prisma.user.upsert({
        where: { email: admin.email.toLowerCase().trim() },
        update: {
          password: hashedPassword,
          name: admin.name,
          role: 'ADMIN',
          accountStatus: 'ACTIVE',
          isActive: true,
        },
        create: {
          email: admin.email.toLowerCase().trim(),
          password: hashedPassword,
          name: admin.name,
          role: 'ADMIN',
          accountStatus: 'ACTIVE',
          isActive: true,
        },
      });
    }
  } else {
    // In production, we assume admins are created via secure commands or initial migrations without defaults.
    console.log('Production environment detected. Skipping insecure default admin seed.');
  }

  // ==== SEED PMS AND COACHES ====
  console.log('Seeding LC1/LC2 PMs and Coaches...');
  const specialPass = 'Yearup123456!';
  const hashedSpecialPass = await bcrypt.hash(specialPass, 10);

  const pmData = [
    {
      email: 'kcasiano@yearupunited.org',
      name: 'Kayla Casiano',
      role: 'PROGRAM_MANAGER',
    },
    {
      email: 'khernandez@yearupunited.org',
      name: 'Karla Hernandez',
      role: 'PROGRAM_MANAGER',
    }
  ];

  const pms: Record<string, any> = {};

  for (const pm of pmData) {
    const normalizedEmail = pm.email.toLowerCase().trim();
    const upserted = await prisma.user.upsert({
      where: { email: normalizedEmail },
      update: {
        password: hashedSpecialPass,
        name: pm.name,
        role: pm.role,
        accountStatus: 'ACTIVE',
        isActive: true,
      },
      create: {
        email: normalizedEmail,
        password: hashedSpecialPass,
        name: pm.name,
        role: pm.role,
        accountStatus: 'ACTIVE',
        isActive: true,
      }
    });
    pms[normalizedEmail] = upserted;
    console.log(`PM seeded: ${pm.name} (${normalizedEmail})`);
  }

  const lc1Pm = pms['kcasiano@yearupunited.org'];
  const lc2Pm = pms['khernandez@yearupunited.org'];

  const lc1Coaches = [
    { name: 'Adella Ryan', email: 'aryan01@yeaupunited.org' },
    { name: 'Daina Estime', email: 'destime@yearupunited.org' },
    { name: 'Pat Little', email: 'plittle@yearupunited.org' },
    { name: 'Mark Gentile', email: 'mgentile@yearupunited.org' },
    { name: 'Chris McCoy', email: 'cmccoy@yearupunited.org' },
    { name: 'Xiaosu Li', email: 'sli@yearupunited.org' },
    { name: 'Eric Johnson', email: 'ejohnson01@yearupunited.org' },
    { name: 'Rhonda Tanner', email: 'rtanner02@yearupunited.org' },
  ];

  const lc2Coaches = [
    { name: 'Christian Ver', email: 'cver@yearupunited.org' },
    { name: 'Adal Abraham', email: 'aabraham@yearupunited.org' },
    { name: 'Annie Pires', email: 'apires@yearupunited.org' },
    { name: 'Shameka Charley', email: 'scharley@yearupunited.org' },
    { name: 'Park Ridill', email: 'pridill@yearupunited.org' },
    { name: 'Mick Boyle', email: 'mboyle@yearupunited.org' },
    { name: 'Megan Perez', email: 'mperez01@yearupunited.org' },
    { name: 'Joe Gomez', email: 'jgomez01@yearupunited.org' },
    { name: 'Laura Kazanovicz', email: 'lkazanovicz@yearupunited.org' },
    { name: 'Darren Noisette', email: 'dnoisette@yearupunited.org' },
  ];

  for (const coach of lc1Coaches) {
    const normalizedEmail = coach.email.toLowerCase().trim();
    await prisma.user.upsert({
      where: { email: normalizedEmail },
      update: {
        password: hashedSpecialPass,
        name: coach.name,
        role: 'COACH',
        accountStatus: 'ACTIVE',
        isActive: true,
        managerId: lc1Pm?.id || null,
      },
      create: {
        email: normalizedEmail,
        password: hashedSpecialPass,
        name: coach.name,
        role: 'COACH',
        accountStatus: 'ACTIVE',
        isActive: true,
        managerId: lc1Pm?.id || null,
      }
    });
    console.log(`LC1 Coach seeded: ${coach.name} (${normalizedEmail})`);
  }

  for (const coach of lc2Coaches) {
    const normalizedEmail = coach.email.toLowerCase().trim();
    await prisma.user.upsert({
      where: { email: normalizedEmail },
      update: {
        password: hashedSpecialPass,
        name: coach.name,
        role: 'COACH',
        accountStatus: 'ACTIVE',
        isActive: true,
        managerId: lc2Pm?.id || null,
      },
      create: {
        email: normalizedEmail,
        password: hashedSpecialPass,
        name: coach.name,
        role: 'COACH',
        accountStatus: 'ACTIVE',
        isActive: true,
        managerId: lc2Pm?.id || null,
      }
    });
    console.log(`LC2 Coach seeded: ${coach.name} (${normalizedEmail})`);
  }

  console.log('Database seeded successfully.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
