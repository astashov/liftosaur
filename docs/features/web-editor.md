---
id: web-editor
title: "Editing on Desktop"
shortDescription: "Write your program in a browser with a full keyboard, autocomplete and weekly volume stats, then send it to the phone with one link."
category: "Programs"
order: 60
datePublished: "2026-09-27"
dateModified: "2026-11-27"
screenshots: []
---

## Open the editor

Go to [liftosaur.com/planner](/planner), the **Web Editor** link in the site menu. You do not need an account to write a program there. The page starts with **Week 1** and **Day 1** and a help box that shows the syntax.

The editor is built for a big screen. On a laptop the stats sit to the right of the text. If you close the help box, **How to use Web Editor** brings it back.

## Write the program

Each day has an **Exercises** text box. Type one exercise per line, with sets and reps after a slash:

```liftoscript
Bench Press / 5x5 / 90s
Squat / 3x8 @8
```

Autocomplete suggests exercise names as you type. Errors show inline, in the text. See [Liftoscript](/doc/liftoscript) for the full syntax.

The toolbar has three modes, the same as the Program tab in the app: **Reorder**, **By Weeks** and **Full Program**.

**By Weeks** shows one week at a time, with a text box per day. Weeks are tabs that scroll sideways, with arrow buttons when they do not fit. The **+** after the tabs adds a week. The icons next to the week name duplicate or delete it. A copy goes to the end as the last week. **Add Day** adds a day. **Add week description** and **Add workout description** add Markdown notes.

**Reorder** is the drag-and-drop grid from the app. Drag weeks, days and exercises to change the program structure. It needs a program without errors.

**Full Program** puts the whole program in one text, with `# Week 1` and `## Day 1` headings. This mode has find and replace with regular expressions, and multiple cursors with Cmd+click or Ctrl+click. Every change shows up in the other modes right away, so you can switch modes at any time.

**Undo** and **Redo** in the toolbar, or Cmd+Z, undo the same steps in every mode and every text box.

## Check volume and balance

To the right of the editor is a side panel with two parts. **Summary** shows the days per week, the exercises per day and the workout time. **Stats** has three tabs: **Weekly**, **Daily** and **Exercise**. On a narrow screen, the panel opens from a toolbar button.

The **Weekly** tab shows **Total Sets**, **Strength Sets** and **Hypertrophy Sets**, then sets for **Upper**, **Lower**, **Core**, **Push**, **Pull** and **Legs**, then sets per muscle group.

Each line reads like `Chest: 8↑ (3s, 5h), 2d`: 8 sets in total that week, of which 3 are strength (`s`, under 8 reps) and 5 hypertrophy (`h`, 8 reps or more), on 2 days (`d`). A synergist set counts as a fraction, 0.5 by default, and each number is rounded on its own, so the parts may not add up to the total.

The 13 main muscle groups have a weekly set range, 10 to 18 sets unless you change it, and a frequency target, 2 days by default. Smaller groups such as neck or forearm flexors have no range until you set one, so they show a plain count. The total is green inside the range, yellow between 70% of the minimum and 130% of the maximum, red further off. The arrow tells you which way to go: **↑** means add sets, you are below the minimum, **↓** means you are above the maximum, no arrow means inside the range. The day count is green at the target, yellow at half of it, red below. The type lines have no range, so no color and no arrow.

Hover a number to see which exercises count toward it and how much.

A front and back body figure below the numbers shades the muscles you train that week.

The cog icon opens **Settings**. There you set the **Strength sets %** and **Hypertrophy sets %** split, the **Synergist multiplier**, and the **Min**, **Max** and **Freq, days** targets under **Weekly Sets Per Muscle Group**. When you are signed in, these settings save to your account and the app uses them too.

The **Daily** tab shows the same numbers for one day. The **Exercise** tab graphs the volume and intensity of one exercise per week.

## Try the program before you run it

Click the eye icon to open **Program Preview**. It lists every workout the program will produce. Turn on **Enable Playground** to complete sets by tapping the squares. The preview then runs the progress scripts, so you can see how the weights change after a finished workout.

## Send it to your phone

Click **Copy program link** in the **Summary**. The editor copies a link to the clipboard and shows a QR code for it. **Export program to image** under it saves the program as a picture. The link holds the full program, so it never changes after you copy it. Editing the program again makes a new link.

In the app, open **Choose your program** and tap **Import from link**. The sheet says **Paste link from /program web editor**. Paste the link and tap **Add**. The app accepts `liftosaur.com/p/...` and `liftosaur.com/n/...` short links, and long links with the program data inside.

If you are signed in on the web, the banner above the editor has a second way. Click **Add this program to your account**. The program goes straight to your account, and the page opens it in saved mode.

## Edit an app program on a laptop

Sign in on the web and open [liftosaur.com/user/programs](/user/programs), the **My Programs** link in the site menu. Click a program name to open it in the editor. **New Program in Your Account** creates one there. **New Standalone Program** opens a blank `/planner` page.

From the phone, open the program, tap the three dots in the top right, then **Copy Private Link to Program**. Open the copied `liftosaur.com/user/p/...` link on the laptop. This item needs an account.

A program from your account opens with a **Save** button. There is no autosave. **Save** stays off until you change something, and the browser warns you if you leave with unsaved changes. Once saved, the phone gets the new program without a restart.

Every save on the web or in the app stores a snapshot. **Versions** in the **Summary** opens the list, and you can restore any of the last 100.

## Train from a laptop

The app itself runs in a browser at [liftosaur.com/app](/app), with the same screens as the phone, including **Import from link**. Sign in with the same account and history and programs sync between the browser and the phone.

The page is a PWA (installable web app). Add it to your home screen or dock, and it opens full screen with the Liftosaur icon.
