import type { AvatarName } from './avatar-name.js';

export interface CaseSummary {
  id: string;
  version: number;
  status: 'draft';
  title: string;
  avatar?: AvatarName;
}
