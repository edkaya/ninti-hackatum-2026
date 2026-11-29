import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1764460800000 implements MigrationInterface {
  name = 'InitialSchema1764460800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "cases" (
        "id" text PRIMARY KEY,
        "origin" text NOT NULL,
        "sheet" jsonb NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz
      )`);
    await queryRunner.query(`
      CREATE TABLE "personalities" (
        "id" text PRIMARY KEY,
        "label" text NOT NULL,
        "description" text NOT NULL,
        "traits" jsonb NOT NULL,
        "speaking_style" text NOT NULL,
        "created_at" timestamptz NOT NULL
      )`);
    await queryRunner.query(`
      CREATE TABLE "interviews" (
        "id" uuid PRIMARY KEY,
        "case_id" text NOT NULL,
        "started_at" timestamptz NOT NULL,
        "finished_at" timestamptz NOT NULL,
        "record" jsonb NOT NULL
      )`);
    await queryRunner.query(`CREATE INDEX "interviews_case_id" ON "interviews" ("case_id")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "interviews"`);
    await queryRunner.query(`DROP TABLE "personalities"`);
    await queryRunner.query(`DROP TABLE "cases"`);
  }
}
