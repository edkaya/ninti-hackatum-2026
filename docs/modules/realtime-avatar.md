# Realtime Avatar

Owner: Burak Ayaz. Code lives in `apps/web/src/app/core/avatar/`.

The consultation shows Harold by default and offers the seven presets from the original Angular avatar project. Students can switch avatars between calls. The GLB models are served from `apps/web/public/avatars/`. Angular serves the HeadAudio worklet and English model from `apps/web/public/headaudio/` in development and production. The files come from HeadAudio 1.1.0. Update them and the included license when updating the package version.

The interview passes `RealtimeCall.remoteStream()` to the standalone `RealtimeAvatar` component. Its scoped `AvatarViewer` service loads TalkingHead and attaches the audio track to the HeadAudio worklet for mouth shapes and speech gestures. The existing call service owns audible playback. Ending the call disconnects the analysis source and clears the mouth shapes. The viewer releases its audio context and WebGL resources when destroyed. Voice remains available if the viewer cannot load.

The web package's `prestart` script annotates TalkingHead's optional language-loader import with `@vite-ignore`. This keeps Vite from warning about the computed path while leaving its other diagnostics enabled. The consultation uses HeadAudio for lip sync.
