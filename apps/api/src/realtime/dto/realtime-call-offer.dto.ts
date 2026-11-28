import { IsString, MaxLength } from 'class-validator';
import type { RealtimeCallOffer } from '@ninti/shared';
import { MAX_SDP_BYTES } from '../sdp/sdp-policy.js';

export class RealtimeCallOfferDto implements RealtimeCallOffer {
  @IsString()
  @MaxLength(MAX_SDP_BYTES)
  offerSdp!: string;
}
