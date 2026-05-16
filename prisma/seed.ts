import { LockerStatus, PrismaClient, SizeCode } from '@prisma/client';

const prisma = new PrismaClient();

const stationId = 'station-a';

const baselineLockers = [
  {
    id: 'locker-s1',
    stationId,
    lockerCode: 'A-01',
    sizeCode: SizeCode.SMALL,
    status: LockerStatus.AVAILABLE,
    isDecommissioned: false,
  },
  {
    id: 'locker-s2',
    stationId,
    lockerCode: 'A-02',
    sizeCode: SizeCode.SMALL,
    status: LockerStatus.AVAILABLE,
    isDecommissioned: false,
  },
  {
    id: 'locker-m1',
    stationId,
    lockerCode: 'B-01',
    sizeCode: SizeCode.MEDIUM,
    status: LockerStatus.AVAILABLE,
    isDecommissioned: false,
  },
  {
    id: 'locker-l1',
    stationId,
    lockerCode: 'C-01',
    sizeCode: SizeCode.LARGE,
    status: LockerStatus.AVAILABLE,
    isDecommissioned: false,
  },
] as const;

async function main(): Promise<void> {
  await prisma.station.upsert({
    where: { id: stationId },
    update: {
      name: 'Station A',
    },
    create: {
      id: stationId,
      name: 'Station A',
    },
  });

  for (const locker of baselineLockers) {
    await prisma.locker.upsert({
      where: { id: locker.id },
      update: {
        stationId: locker.stationId,
        lockerCode: locker.lockerCode,
        sizeCode: locker.sizeCode,
        status: locker.status,
        isDecommissioned: locker.isDecommissioned,
      },
      create: locker,
    });
  }
}

void main()
  .catch(async (error: unknown) => {
    console.error('Prisma seed failed.', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
