# Realtime Avatar

Owner: Burak Ayaz. Code lives in `apps/web/src/app/core/avatar/`.

The consultation preselects the **case persona's avatar** (`Persona.avatar`, from the selected case’s door-note endpoint or `GET /api/patient` for the default, via `core/patient/current-patient.ts` and the `preferred` input of `RealtimeAvatar`), so face, voice and the patient's name and age match. The consultation hides the avatar picker and lets the server use the case persona’s voice configuration. The GLB models are served from `apps/web/public/avatars/`. Angular serves the HeadAudio worklet and English model from `apps/web/public/headaudio/` in development and production. The files come from HeadAudio 1.1.0. Update them and the included license when updating the package version.

The interview passes `RealtimeCall.remoteStream()` to the standalone `RealtimeAvatar` component. Its scoped `AvatarViewer` service loads TalkingHead and attaches the audio track to the HeadAudio worklet for mouth shapes and speech gestures. The existing call service owns audible playback. Ending the call disconnects the analysis source and clears the mouth shapes. The viewer releases its audio context and WebGL resources when destroyed. Voice remains available if the viewer cannot load.

The web package's `prestart` script annotates TalkingHead's optional language-loader import with `@vite-ignore`. This keeps Vite from warning about the computed path while leaving its other diagnostics enabled. The consultation uses HeadAudio for lip sync.

## Voice profiles

The consultation sends the selected avatar when opening the call. The server uses the age and gender cues in `apps/api/src/realtime/persona/avatar-voice.ts` to choose a built-in voice. Ages over 50 use the older profile. To customize an individual avatar, add a `voice` override to its entry. The voice stays fixed for the call.

| Avatars | Intended sound | Voice |
|---|---|---|
| Angela | Older female | `sage` |
| Harold | Older male | `cedar` |
| Conor | Younger male | `echo` |
| Jane, Lily, Nicole, Victoria | Younger female | `marin` |
