import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import type { AvatarName, CallEvent, CoverageAreaId, CoverageState, CueEvent, InterviewRecord, Mood, PersonalityId, RealtimeCallAnswer, RealtimeCallOffer, StudentSignal, TranscriptEvent } from '@ninti/shared';
import { noCoverage, noTally } from '../attempt/coverage-areas';
import { firstValueFrom } from 'rxjs';

export type CallStatus = 'idle' | 'connecting' | 'connected' | 'ended' | 'error';

@Injectable({ providedIn: 'root' })
export class RealtimeCall {
  private readonly http = inject(HttpClient);
  private readonly player = new Audio();
  private attempt = 0;
  private peer: RTCPeerConnection | null = null;
  private microphone: MediaStream | null = null;
  private sessionId: string | null = null;
  private events: EventSource | null = null;

  readonly status = signal<CallStatus>('idle');
  readonly error = signal<string | null>(null);
  readonly muted = signal(false);
  /** The patient's voice. The avatar's lip sync will consume this stream. */
  readonly remoteStream = signal<MediaStream | null>(null);
  /** The patient's current mood, for the avatar's face. Null outside a call. */
  readonly mood = signal<Mood | null>(null);
  /** The gate's trust level (0–4). Null outside a call. */
  readonly trust = signal<number | null>(null);
  /** The conversation so far, for captions: one entry per line, patient lines grow while she speaks. */
  readonly transcript = signal<TranscriptEvent[]>([]);
  /** Which history areas the patient has answered, from the server; never what is left. */
  readonly coverage = signal<Record<CoverageAreaId, CoverageState>>(noCoverage);
  /** Communication moments (the student's words and the signals heard), oldest first, and the running tally. */
  readonly cues = signal<CueEvent[]>([]);
  readonly tally = signal<Record<StudentSignal, number>>(noTally);

  async start(avatar?: AvatarName, caseId?: string, personalityId?: PersonalityId, microphoneId?: string): Promise<void> {
    if (this.status() === 'connecting' || this.status() === 'connected') return;
    const attempt = ++this.attempt;
    this.status.set('connecting');
    this.error.set(null);
    try {
      if (!navigator.mediaDevices) {
        throw new Error('Microphone access requires a secure page or localhost.');
      }
      const microphone = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          ...(microphoneId ? { deviceId: { exact: microphoneId } } : {}),
        },
        video: false,
      });
      if (attempt !== this.attempt) {
        for (const track of microphone.getTracks()) track.stop();
        return;
      }
      this.microphone = microphone;
      const peer = new RTCPeerConnection();
      this.peer = peer;
      peer.ontrack = ({ streams: [stream] }) => {
        if (stream && attempt === this.attempt) this.play(stream, attempt);
      };
      peer.onconnectionstatechange = () => {
        if (attempt === this.attempt) this.onConnectionState(peer.connectionState, attempt);
      };
      for (const track of this.microphone.getAudioTracks()) peer.addTrack(track, this.microphone);

      await peer.setLocalDescription(await peer.createOffer());
      if (attempt !== this.attempt) return;
      const offer: RealtimeCallOffer = {
        offerSdp: peer.localDescription?.sdp ?? '',
        avatar,
        caseId,
        personalityId,
      };
      const answer = await firstValueFrom(
        this.http.post<RealtimeCallAnswer>('/api/realtime/calls', offer),
      );
      if (attempt !== this.attempt) {
        await this.release(answer.sessionId);
        return;
      }
      this.sessionId = answer.sessionId;
      this.listen(answer.sessionId, attempt);
      await peer.setRemoteDescription({ type: 'answer', sdp: answer.answerSdp });
    } catch (error) {
      await this.fail(error, attempt);
    }
  }

  toggleMute(): void {
    if (!this.microphone || this.status() !== 'connected') return;
    const muted = !this.muted();
    for (const track of this.microphone.getAudioTracks()) track.enabled = !muted;
    this.muted.set(muted);
  }

  async finish(notes: string): Promise<InterviewRecord | null> {
    const sessionId = this.sessionId;
    if (!sessionId) {
      await this.end();
      return null;
    }
    this.attempt++;
    for (const track of this.microphone?.getAudioTracks() ?? []) track.enabled = false;
    try {
      return await firstValueFrom(
        this.http.post<InterviewRecord>(`/api/realtime/calls/${sessionId}/finish`, { notes }),
      );
    } catch {
      await this.release(sessionId);
      return null;
    } finally {
      this.teardown();
      this.status.set('ended');
    }
  }

  async end(): Promise<void> {
    const sessionId = this.sessionId;
    this.teardown();
    this.error.set(null);
    this.status.set('ended');
    if (sessionId) await this.release(sessionId);
  }

  private listen(sessionId: string, attempt: number): void {
    if (typeof EventSource === 'undefined') return;
    const events = new EventSource(`/api/realtime/calls/${sessionId}/events`);
    this.events = events;
    events.onmessage = ({ data }: MessageEvent<string>) => {
      if (attempt !== this.attempt) return;
      const event = JSON.parse(data) as CallEvent;
      if (event.type === 'mood') {
        this.mood.set(event.mood);
        this.trust.set(event.trust);
      }
      else if (event.type === 'coverage') this.coverage.set(event.areas);
      else if (event.type === 'cue') {
        this.cues.update((cues) => [...cues, event]);
        this.tally.set(event.tally);
      }
      else if (event.type === 'transcript') {
        this.transcript.update((lines) => {
          const index = lines.findIndex((line) => line.id === event.id);
          return index === -1 ? [...lines, event] : lines.map((line, i) => (i === index ? event : line));
        });
      }
    };
    // The server ends the stream with the call; the mood is cosmetic, so never retry or fail the call over it.
    events.onerror = () => events.close();
  }

  private play(stream: MediaStream, attempt: number): void {
    this.remoteStream.set(stream);
    this.player.srcObject = stream;
    this.player.play().catch((error: unknown) => this.fail(error, attempt));
  }

  private onConnectionState(state: RTCPeerConnectionState, attempt: number): void {
    if (state === 'connected' && this.status() === 'connecting') {
      this.status.set('connected');
      // Greet only once media flows; an earlier greeting would be spoken into a half-open connection.
      if (this.sessionId) {
        firstValueFrom(
          this.http.post(`/api/realtime/calls/${this.sessionId}/greeting`, null),
        ).catch((error: unknown) => this.fail(error, attempt));
      }
    } else if (state === 'failed') {
      void this.fail(new Error('The audio connection failed.'), attempt);
    }
  }

  private async fail(error: unknown, attempt: number): Promise<void> {
    if (attempt !== this.attempt) return;
    const sessionId = this.sessionId;
    this.teardown();
    const denied = error instanceof DOMException && error.name === 'NotAllowedError';
    this.error.set(denied ? 'Microphone access was denied. Allow it in your browser, then reconnect.' :
      error instanceof Error ? error.message : 'The call could not be connected.');
    this.status.set('error');
    if (sessionId) await this.release(sessionId);
  }

  private async release(sessionId: string): Promise<void> {
    await firstValueFrom(this.http.delete(`/api/realtime/calls/${sessionId}`)).catch(
      () => undefined,
    );
  }

  private teardown(): void {
    this.attempt++;
    this.peer?.close();
    this.peer = null;
    this.events?.close();
    this.events = null;
    this.mood.set(null);
    this.trust.set(null);
    this.transcript.set([]);
    this.coverage.set(noCoverage);
    this.cues.set([]);
    this.tally.set(noTally);
    for (const track of this.microphone?.getTracks() ?? []) track.stop();
    this.microphone = null;
    this.player.srcObject = null;
    this.remoteStream.set(null);
    this.muted.set(false);
    this.sessionId = null;
  }
}
