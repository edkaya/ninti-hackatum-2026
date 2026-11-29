import { type DynamicModule, Logger, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CaseEntity } from '../case-engine/case.entity.js';
import { PersonalityEntity } from '../engine/personality.entity.js';
import { InterviewEntity } from '../interviews/interview.entity.js';
import { InitialSchema1764460800000 } from './migrations/1764460800000-initial-schema.js';

/**
 * Postgres through TypeORM when DATABASE_URL is set; migrations run at startup. Without it (unit and e2e tests, a quick
 * local run) the repositories keep everything in memory, so nothing persists.
 */
@Module({})
export class DatabaseModule {
  static forRoot(url = process.env.DATABASE_URL): DynamicModule {
    if (!url) {
      new Logger(DatabaseModule.name).warn('DATABASE_URL is not set: cases, personalities and interviews stay in memory.');
      return { module: DatabaseModule };
    }
    return {
      module: DatabaseModule,
      imports: [
        TypeOrmModule.forRoot({
          type: 'postgres',
          url,
          ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
          entities: [CaseEntity, PersonalityEntity, InterviewEntity],
          migrations: [InitialSchema1764460800000],
          migrationsRun: true,
          synchronize: false,
        }),
      ],
    };
  }
}
