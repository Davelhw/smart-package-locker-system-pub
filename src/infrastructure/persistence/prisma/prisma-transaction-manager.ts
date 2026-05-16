import { Injectable } from '@nestjs/common';

import { TransactionManager } from '../../../application/persistence/transaction-manager';
import { PrismaService } from './prisma.service';

@Injectable()
export class PrismaTransactionManager implements TransactionManager {
  constructor(private readonly prismaService: PrismaService) {}

  runInTransaction<T>(operation: () => Promise<T>): Promise<T> {
    return this.prismaService.runInTransaction(operation);
  }
}
