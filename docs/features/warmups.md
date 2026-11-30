---
id: warmups
title: "Warmup Sets"
shortDescription: "Warmups come from your program, your own default per exercise, or the built-in scheme. Change them per week, give each set its own rest, or turn them off."
category: "Workout"
order: 35
datePublished: "2026-11-27"
dateModified: "2026-11-27"
screenshots: [warmups-workout, warmups-defaults]
---

## Warmups in a workout

![Warmup sets above the working sets](/images/features/warmups/warmups-workout.webp)

Warmup sets come before the working sets of an exercise. Each one has a **W** instead of a set number, and the word **Warmup** over its reps and weight. Complete a warmup with the checkmark, like any set. It turns green.

Completing a warmup starts the [rest timer](/features/rest-timer). The set's own rest time comes first. Otherwise the timer uses **Warmup** under **Me → Timers**, 90 seconds by default.

**Add Warmup Set** under the sets adds one more. The first one starts at the empty bar. The next ones copy the last warmup.

Warmups do not count toward volume, reps or sets per muscle group. The CSV export includes them, marked in the **Is Warmup Set?** column.

## Where warmups come from

The app picks the warmups for an exercise in this order:

1. The `warmup:` of the exercise in your program.
2. Your own default for the exercise, from its stats screen.
3. The built-in scheme.

`warmup: none` in the program, or **No warmups** as the default, means no warmups at all.

## The built-in scheme

Every built-in row is 1 set of 5 reps, at 30%, 50% and 80% of the first working set. A row is left out when the first working set is light. The limit depends on the exercise:

- Most exercises skip 30% at 60 lb or less, 50% at 30 lb or less, and 80% at 10 lb or less. In kg: 30, 15 and 5.
- Most barbell lifts, like the squat, bench press and overhead press, skip 30% at 120 lb, 50% at 90 lb and 80% at 45 lb. In kg: 60, 45 and 20.
- Deadlifts and the bent-over row skip 30% at 150 lb, 50% at 125 lb and 80% at 95 lb. In kg: 70, 60 and 40.

Custom exercises use the barbell limits. A bodyweight exercise with 0 lb gets no warmups, because every row is under its limit.

## Change the default for one exercise

![The Default Warmups section on Exercise Stats](/images/features/warmups/warmups-defaults.webp) ![Editing custom default warmups](/images/features/warmups/warmups-custom.webp)

Go to **Me → Exercises** and tap an exercise, or tap the exercise name in a workout. The **Exercise Stats** screen has a **Default Warmups** section. It shows the built-in rows, like "5 × 30%" with "skip if first set ≤ 60lb".

- **Customize** copies the built-in rows into a table you can edit.
- **No warmups** turns warmups off for this exercise.
- **Use built-in** goes back to the built-in scheme.

The table has **Reps**, **Weight**, **Rest, s** and **Skip if ≤** columns. Weight is in lb, kg, or % of the first working set. **Skip if ≤** leaves the row out when the first working set is that weight or lighter. Swipe a row left and tap **Delete** to remove it. **Add Warmup Set** adds a row.

The default is saved per exercise and equipment. So a barbell squat and a Smith machine squat can have different warmups. A program with a `warmup:` for the exercise ignores the default.

## Write warmups in the program

Add `warmup:` to an exercise line in [Liftoscript](/features/liftoscript):

```liftoscript
Squat / 5x5 / 225lb / warmup: 1x5 45lb, 1x5 135lb, 1x3 80%
```

A percentage is of the first working set, not of your 1RM. `0%` is the empty bar. Program warmups have no skip limits.

Add a rest time after the weight to give a warmup set its own rest:

```liftoscript
Squat / 5x5 / 225lb / warmup: 1x5 50% 30s, 1x3 80% 90s
```

A percentage over 100% stays heavier than the working weight. `1x1 120%` before 225 lb is 270 lb. On an assisted exercise with a negative weight, a percentage over 100% means more assistance.

## Different warmups in different weeks

A `warmup:` applies to later weeks on the same day, until the next `warmup:` changes it. So a deload week can turn warmups off, and the next week brings them back:

```liftoscript
# Week 1
## Day 1
Squat / 3x5 / 200lb / warmup: 1x5 45lb, 1x3 135lb

# Week 4
## Day 1
Squat / 3x5 / 150lb / warmup: none

# Week 5
## Day 1
Squat / 3x5 / 210lb / warmup: 1x5 45lb, 1x3 135lb
```

Weeks before the first `warmup:` use it too. If Week 1 has no `warmup:` and Week 3 has `warmup: none`, Week 1 gets no warmups either. An exercise that reuses another with `...Squat` takes its warmups only when it has no `warmup:` in any week.

## Change warmups with a script

An `update:` script can change the warmups of the current workout with `warmupWeights`, `warmupReps`, `warmupTimers` and `numberOfWarmupSets`. This one adds a 90% warmup, and drops all warmups in week 4:

```liftoscript
Squat / 3x5 / 225lb / update: custom() {~
  if (setIndex == 0) {
    warmupWeights[numberOfWarmupSets] = 90%
    if (week == 4) {
      numberOfWarmupSets = 0
    }
  }
~}
```

A percentage written to `warmupWeights` is a percentage of the 1RM. Completed warmups never change. `progress:` scripts can read the warmup variables but not change them. [Dashboards](/features/graphs) can read `warmupWeights`, `warmupReps` and the completed warmups.

## Fewer plate changes in warmups

Your [equipment](/features/equipment-and-gyms) can make warmups easier to load:

- For plates, **Use fewer plates for warmups** adds a **Warmups use only** card. Warmups then load only the plate sizes you switch on there.
- For a weight stack with add-ons, **Skip add-ons in warmups** makes warmups use the stack only.
- For fixed weights with plates you add, **Skip add-ons in warmups** keeps fractional plates off warmup dumbbells.

When those plates cannot make a warmup weight, the app uses all your plates for it.
