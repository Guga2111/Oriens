-- Read-only role for the daily backup. Run as postgres; then set the password with
-- \password oriens_backup_reader (never in a file or in shell history). CI applies this same file.
CREATE ROLE oriens_backup_reader LOGIN BYPASSRLS NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 3;
GRANT CONNECT ON DATABASE postgres TO oriens_backup_reader;
GRANT USAGE ON SCHEMA public TO oriens_backup_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO oriens_backup_reader;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO oriens_backup_reader;
-- Flyway runs as postgres: future tables and sequences stay readable without another grant.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT ON TABLES TO oriens_backup_reader;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT ON SEQUENCES TO oriens_backup_reader;
ALTER ROLE oriens_backup_reader SET default_transaction_read_only = on;
