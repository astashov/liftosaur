---
id: chatgpt-claude-and-ai
title: "Using AI with Liftosaur"
shortDescription: "Connect ChatGPT, Claude or Gemini to Liftosaur and ask the assistant to write programs, log workouts, build dashboards and analyze your history."
category: "Start here"
order: 20
datePublished: "2026-09-27"
dateModified: "2026-11-10"
screenshots: [chatgpt-claude-and-ai-autofill]
headerScreenshots: false
---

## Add Liftosaur to ChatGPT

Liftosaur is in the ChatGPT plugin directory. There is nothing to configure and no URL to paste.

1. Open [Liftosaur in the ChatGPT plugin directory](https://chatgpt.com/plugins/plugin_asdk_app_6a5bb283d24481918813e6efbc3d66ad), or open **Plugins** in ChatGPT and search for **Liftosaur**.
2. Select **Connect**.
3. Sign in with your Liftosaur account and approve access.
4. In a chat, write **@Liftosaur** before your request, or select **+** → **More** and pick Liftosaur.

From then on you talk to it like this:

- "@Liftosaur create a 4-day upper/lower program with linear progression."
- "@Liftosaur I did 3x5 squats at 225 lb today, log it."
- "@Liftosaur how has my bench press progressed over the last month?"
- "@Liftosaur my program does not have enough back work, fix it."
- "@Liftosaur make me a dashboard with my bench e1RM and my weekly chest sets."

The change lands in the app right away. There is no need to close and reopen it.

Plugin availability depends on your ChatGPT plan, region and workspace settings. If **Connect** is greyed out in a workspace, ask the administrator to enable Liftosaur for your role.

## What the assistant can do

Behind the plugin is the Liftosaur MCP server. MCP (Model Context Protocol) is an open standard that lets an AI assistant call tools in another app. The assistant gets these tools:

- **Programs**: list your programs, read a program's Liftoscript source, create a program, update it, or delete it.
- **Workout history**: list your workouts with date filters, read one workout, log a new workout, edit one, or delete one.
- **Live workout**: start a workout, read the one in progress, log sets with reps, weight and RPE or RIR, swap, add, move or remove an exercise, and finish or discard it.
- **Custom exercises**: list, read, create, update and delete your custom exercises.
- **Gyms and equipment**: list your gyms, add one, rename one or make it current, and edit bars, plates and fixed weights.
- **Exercise settings**: read and set your 1RM, weight rounding, equipment and notes per exercise.
- **Measurements**: read your bodyweight, body part and body fat history, add a value, edit one, or delete one.
- **Dashboards**: list your dashboards on the Graphs tab, read one, create one, edit one, switch to one, or delete one. `run_dashboard` tries a dashboard on your data before saving it.
- **Testing and analysis**: `run_playground` simulates a workout to check that a progression works. `get_program_stats` reports duration per day, weekly volume per muscle group, and the strength vs hypertrophy split.
- **Reference**: the Liftoscript language reference, complete program examples, the program design guide, the Liftograph dashboard reference, the workout record format, the built-in exercise list, and the source of every built-in program.

Everything that touches your account needs [Premium](/features/premium). The reference tools work without an account.

## Write a program with an assistant

Ask for the program you want. The assistant reads the Liftoscript reference, writes the program, tests it with `run_playground`, and saves it to your account with `create_program`. If it skips the reference and the syntax comes out wrong, tell it to call `get_liftoscript_reference` first.

To change a program, describe the change. The assistant reads your current program with `get_program`, edits the Liftoscript, and saves it with `update_program`.

To check balance, ask for `get_program_stats`. It returns volume per muscle group and session length.

## Run a workout with an assistant

Say "start my next workout". The assistant starts it with `start_workout`, and it shows up on your phone too after a [sync](/features/sync-and-offline). Then tell it what you did, like "first set done" or "8 reps, 2 left in the tank". It logs the sets with `log_sets`, and you can log others on the phone in the same workout.

If a machine is taken or a lift hurts, say "swap bench press for dumbbell press". `update_workout_exercise` changes it for this workout only, and your program stays as it is. An exercise with completed sets keeps its name, so the assistant adds the new one next to it.

When you say you are done, `finish_workout` saves the workout, runs your progressions and moves the program to its next day. This also works for a workout you did earlier: tell the assistant when it began and ended.

## Build a dashboard with an assistant

A dashboard is the page on the Graphs tab: your graphs, numbers, muscle map and training calendar. See [Graphs and Dashboards](/features/graphs) for what it can show. Instead of building one by hand, describe it:

- "Make me a dashboard with my squat, bench and deadlift e1RM for the last year."
- "Add a row with my weekly sets for chest and back, and my bodyweight next to it."
- "Show how many workouts I did per week, and my training calendar for 6 months."

The assistant reads the dashboard reference, writes the dashboard, and runs it on your real data with `run_dashboard`. This shows when a graph would come out empty, for example because you never logged that exercise. The assistant fixes it before saving. Then it saves the dashboard with `create_dashboard`. The new dashboard opens on your Graphs tab right away.

To change a dashboard, describe the change, like "make the bench graph show only the last 6 months". The assistant reads the dashboard with `get_dashboard` and saves the change with `update_dashboard`. If it gets the format wrong, tell it to call `get_liftograph_reference` first.

You can keep editing a dashboard in the app after the assistant creates it. Dashboards need [Premium](/features/premium), like the rest of the Graphs tab.

## Connect Claude, Gemini and other clients

Any MCP client can use the same server. The URL is `https://www.liftosaur.com/mcp`.

- **Claude.ai and Claude Desktop**: Liftosaur is in the [Claude connectors directory](https://claude.ai/directory/liftosaur). Go to **Customize → Connectors**, search for **Liftosaur**, and click **Connect**. A browser window opens to sign in with your Liftosaur account.
- **Claude Code**: if you log in with your claude.ai account, the connector from claude.ai is already there. Run `/mcp` to see it. Otherwise run `claude mcp add liftosaur --transport http https://www.liftosaur.com/mcp`.
- **Gemini**: needs a Google AI Pro or Ultra plan, in the US. Open [gemini.google.com/apps](https://gemini.google.com/apps), scroll to **Custom apps for Spark**, paste the URL, and sign in with your Liftosaur account. Then switch the sidebar to **Spark** and write `@Liftosaur Mcp` before your request. A regular Gemini chat can't use custom apps.
- **Gemini CLI**: add the server to `~/.gemini/settings.json` with `"httpUrl": "https://www.liftosaur.com/mcp"`, then run `/mcp auth liftosaur`.

Sign-in uses OAuth 2.1. The client opens a browser window once, and then refreshes the token on its own. Command-line clients and config-file setups can skip the browser and send an [API key](/features/api) as `Authorization: Bearer lftsk_your_key_here` instead. Every client's exact steps are in the [MCP server docs](/doc/mcp).

## Without Premium

The reference tools are open to everyone. An assistant can read the Liftoscript reference, the examples, the design guide and the built-in programs, and write valid Liftoscript for you. Paste the result into the [Web Editor](/planner), or into the program editor in the app. See [Liftoscript](/doc/liftoscript) for the syntax.

## Autofill muscles for a custom exercise

![A custom exercise form after Autofill Muscles and Types](/images/features/chatgpt-claude-and-ai/chatgpt-claude-and-ai-autofill.webp)

When you create a custom exercise, the form has an **Autofill Muscles and Types** button. Type the exercise name and tap the button. The app asks an AI model to fill the target muscles, synergist muscles and exercise types from the name. Check the result and adjust anything that looks wrong. If the name is unknown, the app says "Couldn't autofill the muscles for this exercise. Try a different name!". See [Custom Exercises](/features/custom-exercises) for the rest of the form.

## The old prompt generator

The page at `liftosaur.com/ai/prompt` used to build a large prompt with the docs and examples. You copied it into ChatGPT, Claude or Gemini, and pasted the answer back into the web editor. That page is retired. The ChatGPT plugin and the MCP server replace the round trip, and the free reference tools cover the same ground without an account.
