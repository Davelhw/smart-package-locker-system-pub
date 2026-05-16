import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { LockerStatus, PrismaClient, SizeCode } from '@prisma/client';
import { Server } from 'http';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { ApiExceptionFilter } from '../src/modules/common/filters/api-exception.filter';
import { HttpLoggingInterceptor } from '../src/modules/common/interceptors/http-logging.interceptor';

type SuccessResponse<T> = {
  success: true;
  data: T;
};

type StoreParcelResponseData = {
  parcelId: string;
  lockerId: string;
  stationId: string;
  parcelSize: SizeCode;
  parcelStatus: 'STORED';
  lockerStatus: 'OCCUPIED';
  pickupCode: string;
  storedAtEpochSec: number;
};

type RetrievalRequestBody = {
  lockerId: string;
  pickupCode: string;
};

type ChargeBreakdown = {
  totalAmount: number;
  currency: 'MYR';
  policyCode: 'DEFAULT_POLICY';
  durationSeconds: number;
};

type PreviewChargesResponseData = {
  parcelId: string;
  lockerId: string;
  stationId: string;
  parcelStatus: 'STORED';
  storedAtEpochSec: number;
  previewedAtEpochSec: number;
  chargeBreakdown: ChargeBreakdown;
};

type RetrieveParcelResponseData = {
  parcelId: string;
  lockerId: string;
  stationId: string;
  parcelStatus: 'COLLECTED';
  lockerStatus: 'AVAILABLE';
  pickupConfirmed: true;
  retrievedAtEpochSec: number;
  chargeBreakdown: ChargeBreakdown;
};

type StationAvailabilityResponseData = {
  stationId: string;
  summary: Record<SizeCode, { available: number; occupied: number }>;
  totals: {
    available: number;
    occupied: number;
  };
};

type LoginResponseData = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresInSec: number;
  username: 'admin';
};

type AdminLocker = {
  id: string;
  lockerCode: string;
  sizeCode: SizeCode;
  status: 'AVAILABLE' | 'OCCUPIED';
  isDecommissioned: boolean;
};

type AdminLockerListResponseData = {
  stationId: string;
  lockers: AdminLocker[];
};

type AdminLockerMutationResponseData = {
  stationId: string;
  lockerId: string;
  lockerCode: string;
  status: 'AVAILABLE' | 'OCCUPIED';
  isDecommissioned: boolean;
};

type AdminCreateLockerResponseData = {
  stationId: string;
  lockerId: string;
  lockerCode: string;
  sizeCode: SizeCode;
  status: 'AVAILABLE' | 'OCCUPIED';
  isDecommissioned: boolean;
};

type AdminEditLockerResponseData = AdminCreateLockerResponseData;

describe('Smart Package Locker System (e2e)', () => {
  let app: INestApplication<Server>;
  const prisma = new PrismaClient();

  beforeEach(async () => {
    await prisma.parcel.deleteMany();
    await prisma.locker.deleteMany();
    await prisma.station.deleteMany();

    await prisma.station.create({
      data: {
        id: 'station-a',
        name: 'Station A',
      },
    });

    await prisma.locker.createMany({
      data: [
        {
          id: 'locker-s1',
          stationId: 'station-a',
          lockerCode: 'A-01',
          sizeCode: SizeCode.SMALL,
          status: LockerStatus.AVAILABLE,
          isDecommissioned: false,
        },
        {
          id: 'locker-s2',
          stationId: 'station-a',
          lockerCode: 'A-02',
          sizeCode: SizeCode.SMALL,
          status: LockerStatus.AVAILABLE,
          isDecommissioned: false,
        },
        {
          id: 'locker-m1',
          stationId: 'station-a',
          lockerCode: 'B-01',
          sizeCode: SizeCode.MEDIUM,
          status: LockerStatus.AVAILABLE,
          isDecommissioned: false,
        },
        {
          id: 'locker-l1',
          stationId: 'station-a',
          lockerCode: 'C-01',
          sizeCode: SizeCode.LARGE,
          status: LockerStatus.AVAILABLE,
          isDecommissioned: false,
        },
      ],
    });

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalFilters(app.get(ApiExceptionFilter));
    app.useGlobalInterceptors(app.get(HttpLoggingInterceptor));
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function loginAsAdmin(): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/api/v1/admin/auth/login')
      .send({
        username: 'admin',
        password: 'P@ssw0rd123',
      })
      .expect(200);
    const body = response.body as SuccessResponse<LoginResponseData>;

    expect(body.data.tokenType).toBe('Bearer');
    expect(body.data.username).toBe('admin');

    return body.data.accessToken;
  }

  it('covers health, parcel, retrieval, and availability flows', async () => {
    const httpServer = app.getHttpServer();

    await request(httpServer)
      .get('/api/v1/health')
      .expect(200)
      .expect({
        success: true,
        data: {
          status: 'ok',
        },
      });

    const storeResponse = await request(httpServer)
      .post('/api/v1/parcels/store')
      .set('x-terminal-id', 'terminal-e2e')
      .send({ parcelSize: 'SMALL' })
      .expect(201);
    const storeBody = storeResponse.body as SuccessResponse<StoreParcelResponseData>;

    expect(storeBody).toMatchObject({
      success: true,
      data: {
        parcelId: 'parcel-1',
        lockerId: 'locker-s1',
        stationId: 'station-a',
        parcelSize: 'SMALL',
        parcelStatus: 'STORED',
        lockerStatus: 'OCCUPIED',
      },
    });
    expect(storeBody.data.pickupCode).toMatch(/^\d{6}$/);
    expect(typeof storeBody.data.storedAtEpochSec).toBe('number');

    const retrievalRequest: RetrievalRequestBody = {
      lockerId: storeBody.data.lockerId,
      pickupCode: storeBody.data.pickupCode,
    };

    const previewResponse = await request(httpServer)
      .post('/api/v1/parcels/retrieval/charges-preview')
      .set('x-terminal-id', 'terminal-e2e')
      .send(retrievalRequest)
      .expect(200);
    const previewBody = previewResponse.body as SuccessResponse<PreviewChargesResponseData>;

    expect(previewBody).toMatchObject({
      success: true,
      data: {
        parcelId: 'parcel-1',
        lockerId: retrievalRequest.lockerId,
        stationId: 'station-a',
        parcelStatus: 'STORED',
        chargeBreakdown: {
          totalAmount: 0,
          currency: 'MYR',
          policyCode: 'DEFAULT_POLICY',
        },
      },
    });
    expect(typeof previewBody.data.storedAtEpochSec).toBe('number');
    expect(typeof previewBody.data.previewedAtEpochSec).toBe('number');
    expect(typeof previewBody.data.chargeBreakdown.durationSeconds).toBe('number');

    const retrieveResponse = await request(app.getHttpServer())
      .post('/api/v1/parcels/retrieve')
      .set('x-terminal-id', 'terminal-e2e')
      .send(retrievalRequest);
    const retrieveBody = retrieveResponse.body as SuccessResponse<RetrieveParcelResponseData>;

    expect(retrieveResponse.status).toBe(200);

    expect(retrieveBody).toMatchObject({
      success: true,
      data: {
        parcelId: 'parcel-1',
        lockerId: retrievalRequest.lockerId,
        stationId: 'station-a',
        parcelStatus: 'COLLECTED',
        lockerStatus: 'AVAILABLE',
        pickupConfirmed: true,
        chargeBreakdown: {
          totalAmount: 0,
          currency: 'MYR',
          policyCode: 'DEFAULT_POLICY',
        },
      },
    });
    expect(typeof retrieveBody.data.retrievedAtEpochSec).toBe('number');

    await request(httpServer)
      .post('/api/v1/parcels/retrieve')
      .set('x-terminal-id', 'terminal-e2e')
      .send(retrievalRequest)
      .expect(409)
      .expect({
        success: false,
        error: {
          code: 'PARCEL_ALREADY_COLLECTED',
          message: 'Parcel has already been collected.',
        },
      });

    const availabilityResponse = await request(httpServer)
      .get('/api/v1/station/availability')
      .set('x-terminal-id', 'terminal-e2e')
      .expect(200);
    const availabilityBody =
      availabilityResponse.body as SuccessResponse<StationAvailabilityResponseData>;

    expect(availabilityBody).toEqual({
      success: true,
      data: {
        stationId: 'station-a',
        summary: {
          SMALL: {
            available: 2,
            occupied: 0,
          },
          MEDIUM: {
            available: 1,
            occupied: 0,
          },
          LARGE: {
            available: 1,
            occupied: 0,
          },
        },
        totals: {
          available: 4,
          occupied: 0,
        },
      },
    });
  });

  it('guards admin locker APIs and excludes decommissioned lockers from assignment and availability', async () => {
    const httpServer = app.getHttpServer();

    await request(httpServer).get('/api/v1/admin/lockers').expect(401).expect({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Admin authentication is required.',
      },
    });

    await request(httpServer)
      .post('/api/v1/admin/auth/login')
      .send({
        username: 'admin',
        password: 'wrong-password',
      })
      .expect(401)
      .expect({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid admin credentials.',
        },
      });

    const accessToken = await loginAsAdmin();

    const adminListResponse = await request(httpServer)
      .get('/api/v1/admin/lockers')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-terminal-id', 'terminal-admin')
      .expect(200);
    const adminListBody =
      adminListResponse.body as SuccessResponse<AdminLockerListResponseData>;

    expect(adminListBody.data.stationId).toBe('station-a');
    expect(adminListBody.data.lockers).toHaveLength(4);
    expect(adminListBody.data.lockers[0]).toMatchObject({
      id: 'locker-s1',
      lockerCode: 'A-01',
      sizeCode: 'SMALL',
      status: 'AVAILABLE',
      isDecommissioned: false,
    });

    const decommissionResponse = await request(httpServer)
      .patch('/api/v1/admin/lockers/locker-s1/decommission')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-terminal-id', 'terminal-admin')
      .expect(200);
    const decommissionBody =
      decommissionResponse.body as SuccessResponse<AdminLockerMutationResponseData>;

    expect(decommissionBody).toEqual({
      success: true,
      data: {
        stationId: 'station-a',
        lockerId: 'locker-s1',
        lockerCode: 'A-01',
        status: 'AVAILABLE',
        isDecommissioned: true,
      },
    });

    const availabilityResponse = await request(httpServer)
      .get('/api/v1/station/availability')
      .set('x-terminal-id', 'terminal-admin')
      .expect(200);
    const availabilityBody =
      availabilityResponse.body as SuccessResponse<StationAvailabilityResponseData>;

    expect(availabilityBody).toEqual({
      success: true,
      data: {
        stationId: 'station-a',
        summary: {
          SMALL: {
            available: 1,
            occupied: 0,
          },
          MEDIUM: {
            available: 1,
            occupied: 0,
          },
          LARGE: {
            available: 1,
            occupied: 0,
          },
        },
        totals: {
          available: 3,
          occupied: 0,
        },
      },
    });

    const storeResponse = await request(httpServer)
      .post('/api/v1/parcels/store')
      .set('x-terminal-id', 'terminal-admin')
      .send({ parcelSize: 'SMALL' })
      .expect(201);
    const storeBody = storeResponse.body as SuccessResponse<StoreParcelResponseData>;

    expect(storeBody.data.lockerId).toBe('locker-s2');

    await request(httpServer)
      .patch('/api/v1/admin/lockers/locker-s2/decommission')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-terminal-id', 'terminal-admin')
      .expect(409)
      .expect({
        success: false,
        error: {
          code: 'LOCKER_DECOMMISSION_REQUIRES_AVAILABLE',
          message: 'Only AVAILABLE lockers can be decommissioned.',
        },
      });

    await request(httpServer)
      .patch('/api/v1/admin/lockers/locker-s1/recommission')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-terminal-id', 'terminal-admin')
      .expect(200)
      .expect({
        success: true,
        data: {
          stationId: 'station-a',
          lockerId: 'locker-s1',
          lockerCode: 'A-01',
          status: 'AVAILABLE',
          isDecommissioned: false,
        },
      });
  });

  it('creates a locker from the admin API with validation and duplicate-code protection', async () => {
    const httpServer = app.getHttpServer();
    const accessToken = await loginAsAdmin();

    await request(httpServer)
      .post('/api/v1/admin/lockers')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-terminal-id', 'terminal-admin')
      .send({
        sizeCode: 'SMALL',
      })
      .expect(400)
      .expect({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'lockerCode is required.',
        },
      });

    const createResponse = await request(httpServer)
      .post('/api/v1/admin/lockers')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-terminal-id', 'terminal-admin')
      .send({
        lockerCode: 'A-03',
        sizeCode: 'SMALL',
      })
      .expect(201);
    const createBody =
      createResponse.body as SuccessResponse<AdminCreateLockerResponseData>;

    expect(createBody).toEqual({
      success: true,
      data: {
        stationId: 'station-a',
        lockerId: 'locker-s3',
        lockerCode: 'A-03',
        sizeCode: 'SMALL',
        status: 'AVAILABLE',
        isDecommissioned: false,
      },
    });

    await expect(
      prisma.locker.findUnique({
        where: {
          id: createBody.data.lockerId,
        },
      }),
    ).resolves.toMatchObject({
      id: 'locker-s3',
      stationId: 'station-a',
      lockerCode: 'A-03',
      sizeCode: 'SMALL',
      status: 'AVAILABLE',
      isDecommissioned: false,
    });

    await request(httpServer)
      .post('/api/v1/admin/lockers')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-terminal-id', 'terminal-admin')
      .send({
        lockerCode: 'A-03',
        sizeCode: 'SMALL',
      })
      .expect(409)
      .expect({
        success: false,
        error: {
          code: 'LOCKER_CODE_ALREADY_EXISTS',
          message: 'Locker code already exists.',
        },
      });
  });

  it('edits a locker from the admin API with partial updates and duplicate-code protection', async () => {
    const httpServer = app.getHttpServer();
    const accessToken = await loginAsAdmin();

    await request(httpServer)
      .patch('/api/v1/admin/lockers/locker-s1')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-terminal-id', 'terminal-admin')
      .send({})
      .expect(400)
      .expect({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'At least one editable locker field is required.',
        },
      });

    await request(httpServer)
      .patch('/api/v1/admin/lockers/locker-s1')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-terminal-id', 'terminal-admin')
      .send({
        lockerCode: 'A-02',
      })
      .expect(409)
      .expect({
        success: false,
        error: {
          code: 'LOCKER_CODE_ALREADY_EXISTS',
          message: 'Locker code already exists.',
        },
      });

    await request(httpServer)
      .patch('/api/v1/admin/lockers/missing-locker')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-terminal-id', 'terminal-admin')
      .send({
        lockerCode: 'A-99',
      })
      .expect(404)
      .expect({
        success: false,
        error: {
          code: 'INVALID_LOCKER_ID',
          message: 'Locker does not exist in this station.',
        },
      });

    const editResponse = await request(httpServer)
      .patch('/api/v1/admin/lockers/locker-s1')
      .set('Authorization', `Bearer ${accessToken}`)
      .set('x-terminal-id', 'terminal-admin')
      .send({
        lockerCode: 'A-10',
        sizeCode: 'LARGE',
      })
      .expect(200);
    const editBody =
      editResponse.body as SuccessResponse<AdminEditLockerResponseData>;

    expect(editBody).toEqual({
      success: true,
      data: {
        stationId: 'station-a',
        lockerId: 'locker-s1',
        lockerCode: 'A-10',
        sizeCode: 'LARGE',
        status: 'AVAILABLE',
        isDecommissioned: false,
      },
    });

    await expect(
      prisma.locker.findUnique({
        where: {
          id: 'locker-s1',
        },
      }),
    ).resolves.toMatchObject({
      id: 'locker-s1',
      stationId: 'station-a',
      lockerCode: 'A-10',
      sizeCode: 'LARGE',
      status: 'AVAILABLE',
      isDecommissioned: false,
    });
  });
});
