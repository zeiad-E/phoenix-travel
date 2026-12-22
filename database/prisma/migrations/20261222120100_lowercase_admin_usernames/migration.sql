-- Usernames ignore case from now on: the API stores and looks them up in lower case, without
-- surrounding spaces. Existing accounts are brought in line. If two accounts differ only by
-- case (e.g. "owner" and "Owner"), the unique index stops this migration: rename one first.
UPDATE "AdminUser"
SET "username" = lower(btrim("username"))
WHERE "username" <> lower(btrim("username"));
