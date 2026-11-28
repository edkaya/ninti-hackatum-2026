import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import type { HeadAudio } from '@met4citizen/headaudio/dist/headaudio.min.mjs';
import type { AvatarName, Mood } from '@ninti/shared';
import type { AvatarConfig, TalkingHead } from '@met4citizen/talkinghead';
import { avatarPreset } from './avatar-presets';

// TalkingHead throws on any mood outside its own set.
const avatarMoods: Record<Mood, AvatarConfig['avatarMood']> = {
  neutral: 'neutral',
  anxious: 'fear',
  sad: 'sad',
  irritated: 'angry',
  relieved: 'happy',
};

@Injectable()
export class AvatarViewer {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private head?: TalkingHead;
  private lipSync?: HeadAudio;
  private source?: MediaStreamAudioSourceNode;
  private readonly mouthShapes = new Set<string>();

  readonly loading = signal(true);
  readonly ready = signal(false);
  readonly message = signal('Loading patient avatar…');

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.setStream(null);
      // showAvatar can finish creating resources after an in-progress load.
      if (!this.loading()) this.dispose();
    });
  }

  async initialize(container: HTMLElement, presetName: AvatarName): Promise<void> {
    try {
      const { TalkingHead } = await import('@met4citizen/talkinghead');
      if (this.destroyRef.destroyed) return;

      const head = new TalkingHead(container, {
        cameraView: 'upper',
        cameraZoomEnable: false,
        cameraRotateEnable: false,
        cameraPanEnable: false,
        lipsyncModules: [],
      });
      this.head = head;
      const preset = avatarPreset(presetName);
      await head.showAvatar({
        ...structuredClone(preset),
        url: new URL(preset.url, this.document.baseURI).href,
      });
      if (this.destroyRef.destroyed) return;

      await this.initializeLipSync(head);
      if (this.destroyRef.destroyed) return;
      this.ready.set(true);
      this.message.set('');
    } catch (error) {
      if (!this.destroyRef.destroyed) {
        console.error('Could not initialize the patient avatar', error);
        this.message.set('The 3D avatar is unavailable. You can still speak with the patient.');
      }
      this.dispose();
    } finally {
      this.loading.set(false);
      if (this.destroyRef.destroyed) this.dispose();
    }
  }

  private async initializeLipSync(head: TalkingHead): Promise<void> {
    try {
      const { HeadAudio } = await import('@met4citizen/headaudio/dist/headaudio.min.mjs');
      if (this.destroyRef.destroyed) return;
      const assets = new URL('headaudio/', this.document.baseURI);
      await head.audioCtx.audioWorklet.addModule(new URL('headworklet.min.mjs', assets));
      if (this.destroyRef.destroyed) return;

      const lipSync = new HeadAudio(head.audioCtx, { visemeMinMs: 120 });
      this.lipSync = lipSync;
      await lipSync.loadModel(new URL('model-en-mixed.bin', assets).href);
      if (this.destroyRef.destroyed) return;

      lipSync.onvalue = (key, value) => {
        if (!this.source) return;
        const shape = head.mtAvatar[key];
        if (shape) {
          this.mouthShapes.add(key);
          Object.assign(shape, { newvalue: value, needsUpdate: true });
        }
      };
      lipSync.onstarted = () => {
        if (!this.source) return;
        head.lookAtCamera(500);
        head.speakWithHands();
      };
      head.opt.update = (delta) => lipSync.update(delta);
    } catch (error) {
      this.lipSync?.port.close();
      this.lipSync = undefined;
      if (!this.destroyRef.destroyed) console.warn('Could not initialize avatar lip sync', error);
    }
  }

  resumeAudio(): void {
    const context = this.head?.audioCtx;
    if (context?.state === 'suspended') {
      void context.resume().catch((error: unknown) => {
        console.warn('Could not resume avatar lip sync', error);
      });
    }
  }

  setMood(mood: Mood): void {
    this.head?.setMood(avatarMoods[mood]);
  }

  setStream(stream: MediaStream | null): void {
    this.source?.disconnect();
    this.source = undefined;
    const head = this.head;
    if (!head) return;
    for (const key of this.mouthShapes) {
      const shape = head.mtAvatar[key];
      if (shape) Object.assign(shape, { newvalue: 0, needsUpdate: true });
    }
    this.mouthShapes.clear();

    if (!stream?.getAudioTracks().length || !this.lipSync) return;
    // The call service already plays this track; HeadAudio only analyses it.
    const source = head.audioCtx.createMediaStreamSource(stream);
    source.connect(this.lipSync);
    this.source = source;
    this.resumeAudio();
  }

  private dispose(): void {
    this.lipSync?.port.close();
    this.lipSync = undefined;
    const head = this.head;
    this.head = undefined;
    if (!head) return;
    head.dispose();
    if (head.audioCtx.state !== 'closed') void head.audioCtx.close();
  }
}
