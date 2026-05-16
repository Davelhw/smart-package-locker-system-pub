import { Injectable } from '@nestjs/common';
import {
  LockerStatus as PrismaLockerStatus,
  SizeCode as PrismaSizeCode,
} from '@prisma/client';

import { LockerRepository } from '../../../application/repositories/locker-repository';
import { Locker } from '../../../domain/lockers/locker';
import { LockerStatus } from '../../../domain/shared/locker-status';
import { SizeCode } from '../../../domain/shared/size-code';
import { LockerId, StationId } from '../../../domain/shared/type-aliases';
import { PrismaService } from '../../persistence/prisma/prisma.service';

type LockerClient = PrismaService | NonNullable<PrismaService['currentTransactionClient']>;

@Injectable()
export class PrismaLockerRepository implements LockerRepository {
  constructor(private readonly prismaService: PrismaService) {}

  private get client(): LockerClient {
    return this.prismaService.currentTransactionClient ?? this.prismaService;
  }

  async findById(
    stationId: StationId,
    lockerId: LockerId,
  ): Promise<Locker | null> {
    const locker = await this.client.locker.findFirst({
      where: {
        id: lockerId,
        stationId,
      },
    });

    return locker ? this.toDomain(locker) : null;
  }

  async findByLockerCode(lockerCode: string): Promise<Locker | null> {
    const locker = await this.client.locker.findUnique({
      where: { lockerCode },
    });

    return locker ? this.toDomain(locker) : null;
  }

  async listByStation(stationId: StationId): Promise<Locker[]> {
    const lockers = await this.client.locker.findMany({
      where: { stationId },
      orderBy: [{ sizeCode: 'asc' }, { lockerCode: 'asc' }],
    });

    return lockers.map((locker) => this.toDomain(locker));
  }

  async nextId(sizeCode: SizeCode): Promise<LockerId> {
    const sizeSegment = sizeCode[0]?.toLowerCase() ?? 'x';
    const prefix = `locker-${sizeSegment}`;
    const lockerIds = await this.client.locker.findMany({
      select: { id: true },
    });

    const nextSequence =
      lockerIds.reduce((maxSequence, locker) => {
        const match = new RegExp(`^${prefix}(\\d+)$`).exec(locker.id);

        if (!match) {
          return maxSequence;
        }

        const sequence = Number.parseInt(match[1], 10);

        return Number.isNaN(sequence) ? maxSequence : Math.max(maxSequence, sequence);
      }, 0) + 1;

    return `${prefix}${nextSequence}`;
  }

  async save(locker: Locker): Promise<void> {
    const existingLocker = await this.client.locker.findUnique({
      where: { id: locker.id },
      select: { id: true },
    });

    if (existingLocker) {
      await this.client.locker.update({
        where: { id: locker.id },
        data: {
          stationId: locker.stationId,
          lockerCode: locker.lockerCode,
          sizeCode: locker.sizeCode as unknown as PrismaSizeCode,
          status: locker.status as unknown as PrismaLockerStatus,
          isDecommissioned: locker.isDecommissioned,
        },
      });

      return;
    }

    await this.client.locker.create({
      data: {
        id: locker.id,
        stationId: locker.stationId,
        lockerCode: locker.lockerCode,
        sizeCode: locker.sizeCode as unknown as PrismaSizeCode,
        status: locker.status as unknown as PrismaLockerStatus,
        isDecommissioned: locker.isDecommissioned,
      },
    });
  }

  private toDomain(locker: {
    id: string;
    stationId: string;
    lockerCode: string;
    sizeCode: string;
    status: string;
    isDecommissioned: boolean;
  }): Locker {
    return {
      id: locker.id,
      stationId: locker.stationId,
      lockerCode: locker.lockerCode,
      sizeCode: locker.sizeCode as SizeCode,
      status: locker.status as LockerStatus,
      isDecommissioned: locker.isDecommissioned,
    };
  }
}
