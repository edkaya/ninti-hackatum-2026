import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import type { AvatarName, RealtimeCallAnswer, RealtimeCallOffer } from '@ninti/shared';
import { firstValueFrom } from 'rxjs';

export type CallStatus = 'idle' | 'connecting' | 'connected' | 'ended' | 'error';

@Injectable({ providedIn: 'root' })
export class RealtimeCall {
  private readonly http = inject(HttpClient);
  private readonly player = new Audio();
  private peer: RTCPeerConnection | null = null;
  private microphone: MediaStream | null = null;
  private sessionId: string | null = null;

  readonly status = signal<CallStatus>('idle');
  readonly error = signal<string | null>(null);
  /** The patient's voice. The avatar's lip sync will consume this stream. */
  readonly remoteStream = signal<MediaStream | null>(null);

  async start(avatar: AvatarName): Promise<void> {
    if (this.status() === 'connecting' || this.status() === 'connected') return;
    this.status.set('connecting');
    this.error.set(null);
    try {
      this.microphone = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      const peer = new RTCPeerConnection();
      this.peer = peer;
      peer.ontrack = ({ streams: [stream] }) => stream && this.play(stream);
      peer.onconnectionstatechange = () => this.onConnectionState(peer.connectionState);
      for (const track of this.microphone.getAudioTracks()) peer.addTrack(track, this.microphone);

      await peer.setLocalDescription(await peer.createOffer());
      const offer: RealtimeCallOffer = { offerSdp: peer.localDescription?.sdp ?? '', avatar };
      const answer = await firstValueFrom(this.http.post<RealtimeCallAnswer>('/api/realtime/calls', offer));
      this.sessionId = answer.sessionId;
      await peer.setRemoteDescription({ type: 'answer', sdp: answer.answerSdp });
    } catch (error) {
      await this.fail(error);
    }
  }

  async end(): Promise<void> {
    const sessionId = this.sessionId;
    this.teardown();
    this.status.set('ended');
    if (sessionId) await this.release(sessionId);
  }

  private play(stream: MediaStream): void {
    this.remoteStream.set(stream);
    this.player.srcObject = stream;
    this.player.play().catch((error: unknown) => this.fail(error));
  }

  private onConnectionState(state: RTCPeerConnectionState): void {
    if (state === 'connected' && this.status() === 'connecting') {
      this.status.set('connected');
      // Greet only once media flows; an earlier greeting would be spoken into a half-open connection.
      if (this.sessionId) {
        firstValueFrom(this.http.post(`/api/realtime/calls/${this.sessionId}/greeting`, null)).catch((error: unknown) =>
          this.fail(error),
        );
      }
    } else if (state === 'failed') {
      void this.fail(new Error('The audio connection failed.'));
    }
  }

  private async fail(error: unknown): Promise<void> {
    const sessionId = this.sessionId;
    this.teardown();
    this.error.set(error instanceof Error ? error.message : 'The call could not be connected.');
    this.status.set('error');
    if (sessionId) await this.release(sessionId);
  }

  private async release(sessionId: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/realtime/calls/${sessionId}`)).catch(() => undefined);
  }

  private teardown(): void {
    this.peer?.close();
    this.peer = null;
    for (const track of this.microphone?.getTracks() ?? []) track.stop();
    this.microphone = null;
    this.player.srcObject = null;
    this.remoteStream.set(null);
    this.sessionId = null;
  }
}
