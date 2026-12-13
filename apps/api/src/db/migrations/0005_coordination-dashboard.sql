CREATE INDEX "certificates_active_created" ON "medical_certificates" USING btree ("created_at") WHERE "medical_certificates"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "occurrences_active_date" ON "occurrences" USING btree ("occurred_at","student_id") WHERE "occurrences"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "occurrences_pending_type_created" ON "occurrences" USING btree ("type_id","created_at") WHERE "occurrences"."deleted_at" IS NULL AND "occurrences"."status" <> 'resolved';--> statement-breakpoint
INSERT INTO "settings" ("key", "value") VALUES ('dashboard_limits', '{"repeatThreshold":3,"overdueDays":7}'::jsonb) ON CONFLICT ("key") DO NOTHING;
