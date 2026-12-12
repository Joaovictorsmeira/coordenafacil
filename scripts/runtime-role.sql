-- Run with a migration administrator, never through the application connection.
-- BYPASSRLS is required because app tables intentionally have RLS with no Data API policies.
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='coordenafacil_api') THEN
    CREATE ROLE coordenafacil_api NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS;
  END IF;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='coordenafacil_api' AND (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR NOT rolbypassrls)) THEN
    RAISE EXCEPTION 'Runtime role attributes must be reviewed';
  END IF;
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO coordenafacil_api',current_database());
END $$;
DO $$ DECLARE extension_schema text; BEGIN
  FOR extension_schema IN SELECT DISTINCT n.nspname FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace WHERE e.extname IN ('unaccent','pg_trgm') LOOP
    EXECUTE format('GRANT USAGE ON SCHEMA %I TO coordenafacil_api',extension_schema);
  END LOOP;
END $$;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO coordenafacil_api;
GRANT EXECUTE ON FUNCTION public.normalize_name(text) TO coordenafacil_api;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM coordenafacil_api;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM coordenafacil_api;
GRANT SELECT,INSERT,UPDATE,DELETE ON users,sessions,login_throttles,students,school_classes,enrollments,occurrence_types,occurrences,occurrence_notes,settings,files,medical_certificates,issued_documents,storage_deletions TO coordenafacil_api;
GRANT SELECT,INSERT ON audit_log,usage_metrics TO coordenafacil_api;
GRANT USAGE,SELECT ON SEQUENCE audit_log_id_seq TO coordenafacil_api;
-- Set the password with psql's \password command, then enable LOGIN explicitly.
