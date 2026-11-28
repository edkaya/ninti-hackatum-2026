import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { Injectable } from '@nestjs/common';
import type { CaseSheet } from '@ninti/shared';
import { toCurrentShape } from './authoring/case-shape.js';

const directory = new URL('../../../../data/cases/created/', import.meta.url);
const createdFilename = /^created-[0-9a-f-]{36}\.json$/;

@Injectable()
export class CaseEngineRepository {
  list(): CaseSheet[] {
    if (!existsSync(directory)) return [];
    return readdirSync(directory)
      .filter((file) => createdFilename.test(file))
      .sort()
      .map((file) =>
        toCurrentShape(JSON.parse(readFileSync(new URL(file, directory), 'utf8')) as CaseSheet),
      );
  }

  get(id: string): CaseSheet | undefined {
    const filename = `${id}.json`;
    if (!createdFilename.test(filename)) return;
    const path = new URL(filename, directory);
    if (existsSync(path))
      return toCurrentShape(JSON.parse(readFileSync(path, 'utf8')) as CaseSheet);
  }

  isDeleted(id: string): boolean {
    return (
      /^[a-z0-9-]+$/.test(id) && existsSync(new URL(`${id}.deleted`, directory))
    );
  }

  markDeleted(id: string): void {
    mkdirSync(directory, { recursive: true });
    writeFileSync(new URL(`${id}.deleted`, directory), '');
  }

  save(sheet: CaseSheet): void {
    mkdirSync(directory, { recursive: true });
    const temporary = new URL(`${sheet.id}.tmp`, directory);
    try {
      writeFileSync(temporary, JSON.stringify(sheet, null, 2) + '\n', {
        flag: 'wx',
      });
      renameSync(temporary, new URL(`${sheet.id}.json`, directory));
    } catch (error) {
      rmSync(temporary, { force: true });
      throw error;
    }
  }
}
