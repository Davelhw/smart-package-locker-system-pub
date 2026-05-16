-- CreateEnum
CREATE TYPE "SizeCode" AS ENUM ('SMALL', 'MEDIUM', 'LARGE');

-- CreateEnum
CREATE TYPE "ParcelStatus" AS ENUM ('STORED', 'COLLECTED');

-- CreateEnum
CREATE TYPE "LockerStatus" AS ENUM ('AVAILABLE', 'OCCUPIED');

-- CreateTable
CREATE TABLE "stations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "stations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lockers" (
    "id" TEXT NOT NULL,
    "stationId" TEXT NOT NULL,
    "lockerCode" TEXT NOT NULL,
    "sizeCode" "SizeCode" NOT NULL,
    "status" "LockerStatus" NOT NULL,

    CONSTRAINT "lockers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parcels" (
    "id" TEXT NOT NULL,
    "stationId" TEXT NOT NULL,
    "lockerId" TEXT NOT NULL,
    "parcelSize" "SizeCode" NOT NULL,
    "pickupCode" TEXT NOT NULL,
    "status" "ParcelStatus" NOT NULL,
    "storedAtEpochSec" BIGINT NOT NULL,
    "retrievedAtEpochSec" BIGINT,

    CONSTRAINT "parcels_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lockers_lockerCode_key" ON "lockers"("lockerCode");

-- CreateIndex
CREATE INDEX "lockers_stationId_idx" ON "lockers"("stationId");

-- CreateIndex
CREATE INDEX "lockers_stationId_status_sizeCode_idx" ON "lockers"("stationId", "status", "sizeCode");

-- CreateIndex
CREATE INDEX "parcels_stationId_idx" ON "parcels"("stationId");

-- CreateIndex
CREATE INDEX "parcels_lockerId_idx" ON "parcels"("lockerId");

-- CreateIndex
CREATE INDEX "parcels_lockerId_pickupCode_idx" ON "parcels"("lockerId", "pickupCode");

-- CreateIndex
CREATE INDEX "parcels_stationId_status_idx" ON "parcels"("stationId", "status");

-- AddForeignKey
ALTER TABLE "lockers" ADD CONSTRAINT "lockers_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "stations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parcels" ADD CONSTRAINT "parcels_stationId_fkey" FOREIGN KEY ("stationId") REFERENCES "stations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parcels" ADD CONSTRAINT "parcels_lockerId_fkey" FOREIGN KEY ("lockerId") REFERENCES "lockers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
