CREATE TABLE "issued_documents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"student_id" uuid NOT NULL,
	"occurrence_id" uuid,
	"issued_by" uuid NOT NULL,
	"issued_at" timestamp with time zone NOT NULL,
	"verification_code" text NOT NULL,
	"payload" jsonb NOT NULL,
	"request_digest" text NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "issued_documents_verification_code_unique" UNIQUE("verification_code"),
	CONSTRAINT "issued_documents_kind_check" CHECK ("issued_documents"."kind" IN ('enrollment_declaration','guardian_attendance_declaration','occurrence_report')),
	CONSTRAINT "issued_documents_source_check" CHECK (("issued_documents"."kind" = 'occurrence_report') = ("issued_documents"."occurrence_id" IS NOT NULL)),
	CONSTRAINT "issued_documents_code_check" CHECK ("issued_documents"."verification_code" ~ '^[a-f0-9]{32}$')
);
--> statement-breakpoint
ALTER TABLE "issued_documents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "issued_documents" ADD CONSTRAINT "issued_documents_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issued_documents" ADD CONSTRAINT "issued_documents_occurrence_id_occurrences_id_fk" FOREIGN KEY ("occurrence_id") REFERENCES "public"."occurrences"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issued_documents" ADD CONSTRAINT "issued_documents_issued_by_users_id_fk" FOREIGN KEY ("issued_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "issued_documents_date" ON "issued_documents" USING btree ("issued_at");--> statement-breakpoint
DO $$ DECLARE role_name text; BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.issued_documents FROM %I', role_name);
    END IF;
  END LOOP;
END $$;
--> statement-breakpoint
CREATE FUNCTION protect_issued_document() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'issued document is immutable'; END IF;
  IF (to_jsonb(NEW) - 'revoked_at') IS DISTINCT FROM (to_jsonb(OLD) - 'revoked_at')
     OR (OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at)
     OR (NEW.revoked_at IS NOT NULL AND NEW.revoked_at < OLD.issued_at) THEN
    RAISE EXCEPTION 'issued document is immutable';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER issued_documents_immutable BEFORE UPDATE OR DELETE ON issued_documents
FOR EACH ROW EXECUTE FUNCTION protect_issued_document();
