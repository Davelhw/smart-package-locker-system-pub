import { AsyncLocalStorage } from 'node:async_hooks';

import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private static readonly MAX_TRANSACTION_RETRIES = 3;
  private readonly transactionClientStorage = new AsyncLocalStorage<Prisma.TransactionClient>();

  get currentTransactionClient(): Prisma.TransactionClient | undefined {
    return this.transactionClientStorage.getStore();
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  async runInTransaction<T>(operation: () => Promise<T>): Promise<T> {
    for (let attempt = 0; attempt < PrismaService.MAX_TRANSACTION_RETRIES; attempt += 1) {
      try {
        return await this.$transaction(
          async (transactionClient) =>
            this.transactionClientStorage.run(transactionClient, operation),
          {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          },
        );
      } catch (error: unknown) {
        if (
          attempt === PrismaService.MAX_TRANSACTION_RETRIES - 1 ||
          !this.isRetryableTransactionError(error)
        ) {
          throw error;
        }
      }
    }

    throw new Error('Prisma transaction retry loop exited unexpectedly.');
  }

  private isRetryableTransactionError(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === 'P2002' || error.code === 'P2034')
    );
  }
}
