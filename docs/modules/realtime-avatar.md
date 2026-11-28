# Realtime Avatar

Owner: Burak Ayaz. Code lives in `apps/web/src/app/core/avatar/`.

The interview displays the avatar preset from the case’s public door note. The room passes the preset to `RealtimeAvatar` and sends the selected case ID with the call offer so the server uses the case persona’s voice configuration. Cases without an assigned avatar use Harold in the frontend. The GLB models are served from `apps/web/public/avatars/`. Angular serves the HeadAudio worklet and English model from `apps/web/public/headaudio/` in development and production. The files come from HeadAudio 1.1.0. Update them and the included license when updating the package version.

The interview passes `RealtimeCall.remoteStream()` to the standalone `RealtimeAvatar` component. Its scoped `AvatarViewer` service loads TalkingHead and attaches the audio track to the HeadAudio worklet for mouth shapes and speech gestures. The call service owns audible playback. Ending the call disconnects the analysis source and clears the mouth shapes. The viewer releases its audio context and WebGL resources when destroyed. The room displays a static portrait and keeps voice available if the viewer cannot load.

The transparent TalkingHead canvas sits above the consultation-room image in `apps/web/public/consultation-room-2.png`. The stage center-crops the image to fill the frame, and a centered spinner overlays both layers while the avatar loads, and a static portrait appears if loading fails. The interview uses a fixed upper-body view and disables camera zoom, rotation, and panning to keep the avatar aligned with the room.

The avatar's face follows the patient's mood: `RealtimeCall.mood` (from the SSE mood stream) goes to `RealtimeAvatar [mood]`, and `AvatarViewer.setMood` maps it to TalkingHead (neutral → `neutral`, anxious → `fear`, sad → `sad`, irritated → `angry`, relieved → `happy`; TalkingHead throws on anything else).

The case cards, door note and feedback show the case default avatar's portrait; the door note hides the avatar choice. The interview fallback still shows the portrait. The interview room points the component's `--stage` and `--wash` variables at the dark `--stage-*` tokens and sets `--avatar-height` to fill the focus-mode stage.

The web package's `prestart` script annotates TalkingHead's optional language-loader import with `@vite-ignore`. This keeps Vite from warning about the computed path while leaving its other diagnostics enabled. The consultation uses HeadAudio for lip sync.

## Voice profiles

The server uses the avatar’s age and gender cues in `apps/api/src/avatars/avatar-profiles.ts` to choose a built-in voice. The same file decides which avatars fit a case: same sex and age within 15 years (the mother, 18–50, for infant cases), or the closest same-sex avatar when none is that close. The door note offers only fitting avatars, and the API rejects others. Ages over 50 use the older profile. The voice stays fixed for the call.

| Avatars | Intended sound | Voice |
|---|---|---|
| Angela | Older female | `sage` |
| Harold | Older male | `cedar` |
| Conor | Younger male | `echo` |
| Jane, Lily, Nicole, Victoria | Younger female | `marin` |
