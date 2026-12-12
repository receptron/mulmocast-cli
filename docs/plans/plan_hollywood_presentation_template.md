# Hollywood-style presentation template (#1683)

## Goal

A prompt template that makes a business presentation with the sound design of a Hollywood trailer: sub-bass booms, a braam, risers and whooshes. The sounds are JingleScript scores in each beat's `soundEffects`, so no audio file has to be found, downloaded or licensed.

## Changes

- `assets/templates/hollywood_presentation.json`: the prompt. It is the business template (textSlide, markdown, mermaid, chart) plus rules for where each sound goes: the braam and the sub drop on the opening, the sub riser into the boom on the key reveal (cue `hit` on the second the point is spoken), the dread drone with a heartbeat under problem beats (`duration` about the beat's narration, volume 0.3–0.5), a whoosh on new sections, the temple bell with a sub on the close; sounds on at most about half the beats, quiet before a big hit, volume 0.3–0.8.
- `scripts/templates/hollywood_presentation.json`: a seven-beat sample that uses every sound once and leaves one beat silent. The LLM copies the scores, with their instrument definitions, from it.
- `src/data/*`: regenerated with `yarn template`.
- Needs `jinglescript` 1.7.0 or newer (`heartbeat` and `gong`); main already requires `^1.8.0` (#1684).
- A test checks every JingleScript score in `scripts/templates` with `validateJingleScores`, so a template cannot ship a score the audio step would reject.
- README: the template appears in the CLI `--template` choices.

## Decisions

- A new template instead of changing business, vision or html: what existing users get from those does not change.
- The low sounds (sub drop, braam, sub riser, dread drone) are custom instruments built from blocks in the score, not new built-ins in JingleScript, so they need no JingleScript release and the LLM can adjust them.
- Each score carries its own instrument definitions: scores are rendered one by one and cached by their hash.

## Not done

- No end-to-end `yarn movie` of the template: it needs TTS and an LLM key. The sounds were rendered on their own with JingleScript 1.8.0, and their loudness against narration has not been heard.
