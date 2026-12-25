-- Records which admin entered a manual booking and which admin last changed its status.
-- Deleting the admin account keeps the booking and clears the reference.

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "createdByAdminId" TEXT,
ADD COLUMN     "statusChangedByAdminId" TEXT;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_createdByAdminId_fkey" FOREIGN KEY ("createdByAdminId") REFERENCES "AdminUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_statusChangedByAdminId_fkey" FOREIGN KEY ("statusChangedByAdminId") REFERENCES "AdminUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;
