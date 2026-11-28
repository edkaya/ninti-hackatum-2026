// Adapted from openai-agents-js examples/realtime-server-controlled (MIT). Enforced server-side
// because omitting a data channel in browser code is not an access-control boundary.
export const MAX_SDP_BYTES = 256 * 1024;

export class SdpPolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SdpPolicyError';
  }
}

interface MediaDescription {
  kind: string;
  port: number;
}

function parseMediaDescription(line: string): MediaDescription {
  const match = /^\s*m\s*=\s*(\S+)\s+(\S+)/i.exec(line);
  const kind = match?.[1]?.toLowerCase();
  const port = Number(match?.[2]?.split('/', 1)[0]);
  if (!kind || !Number.isInteger(port) || port < 0 || port > 65_535) {
    throw new SdpPolicyError('The SDP contains an invalid media description.');
  }
  return { kind, port };
}

export function assertAudioOnlySdp(sdp: string): void {
  if (new TextEncoder().encode(sdp).byteLength > MAX_SDP_BYTES) {
    throw new SdpPolicyError('The SDP is too large.');
  }
  const lines = sdp.split(/\r\n|\n|\r/);
  if (lines[0]?.trim() !== 'v=0') {
    throw new SdpPolicyError('The SDP must start with v=0.');
  }
  const media = lines.filter((line) => /^\s*m\s*=/i.test(line)).map(parseMediaDescription);
  if (media.length !== 1 || media[0]?.kind !== 'audio' || media[0].port === 0) {
    throw new SdpPolicyError('The SDP must contain exactly one active audio media description.');
  }
}
