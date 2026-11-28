import type { AvatarName } from './avatar-name.js';
import type { PersonalityId } from './personality.js';

export interface RealtimeCallOffer {
  offerSdp: string;
  avatar?: AvatarName;
  caseId?: string;
  personalityId?: PersonalityId;
}
