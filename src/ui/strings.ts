/**
 * Strings_Module: the single source of every user-facing string in the Site.
 *
 * Strings are grouped by Locale. The English Locale (`en`) is the reference:
 * its keys define the set of string identifiers. A new Locale (for example
 * Thai, `th`) is added inside this file only, through `defineLocale`, with no
 * changes to component files.
 *
 * This file imports nothing from the project.
 */

// Reference Locale. Its keys define the set of string identifiers.
const en = {
  'app.name': 'Spooky Coach',
  'app.description': 'A skeleton Coach who shows you every Exercise from every angle.',

  'home.title': 'Spooky Coach',
  'home.tagline': 'Rattle your bones with a skeleton Coach.',
  'home.nav.label': 'Spooky Coach sections',
  'home.candy.loading': 'Counting your Candy…',
  'home.candy.balance': 'Candy balance: {candy}',
  'home.candy.welcome': 'Welcome gift: {candy} Candy from the Coach.',

  'progress.unavailable':
    'This browser cannot keep your Candy. It will be forgotten when you leave this page.',

  'resume.loading': 'Looking for an unfinished Workout…',
  'resume.heading': 'An unfinished Workout is waiting',
  'resume.text': '{routine}: {exercise}, Set {number} of {count}. Candy earned so far: {candy}.',
  'resume.text.rest':
    '{routine}: resting before {exercise}, Set {number} of {count}. Candy earned so far: {candy}.',
  'resume.awayNote': 'The time you were away does not count.',
  'resume.question': 'Resume or Discard?',
  'resume.resume': 'Resume the Workout',
  'resume.discard': 'Discard the Workout',
  'resume.discard.hint':
    'Discard ends the Workout as abandoned. The Candy for the Sets you confirmed still counts.',
  'resume.discarded': 'The Workout was recorded as abandoned. Candy for the confirmed Sets: {candy}.',

  'history.loading': 'Opening the book of past Workouts…',
  'history.total': 'Total Candy earned: {candy}',
  'history.list.label': 'Past Workouts, newest first',
  'history.empty': 'No Workouts yet. Start a Routine and your Workouts will be written here.',
  'history.empty.link': 'Choose a Routine',
  'history.entry.unknownRoutine': 'A Routine that has left the crypt',

  'section.exercises.name': 'Exercises',
  'section.exercises.title': 'Exercises · Spooky Coach',

  'section.stretches.name': 'Stretches',
  'section.stretches.title': 'Stretches · Spooky Coach',

  'section.routines.name': 'Routines',
  'section.routines.title': 'Routines · Spooky Coach',

  'section.crypt.name': 'Crypt',
  'section.crypt.title': 'Crypt · Spooky Coach',

  'section.history.name': 'History',
  'section.history.title': 'History · Spooky Coach',

  'common.backHome': 'Back to the home screen',

  'notFound.heading': 'Lost in the fog',
  'notFound.message': 'No page haunts this address. Head back to the home screen.',
  'notFound.title': 'Page not found · Spooky Coach',

  'exercise.title': '{exercise} · Spooky Coach',
  'exercise.backToList': 'Back to Exercises',
  'exercise.backToStretches': 'Back to Stretches',
  'exercise.alsoKnownAs': 'Also known as {realName}',
  'exercise.facts.targetReps': 'Target reps',
  'exercise.facts.targetSeconds': 'Target seconds',
  'exercise.facts.realName': 'Everyday name',
  'exercise.facts.difficulty': 'Difficulty',
  'exercise.facts.muscleGroups': 'Muscle groups',
  'exercise.steps.heading': 'How to do it',
  'exercise.cues.heading': 'Focus on',
  'exercise.safetyNotes.heading': 'Stay safe',

  'pager.label': 'Previous and next',
  'pager.previous': 'Previous: {exercise}',
  'pager.next': 'Next: {exercise}',

  'safety.heading': 'A word from your Coach',
  'safety.coachMessage':
    "{coach} here. I demonstrate every Exercise, but I can't see you and I can't check your form. Listen to your body and stop if anything hurts.",

  'coach.defaultName': 'Bones',
  'coachColor.bone.name': 'Bone White',
  'coachColor.ash.name': 'Grave Ash',
  'coachColor.moonlight.name': 'Moonlight Blue',
  'coachColor.ember.name': 'Ember Orange',
  'coachColor.slime.name': 'Slime Green',
  'coachColor.witch.name': 'Witch Purple',
  'accessory.glowingEyes.name': 'Glowing eyes',
  'accessory.witchHat.name': 'Witch hat',
  'accessory.pumpkinHead.name': 'Pumpkin head',

  'crypt.loading': 'Opening the Crypt…',
  'crypt.intro':
    '{coach} rests here between Workouts. Equip a Coach color and Accessories, and preview anything before you Unlock it.',
  'crypt.balance': 'Candy balance: {candy}',
  'crypt.preview.note': 'Previewing. Nothing is kept until you Unlock it.',
  'crypt.preview.stop': 'Stop previewing',
  'crypt.name.heading': 'Coach name',
  'crypt.name.label': "Your Coach's name",
  'crypt.name.hint':
    'Free to change. Up to {count} letters, numbers, spaces, hyphens, apostrophes or full stops. Leave it empty to use {coach}.',
  'crypt.name.save': 'Save the Coach name',
  'crypt.name.invalid':
    'Use 1 to {count} letters, numbers, spaces, hyphens, apostrophes or full stops.',
  'crypt.colors.heading': 'Coach colors',
  'crypt.accessories.heading': 'Accessories',
  'crypt.option.free': 'Free',
  'crypt.option.unlocked': 'Unlocked',
  'crypt.option.price': '{price} Candy',
  'crypt.option.equipped': 'Equipped',
  'crypt.option.hiddenBy': 'Hidden under the {accessory} while both are on.',
  'crypt.equip': 'Equip {option}',
  'crypt.preview': 'Preview {option}',
  'crypt.unlock': 'Unlock {option} for {price} Candy',
  'crypt.needMore': '{count} more Candy needed',
  'crypt.announce.unlocked': '{option} unlocked. Candy balance: {candy}.',
  'crypt.announce.short': 'Not enough Candy for {option} yet: {count} more needed.',
  'crypt.announce.equipped': '{option} equipped.',
  'crypt.announce.unequipped': '{option} taken off.',
  'crypt.announce.named': 'Your Coach is now called {coach}.',
  'viewer.accessories.failed':
    'The Accessories could not load, so the Coach is shown without them.',
  'viewer.fallback.look':
    'These pictures show the Coach without its Coach color and Accessories.',

  'difficulty.beginner.name': 'Beginner',
  'difficulty.intermediate.name': 'Intermediate',
  'difficulty.advanced.name': 'Advanced',

  'muscleGroup.quads.name': 'Quads',
  'muscleGroup.glutes.name': 'Glutes',
  'muscleGroup.core.name': 'Core',
  'muscleGroup.shoulders.name': 'Shoulders',
  'muscleGroup.calves.name': 'Calves',
  'muscleGroup.chest.name': 'Chest',
  'muscleGroup.triceps.name': 'Triceps',
  'muscleGroup.obliques.name': 'Obliques',
  'muscleGroup.hamstrings.name': 'Hamstrings',
  'muscleGroup.back.name': 'Back',

  'routine.graveyardShift.name': 'Graveyard Shift',
  'routine.witchingHour.name': 'Witching Hour',
  'routine.moonlightStretch.name': 'Moonlight Stretch',

  'routine.title': '{routine} · Spooky Coach',
  'routine.length.one': 'About {minutes} minute',
  'routine.length.other': 'About {minutes} minutes',
  'routine.count.exercises.one': '{count} Exercise',
  'routine.count.exercises.other': '{count} Exercises',
  'routine.count.stretches.one': '{count} Stretch',
  'routine.count.stretches.other': '{count} Stretches',
  'routine.sets.one': '{count} Set',
  'routine.sets.other': '{count} Sets',
  'routine.target.reps': '{reps} reps',
  'routine.target.seconds': '{seconds} seconds',
  'routine.rest': 'Rest {seconds} seconds',
  'routine.detail.back': 'Back to Routines',
  'routine.detail.steps.heading': 'Exercises',
  'routine.detail.coolDown.heading': 'Cool-down',
  'routine.detail.start': 'Start this Workout',

  'workout.title': 'Workout: {routine} · Spooky Coach',
  'workout.start': 'Start the Workout',
  'workout.preparing.back': 'Back to the Routine',
  'workout.set.of': 'Set {number} of {count}',
  'workout.set.position': 'Set {position} of {total} in this Workout',
  'workout.set.targetReps': 'Target: {reps} reps',
  'workout.set.targetSeconds': 'Target: {seconds} seconds',
  'workout.reps.label': 'Reps you did',
  'workout.reps.fewer': 'One fewer rep',
  'workout.reps.more': 'One more rep',
  'workout.reps.invalid': 'Enter a whole number from 0 to 200.',
  'workout.timer.set': 'Time left',
  'workout.timer.rest': 'Rest time left',
  'workout.timer.format': '{minutes}:{seconds}',
  'workout.set.finished': 'This Set is finished. Confirm it when you are ready.',
  'workout.confirm': 'Confirm this Set',
  'workout.rest.heading': 'Rest',
  'workout.rest.next': 'Next: {exercise}, Set {number} of {count}, {target}',
  'workout.announce.set': 'Set {number} of {count}: {exercise}',
  'workout.announce.rest': 'Rest. Next: {exercise}',
  'workout.announce.summary': 'Workout finished',
  'workout.pause': 'Pause the Workout',
  'workout.resume': 'Resume',
  'workout.skipSet': 'Skip this Set',
  'workout.skipRest': 'Skip Rest',
  'workout.quit': 'Quit the Workout',
  'workout.paused.heading': 'Workout paused',
  'workout.paused.user': 'You paused the Workout. The timer and the Coach are stopped.',
  'workout.paused.auto':
    'The Workout paused because this page was hidden. The timer and the Coach are stopped.',
  'workout.paused.restored':
    'Welcome back. The Workout is paused where you left it. The time you were away does not count.',
  'workout.dialog.cancel': 'Keep going',
  'workout.skipSet.dialog.heading': 'Skip this Set?',
  'workout.skipSet.dialog.text':
    'A skipped Set earns 0 Candy, and the {bonus} Candy for finishing every Set is lost for this Workout.',
  'workout.skipSet.dialog.confirm': 'Skip the Set',
  'workout.quit.dialog.heading': 'Quit the Workout?',
  'workout.quit.dialog.text':
    'The Workout ends now. The summary shows the Candy for the Sets you confirmed. The {bonus} Candy for finishing every Set is lost.',
  'workout.quit.dialog.confirm': 'Quit now',
  'workout.announce.paused.user': 'Workout paused.',
  'workout.announce.paused.auto': 'Workout paused because the page was hidden.',
  'workout.announce.paused.restored': 'Workout restored and paused.',
  'workout.announce.resumed': 'Workout resumed. {next}',
  'workout.announce.skippedSet': 'Set skipped. Now: {next}',
  'workout.announce.skippedRest': 'Rest ended. Now: {next}',
  'workout.announce.ended': 'Workout ended',

  'summary.heading': 'Workout finished',
  'summary.outcome': 'Workout outcome: {outcome}',
  'summary.outcome.completed': 'Completed',
  'summary.setsConfirmed': 'Sets confirmed: {count}',
  'summary.setsSkipped': 'Sets skipped: {count}',
  'summary.activeTime': 'Active time: {time}',
  'summary.candy': 'Candy earned: {candy}',
  // Added by the candy-burst-and-sound ticket.
  'workout.burst.candy': '+{candy}',
  'workout.announce.candy': '{candy} Candy earned. {next}',
  'workout.announce.candyBonus':
    '{candy} Candy earned. Every Set confirmed, Cool-down included: {bonus} Candy bonus earned. {next}',
  'summary.bonusMoment': 'You confirmed every Set, Cool-down included, and earned the {bonus} Candy bonus.',
  'workout.sound.name': 'Sound effects',
  'workout.sound.on': 'on',
  'workout.sound.off': 'off',
  'summary.backToRoutine': 'Back to the Routine',
  'summary.heading.ended': 'Workout ended',
  'summary.outcome.partial': 'Partial',
  'summary.outcome.abandoned': 'Abandoned',
  'summary.setsNotReached': 'Sets not reached: {count}',
  'summary.noBonus': 'The {bonus} Candy for finishing every Set needs every Set confirmed.',
  'summary.sets.heading': 'Your Sets',
  'summary.set.line': '{exercise}, Set {number} of {count}: {state}',
  'summary.result.confirmed': 'confirmed',
  'summary.result.skipped': 'skipped',
  'summary.result.notReached': 'not reached',
  'summary.balance': 'Your Candy balance is now {balance}.',

  'exercise.graveRise.name': 'Grave Rise',
  'exercise.graveRise.realName': 'Air squat',
  'exercise.graveRise.step1':
    'Stand with your feet about shoulder-width apart and your toes turned out a little.',
  'exercise.graveRise.step2':
    'Push your hips back and bend your knees to lower yourself, keeping your chest up.',
  'exercise.graveRise.step3':
    'Go down until your thighs are about level with the floor, or as low as feels comfortable.',
  'exercise.graveRise.step4': 'Push through your whole foot to rise back up to standing.',
  'exercise.graveRise.cue1': 'Knees track over your toes.',
  'exercise.graveRise.cue2': 'Keep your heels on the ground.',
  'exercise.graveRise.cue3': 'Chest up, back long.',
  'exercise.graveRise.safety1': 'Stop if your knees, hips or back hurt.',
  'exercise.graveRise.safety2': 'Only go as low as you can with your heels down.',

  'exercise.skeletonJacks.name': 'Skeleton Jacks',
  'exercise.skeletonJacks.realName': 'Jumping jacks',
  'exercise.skeletonJacks.step1': 'Stand tall with your feet together and your arms by your sides.',
  'exercise.skeletonJacks.step2':
    'Jump your feet out wide while you swing your arms up overhead.',
  'exercise.skeletonJacks.step3': 'Jump your feet back together and bring your arms down.',
  'exercise.skeletonJacks.step4': 'Repeat at a steady, easy rhythm.',
  'exercise.skeletonJacks.cue1': 'Land softly on the balls of your feet.',
  'exercise.skeletonJacks.cue2': 'Keep a small bend in your knees.',
  'exercise.skeletonJacks.cue3': 'Breathe steadily.',
  'exercise.skeletonJacks.safety1': 'Stop if your ankles, knees or shoulders hurt.',
  'exercise.skeletonJacks.safety2': 'March on the spot instead if jumping is too much.',

  'exercise.coffinPush.name': 'Coffin Push',
  'exercise.coffinPush.realName': 'Push-up',
  'exercise.coffinPush.step1':
    'Start on your hands and toes with your hands just wider than your shoulders.',
  'exercise.coffinPush.step2': 'Keep your body in one long line from head to heels.',
  'exercise.coffinPush.step3': 'Bend your elbows to lower your chest toward the floor.',
  'exercise.coffinPush.step4': 'Push the floor away to straighten your arms.',
  'exercise.coffinPush.cue1': 'Elbows angle back, not straight out.',
  'exercise.coffinPush.cue2': 'Squeeze your belly and glutes.',
  'exercise.coffinPush.cue3': 'Look at a spot just ahead of your hands.',
  'exercise.coffinPush.safety1': 'Stop if your wrists, shoulders or lower back hurt.',
  'exercise.coffinPush.safety2': 'Rest your knees on the floor if a full push-up is too hard.',

  'exercise.gravestoneLean.name': 'Gravestone Lean',
  'exercise.gravestoneLean.realName': 'Standing side reach',
  'exercise.gravestoneLean.step1':
    'Stand with your feet hip-width apart and your arms by your sides.',
  'exercise.gravestoneLean.step2': 'Raise both arms overhead.',
  'exercise.gravestoneLean.step3':
    'Lean gently to your left until you feel a mild pull along your right side, and hold.',
  'exercise.gravestoneLean.step4':
    'Come back to the middle, then lean gently to your right until you feel a mild pull along your left side, and hold.',
  'exercise.gravestoneLean.step5': 'Come back to standing and lower your arms.',
  'exercise.sideNote':
    "Left and right mean the Coach's own left and right. In the Front view, the Coach's left is on the right of your screen.",
  'workout.announce.setFinished':
    'Time is up for {exercise}, Set {number} of {count}. Confirm it when you are ready.',
  'crypt.option.locked': 'Locked',
  'crypt.option.previewed': 'Previewed',
  'viewer.view.side.name': "Side: the Coach's left side",
  'exercise.gravestoneLean.cue1': 'Breathe slowly.',
  'exercise.gravestoneLean.cue2': 'Keep both feet flat on the ground.',
  'exercise.gravestoneLean.cue3': 'Keep your chest facing forward.',
  'exercise.gravestoneLean.safety1': 'Stretch only to a gentle pull and stop if you feel pain.',
  'exercise.gravestoneLean.safety2': 'Skip this stretch if your shoulder or back is injured.',

  'exercise.batHang.name': 'Bat Hang',
  'exercise.batHang.realName': 'Standing forward fold',
  'exercise.batHang.step1': 'Stand with your feet hip-width apart.',
  'exercise.batHang.step2': 'Bend your knees a little and fold forward from your hips.',
  'exercise.batHang.step3': 'Let your head and arms hang loose toward the floor.',
  'exercise.batHang.step4': 'Hold for the full time, then roll up slowly.',
  'exercise.batHang.cue1': 'Keep a soft bend in your knees.',
  'exercise.batHang.cue2': 'Let your neck relax.',
  'exercise.batHang.cue3': 'Breathe slowly.',
  'exercise.batHang.safety1': 'Stretch only to a gentle pull and stop if you feel pain.',
  'exercise.batHang.safety2': 'Roll up slowly so you do not feel dizzy.',

  'exercise.cryptCrunch.name': 'Crypt Crunch',
  'exercise.cryptCrunch.realName': 'Reverse crunch',
  'exercise.cryptCrunch.step1':
    'Lie on your back with your knees bent and your feet flat on the floor.',
  'exercise.cryptCrunch.step2': 'Reach your arms long toward your knees.',
  'exercise.cryptCrunch.step3':
    'Curl your shoulder blades up off the floor while your lower back stays down.',
  'exercise.cryptCrunch.step4': 'Hold for a moment, then lower slowly to the floor.',
  'exercise.cryptCrunch.cue1': 'Keep your lower back on the floor.',
  'exercise.cryptCrunch.cue2': 'Reach your fingers toward your knees.',
  'exercise.cryptCrunch.cue3': 'Breathe out as you curl up.',
  'exercise.cryptCrunch.safety1': 'Stop if your neck or lower back hurts.',
  'exercise.cryptCrunch.safety2': 'Keep each rep small and controlled.',

  'exercise.zombieBurpee.name': 'Zombie Burpee',
  'exercise.zombieBurpee.realName': 'No-push-up burpee',
  'exercise.zombieBurpee.step1': 'Stand with your feet shoulder-width apart.',
  'exercise.zombieBurpee.step2': 'Squat down and place your hands on the floor in front of you.',
  'exercise.zombieBurpee.step3':
    'Hop or step your feet back to a plank, then hop or step them in again.',
  'exercise.zombieBurpee.step4': 'Stand up tall and finish with a small jump.',
  'exercise.zombieBurpee.cue1': 'Keep your hands planted through each hop.',
  'exercise.zombieBurpee.cue2': 'Land softly on your feet.',
  'exercise.zombieBurpee.cue3': 'Keep your back long in the plank.',
  'exercise.zombieBurpee.safety1': 'Stop if your wrists, knees or back hurt.',
  'exercise.zombieBurpee.safety2': 'Step instead of hopping if a jump feels like too much.',

  'exercise.graveDiggersStretch.name': "Grave Digger's Stretch",
  'exercise.graveDiggersStretch.realName': 'Standing quad stretch',
  'exercise.graveDiggersStretch.step1': 'Stand tall and shift your weight onto your right leg.',
  'exercise.graveDiggersStretch.step2':
    'Bend your left knee and hold your left ankle with your left hand behind you.',
  'exercise.graveDiggersStretch.step3':
    'Hold for the full time, then lower your left foot to the floor.',
  'exercise.graveDiggersStretch.step4':
    'Shift onto your left leg and repeat with your right ankle and your right hand.',
  'exercise.graveDiggersStretch.cue1': 'Keep your knee pointing down, not out to the side.',
  'exercise.graveDiggersStretch.cue2': 'Let your free arm float out for balance.',
  'exercise.graveDiggersStretch.cue3': 'Breathe slowly.',
  'exercise.graveDiggersStretch.safety1':
    'Stretch only to a gentle pull and stop if you feel pain.',
  'exercise.graveDiggersStretch.safety2': 'Hold on to a wall if your balance feels shaky.',

  'viewer.region.label': 'Coach demonstration',
  'viewer.coachLabel': 'The skeleton Coach demonstrating {exercise}',
  'viewer.loading': 'Summoning the Coach from the crypt…',
  'viewer.slowLoad': 'Still loading. The Coach is taking the long way through the fog.',
  'viewer.retry': 'Try again',
  'viewer.fallback.message':
    'The 3D Coach could not load. Here are still pictures of the Coach instead.',
  'viewer.view.front': 'Front',
  'viewer.view.side': 'Side',
  'viewer.view.back': 'Back',
  'viewer.still.front.alt': 'The Coach demonstrating {exercise}, seen from the front',
  'viewer.still.side.alt': 'The Coach demonstrating {exercise}, seen from the Coach\'s left side',
  'viewer.still.back.alt': 'The Coach demonstrating {exercise}, seen from the back',
  'viewer.play': 'Play',
  'viewer.pause': 'Pause',
  'viewer.speed.label': 'Playback speed',
  'viewer.speed.half': '0.5×',
  'viewer.speed.threeQuarters': '0.75×',
  'viewer.speed.normal': '1×',
  'viewer.views.label': 'Camera views',
  'viewer.camera.label': 'Camera controls',
  'viewer.rotateLeft': 'Rotate left',
  'viewer.rotateRight': 'Rotate right',
  'viewer.tiltUp': 'Tilt up',
  'viewer.tiltDown': 'Tilt down',
  'viewer.zoomIn': 'Zoom in',
  'viewer.zoomOut': 'Zoom out',
} as const satisfies Record<string, string>;

/** Every string identifier the Site may use. */
export type StringId = keyof typeof en;

/** The shape every Locale must have: exactly one string per identifier. */
export type LocaleStrings = { readonly [K in StringId]: string };

/**
 * Registers a Locale. Fails the Type_Check if the Locale omits an identifier
 * the English Locale defines, or defines one it does not.
 */
export function defineLocale<const T extends LocaleStrings>(
  strings: T & { readonly [K in Exclude<keyof T, StringId>]: never },
): LocaleStrings {
  return strings;
}

export const locales = {
  en: defineLocale(en),
  // th: defineLocale({ ... }),  // added by a later ticket, inside this file only
} as const;

export type Locale = keyof typeof locales;

/** The Locale the Site shows. Also used for <html lang>. */
export const activeLocale: Locale = 'en';

/** Returns the active Locale's text for a string identifier. */
export function t(id: StringId): string {
  return locales[activeLocale][id];
}

/** `{name}` placeholders in a string type, e.g. 'A {x} b {y}' gives 'x' | 'y'. */
type Placeholders<S extends string> = S extends `${string}{${infer Name}}${infer Rest}`
  ? Name | Placeholders<Rest>
  : never;

/** Identifiers whose English text has at least one placeholder. */
export type TemplateId = {
  [K in StringId]: [Placeholders<(typeof en)[K]>] extends [never] ? never : K;
}[StringId];

/**
 * Returns the active Locale's text for a template identifier with every
 * `{name}` replaced by values[name]. A missing or extra value fails the
 * Type_Check. Unknown placeholders are left untouched.
 */
export function format<I extends TemplateId>(
  id: I,
  values: { readonly [P in Placeholders<(typeof en)[I]>]: string },
): string {
  const lookup: Readonly<Record<string, string | undefined>> = values;
  return locales[activeLocale][id].replace(
    /\{([a-z][a-zA-Z]*)\}/g,
    (match, name: string) => (Object.hasOwn(lookup, name) ? (lookup[name] ?? match) : match),
  );
}
