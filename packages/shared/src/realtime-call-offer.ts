import type { AvatarName } from './avatar-name.js';

export interface RealtimeCallOffer {
  offerSdp: string;
  avatar?: AvatarName;
  caseId?: string;
}
