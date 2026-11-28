declare module '@met4citizen/headaudio/dist/headaudio.min.mjs' {
  export class HeadAudio extends AudioWorkletNode {
    constructor(context: AudioContext, options: { visemeMinMs: number });
    loadModel(url: string): Promise<void>;
    update(delta: number): void;
    onvalue: (key: string, value: number) => void;
    onstarted: () => void;
  }
}
