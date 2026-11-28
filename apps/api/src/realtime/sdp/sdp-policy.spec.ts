import { assertAudioOnlySdp, SdpPolicyError } from './sdp-policy.js';

const audioOnly = ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 'm=audio 9 UDP/TLS/RTP/SAVPF 111', 'a=sendrecv'].join('\r\n');

describe('assertAudioOnlySdp', () => {
  it('accepts a single active audio media line', () => {
    expect(() => assertAudioOnlySdp(audioOnly)).not.toThrow();
  });

  it('rejects a data channel next to the audio', () => {
    const withData = `${audioOnly}\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel`;
    expect(() => assertAudioOnlySdp(withData)).toThrow(SdpPolicyError);
  });

  it('rejects a disabled audio line', () => {
    expect(() => assertAudioOnlySdp(audioOnly.replace('m=audio 9', 'm=audio 0'))).toThrow(SdpPolicyError);
  });

  it('rejects input that is not SDP', () => {
    expect(() => assertAudioOnlySdp('hello')).toThrow(SdpPolicyError);
  });
});
