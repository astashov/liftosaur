// Auto-generated from ./llms/liftoscript.md
// Do not edit manually - run npm run build:markdown to update

export const content = `# Liftoscript

Liftoscript is a domain-specific language for writing weightlifting programs in Liftosaur app. It allows users to define their workout routines in a text format, specifying exercises, sets, reps, weights, RPE, timers and progressions. The syntax is designed to be simple and efficient.

For managing large multi-week programs, Liftoscript offers powerful ways to repeat exercises across multiple weeks, reuse exercises, override some reused parts, reuse \`progress\` and \`update\` blocks, etc.

For complex progressions where we need to remember some state across multiple workouts it offers \`state variables\`, which would be used to store additional meta info.

The syntax is pretty similar to how people already often describe their programs, inspired by Markdown and JavaScript.

## Basics

Each exercise goes on a separate line. It consists of sections separated by a slash (\`/\`). First goes the exercise name, and then in any order - the sections. The simplest exercise is written like this:

\`\`\`
Bench Press / 3x8
\`\`\`

You can do rep ranges too:

\`\`\`
Bench Press / 3x8-12
\`\`\`

You can list multiple sets, separated by commas, like this:

\`\`\`
Bench Press / 1x5, 1x3, 1x1, 5x5
\`\`\`

That would be 8 sets total - first 5 reps, then 3 reps, 1 rep, and then 5 sets of 5 reps.

If you don't specify the weight and RPE, it'll keep the weight empty during workout, so user would have to specify it themselves to finish a set. If the set specifies the RPE though - it'll infer the weight calculated from
<abbr title="RPE - Rate of Perceived Exertion - is a way to measure how close you are to failure. It's a scale from 1 to 10, where 1 is very easy, and 10 is failure.">RPE</abbr>
tables, like [this one](/blog/images/rpetable.png). 

For example if you do:

\`\`\`
Bench Press / 3x12 @8
\`\`\`

It'll check in the RPE table that for if you want to do 12 reps per @8 RPE, and probably should use 60% of 1RM.

You can also specify the weight explicitly in kg/lb, like this:

\`\`\`
Bench Press / 3x12 60kg
\`\`\`

or specify the weight in 1RM%, like

\`\`\`
Bench Press / 3x12 70%
\`\`\`

RPE, percentage and weight can be specified for each set or range of sets individually, so you can mix and match:

\`\`\`
Bench Press / 1x5 @8, 1x3 @9, 1x1 @10, 5x5 50%
\`\`\`

You can specify the rest time. E.g. this is how you could do **myo-reps** - i.e. doing heavy 12, and then doing 5x5 with short rest times and same weight:

\`\`\`
Bench Press / 1x12 20s 60%, 5x5 20s 60%
\`\`\`

You can also specify the rest time, weight, 1RM percentage and RPE also, for all sets, so you don't have to repeat yourself. Do it in a separate section like this:

\`\`\`
Bench Press / 1x12, 5x5 / 20s 60%
\`\`\`

To add AMRAP sets, add \`+\` after the reps number. And to log RPE, add \`+\` after the RPE number. Like this:

\`\`\`
Bench Press / 4x5, 1x5+ @8+
\`\`\`

And if you want the app to ask you what was the weight you did (similar to AMRAP reps), you can add \`+\` after the weight:

\`\`\`
Bench Press / 3x8 / 100lb+
\`\`\`

or

\`\`\`
Bench Press / 1x6 70%+, 5x5 50%
\`\`\`

If you want the app to ask for the weight but don't want to specify an explicit weight (e.g. weight is inferred from 1RM, reps and RPE), you can use \`?+\`:

\`\`\`
Bench Press / 3x8 @8 ?+
\`\`\`

### Set timers (active timers) and circuits

Besides the rest timer (a bare \`90s\`), you can specify an **active set timer** - how long the set itself lasts (a plank, a timed cardio interval, etc). The syntax is \`setTimer|restTimer\`:

\`\`\`
Plank / 3x1 60s|30s
\`\`\`

That's 3 sets of plank, holding each for 60s, then resting 30s. The \`|\` is what distinguishes a set timer from a plain rest timer - a bare \`90s\` is still just the rest timer (backwards compatible).

Use \`?\` on the rest side to keep the global default rest timer and only set the active timer:

\`\`\`
Plank / 3x1 60s|?
\`\`\`

Add \`+\` after the set timer to make it count up past the threshold instead of stopping automatically - you stop it manually, and the elapsed time is recorded. This is the AMRAP equivalent for timers (e.g. "hold the plank as long as you can"):

\`\`\`
Plank / 2x1 30s|60s, 1x1 30s+|60s
\`\`\`

The target and the recorded set timer are available in \`progress\` and \`update\` blocks as the \`setTime\` and \`completedSetTime\` arrays (e.g. \`setTime[1] += 5\`, or \`setTime[1] = completedSetTime[1] + 5\`).

On a unilateral exercise the clock runs once per side, and \`completedSetTime[n]\` is the right side. The left side is \`completedSetTimeLeft[n]\`, matching how \`completedReps\` and \`completedRepsLeft\` already split.

There's also an \`auto\` keyword - when present, the workout automatically advances to the next set after the rest timer ends. Combined with set timers, this lets you build circuits like **EMOM** or **Tabata**:

\`\`\`
// EMOM - 5 rounds, 5 reps, 1-minute window
Power Clean / 5x5 135lb 60s|0s auto

// Tabata - 8 rounds of 20s work / 10s rest, record reps
Squat, Bodyweight / 8x1+ 20s|10s auto
\`\`\`

An example workout may look something like this:

\`\`\`
Bench Press / 3x5 80%
Incline Bench Press / 3x8-12 @8 / 90s
Skullcrusher / 3x15 @8
Lateral Raise / 3x15 @8
\`\`\`

There're short aliases for some exercise types. For example, for **Bench Press, Barbell** it would be **Bench Press**. If you want to specify a different variation, you need to type it fully, like:

\`\`\`
Bench Press, Dumbbell / 3x5
\`\`\`

### Full mode, weeks and days

There's a way to switch to the "Full Mode", where your whole program is just one blob of text. There, to specify different weeks/days, you use this syntax:

\`\`\`
# Week 1
## Day 1
Squat / 5x5 / progress: lp(5lb)

## Day 2
Squat / 3x8

# Week 2
## Day 1
Squat / 5x4
\`\`\`

I.e. prefixing week names with \`#\`, and day names with \`##\`.

### Exercise Descriptions

You can add descriptions to exercises via \`//\` comments, like this:
\`\`\`
// Pause **2 seconds** at the bottom
Squat / 5x5 / progress: lp(5lb)
\`\`\`

There are also \`///\` (triple-slash) comments, which are **not** shown to the user during workout. Use them for general notes or explanations:

\`\`\`
/// This comment is NOT shown to the user
// This description IS shown to the user during workout
Squat / 5x5 / progress: lp(5lb)
\`\`\`

Inside \`{~ ~}\` script blocks, \`//\` is just a regular code comment (not shown to users).

You can use [Markdown](https://www.markdownguide.org/cheat-sheet/) syntax there, and also the descriptions would be reused in the following weeks/days, until you overwrite them. E.g. if you have description on Week 1 and Week 3, Week 2 would reuse Week 1 description, and Week 4+ would reuse Week 3 description. You can stop that by adding empty \`//\` comment, like this, then this week and following weeks won't reuse the description. Like this:

\`\`\`
# Week 1
## Day 1
// Pause **2 seconds** at the bottom
Squat / 5x5 / progress: lp(5lb)

# Week 2
## Day 1
Squat / 5x5 / progress: lp(5lb)

# Week 3
## Day 1
// 
Squat / 5x5 / progress: lp(5lb)

# Week 4
## Day 1
Squat / 5x5 / progress: lp(5lb)
\`\`\`

In this case, Week 1 and Week 2 will have the description about the pause, and Week 3 and Week 4 won't.

### Week and day descriptions

You can also add descriptions to weeks and days. You can also use [Markdown](https://www.markdownguide.org/cheat-sheet/) syntax there, and the day descriptions would be reused in the following days, until you overwrite them - same logic as for Exercise Descriptions.

You can add them through UI, or in the full mode, you also can add them as comments to \`# Week\` and \`## Day\` lines, like this:

\`\`\`

// This is a description for week 1
// * Do this
// * Then do that
# Week 1

// This is a description for day 1
// **Very important to do this:**
## Day 1

Squat / 5x5 / progress: lp(5lb)
\`\`\`

### Exercise Labels

If you want the same exercises to be separate (e.g. you have Squat as a main lift, and Squat as an accessory lift, and 
you want to apply different progressions for them), you can mark exercises with different labels. Like this:

\`\`\`
# Week 1
## Day 1
main: Squat / 5x5 / progress: lp(5lb)

# Week 2
## Day 1
accessory: Squat / 3x8 / progress: dp(5lb, 8, 12)
\`\`\`

### Set Labels

If you can add labels to the sets (8 characters max!), just putting them in parentheses \`()\` when you specify the sets x reps:

\`\`\`
Squat / 4x5 (Main), 1x5+ (AMRAP) / progress: lp(5lb)
\`\`\`

### Warmups

By default, it will add some warmups, but if you want to change that, you can use \`warmup\` section, like this:

\`\`\`
Squat / 5x5 / warmup: 1x5 45lb, 1x5 135lb, 1x3 80%
\`\`\`

Syntax is very similar to the regular sets x reps. Percentages are not 1RM percentages, but percentages of the weight of the first working set. \`0%\` means the empty bar. You can't specify RPE there.

You can give each warmup set its own rest time. A warmup set without one uses the warmup rest timer from Settings:

\`\`\`
Squat / 5x5 / warmup: 1x5 50% 30s, 1x3 80% 90s
\`\`\`

If you don't want warmups at all, you can specify \`warmup: none\`:

\`\`\`
Squat / 5x5 / warmup: none
\`\`\`

If an exercise has no \`warmup:\` anywhere in the program, it uses the default warmups you set for that exercise on its Exercise Stats screen, or the built-in ones. On that screen each default warmup set can have a "Skip if ≤" weight. The set is skipped when the first working set weighs that much or less, the way the built-in warmups skip the light sets on light days. A program's \`warmup:\` has no such limit.

#### Warmups in different weeks and days

A \`warmup:\` applies to later weeks too, the same way descriptions do. An instance without its own \`warmup:\` takes the warmups of the same exercise on the same day in the nearest earlier week:

\`\`\`
# Week 1
## Day 1
Squat / 3x5 / 200lb / warmup: 1x5 50%, 1x3 80%

# Week 2
## Day 1
// Gets 1x5 50%, 1x3 80% from Week 1
Squat / 3x5 / 210lb

# Week 3
## Day 1
// A deload. Week 4 gets no warmups too, until a week sets them again
Squat / 3x5 / 150lb / warmup: none
\`\`\`

If no earlier week has a \`warmup:\` for that day, the exercise uses the first \`warmup:\` it has anywhere in the program. So if Week 1 has no \`warmup:\` and Week 3 has \`warmup: none\`, Week 1 gets no warmups either. To have warmups in Week 1, write them there.

### Progressive overload

It's very important to incorporate progressive overload into your workouts - how you will increase sets, reps, weight, etc over time, to give stimulus for your muscles to grow. In Liftosaur, you can specify progressions for your exercises, and the app will automatically change weights/reps/etc based on the conditions you specify.

There're 3 built-in types of progressive overload:

- Linear Progression (**lp**) - increase or decrease the weight by a fixed amount or percentage after N attempts.
- Double Progression (**dp**) - increase the reps within a range, then reset the reps and increase the weight.
- Reps Sum (**sum**) - increase the weight if the total sum of reps of all sets more than the threshold.

You can add a progression like this:

\`\`\`
Bench Press / 3x8 / progress: lp(5lb)
\`\`\`

That would increase the weight after each successful completion of 3 sets x 8 reps by 5lb.
You only need to add it to one of the days in your program per exercise, no need to repeat it week over week or day over day. It will be applied to all such exercises in a program. You may disable progression for specific days or weeks via \`progress: none\` section - for example if that's a deload week. For example:

\`\`\`
# Week 1
## Day 1
Bench Press / 3x8 / progress: lp(5lb)

# Week 2
## Day 1
/// We don't need to specify progress here, but it still would be applied - same lp(5lb)
Bench Press / 3x8

# Week 3
## Day 1
/// That's a deload week - we want to disable progression for that day
Bench Press / 3x8 / progress: none
\`\`\`

If you try to specify different progressions for the same exercise in different weeks/days, it'll give you an error - the progressions are applied for an exercise across whole program. You cannot have e.g. linear progression on day 1, and double progression on day 2.

There's a way to have e.g. 2 Bench Press exercises with different progressions though - you can add labels to exercises, and they would be considered different exercises in that case. Label is just some word before an exercise name, with a colon \`:\` after it. For example - \`aux: Bench Press\` or \`strenght: Squat\` or anything like that.

So with labels, e.g. you have low-rep range Bench Press and high-rep range Bench Press in your program, and you want both of them have Double Progression, but in different ranges. You could do it like this:

\`\`\`
# Week 1
## Day 1
lowrep: Bench Press / 3x3 / progress: dp(5lb, 3, 6)

## Day 2
highrep: Bench Press / 3x8 / progress: dp(5lb, 8, 12)
\`\`\`

#### Linear Progression

Linear Progression is when you add weight after N (1 or more) successful finishing of all sets and reps, and optionally - also reducing the weight after N (1 or more) unsuccessful finishing of all sets ans reps.

You add Linear Progression to exercises by specifying \`lp\` progress type, like this:

\`\`\`
Bench Press / 3x8 / progress: lp(5lb)
\`\`\`

In parenthesis after \`lp\` you specify the weight values and conditions for the Linear Progression. It can take 6 arguments max, separated by commas, and this is their meaning:

\`\`\`javascript
lp(weight increase, increase attempts, current increase attempt, weight decrease, decrease attempts, current decrease attempt)
\`\`\`

You don't have to specify all the arguments, for example if you don't want decreasing weights after failures - you may skip 3 last arguments.

For example:

\`\`\`
/// increase by 5lb after 1 successful attempt
Squat / 3x8 / progress: lp(5lb)

/// increase by 5lb after 2 successful attempts
Squat / 3x8 / progress: lp(5lb, 2)

/// increase by 5lb after 2 successful attempts, and already had 1 successful attempt
Squat / 3x8 / progress: lp(5lb, 2, 1)

/// increase by 5lb after 1 successful attempt, and decrease by 10lb after 3 unsuccessful
Squat / 3x8 / progress: lp(5lb, 2, 1, 10lb, 3)

/// You can also use percentages for increase (instead of absolute values)
Squat / 3x8 / progress: lp(5%)
\`\`\`

#### Double Progression

Double Progression is when you increase reps after successful finishing your sets x reps within some range, and after that - increase the weight. It's good for exercises when you cannot apply Linear Progression easily (e.g for Bicep Curl, adding 5lb each time would stop working quickly), or when you already past the phase when you can add 5lb each session even for big lifts like Squat or Bench Press.

It looks like this:

\`\`\`javascript
dp(weight increase, min reps, max reps)
\`\`\`

For example:

\`\`\`
// Increases the reps from 8 to 12 reps, then adds 5lb to weight and
// goes back to 8 reps
Bench Press / 3x8 / progress: dp(5lb, 8, 12)

// Increases the reps from 6 to 10 reps, then adds 5% to weight and
// goes back to 6 reps
Bench Press / 3x6 / progress: dp(5%, 6, 10)
\`\`\`


#### Sum Of Reps Progression

Simply adds weight if the total sum of all reps across all sets is more than the threshold.
Looks like this:

\`\`\`javascript
sum(reps threshold, weights increase)
\`\`\`

For example:

\`\`\`
// Increases the weight if the sum of all reps is more than 30
Bench Press / 3x10+ / progress: sum(30, 5lb)
\`\`\`

### Ways to make written programs less repetitive

Weightlifting programs are often very repetitive - you usually have multiple exercises with the same set schemes,
using the same waving progressions over weeks. It's important to have ways to not repeat yourself, so it'd be easier to modify the programs, add exercises, change the set schemes, progressions, etc. E.g. a 12-week program with 4-days per week
and 5 exercises in each day in total may have 240 places where you specify the sets! And modifying such program would be a very tedious task.

Liftosaur offers a bunch of syntax sugar to make it easier to write and modify the programs.

#### Reusing the exercises's sets/reps/weight/RPE/timer, warmups and update/progress scripts via \`...Squat\`

You can reuse the sets/reps/weight/RPE/timer and warmups of another exercise. You can either specify the exact week/day of the exercise to reuse, or by default it'll look into any day of the current week. The syntax for reusing the sets looks like this:

\`\`\`
Bench Press / 5x5 / progress: lp(5lb)
Squat / ...Bench Press
\`\`\`

The Squat would reuse 5x5 sets of the Bench Press from the current week. And if you change 5x5 of Bench Press to e.g. 3x8, that would be applied to Squat as well. The progress part \`progress: lp(5lb)\` of the Bench Press also would be reused!

For multi-week programs it may look like this:

\`\`\`
# Week 1
## Day 1
Bench Press / 3x8
Squat / ...Bench Press

# Week 2
## Day 1
Bench Press / 3x9
Squat / ...Bench Press

# Week 3
## Day 1
Bench Press / 3x10
Squat / ...Bench Press
\`\`\`

So, Squat would be \`3x8\` on week 1, \`3x9\` on week 2, and \`3x10\` on week 3, because by default it tries to find the original exercise in the **any** day of the **same** week.

You can also specify the exact week/day to reuse the exercise from, by syntax \`...Bench Press[day]\` (in the current week) or \`...Bench Press[week:day]\`. Like this:

\`\`\`
# Week 1
## Day 1
Bench Press / 3x8
Squat / ...Bench Press[2]

## Day 2
Bench Press / 5x5
Deadlift / 3x3
\`\`\`

This way Squat would use \`5x5\`, and not \`3x8\`.

\`\`\`
# Week 1
## Day 1
Bench Press / 3x8
Squat / ...Bench Press[2:1]

# Week 2
## Day 1
Bench Press / 5x5
Deadlift / 3x3
\`\`\`

And this way Squat also would use \`5x5\` from Bench Press on week 2, day 1.

You can also override anything in the reusing exercise, like this:

\`\`\`
# Week 1
## Day 1
Squat / 3x8 200lb 60s
Bench Press / ...Squat / 150lb
\`\`\`

Bench Press would be \`3x8 150lb 60s\` in this case. Or like this:

\`\`\`
# Week 1
## Day 1
Squat / 3x8 200lb 60s / update: custom() {~
  // some update logic
~} / progress: lp(10lb)
Bench Press / ...Squat / 150lb / progress: lp(5lb)
\`\`\`

In this case, Bench Press would have the same \`update\` logic as Squat, but instead of 10lb Linear Progression, it'd have 5lb.

One thing to note that if the reused exercise changes their weight, sets, reps, etc - after finishing a workout the app would try to extract the new values into overrides. For example, if you have the following setup:

\`\`\`
Bench Press / 3x8 75% / progress: lp(5lb)
Squat / ...Bench Press
\`\`\`

And then you finished all sets of Squat successfully. That will change the weight of Squat, and the program now would look like this:

\`\`\`
Bench Press / 3x8 75% / progress: lp(5lb)
Squat / ...Bench Press / 185lb
\`\`\`

I.e. the app notices that the weight of the Bench Press and Squat are not the same anymore, so it extracts the weight
of Squat into override.

And if you progress in Bench Press - then **ALL** the reused exercises would move the weights into overrides - because it just went unsync with them.

#### Repeating the same exercise over multiple weeks via \`Squat[1-4]\`

Usually in multi-week programs, you have exactly the same exercises on the same days over multiple weeks. So, to avoid typing them over and over, you can specify that the same exercise would be repeated over multiple weeks, by specifying a range of weeks after exercise name. 

\`\`\`
Bench Press[1-5] / 3x8
\`\`\`

The syntax is \`Squat[fromWeek-toWeek]\`. If you do that, you don't have to type \`Bench Press / 3x8\` on weeks 2-5. In the full day mode, your days would be empty, and in the per-day mode - the exercises would be listed under the text input on the repeated days, but would be undediable.

\`\`\`
# Week 1
## Day 1
Bench Press[1-4] / 3x8

# Week 2
## Day 1

# Week 3
## Day 1

# Week 4
## Day 1
\`\`\`

Like this - you don't need to write it in the weeks 2-4.

This works especially nice in combination with the previous feature - reusing sets/reps/weights/etc. In multi-week programs, you specify the weekly undulation for one of the exercises, and then other exercises reuse and repeat it, like this:

\`\`\`
# Week 1
## Day 1
Squat / 3x8

## Day 2
Bench Press[1-4] / ...Squat

# Week 2
## Day 1
Squat / 3x9

## Day 2

# Week 3
## Day 1
Squat / 3x10

## Day 2

# Week 4
## Day 1
Squat / 3x11

## Day 2
\`\`\`

When repeating, it tries to preserve the order of exercises, but things may get ambiguous if you have multiple exercises starting repeating in various days.
In that case, you can specify the order of exercises, within square brackets, like \`Squat[order,fromWeek-toWeek]\` or just \`Squat[order]\` for non-repeating exercises.

\`\`\`
Squat[1,1-4] / 3x8
Bench Press[2,1-4] / 3x8
Bicep Curl[3,1-4] / 3x8
\`\`\`

#### Reusing descriptions

Exactly the same idea as with reusing sets:

\`\`\`
# Week 1
## Day 1
// T1 exercise. Work up to 3RM, and then do 4 singles.
Squat / 1x3 80%+, 4x1 80%

## Day 2
// ...Squat
Bench Press / 1x3 80%+, 4x1 80%
\`\`\`

Bench Press would reuse the description of Squat, and it'd be \`T1 exercise. Work up to 3RM, and then do 4 singles.\` too.
You can use the same syntax as for reusing sets, like \`// ...Squat[3:2]\` to reuse the description from week 3, day 2,
or \`// ...Squat[3]\` to reuse the description from the current week's day 3.

#### Exercise templates (or unused exercises) via \`/ used: none\`

With the features like above, it's often pretty convenient to specify a "template" exercise, which wouldn't be used in a program, but would work as a template for other exercises. To do that, you can specify an exercise and remove it from a program with the \`/ used: none\` section, like this:

\`\`\`
Squat / 1x10+, 3x10 / 70% / used: none / progress: lp(5lb)
Bench Press / ...Squat
\`\`\`

In this case, the Squat would be used as a template for Bench Press, but wouldn't be used in the program itself.

It's not required that the exercise existed if it's marked as \`used: none\`, so you can give the templates arbitrary names:

\`\`\`
T1 / used: none / 1x10+, 3x10 / 70% / progress: lp(5lb)
t1: Bench Press / ...T1
\`\`\`


Templates also solve the problem of the original exercise changing e.g. their weight and therefore breaking the reusing.
Since templates would never progress, they would never break the reusing. The reused exercises still may break reusing on progression, but at least only for that specific reused exercise, not for all of them.

#### Combining it all together

These features work the best when combined together. For example, you can have a template exercise, and then reuse it over multiple weeks, and use repeat syntax to avoid repeating the reused exercises across all weeks. E.g. an example program may look something like this:

\`\`\`
# Week 1
## Day 1
/// Specifying templates for our exercises
t1 / used: none / 1x6, 3x3 / 80%
t2 / used: none / 1x8, 3x4 / 70%
t3[1-4] / used: none / 3x10+ / 60% / progress: sum(30, 5lb)

/// Now the actual exercises:
Squat[1,1-4] / ...t1
Romanian Deadlift[2,1-4] / ...t2
Bicep Curl[3,1-4] / ...t3

## Day 2
Bench Press[1,1-4] / ...t1
Overhead Press[2,1-4] / ...t2
Lat Pulldown[3,1-4] / ...t3

## Day 3
Deadlift[1,1-4] / ...t1
Front Squat[2,1-4] / ...t2
Hanging Leg Raise[3,1-4] / ...t3


# Week 2
## Day 1
/// Now we only need to specify undulating sets for main templates exercises 
t1 / 1x7, 3x4 / 80%
t2 / 1x9, 3x5 / 70%
## Day 2
## Day 3

# Week 3
## Day 1
t1 / 1x8, 3x4 / 80%
t2 / 1x10, 3x5 / 70%
## Day 2
## Day 3

# Week 4
## Day 1
t1 / 1x9, 3x5 / 80%
t2 / 1x11, 3x6 / 70%
## Day 2
## Day 3
\`\`\`

## Advanced

What's described above is probably enough to cover 95% of the use-cases. But in case you want some custom progressions, you can do it with a special \`progress: custom()\` Liftoscript syntax.

There, you can unleash the full power of the scripting in Liftosaur. You can directy change weights, reps, sets, timers, RPE, etc using \`if/else\`s, state variables, math and boolean logic.

E.g. this is how a variant of Linear Progression - increasing weight by 5lb if first set was successful - would look like:

\`\`\`
Bench Press / 3x8 / progress: custom() {~
  if (completedReps[1] >= reps[1]) {
    weights += 5lb
  }
~}
\`\`\`

If you have ever written scripts in JavaScript, Python, or a similar programming language (or even Excel!),
this Liftoscript will look very familiar. If not, no worries, it's a pretty simple and small language.

In the example above, we increase the weight of all sets by 5lb if the completed reps of the first set were equal or more than required number of reps of the first set. Let's take a look at the syntax closer.

The logic is written in the curly braces **with tildas** - i.e. between \`{~\` and \`~}\`. Inside those curly braces you can access required reps, completed reps, weights, RPE, etc of all the sets that were finished for that exercise, and you can update weights/reps/etc of the program based on that.

The conditional logic written with \`if (...) { ... }\` sentence. In the parenthesis you specify the condition when the block of the \`if\` should happen. \`completedReps[1]\` gives you the number of **completed reps** of the first set (\`[1]\` part - arrays indexes start from 1), and \`reps[1]\` gives you the number of **required reps** that were defined for that set. So \`completedReps[1] >= reps[1]\` means that completed reps of the first set are equal or more than the required reps of the first set.

For convenience, you can also check if all completed reps of all sets are equal or more than required reps. You could do: \`completedReps >= reps\` (i.e. omit \`[1]\` part). It works for all the arrays (\`weights\`, \`reps\`, \`RPE\`, etc) - e.g. you can do \`weights >= 50lb\` - it is true if all the weights of all the sets are equal or more than 50lb.

\`weights += 5lb\` means we should increment the weights of all sets by 5lb. You can be more specific, e.g. you may want to increment the weight of only one set - e.g. second set - \`weights[2] += 5lb\`, or you can increment all weights for the exercise on week 2 day 3, then you could do: \`weights[2:3:*:*] += 5lb\`.

Instead of incrementing weights, you can directly assign values to them. E.g. \`weights = weights[numberOfSets] + 5lb\` would
set all the weights equals to the weight of the last finished set and add 5lb to it.

This is the list of available variables you can get values from in your \`progress: custom()\` scripts:

- \`weights[n]\` or \`w[n]\` - initial weight after rounding of an N set. N starts from 1.
- \`originalWeights[n]\` - initial weight before rounding of an N set. N starts from 1.
- \`completedWeights[n]\` or \`cw[n]\` - completed weight of an N set. N starts from 1.
- \`reps[n]\` or \`r[n]\` - number of reps for an N set.
- \`minReps[n]\` or \`mr[n]\` - minimum reps for an N set (for rep ranges). If not a rep range, equals \`reps[n]\`.
- \`completedReps[n]\` or \`cr[n]\` - number of completed reps for an N set.
- \`completedRepsLeft[n]\` - number of completed reps for the left side for unilateral exercises for an N set.
- \`RPE[n]\` - if exercise has RPE - the RPE expression that's required for an N set.
- \`completedRPE[n]\` - if exercise has RPE, and the set is marked as Log RPE - RPE that user entered for an N set.
- \`timers[n]\` - if the exercise sets have explicit rest timer set up - value of that timer
- \`setTime[n]\` - if the exercise sets have an active set timer (\`60s|30s\`) - the target value of that timer
- \`completedSetTime[n]\` - the actual recorded duration of the set timer for an N set (the right side, on a unilateral exercise)
- \`completedSetTimeLeft[n]\` - the recorded duration of the left side, on a unilateral exercise
- \`rm1\` - 1 Rep Max of a current exercise. You can set it in the Exercise Stats section (if you tap on exercise name on the workout screen)
- \`bodyweight\` - user's current bodyweight.
- \`day\` - current day number, starting from 1.
- \`week\` - for multi-week programs - current week number, starting from 1.
- \`dayInWeek\` - current index of day in week, starting from 1.
- \`programNumberOfSets\` - how many sets was prescribed by a program.
- \`numberOfSets\` or \`ns\` - how many sets were in the exercise (could be changed by adding/removing sets during workout).
- \`completedNumberOfSets\` - how many sets are completed (by a checkmark).
- \`setVariationIndex\` - current set variation index (see below about set variations)
- \`exerciseVariationIndex\` - current exercise variation index (see below about exercise variations)
- \`descriptionIndex\` - current description index
- \`amraps[n]\` - whether the set is AMRAP, \`1\` for AMRAP, \`0\` for not AMRAP
- \`logrpes[n]\` - whether to ask user what was the actual RPE, \`1\` to ask, \`0\` to not ask
- \`askweights[n]\` - whether to ask user what was the actual weight, \`1\` to ask, \`0\` to not ask
- \`warmupWeights[n]\`, \`warmupReps[n]\`, \`warmupTimers[n]\` - weight, reps and rest time of an N warmup set
- \`completedWarmupWeights[n]\`, \`completedWarmupReps[n]\` - what the user did on an N warmup set
- \`numberOfWarmupSets\` - how many warmup sets the exercise has
- \`completedNumberOfWarmupSets\` - how many warmup sets are completed

And this is the list of available variables you can change (assign new values):

The weights/reps/RPE and timers:

- \`weights\`
- \`reps\`
- \`minReps\`
- \`RPE\`
- \`timers\`
- \`setTime\`
- \`amraps\`
- \`logrpes\`
- \`askweights\`

For those, you can specify what set, set variation, day or week you want to change it in. To target specific set, you use the following syntax:

\`\`\`javascript
weights[week:day:setvariation:set]
\`\`\`

Where the values of week/day/setvariation/set is either a number (or expression that calculates to a number), or \`*\` - that'd mean **any** week/day/setvariation/set.

If you omit any leading value, it's assumed it's a \`*\`. For example:

\`\`\`
Bench Press / 3x8 / progress: custom() {~
  // Changes the weights across all sets for the exercise
  weights = 50lb // same as weights[*:*:*:*] = 50lb

  // Changes the 5th set across all weeks/days/setvariations
  weights[5] = 50lb // same as weights[*:*:*:5] = 50lb

  // Changes the 5th set in 3rd day across all weeks/setvariations
  weights[3:*:5] = 50lb // same as weights[*:3:*:5] = 50lb
~}
\`\`\`

You can also change 1RM of an exercise, via assigning to \`rm1\` variable:

\`\`\`
Bench Press / 3x8 / progress: custom() {~
  rm1 = weights[1]
~}
\`\`\`

You can also set the values of the following variables:

- \`setVariationIndex\`
- \`exerciseVariationIndex\`
- \`descriptionIndex\`

But more about those below in the section about "Set Variations", "Exercise Variations" and "Advanced Descriptions"

### State Variables

Sometimes you need to remember some values between the workouts. For example, you want to increase the weight after 3 successful attempts, so you need to know what is the current attempt, and how many already happened.

For that, you can use **state variables**. Those can hold the value between the workouts. You list them inside the parenthesis of \`custom()\`, and then refer to them within the \`{~ ... ~}\` block. For example:

\`\`\`
Bench Press / 3x8 / progress: custom(attempt: 0) {~
  if (completedReps >= reps) {
    state.attempt += 1
    if (state.attempt > 3) {
      weights += 5lb
      state.attempt = 0
    }
  }
~}
\`\`\`

The \`attempt\` variable will be increased across workouts, and then reset to 0 once you hit 3 successful attempts.

Another use case for the state variables is in reusing the \`progress: custom()\` logic. The scripts can become pretty large, and usually you want multiple exercises to follow the same logic. So, for that you can reuse it! For that, just specify the exercise you're reusing the logic from like this: \`Bench Press / 3x8 / progress: custom() { ...Squat }\`. I.e. add it within the curly braces - \`{\` and \`}\` (without tildas! So the app would know it's not the script itself). For example, if we want to reuse the logic above, it'd look like this:

\`\`\`
Bench Press / 3x8 / progress: custom(attempt: 0) {~
  if (completedReps >= reps) {
    state.attempt += 1
    if (state.attempt > 3) {
      weights += 5lb
      state.attempt = 0
    }
  }
~}

Squat / 3x8 / progress: custom(attempt: 0) { ...Bench Press }
\`\`\`

But we may want to have higher weight increments for Squat. For that, we can **parameterize** the script with the state variables! Let's add another state variable \`increment\`, and use it in the script:

\`\`\`
Bench Press / 3x8 / progress: custom(attempt: 0, increment: 5lb) {~
  if (completedReps >= reps) {
    state.attempt += 1
    if (state.attempt > 3) {
      weights += state.increment
      state.attempt = 0
    }
  }
~}

Squat / 3x8 / progress: custom(attempt: 0, increment: 10lb) { ...Bench Press }
\`\`\`

You can see that now we use \`state.increment\` in \`weights += state.increment\` expression. And we use different values for \`increment\` - \`5lb\` in Bench Press and \`10lb\` in Squat.

There's also a way to define **user-prompted** state variables. For that, add a \`+\` sign after the variable name, like this:

\`\`\`
Bench Press / 3x8 / progress: custom(shouldBumpWeight+: 0) {~
  if (shouldBumpWeight > 0) {
    weights += 5lb
  }
~}
\`\`\`

In this case, after the last set the app will ask the user for the \`shouldBumpWeight\` value. And if user
enters 1, the weight would be increased. Otherwise - it'd stay the same.

When reusing progress logic, you may omit the variables with the same value. I.e., this:

\`\`\`
Bench Press / 3x8 / progress: custom(attempt: 0, increment: 5lb) {~
  // ...some logic
~}

Squat / 3x8 / progress: custom(attempt: 0, increment: 10lb) { ...Bench Press }
\`\`\`

and this:

\`\`\`
Bench Press / 3x8 / progress: custom(attempt: 0, increment: 5lb) {~
  // ...some logic
~}

Squat / 3x8 / progress: custom(increment: 10lb) { ...Bench Press }
\`\`\`

are equivalent (note we skipped \`attempt: 0\` in the second example).


### Temporary Variables

Sometimes you want to store long math expression value in a variable to use it across the script. You can do it with temporary variables. The syntax looks like this - \`var.foo = 30lb\`. I.e. they should be prefixed with \`var.\`. For example:

\`\`\`
Bench Press / 3x8 / progress: custom() {~
  var.foo = floor(completedReps[1] / 2)
  if (completedReps >= reps) {
    reps[2] = var.foo
    reps[3] = var.foo
    reps[4] = var.foo
  }
~}
\`\`\`

### Loops

There's also a way to iterate over the sets with **loops**. It looks like this:

\`\`\`
Bench Press / 3x8 / progress: custom() {~
  for (var.i in completedReps) {
    weights[var.i] = weights[var.i] + 5lb
  }
~}
\`\`\`

That would set the weights of the next workout to 5lb more than finished weights of this workout.
The syntax is \`for (var.i in weights)\`, where \`var.i\` should always be a temporary variable (i.e. start with \`var.\`), and 
the expression on the right side of \`in\` should return an array.
The \`var.i\` would contain the index of each set, starting from 1.

### Prints

For debugging purposes, there's \`print\` function. You can use it to debug your scripts. You can pass numbers, weights, percentages and text there. It looks like this:

\`\`\`
print(1, 20lb, 30%)
print(100, weights[1], completedReps[2])
print(var.max)
print("e1RM", rm1)
print("Next weight: " + weights[1])
\`\`\`

It accepts any number of arguments. Each call prints one line, with the values separated by commas, like \`e1RM, 225lb\`. You'll see all the prints either in playground or when you finish exercise during workout, after all sets are done.

### Text

You can write text in double quotes, like \`"heavy"\`. Text can't contain \`"\`, \`\\\`, \`~\` or a line break.

Text works mostly like in JavaScript:

- \`+\` joins text: \`"e1RM: " + rm1\` gives \`e1RM: 225lb\`. Numbers, weights and percentages print with up to 2 decimals.
- \`==\` and \`!=\` compare text exactly, and case matters: \`"Squat" == "squat"\` is false. Text is never equal to a number.
- \`<\`, \`>\`, \`<=\`, \`>=\` compare two texts in alphabetical order. Comparing text to a number is an error.
- \`-\`, \`*\`, \`/\`, \`%\` on text are errors.
- In \`if\`, \`!\`, \`&&\` and \`||\`, empty text \`""\` is false, and any other text is true.
- You can store text in temporary variables: \`var.mode = "heavy"\`, and add to it: \`var.mode += "!"\`.
- You can't store text in state variables, \`weights\`, \`reps\`, \`rm1\` or other set variables, and you can't use it as an index.

There's a built-in \`exercise\` variable with the name of the current exercise, as the program prints it, including the label. E.g. \`"t1: Squat"\` or \`"Bench Press, Dumbbell"\`.

### Checking which exercise runs the script

When several exercises reuse the same template, you can branch on the exercise with \`isProgramExercise\` and \`isExercise\`:

\`\`\`
t1 / used: none / 3x5 / progress: custom() {~
  if (completedReps >= reps) {
    if (isExercise("Deadlift")) {
      weights += 10lb
    } else {
      weights += 5lb
    }
  }
~}

t1: Squat / ...t1
t1: Deadlift / ...t1
t1: Bench Press / ...t1
\`\`\`

- \`isProgramExercise("t1: Squat")\` is true only for that exact line of the program. The label has to match. If you don't specify equipment, it means the exercise's default equipment, so for a barbell squat both \`"t1: Squat"\` and \`"t1: Squat, Barbell"\` match.
- \`isExercise("Squat")\` is true for the Squat with any label. Equipment works the same way as in \`isProgramExercise\`: \`"Squat"\` means the default equipment, so it matches a barbell squat but not a dumbbell squat. Use \`isExercise("Squat, Dumbbell")\` for the dumbbell one.

Both match exercise names the same way the program does, so letter case and exercise aliases don't matter.

### Update

\`progress: \` logic updates the weights/reps/etc **in the program**, after you finish a workout. But there's also a way to update sets while you're doing a workout! For example, you want to set the number of drop sets or dropset reps based on the first set completed reps, or something like that.

For that, you can use \`update: custom()\` syntax, which is very similar to \`progress: custom()\`. The difference is that you cannot change program state variables, and you cannot access the program at all - only read the program state, and the currently ongoing workout values. The script would be run **before** completing any sets (with \`setIndex\` == 0), and then every single time user taps on a set.

So, the list of variables you can get values from is pretty much the same:

- \`weights\`
- \`originalWeights\`
- \`completedWeights\`
- \`reps\`
- \`minReps\`
- \`completedReps\`
- \`completedRepsLeft\`
- \`RPE\`
- \`completedRPE\`
- \`timers\`
- \`setTime\`
- \`completedSetTime\`
- \`completedSetTimeLeft\`
- \`rm1\`
- \`bodyweight\`
- \`day\`
- \`week\`
- \`dayInWeek\`
- \`programNumberOfSets\`
- \`numberOfSets\`
- \`completedNumberOfSets\`
- \`setVariationIndex\`
- \`exerciseVariationIndex\`
- \`descriptionIndex\`
- \`amraps\`
- \`logrpes\`
- \`askweights\`
- \`warmupWeights\`, \`warmupReps\`, \`warmupTimers\`, \`numberOfWarmupSets\`
- \`completedWarmupWeights\`, \`completedWarmupReps\`, \`completedNumberOfWarmupSets\`
- \`setIndex\` - index of a set that was tapped (it's 0 for the initial run - before completing any sets)

But assigning new values is only allowed to the following:

- \`weights\`
- \`reps\`
- \`minReps\`
- \`RPE\`
- \`timers\`
- \`setTime\`
- \`numberOfSets\`
- \`amraps\`
- \`logrpes\`
- \`askweights\`
- \`warmupWeights\`
- \`warmupReps\`
- \`warmupTimers\`
- \`numberOfWarmupSets\`
- \`status\`

Warmup changes only affect the current workout, and only \`update\` scripts can make them. A percentage assigned to \`warmupWeights\` is a percentage of \`rm1\`, the same as for \`weights\`. This is different from \`warmup:\` in the program text, where it's a percentage of the first working set. For example, a heavy single at 90% of 1RM and no warmups on a deload week:

\`\`\`javascript
update: custom() {~
  if (setIndex == 0) {
    warmupWeights[numberOfWarmupSets] = 90%
    if (week == 4) {
      numberOfWarmupSets = 0
    }
  }
~}
\`\`\`

Like working sets, completed warmup sets are never changed or removed. When the first working weight changes at the start of a workout, the app rebuilds the warmups from the scheme, unless the script wrote any warmup variable.

So, to change the 2nd set, you do \`weights[2] = 60lb\`, and to change all sets, you do \`weights = 50lb\`.
You **cannot** change the sets that already completed, if you try that, it'd be ignored.

There is one exception. \`timers[setIndex]\` changes the rest timer of the set you just tapped. The script runs before the rest timer starts, so the new value is used for the rest right after that set. For example, add a minute of rest for every rep you missed:

\`\`\`
Bicep Curl / 3x5 30lb 180s / update: custom() {~
  if (setIndex > 0) {
    timers[setIndex] = 180 + 60 * (reps[setIndex] - completedReps[setIndex])
  }
~}
\`\`\`

Use \`=\` with the full value here, not \`+=\`. If you untap the set and tap it again, the script runs again, and \`+=\` would add the extra rest twice.

You can also change the color of the set you just tapped, with \`status\`. Set it to \`1\` for green, \`0\` for yellow, or \`-1\` for red. For example, make the set red if it was harder than planned:

\`\`\`
Squat / 3x5 200lb @8+ / update: custom() {~
  if (setIndex > 0 && completedRPE[setIndex] > RPE[setIndex]) {
    status = -1
  }
~}
\`\`\`

\`status\` is one value, not an array, so you can't write \`status[1]\`. It only works in \`update\` scripts, and it only changes the color - \`lp\`, \`dp\` and \`sum\` ignore it. If you don't set it, the set gets its usual color. If you read it before setting it, it's \`0\`. In the initial run, when \`setIndex\` is 0, setting it does nothing.

The color stays the same if you edit the reps or the weight after that. Untap the set and tap it again to run the script again.

The exercise gets the color of its worst set. So if you target the total number of reps, make the sets green, and let the last one decide:

\`\`\`
Pull Up / 3x10 0lb / update: custom() {~
  if (setIndex > 0) {
    status = 1
    if (setIndex == numberOfSets && sum(completedReps) < 30) {
      status = -1
    }
  }
~}
\`\`\`

You cannot change other set variations, weeks or days, so syntax like \`weights[1:2:3:4]\` is not allowed, you can only do \`weights\` or \`weights[1]\`.

By changing \`numberOfSets\` you can add or delete sets. E.g. if you had 2 sets, and you do \`numberOfSets = 5\`, you'll add 3 more sets. You can also delete the sets - if you had 5 sets, and you do \`numberOfSets = 2\`, it'd delete last 3 sets. But again - only if they weren't already finished.

By default, it will add the same sets as the last set in that exercise. If you want to tweak new sets (or change existing), you can use \`sets()\` function. It accepts 9 arguments (!), and looks like this:

\`\`\`javascript
sets(fromIndex, toIndex, minReps, maxReps, isAmrap, weight, timer, rpe, shouldLogRpe)
\`\`\`

If \`minReps\` and \`maxReps\` are diffrent, it'll make it a rep range. \`isAmrap\` and \`shouldLogRpe\` should be \`0\` or \`1\` (\`1\` means it's enabled).

Using all of that, we can implement the example above - based on how many reps we did - add 3 sets and set the reps to half of the first set reps.

\`\`\`
Bench Press / 3x8 / update: custom() {~
  if (setIndex == 1 && completedReps[1] >= reps[1]) {
    numberOfSets = 4
    sets(2, 4, floor(reps[1] / 2), floor(reps[1] / 2), 0, weights[1], 0, 0)
  }
~}
\`\`\`

\`floor(reps[1] / 2)\` makes sure that if there's a reminder when dividing by 2, we round it down. Like 5 / 2 -> 2.

You usually would want to always add a condition on \`setIndex\`, to ensure you're running the update script at the
right time, and also to distinguish initial run (wth \`setIndex\` == 0) and runs when you complete sets.

We can also reuse the update scripts, similarly to the \`progress: custom()\` scripts, with \`{ ...Squat }\` syntax:

\`\`\`
Bench Press / 3x8 / update: custom() {~
  if (setIndex == 1 && completedReps[1] >= reps[1]) {
    numberOfSets = 4
    sets(2, 4, floor(reps[1] / 2), floor(reps[1] / 2), 0, weights[1], 0, 0)
  }
~}

Squat / 3x8 / update: custom() { ...Bench Press }
\`\`\`

You can specify both \`update: custom()\` and any \`progress: \` within the same exercise.

### Bodyweight and Assisted Exercises

For exercises like Pull Ups, Dips, etc., you may want to include your bodyweight into the total weight for tracking and volume calculations. Liftosaur supports this through equipment settings and the \`bodyweight\` variable in scripts.

In **Equipment Settings** (Me -> Equipment), you can enable two options for any equipment type:

- **Bodyweight for Bar** - uses your bodyweight as the "bar" weight. The plate calculator will account for this.
- **Is assisting?** - if enabled, plates *reduce* the total weight instead of increasing it (for assisted pull-up machines, bands, etc.).

Your bodyweight is pulled from your profile (Me -> Bodyweight), and syncs from Apple Health / Google Fit if connected.

#### Assisted Pull Ups

Enable both **Bodyweight for Bar** and **Is assisting?** for the equipment (e.g. Leverage Machine). The weight in the program represents the assistance load (how much the machine helps). Use an \`update\` script to show the actual weight you're lifting during the workout:

\`\`\`
Pull Up, Leverage Machine / 3x8 50lb \\
  / update: custom() {~
    if (setIndex == 0) {
      weights = bodyweight - originalWeights[ns]
    }
  ~} / progress: lp(-5lb)
\`\`\`

The 50lb is the assistance load. At workout start, the displayed weight becomes your bodyweight minus 50lb. On success, \`lp(-5lb)\` reduces the assistance to 45lb next time (making it harder).

#### Weighted Pull Ups

Enable **Bodyweight for Bar** but keep **Is assisting?** disabled. The weight in the program represents the extra weight you add (e.g. on a belt). Create a custom equipment "Belt" or use "Bodyweight" equipment:

\`\`\`
Pull Up, Bodyweight / 3x8 25lb \\
  / update: custom() {~
    if (setIndex == 0) {
      weights = bodyweight + originalWeights[ns]
    }
  ~} / progress: lp(5lb)
\`\`\`

The 25lb is the added weight. At workout start, the displayed weight becomes your bodyweight plus 25lb. On success, \`lp(5lb)\` increases the added weight to 30lb.

#### Bodyweight-only (no extra weight)

For exercises with just bodyweight and no machine or belt, set the weight to \`0lb\`:

\`\`\`
Pull Up / 3x8 0lb / update: custom() {~
  if (setIndex == 0) {
    weights = bodyweight
  }
~}
\`\`\`

### Number of sets

To do number-of-sets-based progressions, you can use \`numberOfSets\` variable in your \`progress\` scripts, similar to how you could do it in the \`update\` scripts. E.g. this is how you could setup a set-based double progression (which would increase sets from 3 to 5, and then would increase weight and reset sets back to 3):

\`\`\`
Squat / 3x8 / progress: custom() {~
  if (completedReps >= reps) {
    if (numberOfSets < 5) {
      numberOfSets += 1
    } else {
      weights += 5lb
      numberOfSets = 3
    }
  }
~}
\`\`\`

You can also target specific weeks/days/setvariations if you want to. E.g. if you only want to change the number of sets on week 2, day 3, set variation 1, you can do \`numberOfSets[2:3:1] += 1\`.

### Set Variations

Sometimes you may want to have multiple sets x reps schemes within the same exercise, and switch between them on some condition. For example, in a popular weightlifting program called "GZCLP", you do \`5x3\` sets, but if you fail, you switch to \`6x2\` sets, and then - to \`10x1\` sets. To program that in Liftosaur, there's a concept of "set variations" - so that you can specify several set schemes and switch between them. Example above may look like this:

\`\`\`
Squat / 5x3 / 6x2 / 10x1 / progress: custom() {~
  if (completedReps >= reps) {
    weights = weights[ns] + 5lb
  } else {
    setVariationIndex += 1
  }
~}
\`\`\`

There, we increase the weight by 5lb if we successfully finished the sets. But if not - we'll increment \`setVariationIndex\`, which would become \`2\`, and the next time the first line of the exercise will look like:

\`\`\`
Squat / 5x3 / ! 6x2 / 10x1 / progress: custom() {~
\`\`\`

Note the exclamation mark \`!\` at \`6x2\` - that means that this is the current set variation. Putting that exclamation mark in front of a set variation makes it currently selected.

So, to define the set variations you just list them separated by \`/\`, and then use the \`setVariationIndex\` in the script to define the logic when to choose which set variation. And the app tracks which one is the current one by the \`!\` character.

### Exercise Variations

While set variations let you switch between different **sets x reps schemes**, exercise variations let you switch between different **exercises** (movements) within the same program exercise. This is useful for **progression ladders** - for example, the r/bodyweightfitness Recommended Routine, where you graduate from an easier movement to a harder one once you can do enough reps.

To define exercise variations, list the exercises separated by \`|\` in the exercise name section:

\`\`\`
Squat, Bodyweight | Pistol Squat | Front Squat / 3x8 / progress: custom() {~
  if (completedReps >= reps) {
    exerciseVariationIndex += 1
  }
~}
\`\`\`

There, once you hit the target reps, \`exerciseVariationIndex\` increments, which switches the current exercise from \`Squat\` to \`Pistol Squat\`, and then to \`Front Squat\`. The current variation is marked with a \`!\` (same convention as set variations), and the app moves the \`!\` as \`exerciseVariationIndex\` changes:

\`\`\`
Squat, Bodyweight | ! Pistol Squat | Front Squat / 3x8 / progress: custom() {~
\`\`\`

The first variation is the current one by default, so you don't need to put a \`!\` on it. \`exerciseVariationIndex\` is 1-based and wraps around (assigning past the last variation goes back to the first).

A few important notes:

- The **sets, reps, weights, and progress logic are shared** by all variations - only the movement itself changes. If you need a different set scheme per movement, combine this with set variations. Note that \`%\` and RPE weights resolve against the **current** variation's own 1RM, so the same \`75%\` gives a movement-appropriate load on each rung.
- An exercise with multiple variations **cannot be used as a reuse target** (e.g. \`...Squat\`). If you need to share sets/progress from a laddered exercise, move them into a \`used: none\` template and reuse that instead. A multi-variation exercise can still be a reuse **consumer**.
- Each variation's name (other than the first) can't include a label - the label is taken from the first variation.

### Advanced Descriptions

Similarly to set variations, you can specify mutliple descriptions per exercise, and switch between the current one by assigning to the \`descriptionIndex\` variable. The current one is marked the same as in set variations - by \`!\`.

To add mutliple descriptions, simply leave an empty line between them, like this:

\`\`\`
// This is the first description.
// We explain here how to do an exercise

// This is second description. Users already know what to do.
Squat / 5x3 / 6x2 / 10x1 / progress: custom() {~
  if (descriptionIndex == 1) {
    descriptionIndex = 2
  }
  if (completedReps >= reps) {
    weights += 5lb
  }
~}
\`\`\`

After finishing the first workout, you'll notice the program now marks the currently selected description:

\`\`\`
// This is the first description.
// We explain here how to do an exercise

// ! This is second description. Users already know what to do.
Squat / 5x3 / 6x2 / 10x1 / progress: custom() {~
  if (descriptionIndex == 1) {
    descriptionIndex = 2
  }
  if (completedReps >= reps) {
    weights += 5lb
  }
~}
\`\`\`

(note the \`!\` at the beginning of the second description).

### Split exercise lines

If the exercise lines get too long, and it becomes inconvenient to read and modify those, you can split them into multiple lines. Just add \`\\\` character at the end of a section, like this:

\`\`\`
Squat / 1x5 @8 75% 120s, 3x8 @9 60s \\
  / warmup: 1x5, 1x3, 1x1 \\
  / progress: lp(5lb)
\`\`\`

### Tags

Sometimes you want to change state variable of one exercise from another exercise. For that, you can use tags.
You can add tags to an exercise using \`id: tags(123)\` syntax, like this:

\`\`\`
Squat / 3x8 / id: tags(123)
\`\`\`

You may add multiple tags to the same exercise, and you may add same tags to multiple exercises, for example:

\`\`\`
Squat / 3x8 / id: tags(1, 100)
Bench Press / 3x8 / id: tags(1, 101)
\`\`\`

So they both will have the same tag \`1\`, and also Squat will have \`100\`, and Bench Press - \`101\`.

And then you can change their state variables from another exercise. Let's say they specify progression like this:

\`\`\`
Squat / 3x8 / id: tags(1, 100) / progress: custom(rating: 0) {~ ~}
Bench Press / 3x8 / id: tags(1, 101) / progress: custom(rating: 0) { ...Squat }
\`\`\`

So, from another exercise you can change the rating state variable:

\`\`\`
Overhead Press / 3x8 / progress: custom() {~
  // Changes the rating state var in both Squat and Bench Press
  state[1].rating = 10

  // Changes the rating state var only in Bench Press
  state[101].rating = 10
~}
\`\`\`

I.e. the syntax is \`state[tag].variablename = value\`.

## Script Language Reference

### Types

Result of an expression could be a number, weight, percentage, boolean or text.
Number, percentage or weight could be assigned to a state variable.
Only number could be used for number of reps for set expressions.
Number, percentage or weight could be used for set weight expressions.

### Values

The values are numbers (1, 3, 100, 31534532, etc.), and also you can add kg or lb suffix to the number to indicate that it is a weight (like 1lb, 3kg, 100lb, 31534532kg). You can also add '%' to indicate this is percentage (of 1 Rep Max)

Using lb/kg is recommended for when you deal with weights, because they will be converted to kilograms properly if user selects that unit on the settings screen.

### Operators

The following operators are available:

Math: +, -, /, \\*, %
Comparison: >, <, <=, >=, ==, !=
Logical: &&, ||, !
Ternary operator: for example \`3 > 4 ? 1 : 2\`

### If/else

You can add conditional logic to your scripts using \`if/else\` statements or ternary operators.

\`\`\`javascript
if (completedReps[1] > 5) {
  state.someVar = 10;
}

if (completedReps[1] > 10) {
  state.someVar = 15;
} else {
  state.someVar = 10;
}

if (completedReps[1] > 10) {
  state.someVar = 15;
} else if (completedReps[1] > 5) {
  state.someVar = 10;
} else {
  state.someVar = 5;
}

state.someVar = r[1][4] > 10 ? 15 : 10;
\`\`\`

### Assignment

You can assign values only to state variables, by \`=\` operator:

\`\`\`javascript
state.someVar = (10 + 15) * 2;
\`\`\`

There's also syntax to add/subtract/multiply/divide to the current value, like this:

\`\`\`javascript
state.someVar += 5
state.someVar -= 10
state.someVar *= 2 
state.someVar /= 2 
\`\`\`

### Climbing grades

Climbing grades are literals: Hueco grades like \`V5\` or \`VB\`, and YDS grades with the \`YDS\` prefix, like \`YDS5.9\`, \`YDS5.10a\` or \`YDS5.10a+\`. Grades can be compared and stored in vars and state variables. Grades on different scales can't be compared, and grades can't be used in math.

A state variable must start as a number, like \`custom(grade: 0)\`, before a script can store a grade in it.

\`\`\`javascript
state.grade = V5
if (state.grade >= V4) {
  var.climbed = 1
}

if (state.grade < YDS5.10a) {
  var.climbed = 0
}
\`\`\`

### Predefined read-only variables

You cannot assign values to them, but you can use their values. They are:

#### For \`progress: custom()\`:

- \`weights[n]\` or \`w[n]\` - initial weight after rounding of an N set. N starts from 1.
- \`originalWeights[n]\` - initial weight before rounding of an N set. N starts from 1.
- \`completedWeights[n]\` or \`cw[n]\` - completed weight of an N set. N starts from 1.
- \`reps[n]\` or \`r[n]\` - number of reps for an N set.
- \`minReps[n]\` or \`mr[n]\` - minimum reps for an N set (for rep ranges). If not a rep range, equals \`reps[n]\`.
- \`completedReps[n]\` or \`cr[n]\` - number of completed reps for an N set.
- \`completedRepsLeft[n]\` - number of completed reps for a left side for unilateral exercises for an N set.
- \`RPE[n]\` - if exercise has RPE - the RPE expression that's required for an N set.
- \`completedRPE[n]\` - if exercise has RPE, and the set is marked as Log RPE - RPE that user entered for an N set.
- \`timers[n]\` - if the exercise sets have explicit rest timer set up - value of that timer.
- \`setTime[n]\` - if the exercise sets have an active set timer (\`60s|30s\`) - the target value of that timer.
- \`completedSetTime[n]\` - the actual recorded duration of the set timer for an N set (the right side, on a unilateral exercise).
- \`completedSetTimeLeft[n]\` - the recorded duration of the left side, on a unilateral exercise.
- \`rm1\` - 1 Rep Max of a current exercise. You can set it in the Exercise Stats section (if you tap on exercise name on the workout screen)
- \`bodyweight\` - user's current bodyweight.
- \`day\` - current day number, starting from 1.
- \`week\` - for multi-week programs - current week number, starting from 1.
- \`dayInWeek\` - current index of day in week, starting from 1.
- \`programNumberOfSets\` - how many sets was prescribed by a program.
- \`numberOfSets\` or \`ns\` - how many sets were in the exercise.
- \`completedNumberOfSets\` - how many sets are completed (by a checkmark).
- \`setVariationIndex\` - current set variation index (see below about set variations)
- \`exerciseVariationIndex\` - current exercise variation index (see below about exercise variations)
- \`descriptionIndex\` - current description index
- \`amraps[n]\` - whether the set is AMRAP, \`1\` for AMRAP, \`0\` for not AMRAP
- \`logrpes[n]\` - whether to ask user what was the actual RPE, \`1\` to ask, \`0\` to not ask
- \`askweights[n]\` - whether to ask user what was the actual weight, \`1\` to ask, \`0\` to not ask
- \`warmupWeights[n]\`, \`warmupReps[n]\`, \`warmupTimers[n]\` - weight, reps and rest time of an N warmup set.
- \`completedWarmupWeights[n]\`, \`completedWarmupReps[n]\` - completed weight and reps of an N warmup set.
- \`numberOfWarmupSets\` - how many warmup sets the exercise has.
- \`completedNumberOfWarmupSets\` - how many warmup sets are completed.

#### For \`update: custom()\`:

Same as \`progress: custom()\`, but also \`setIndex\` - index of the set user just tapped.

### Predefined write variables

You assign new values to them.

#### For \`progress: custom()\`:

- \`weights[week:day:setvariation:set]\` - weight of a set
- \`reps[week:day:setvariation:set]\` - number of reps for a set.
- \`minReps[week:day:setvariation:set]\` - minimum reps for a set (for rep ranges).
- \`RPE[week:day:setvariation:set]\` - RPE that's required for a set.
- \`timers[week:day:setvariation:set]\` - rest timer that's assigned for a set.
- \`setTime[week:day:setvariation:set]\` - active set timer that's assigned for a set.
- \`amraps[week:day:setvariation:set]\` - whether to mark the set AMRAP, \`1\` for AMRAP, \`0\` for not AMRAP
- \`logrpes[week:day:setvariation:set]\` - whether to ask user what was the actual RPE, \`1\` to ask, \`0\` to not ask
- \`askweights[week:day:setvariation:set]\` - whether to ask user what was the actual weight, \`1\` to ask, \`0\` to not ask
- \`rm1\` - 1 Rep Max of a current exercise.
- \`setVariationIndex\` - index of the current set variation
- \`exerciseVariationIndex\` - index of the current exercise variation
- \`descriptionIndex\` - index of the current description
- \`numberOfSets[week:day:setvariation]\` - number of sets for the exercise in this workout

#### For \`update: custom()\`:

- \`weights[set]\` - weight of a set
- \`reps[set]\` - number of reps for a set.
- \`minReps[set]\` - minimum reps for a set (for rep ranges).
- \`RPE[set]\` - RPE that's required for a set.
- \`timers[set]\` - rest timer that's assigned for a set.
- \`setTime[set]\` - active set timer that's assigned for a set.
- \`rm1\` - 1 Rep Max of a current exercise.
- \`numberOfSets\` - number of sets for the exercise in this workout
- \`amraps[set]\` - whether to mark the set AMRAP, \`1\` for AMRAP, \`0\` for not AMRAP
- \`logrpes[set]\` - whether to ask user what was the actual RPE, \`1\` to ask, \`0\` to not ask
- \`askweights[set]\` - whether to ask user what was the actual weight, \`1\` to ask, \`0\` to not ask

### State variables

You can access the state variables you defined via \`state.\` prefix. E.g. \`state.myVar\`.
You can write values into them via assignment operator (\`=\`)

\`\`\`javascript
state.myVar = 4;
\`\`\`

### Built-in functions

There are some built-in functions you can use in the expressions. They are:

#### \`rpeMultiplier\`

Used for calculating the multiplier of 1RM given the reps and RPE. Like for example, for 13 reps at 9 RPE, it'd
return multiplier of 0.6, i.e. you probably would be able to lift 60% of your 1RM for 13 reps at 9 RPE.

\`\`\`javascript
state.weight * rpeMultiplier(13, 9);
\`\`\`

First argument is the number of reps (1-30), second - the RPE value (1-10). It uses the user's 1RM formula setting (RTS by default, or Epley, Brzycki or Lombardi), so a shared program gives slightly different numbers to users with different settings.

#### \`floor\`

It rounds the number down to the nearest integer.

\`\`\`javascript
state.nextWeight = floor(152.4lb);
state.reps = floor(2.7);
\`\`\`

#### \`ceil\`

It rounds the number up to the nearest integer.

\`\`\`javascript
state.nextWeight = ceil(152.4lb);
state.reps = ceil(2.7);
\`\`\`

#### \`round\`

It rounds the number to the nearest integer.

\`\`\`javascript
state.nextWeight = round(152.4lb);
state.reps = round(2.7);
\`\`\`

#### \`random\`

Returns a random whole number between \`min\` and \`max\`, both included. Both arguments must be whole numbers.

\`\`\`javascript
state.target = random(8, 12);
\`\`\`

Each call returns a new number, also inside a loop. The numbers come from the workout itself, so the same workout always gives the same numbers - on the phone, on the watch, and in the preview under the exercise. A new workout gives new numbers.

In a \`progress\` script, \`reps = random(2, 11)\` picks one number and gives it to all sets. In an \`update\` script, it picks a new number for each set that isn't completed yet.

To shuffle the sets, do it in an \`update\` script at the start of the workout. A \`progress\` script can't do it: there, a change to \`reps[2]\` only applies to the next workout, so reading \`reps[2]\` again in the same script still returns the old value. This one shuffles the sets once, when the workout starts (a "deck of cards" workout):

\`\`\`javascript
Push Up / 1x8, 1x10, 1x2, 1x9, 1x7, 1x11 / update: custom() {~
  if (setIndex == 0) {
    for (var.i in reps) {
      var.j = random(var.i, numberOfSets)
      var.card = reps[var.i]
      reps[var.i] = reps[var.j]
      reps[var.j] = var.card
    }
  }
~}
\`\`\`

#### \`sum\`

Sums all values. Accepts any combination of arrays, individual numbers, and weights as arguments.

\`\`\`javascript
if (sum(completedReps) >= 15) {
  state.weight += 5lb;
};
state.total = sum(1, 2, 3);
state.allReps = sum(reps, completedReps);
state.adjusted = sum(10, completedReps);
\`\`\`

#### \`min\`

Finds the minimum value. Accepts any combination of arrays, individual numbers, and weights as arguments.

\`\`\`javascript
state.minWeight = min(weights);
state.smallest = min(7, 2, 5);
state.lowest = min(reps, completedReps);
state.capped = min(10, completedReps);
\`\`\`

#### \`max\`

Finds the maximum value. Accepts any combination of arrays, individual numbers, and weights as arguments.

\`\`\`javascript
state.maxCompletedReps = max(completedReps);
state.biggest = max(2, 7, 5);
state.highest = max(reps, completedReps);
state.floored = max(1, completedReps);
\`\`\`

#### \`increment\`

It's a function that accepts weight, and returns incremented weight - minimum possible increment of the weight, based on the equipment settings. I.e. it will take into account the available plates, or what's the next
fixed weight on the equipment.

\`\`\`javascript
weights[1] = increment(completedWeights[1]);
\`\`\`

#### \`decrement\`

It's a function that accepts weight, and returns decremented weight - minimum possible decrement of the weight, based on the equipment settings. I.e. it will take into account the available plates, or what's the previous
fixed weight on the equipment.

\`\`\`javascript
weights[1] = decrement(completedWeights[1]);
\`\`\`

#### \`sets\`

To setup new sets (or change existing), it works only for \`update: custom()\`. It accepts 9 arguments (!), and looks like this:

\`\`\`javascript
sets(fromIndex, toIndex, minReps, maxReps, isAmrap, weight, timer, rpe, shouldLogRpe)
\`\`\`

If \`minReps\` and \`maxReps\` are diffrent, it'll make it a rep range. \`isAmrap\` and \`shouldLogRpe\` should be \`0\` or \`1\` (\`1\` means it's enabled).

\`\`\`javascript
sets(2, 4, 6, 6, 0, 50lb, 8, 0)
\`\`\`

This will set 6 reps, 50lb, non-AMRAP, @8 RPE (without logging RPE) to sets from 2 to 4.

#### \`calculate1RM\`

Estimates 1 Rep Max from a weight and number of reps, using the user's 1RM formula setting (RTS by default, or Epley, Brzycki or Lombardi). \`calculateTrainingMax\` uses the same setting.

\`\`\`javascript
var.estimated = calculate1RM(completedWeights[1], completedReps[1]);
\`\`\`

#### \`calculateTrainingMax\`

Calculates a Training Max from a weight and number of reps.

\`\`\`javascript
var.tm = calculateTrainingMax(completedWeights[1], completedReps[1]);
\`\`\`

#### \`roundWeight\`

Rounds a weight to the nearest valid plate increment based on the exercise's equipment settings.

\`\`\`javascript
weights[1] = roundWeight(rm1 * 80%);
\`\`\`

#### \`zeroOrGte\`

Checks if each element in the first array is either zero or greater than or equal to the corresponding element in the second array. Useful for checking if all non-skipped sets met the rep target.

\`\`\`javascript
if (zeroOrGte(completedReps, reps)) {
  weights += 5lb;
}
\`\`\`

#### \`isProgramExercise\`

Returns true if the script runs for the given program line. The label must match, and the default equipment is used if you don't specify one.

\`\`\`javascript
if (isProgramExercise("t1: Squat")) {
  weights += 10lb;
}
\`\`\`

#### \`isExercise\`

Returns true if the script runs for the given exercise, with any label. Equipment is checked only if you specify it.

\`\`\`javascript
if (isExercise("Squat") || isExercise("Deadlift")) {
  weights += 10lb;
}
\`\`\`
`;

export default content;
