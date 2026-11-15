# Sound sources

The Workout screen can play two short sound effects once the user turns sound on. Both Sound_Clips are CC0 (public domain dedication), so they are free to redistribute inside the MIT-licensed Repository. The Site plays no music.

The Site loads only the copies in `public/assets/sounds/`. App code never creates or edits these files (ADR 0004); the Builder delivers them.

## Sound_Clips

One row per Sound_Clip. Every field is required. The licence is exactly `CC0-1.0`, the duration is in seconds (greater than 0 and at most 2.0), and the change column says `none` when the file was not changed. Each file is an MP3 of at most 50 KB.

| File name | Title | Author | Source URL | Licence | Duration (s) | Change |
|---|---|---|---|---|---|---|
| set_confirmed.mp3 | Set confirmed chime | Spooky Coach project (synthesized) | https://github.com/newzaungo3/kiroween_exercise_app | CC0-1.0 | 0.52 | none |
| candy_pop.mp3 | Candy pop sparkle | Spooky Coach project (synthesized) | https://github.com/newzaungo3/kiroween_exercise_app | CC0-1.0 | 0.81 | none |

Both clips are original synthesized sounds, dedicated to CC0 at the user's request.
