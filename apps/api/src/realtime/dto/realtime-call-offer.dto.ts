import { IsIn, IsString, Matches, MaxLength, ValidateIf } from 'class-validator';
import type { AvatarName, RealtimeCallOffer } from '@ninti/shared';
import { avatarNames } from '../persona/avatar-voice.js';
import { MAX_SDP_BYTES } from '../sdp/sdp-policy.js';

export class RealtimeCallOfferDto implements RealtimeCallOffer {
  @IsString()
  @MaxLength(MAX_SDP_BYTES)
  offerSdp!: string;

  @ValidateIf((_offer: RealtimeCallOffer, value: unknown) => value !== undefined)
  @IsIn(avatarNames)
  avatar?: AvatarName;

  @ValidateIf((_offer: RealtimeCallOffer, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(100)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  caseId?: string;
}
