import { Injectable } from '@nestjs/common';
import {
  ParcelStatus as PrismaParcelStatus,
  SizeCode as PrismaSizeCode,
} from '@prisma/client';

import { ParcelRepository } from '../../../application/repositories/parcel-repository';
import { Parcel } from '../../../domain/parcels/parcel';
import { ParcelStatus } from '../../../domain/shared/parcel-status';
import { SizeCode } from '../../../domain/shared/size-code';
import {
  LockerId,
  ParcelId,
  PickupCode,
  StationId,
} from '../../../domain/shared/type-aliases';
import { PrismaService } from '../../persistence/prisma/prisma.service';

type ParcelClient = PrismaService | NonNullable<PrismaService['currentTransactionClient']>;

@Injectable()
export class PrismaParcelRepository implements ParcelRepository {
  constructor(private readonly prismaService: PrismaService) {}

  private get client(): ParcelClient {
    return this.prismaService.currentTransactionClient ?? this.prismaService;
  }

  async findById(parcelId: ParcelId): Promise<Parcel | null> {
    const parcel = await this.client.parcel.findUnique({
      where: { id: parcelId },
    });

    return parcel ? this.toDomain(parcel) : null;
  }

  async findLatestByLockerId(
    stationId: StationId,
    lockerId: LockerId,
  ): Promise<Parcel | null> {
    const parcel = await this.client.parcel.findFirst({
      where: {
        stationId,
        lockerId,
      },
      orderBy: [{ storedAtEpochSec: 'desc' }, { id: 'desc' }],
    });

    return parcel ? this.toDomain(parcel) : null;
  }

  async findActiveStoredParcelByLockerAndPickupCode(
    stationId: StationId,
    lockerId: LockerId,
    pickupCode: PickupCode,
  ): Promise<Parcel | null> {
    const parcel = await this.client.parcel.findFirst({
      where: {
        stationId,
        lockerId,
        pickupCode,
        status: PrismaParcelStatus.STORED,
      },
      orderBy: [{ storedAtEpochSec: 'desc' }, { id: 'desc' }],
    });

    return parcel ? this.toDomain(parcel) : null;
  }

  async findByLockerAndPickupCode(
    stationId: StationId,
    lockerId: LockerId,
    pickupCode: PickupCode,
  ): Promise<Parcel | null> {
    const parcel = await this.client.parcel.findFirst({
      where: {
        stationId,
        lockerId,
        pickupCode,
      },
      orderBy: [{ storedAtEpochSec: 'desc' }, { id: 'desc' }],
    });

    return parcel ? this.toDomain(parcel) : null;
  }

  async findActiveStoredParcelByPickupCode(
    stationId: StationId,
    pickupCode: PickupCode,
  ): Promise<Parcel | null> {
    const parcel = await this.client.parcel.findFirst({
      where: {
        stationId,
        pickupCode,
        status: PrismaParcelStatus.STORED,
      },
      orderBy: [{ storedAtEpochSec: 'desc' }, { id: 'desc' }],
    });

    return parcel ? this.toDomain(parcel) : null;
  }

  async listByStation(stationId: StationId): Promise<Parcel[]> {
    const parcels = await this.client.parcel.findMany({
      where: { stationId },
      orderBy: [{ storedAtEpochSec: 'desc' }, { id: 'desc' }],
    });

    return parcels.map((parcel) => this.toDomain(parcel));
  }

  async nextId(): Promise<ParcelId> {
    const parcelIds = await this.client.parcel.findMany({
      select: { id: true },
    });

    const nextSequence =
      parcelIds.reduce((maxSequence, parcel) => {
        const match = /^parcel-(\d+)$/.exec(parcel.id);

        if (!match) {
          return maxSequence;
        }

        const sequence = Number.parseInt(match[1], 10);

        return Number.isNaN(sequence) ? maxSequence : Math.max(maxSequence, sequence);
      }, 0) + 1;

    return `parcel-${nextSequence}`;
  }

  async save(parcel: Parcel): Promise<void> {
    const existingParcel = await this.client.parcel.findUnique({
      where: { id: parcel.id },
      select: { id: true },
    });

    if (existingParcel) {
      await this.client.parcel.update({
        where: { id: parcel.id },
        data: {
          stationId: parcel.stationId,
          lockerId: parcel.lockerId,
          parcelSize: parcel.parcelSize as unknown as PrismaSizeCode,
          pickupCode: parcel.pickupCode,
          status: parcel.status as unknown as PrismaParcelStatus,
          storedAtEpochSec: parcel.storedAtEpochSec,
          retrievedAtEpochSec: parcel.retrievedAtEpochSec ?? null,
        },
      });

      return;
    }

    await this.client.parcel.create({
      data: {
        id: parcel.id,
        stationId: parcel.stationId,
        lockerId: parcel.lockerId,
        parcelSize: parcel.parcelSize as unknown as PrismaSizeCode,
        pickupCode: parcel.pickupCode,
        status: parcel.status as unknown as PrismaParcelStatus,
        storedAtEpochSec: parcel.storedAtEpochSec,
        retrievedAtEpochSec: parcel.retrievedAtEpochSec ?? null,
      },
    });
  }

  private toDomain(parcel: {
    id: string;
    stationId: string;
    lockerId: string;
    parcelSize: string;
    pickupCode: string;
    status: string;
    storedAtEpochSec: bigint | number | string;
    retrievedAtEpochSec: bigint | number | string | null;
  }): Parcel {
    return {
      id: parcel.id,
      stationId: parcel.stationId,
      lockerId: parcel.lockerId,
      parcelSize: parcel.parcelSize as SizeCode,
      pickupCode: parcel.pickupCode,
      status: parcel.status as ParcelStatus,
      storedAtEpochSec: this.toEpochSec(parcel.storedAtEpochSec),
      retrievedAtEpochSec:
        parcel.retrievedAtEpochSec === null
          ? undefined
          : this.toEpochSec(parcel.retrievedAtEpochSec),
    };
  }

  private toEpochSec(value: bigint | number | string): bigint {
    return typeof value === 'bigint' ? value : BigInt(value);
  }
}
