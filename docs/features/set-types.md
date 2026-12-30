---
id: set-types
title: "AMRAP, RPE, Ask-Weight and Unilateral Sets"
shortDescription: "Add a + in your program and the app asks what you did: AMRAP reps, RPE, the weight lifted, or a progression value. Unilateral sets track reps per side."
category: "Workout"
order: 30
datePublished: "2026-09-27"
dateModified: "2026-09-28"
screenshots: [set-types-amrap-popup, set-types-per-side]
---

## How it works

In Liftoscript, a `+` after a value means "ask me when I finish the set". There are four places you can put it:

```liftoscript
Overhead Press / 3x5+ / 85lb
Romanian Deadlift / 3x8 @8+ / 165lb
Bench Press / 3x8 / 100lb+
Bicep Curl / 3x10 @8 ?+
Squat / 3x5 / progress: custom(shouldBumpWeight+: 0) {~
  if (state.shouldBumpWeight > 0) { weights += 5lb }
~}
```

- `5+` is an AMRAP set. The app asks how many reps you did.
- `@8+` asks for your RPE after the set.
- `100lb+` asks for the weight, with 100lb filled in. `?+` asks for the weight with no target at all.
- `shouldBumpWeight+` asks for a state variable value after the last set of the exercise.

Tap the checkmark on such a set and a popup opens instead of completing the set right away. The popup shows only the fields that set needs. Tap **Done** to complete the set. Tap **Cancel** to leave the set as it was. The rest timer starts when you tap **Done**, see [Rest Timer](/features/rest-timer).

## Mark a set as AMRAP

![The Completed reps popup for an AMRAP set](/images/features/set-types/set-types-amrap-popup.webp)

Write `5+` and the set target shows as `5+` on the workout screen. When you tap the checkmark, the popup asks for **Completed reps**. It starts at the target reps. Use the **-** and **+** buttons or type the number.

The number you enter is saved as the completed reps of that set. Progressions read it as `completedReps`. The demo program uses it like this:

```liftoscript
Overhead Press / 3x5+ / 85lb / progress: custom(increment: 5lb) {~
  if (completedReps[ns] >= 8) {
    weights += state.increment
  } else if (completedReps[ns] < 5) {
    weights -= state.increment
  }
~}
```

Do 8 or more reps on the last set, and the next workout has 90lb. Do fewer than 5, and it drops to 80lb.

A set with a rep range, like `3x8-12+`, works the same way. `+` goes after the top of the range.

## Log your RPE

![The Completed RPE popup](/images/features/set-types/set-types-rpe-popup.webp) ![The logged RPE next to the completed set](/images/features/set-types/set-types-rpe-logged.webp)

RPE, Rate of Perceived Exertion, is how hard a set felt, on a scale from 1 to 10. 10 means you could not have done one more rep. 9 means one rep was left, 8 means two, and so on down. Logging it tells the app and your progression scripts how close to failure a set was, which the reps and weight alone do not show.

`@8` alone sets a target RPE and the app does not ask anything. `@8+` shows the target as `@8+` and asks for your **Completed RPE** when you tap the checkmark. The field goes from 0 to 10 in steps of 0.5, and starts at the target RPE.

After **Done**, the set row shows the RPE you entered next to the set. Progressions read it as `completedRPE`, and the target as `RPE`:

```liftoscript
Romanian Deadlift / 3x8 @8+ / 165lb / progress: custom() {~
  if (completedRPE[ns] < 8) {
    weights += 10lb
  }
~}
```

## Log reps in reserve (RIR)

RIR, Reps in Reserve, is how many more reps you could have done. It is the same scale as RPE read from the other end: RPE 10 is 0 RIR, RPE 8 is 2 RIR.

Set **Me → Effort Scale** to **RIR** to use it. Targets then show as `2 RIR` in place of `@8`. After you complete a set, a row of rings appears under it, from **0** to **5+**. Tap the reps you had left, and the ring moves to the **RIR** column. The more the ring is closed, the closer the set was to failure. If you skip it, nothing is logged. To change or clear a logged value, tap its ring, then tap another value or the same one again.

The rings are there for every set except warmups and timed sets, also when the program has no target. A value you log this way shows in history and does not change your progressions. It counts in the estimated 1RM. A set without a value counts as a set to failure, so your 1RM can go up when you start to log: 8 reps with 2 RIR give about 7% more than 8 reps without a value, and with 5+ about 20% more. To use it in a progression, write `@8+`: the app asks for your **Completed RIR**, and the script reads it as `completedRPE`.

Programs, scripts, the API and the Apple Watch app keep using RPE. In a script, `10 - completedRPE[ns]` is the RIR of the set:

```liftoscript
Romanian Deadlift / 3x8 @8+ / 165lb / progress: custom() {~
  if (10 - completedRPE[ns] > 2) {
    weights += 10lb
  }
~}
```

## Enter the weight you lifted

Add `+` after a weight, like `100lb+` or `70%+`, and the popup asks for the **Weight** you used. The field starts at the target weight. The **-** and **+** buttons step through the weights your equipment can make. The calculator button opens the rep max calculator.

Write `?+` when you do not want a target weight at all, for example `Bicep Curl / 3x10 @8 ?+`. The target column shows `?+ @8`. A set with no weight in the program, like `Bench Press / 3x12`, asks for the weight too, with no `+` needed.

When one set asks for both weight and RPE, the popup shows both fields.

The entered weight is saved as the completed weight of the set. Progressions read it as `completedWeights`:

```liftoscript
Bicep Curl / 3x10 @8 ?+ / progress: custom() {~
  weights = increment(completedWeights[1])
~}
```

`increment` returns the next weight your equipment can make.

## Reps per side for unilateral exercises

![Left and right reps fields for Bicep Curl](/images/features/set-types/set-types-per-side.webp)

Built-in one-side exercises, like Bulgarian Split Squat, Lunge, Step Up, Bicep Curl, Hammer Curl, Concentration Curl or Bent Over One Arm Row, track reps per side. Each set row has an **L:** and an **R:** reps field. An AMRAP set on such an exercise asks for **Completed reps (left)** and **Completed reps (right)**.

Volume adds the reps of both sides. The estimated 1RM uses the average of the two sides. Progressions read the right side as `completedReps` and the left side as `completedRepsLeft`.

To change this for an exercise, tap the exercise name on the workout screen to open Exercise Stats, and switch **Is Unilateral**.

## Ask for a state variable

Add `+` after a state variable name in `progress: custom(...)`:

```liftoscript
Bench Press / 3x8 / progress: custom(shouldBumpWeight+: 0) {~
  if (shouldBumpWeight > 0) {
    weights += 5lb
  }
~}
```

When you complete the last set of the exercise, the popup shows **Enter new state variables values** with one field per such variable. The values go into the state before the progress script runs, so the script above adds 5lb only when you entered 1 or more. Use it for progressions you decide yourself, like RPE or RIR based programs, or to type the next weight by hand.

## Turn the markers on for one set during a workout

Tap a set to expand it, tap its options button, and choose **Edit Target**. The **Edit Set Target** sheet has an **AMRAP?** switch next to reps, an **Ask?** switch next to weight, and a **Log?** switch next to RPE. This changes only the current workout, the program text stays the same.

Scripts can also set them. `amraps`, `logrpes` and `askweights` work like `reps` or `weights`, `1` turns a marker on and `0` turns it off:

```liftoscript
Squat / 3x8 100lb / progress: custom() {~
  amraps = 1
  askweights[ns] = 1
~}
```

