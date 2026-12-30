---
id: first-run-and-settings
title: "First Run and Settings"
shortDescription: "Pick your units, equipment and program on the first run, then tune the Me tab: dark mode, text size, week start, Always On Display and more."
category: "Start here"
order: 10
datePublished: "2026-09-27"
dateModified: "2026-11-27"
screenshots: [first-run-and-settings-welcome, first-run-and-settings-me]
---

## Starting for the first time

![The welcome screen](/images/features/first-run-and-settings/first-run-and-settings-welcome.webp)

The first screen shows five short slides about the app. They change on their own every 5 seconds.

Tap **Get started** to begin setup. Tap **I have an account** to sign in and pull your data from the cloud. See [Account](/features/account) for sign-in options.

## Picking your units

![Pick your units](/images/features/first-run-and-settings/first-run-and-settings-units.webp)

The **Pick your units** screen has two buttons: **Pounds (lb)** and **Kilograms (kg)**. Pick one and tap **Continue**.

This becomes the default unit for programs and weights. You can change it later under **Me → Weight Units**, or per equipment type.

## Setting up equipment and plates

![What equipment do you have?](/images/features/first-run-and-settings/first-run-and-settings-equipment.webp)

The **What equipment do you have?** screen lists equipment types with a toggle for each. Turn on the ones your gym has. The app uses them to round program weights to what you can load.

Tap **Set up plates** to enter the bar weight and plates for each equipment type, then tap **Continue**. Tap **Skip** to keep the defaults.

Next, a short survey asks where you heard about Liftosaur. You can tap **Skip**.

See [Equipment and gyms](/features/equipment-and-gyms) for how rounding works and how to change this later.

## Choosing a program

The **Choose your program** screen has four options:

- **Pick a built-in program**: choose from routines like 5/3/1 and GZCLP. See [Built-in programs](/features/built-in-programs).
- **Create a program**: build your own from scratch. See [Program editor](/features/program-editor).
- **Import from link**: paste a link from the program web editor. See [Sharing programs](/features/sharing-programs).
- **Go without program**: run ad hoc workouts and build the program along the way.

After you pick a program, the app opens the Home tab.

## Tours and help tips

Until you have finished 4 workouts, the app shows a tour the first time you open the workout screen, the program editor, and the program exercise editor. Each tour is a set of cards with **Next →**, **← Back**, and **Done** buttons. Tap the X in the corner to close it early.

Every screen with a tour or a help page has a question-mark icon in the top right corner. Tap it to replay the tour or open the help page. The **Me** tab opens a help page about settings.

Some screens show a tip box with a question-mark icon. Tap its X to close it. A closed tip stays closed.

## The Me tab

![The Me tab](/images/features/first-run-and-settings/first-run-and-settings-me.webp)

Tap **Me** in the footer. The top row is **Program**, showing the current program name. Tap it to switch programs. Below it, the settings are grouped:

- **Account**: **Account** shows your email or "Not signed in" ([Account](/features/account)). **Nickname** is used on your profile page. **Is Profile Page Public?** appears when you are signed in. **Friends** opens your [friends](/features/friends). **API Keys** opens the keys for the [API](/features/api).
- **My Measurements**: **Bodyweight** and **Bodyfat** show your latest values. **Measurements** and **Sleep & Nutrition** open the tracking screens ([Measurements](/features/measurements)).
- **Workout**: **Exercises** ([Exercise library](/features/exercise-library)), **Muscle Groups**, **Timers** ([Rest timer](/features/rest-timer)), **1RM Formula**, **Effort Scale** (RPE or [RIR](/features/set-types)), **Notifications**, **Available Equipment** ([Equipment and gyms](/features/equipment-and-gyms)), **Weight Units**, **Length Units**, **Week starts from:**, and **Always On Display**. **Current Gym** appears when you have more than one gym.
- **Sound**: a **Vibration** toggle and a volume slider for the rest timer chime. On Android with [Premium](/features/premium), **Ignore Do Not Disturb** lets the notification sound play in Silent mode.
- **Sync**: **Apple Health** on iOS or **Google Health Connect** on Android ([Health sync](/features/health-sync)).
- **Appearance**: the text size slider and **Theme**.
- **Import / Export**: export to JSON, CSV, or a text file, and import history and programs ([Import and export](/features/import-export)).
- **Miscellaneous**: **Changelog**, **Contact Us**, **Discord Server**, **Privacy Policy**, **Terms & Conditions**, **Licenses**, **Documentation**, **Source Code on Github**, and **Roadmap**.

## Units, week start, and automatic conversion

**Weight Units** is kg or lb. **Length Units** is cm or in, used for body measurements.

When you clone a built-in program, the app converts its weights to your unit. When you import a program from a link with the other unit, the app asks: "The program has weights in kg, do you want to convert them to lb?".

**Week starts from:** is Sunday or Monday. It sets the first day in the week calendar on the Home tab and in [Week insights](/features/week-insights).

## Pick your 1RM formula

**Me → 1RM Formula** picks the formula that converts between reps, RPE and a percentage of your 1RM. Each option shows the percentage it gives for 5, 10 and 15 reps.

- **RTS (Tuchscherer)** is the default. It follows Mike Tuchscherer's RPE chart.
- **Epley** gives heavier weights on high-rep sets: 67% of 1RM for 15 reps, against 60% with RTS.
- **Brzycki** stays within 2% of RTS up to 15 reps and drops faster after that.
- **Lombardi** gives the heaviest high-rep weights: 76% of 1RM for 15 reps.

The formula sets the weights of RPE sets, the estimated 1RMs in history and [graphs](/features/graphs), and the `rpeMultiplier()`, `calculate1RM()` and `calculateTrainingMax()` functions in [Liftoscript](/features/liftoscript). Epley, Brzycki and Lombardi count reps in reserve as extra reps.

## Dark mode and text size

![Appearance settings](/images/features/first-run-and-settings/first-run-and-settings-appearance.webp) ![Dark mode on](/images/features/first-run-and-settings/first-run-and-settings-dark-mode.webp)

**Theme** under **Appearance** has three options. **System**, the default, follows your phone's light or dark mode. **Light** and **Dark** keep the app in one theme.

The text size slider, marked **A A**, goes from 12 to 24 in steps of 2. It starts from your device text size, and the label under it says **Matching your device text size**. Move it, and the label changes to **Set in the app**. Tap **Use device size** to follow the device again. Icons and exercise thumbnails scale with the text.

## Keeping the screen on

Turn on **Always On Display** under **Workout** to stop the screen from sleeping while the app is open. It is off by default.
