import { DOCUMENT } from '@angular/common';
import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import type { HeadAudio } from '@met4citizen/headaudio/dist/headaudio.min.mjs';
import type { AvatarName } from '@ninti/shared';
import type { TalkingHead } from '@met4citizen/talkinghead';
import { avatarPreset, defaultAvatar, isAvatarName } from './avatar-presets';

@Injectable()
export class AvatarViewer {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private head?: TalkingHead;
  private lipSync?: HeadAudio;
  private source?: MediaStreamAudioSourceNode;
  private readonly mouthShapes = new Set<string>();

  readonly selected = signal<AvatarName>(defaultAvatar);
  readonly loading = signal(true);
  readonly canSelect = signal(false);
  readonly message = signal('Loading patient avatar…');

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.setStream(null);
      // showAvatar can finish creating resources after an in-progress load.
      if (!this.loading()) this.dispose();
    });
  }

  async initialize(container: HTMLElement, initialAvatar = defaultAvatar): Promise<void> {
    try {
      const [{ TalkingHead }, { HeadAudio }] = await Promise.all([
        import('@met4citizen/talkinghead'),
        import('@met4citizen/headaudio/dist/headaudio.min.mjs'),
      ]);
      if (this.destroyRef.destroyed) return;

      const head = new TalkingHead(container, {
        cameraView: 'upper',
        cameraZoomEnable: true,
        lipsyncModules: [],
      });
      this.head = head;
      this.selected.set(initialAvatar);
      await this.showAvatar(initialAvatar);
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
        if (this.source) {
          head.lookAtCamera(500);
          head.speakWithHands();
        }
      };
      head.opt.update = (delta) => lipSync.update(delta);
      this.canSelect.set(true);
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

  async select(name: string): Promise<void> {
    if (!this.canSelect() || this.loading() || !isAvatarName(name) || name === this.selected())
      return;
    const previous = this.selected();
    this.loading.set(true);
    this.selected.set(name);
    this.message.set(`Loading ${name}…`);
    try {
      await this.showAvatar(name);
      this.message.set('');
    } catch (error) {
      console.error('Could not switch the patient avatar', error);
      this.selected.set(previous);
      this.message.set(`Could not load ${name}. Choose another avatar to try again.`);
    } finally {
      this.loading.set(false);
      if (this.destroyRef.destroyed) this.dispose();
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

  private async showAvatar(name: AvatarName): Promise<void> {
    const preset = avatarPreset(name);
    if (!this.head) throw new Error('The avatar viewer is not initialized.');
    await this.head.showAvatar({
      ...structuredClone(preset),
      url: new URL(preset.url, this.document.baseURI).href,
    });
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
