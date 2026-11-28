import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const talkingHead = fileURLToPath(import.meta.resolve('@met4citizen/talkinghead'));
const source = await readFile(talkingHead, 'utf8');

// The avatar uses HeadAudio, so TalkingHead's optional language loader is idle.
const patched = source.replace('import(moduleName).then(', 'import(/* @vite-ignore */ moduleName).then(');
if (patched !== source) await writeFile(talkingHead, patched);
