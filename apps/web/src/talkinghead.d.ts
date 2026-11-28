declare module '@met4citizen/talkinghead' {
  export interface AvatarConfig {
    url: string;
    body: 'F' | 'M';
    avatarMood: 'neutral' | 'happy' | 'angry' | 'sad' | 'fear' | 'disgust' | 'love' | 'sleep';
    baseline?: Record<string, number>;
    retarget?: Record<string, unknown>;
    modelDynamicBones?: readonly unknown[];
  }

  export class TalkingHead {
    constructor(
      container: HTMLElement,
      options: {
        cameraView: 'upper';
        cameraZoomEnable: boolean;
        cameraRotateEnable: boolean;
        cameraPanEnable: boolean;
        lipsyncModules: string[];
      },
    );
    showAvatar(avatar: AvatarConfig): Promise<void>;
    readonly audioCtx: AudioContext;
    readonly mtAvatar: Record<string, { newvalue: number | null; needsUpdate: boolean }>;
    readonly opt: { update?: (delta: number) => void };
    lookAtCamera(duration: number): void;
    speakWithHands(): void;
    setMood(mood: AvatarConfig['avatarMood']): void;
    dispose(): void;
  }
}
