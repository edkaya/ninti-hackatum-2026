# Realtime Avatar

Owner: Burak Ayaz. Code lives in `apps/web/src/app/core/avatar/`.

The interview displays the avatar preset from the case’s public door note. The room passes the preset to `RealtimeAvatar` and sends the selected case ID with the call offer so the server uses the case persona’s voice configuration. Cases without an assigned avatar use Harold in the frontend. The GLB models are served from `apps/web/public/avatars/`. Angular serves the HeadAudio worklet and English model from `apps/web/public/headaudio/` in development and production. The files come from HeadAudio 1.1.0. Update them and the included license when updating the package version.

The interview passes `RealtimeCall.remoteStream()` to the standalone `RealtimeAvatar` component. Its scoped `AvatarViewer` service loads TalkingHead and attaches the audio track to the HeadAudio worklet for mouth shapes and speech gestures. The call service owns audible playback. Ending the call disconnects the analysis source and clears the mouth shapes. The viewer releases its audio context and WebGL resources when destroyed. The room displays a static portrait and keeps voice available if the viewer cannot load.

The case library, door note, and interview fallback display transparent portraits over the same light background.

The web package's `prestart` script annotates TalkingHead's optional language-loader import with `@vite-ignore`. This keeps Vite from warning about the computed path while leaving its other diagnostics enabled. The consultation uses HeadAudio for lip sync.

## Voice profiles

The server uses the case persona’s configured voice when present. Otherwise, it uses the avatar’s age and gender cues in `apps/api/src/realtime/persona/avatar-voice.ts` to choose a built-in voice. Ages over 50 use the older profile. The voice stays fixed for the call.

| Avatars | Intended sound | Voice |
|---|---|---|
| Angela | Older female | `sage` |
| Harold | Older male | `cedar` |
| Conor | Younger male | `echo` |
| Jane, Lily, Nicole, Victoria | Younger female | `marin` |
