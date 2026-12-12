CREATE TABLE "storage_deletions" (
	"key" uuid PRIMARY KEY NOT NULL,
	"queued_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "storage_deletions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "usage_metrics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event" text NOT NULL,
	"role" text NOT NULL,
	"duration_ms" integer NOT NULL,
	"offline" boolean NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "metrics_event_check" CHECK ("usage_metrics"."event" = 'occurrence.completed'),
	CONSTRAINT "metrics_role_check" CHECK ("usage_metrics"."role" IN ('teacher','coordination','direction')),
	CONSTRAINT "metrics_duration_check" CHECK ("usage_metrics"."duration_ms" >= 0 AND "usage_metrics"."duration_ms" <= 86400000)
);
--> statement-breakpoint
ALTER TABLE "usage_metrics" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "metrics_at" ON "usage_metrics" USING btree ("at");
--> statement-breakpoint
INSERT INTO settings(key,value) VALUES ('retention', '{"enabled":false,"days":null}'::jsonb) ON CONFLICT(key) DO NOTHING;
--> statement-breakpoint
DO $$ DECLARE role_name text; BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON public.usage_metrics, public.storage_deletions FROM %I',role_name);
    END IF;
  END LOOP;
END $$;
--> statement-breakpoint
CREATE FUNCTION prevent_student_reidentification() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.anonymized_at IS NOT NULL AND NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'STUDENT_ANONYMIZED' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER student_irreversible BEFORE UPDATE ON students FOR EACH ROW EXECUTE FUNCTION prevent_student_reidentification();
--> statement-breakpoint
CREATE FUNCTION protect_erased_child() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE erased timestamptz; previous_erased timestamptz;
BEGIN
  IF TG_TABLE_NAME = 'occurrence_notes' THEN
    SELECT s.anonymized_at INTO erased FROM students s JOIN occurrences o ON o.student_id=s.id WHERE o.id=NEW.occurrence_id FOR SHARE OF s;
    IF TG_OP='UPDATE' THEN
      SELECT s.anonymized_at INTO previous_erased FROM students s JOIN occurrences o ON o.student_id=s.id WHERE o.id=OLD.occurrence_id;
    END IF;
    IF (erased IS NOT NULL OR previous_erased IS NOT NULL) AND (TG_OP='INSERT' OR NEW.text<>'' OR NEW.occurrence_id<>OLD.occurrence_id) THEN
      RAISE EXCEPTION 'STUDENT_ANONYMIZED' USING ERRCODE='23514';
    END IF;
  ELSE
    SELECT anonymized_at INTO erased FROM students WHERE id=NEW.student_id FOR SHARE;
    IF TG_OP='UPDATE' THEN SELECT anonymized_at INTO previous_erased FROM students WHERE id=OLD.student_id; END IF;
    IF erased IS NOT NULL OR previous_erased IS NOT NULL THEN
      IF TG_OP='INSERT' OR NEW.student_id<>OLD.student_id THEN RAISE EXCEPTION 'STUDENT_ANONYMIZED' USING ERRCODE='23514'; END IF;
      IF TG_TABLE_NAME='occurrences' THEN
        IF NEW.description<>'' THEN RAISE EXCEPTION 'STUDENT_ANONYMIZED' USING ERRCODE='23514'; END IF;
      ELSIF TG_TABLE_NAME='medical_certificates' THEN
        IF NEW.notes<>'' OR NEW.file_id IS NOT NULL OR NEW.request_digest<>'' THEN RAISE EXCEPTION 'STUDENT_ANONYMIZED' USING ERRCODE='23514'; END IF;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER occurrence_erasure_guard BEFORE INSERT OR UPDATE ON occurrences FOR EACH ROW EXECUTE FUNCTION protect_erased_child();
--> statement-breakpoint
CREATE TRIGGER note_erasure_guard BEFORE INSERT OR UPDATE ON occurrence_notes FOR EACH ROW EXECUTE FUNCTION protect_erased_child();
--> statement-breakpoint
CREATE TRIGGER certificate_erasure_guard BEFORE INSERT OR UPDATE ON medical_certificates FOR EACH ROW EXECUTE FUNCTION protect_erased_child();
--> statement-breakpoint
CREATE FUNCTION reject_erased_reference() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE erased timestamptz;
BEGIN
  SELECT anonymized_at INTO erased FROM students WHERE id=NEW.student_id FOR SHARE;
  IF erased IS NOT NULL THEN RAISE EXCEPTION 'STUDENT_ANONYMIZED' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER document_erasure_reference BEFORE INSERT ON issued_documents FOR EACH ROW EXECUTE FUNCTION reject_erased_reference();
--> statement-breakpoint
CREATE TRIGGER enrollment_erasure_reference BEFORE INSERT OR UPDATE ON enrollments FOR EACH ROW EXECUTE FUNCTION reject_erased_reference();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION protect_issued_document() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'issued document is immutable'; END IF;
  IF EXISTS(SELECT 1 FROM students WHERE id=OLD.student_id AND anonymized_at IS NOT NULL)
    AND (to_jsonb(NEW)-ARRAY['payload','request_digest','revoked_at'])=(to_jsonb(OLD)-ARRAY['payload','request_digest','revoked_at'])
    AND NEW.payload=jsonb_set(jsonb_set(OLD.payload,'{body}','""'::jsonb),'{studentName}','"Aluno anonimizado"'::jsonb)
    AND NEW.request_digest='' AND NEW.revoked_at IS NOT NULL AND NEW.revoked_at>=OLD.issued_at
    AND (OLD.revoked_at IS NULL OR NEW.revoked_at=OLD.revoked_at) THEN RETURN NEW;
  END IF;
  IF (to_jsonb(NEW)-'revoked_at') IS DISTINCT FROM (to_jsonb(OLD)-'revoked_at')
    OR (OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at)
    OR (NEW.revoked_at IS NOT NULL AND NEW.revoked_at<OLD.issued_at) THEN RAISE EXCEPTION 'issued document is immutable'; END IF;
  RETURN NEW;
END $$;
