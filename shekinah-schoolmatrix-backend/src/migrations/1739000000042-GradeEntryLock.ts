import { MigrationInterface, QueryRunner } from 'typeorm';

export class GradeEntryLock1739000000042 implements MigrationInterface {
  name = 'GradeEntryLock1739000000042';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "grade_entry_lock" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "academic_year_id" uuid NOT NULL,
        "class_id" uuid NOT NULL,
        "subject_id" uuid,
        "period_id" uuid NOT NULL,
        "kind" character varying(20) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_grade_entry_lock" PRIMARY KEY ("id"),
        CONSTRAINT "FK_grade_entry_lock_year" FOREIGN KEY ("academic_year_id") REFERENCES "academic_year"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_grade_entry_lock_class" FOREIGN KEY ("class_id") REFERENCES "class"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_grade_entry_lock_subject" FOREIGN KEY ("subject_id") REFERENCES "subject"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_grade_entry_lock_period" FOREIGN KEY ("period_id") REFERENCES "period"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_grade_entry_lock_subject"
      ON "grade_entry_lock" ("academic_year_id", "class_id", "subject_id", "period_id")
      WHERE "kind" = 'subject'
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_grade_entry_lock_appreciation"
      ON "grade_entry_lock" ("academic_year_id", "class_id", "period_id")
      WHERE "kind" = 'appreciation'
    `);
    await queryRunner.query(`
      INSERT INTO "grade_entry_lock" ("academic_year_id", "class_id", "subject_id", "period_id", "kind")
      SELECT DISTINCT "academic_year_id", "class_id", "subject_id", "period_id", 'subject'
      FROM "grade"
      WHERE "academic_year_id" IS NOT NULL
        AND "class_id" IS NOT NULL
        AND "subject_id" IS NOT NULL
        AND "period_id" IS NOT NULL
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`
      INSERT INTO "grade_entry_lock" ("academic_year_id", "class_id", "subject_id", "period_id", "kind")
      SELECT DISTINCT "academic_year_id", "class_id", "subject_id", "period_id", 'subject'
      FROM "preschool_grade"
      WHERE "academic_year_id" IS NOT NULL
        AND "class_id" IS NOT NULL
        AND "subject_id" IS NOT NULL
        AND "period_id" IS NOT NULL
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`
      INSERT INTO "grade_entry_lock" ("academic_year_id", "class_id", "subject_id", "period_id", "kind")
      SELECT DISTINCT "academic_year_id", "class_id", NULL::uuid, "period_id", 'appreciation'
      FROM "preschool_appreciation"
      WHERE "academic_year_id" IS NOT NULL
        AND "class_id" IS NOT NULL
        AND "period_id" IS NOT NULL
        AND "text" IS NOT NULL
        AND btrim("text") <> ''
      ON CONFLICT DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_grade_entry_lock_appreciation"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_grade_entry_lock_subject"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "grade_entry_lock"`);
  }
}
