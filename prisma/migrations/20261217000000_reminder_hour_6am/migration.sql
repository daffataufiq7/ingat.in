-- Update default reminder delivery hour from 08:00 to 06:00 local time (WIB)
ALTER TABLE "UserSettings" ALTER COLUMN "defaultReminderHour" SET DEFAULT 6;
UPDATE "UserSettings" SET "defaultReminderHour" = 6 WHERE "defaultReminderHour" = 8;
