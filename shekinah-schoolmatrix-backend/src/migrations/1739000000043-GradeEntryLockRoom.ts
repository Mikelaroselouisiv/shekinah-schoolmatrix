import { MigrationInterface, QueryRunner } from 'typeorm';

export class GradeEntryLockRoom1739000000043 implements MigrationInterface {
  name = 'GradeEntryLockRoom1739000000043';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "grade_entry_lock"
      ADD COLUMN IF NOT EXISTS "room_id" uuid
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "grade_entry_lock"
        ADD CONSTRAINT "FK_grade_entry_lock_room"
        FOREIGN KEY ("room_id") REFERENCES "room"("id") ON DELETE CASCADE;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_grade_entry_lock_subject"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_grade_entry_lock_appreciation"`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_grade_entry_lock_subject"
      ON "grade_entry_lock" ("academic_year_id", "class_id", "room_id", "subject_id", "period_id")
      WHERE "kind" = 'subject' AND "room_id" IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_grade_entry_lock_appreciation"
      ON "grade_entry_lock" ("academic_year_id", "class_id", "room_id", "period_id")
      WHERE "kind" = 'appreciation' AND "room_id" IS NOT NULL
    `);
    await queryRunner.query(`
      INSERT INTO "grade_entry_lock" ("academic_year_id", "class_id", "room_id", "subject_id", "period_id", "kind")
      SELECT l."academic_year_id", l."class_id", r."id", l."subject_id", l."period_id", l."kind"
      FROM "grade_entry_lock" l
      INNER JOIN "room" r ON r."class_id" = l."class_id"
      WHERE l."room_id" IS NULL
      ON CONFLICT DO NOTHING
    `);
    await queryRunner.query(`
      DELETE FROM "grade_entry_lock" l
      WHERE l."room_id" IS NULL
        AND EXISTS (SELECT 1 FROM "room" r WHERE r."class_id" = l."class_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_grade_entry_lock_appreciation"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_grade_entry_lock_subject"`);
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
    await queryRunner.query(`ALTER TABLE "grade_entry_lock" DROP CONSTRAINT IF EXISTS "FK_grade_entry_lock_room"`);
    await queryRunner.query(`ALTER TABLE "grade_entry_lock" DROP COLUMN IF EXISTS "room_id"`);
  }
}
