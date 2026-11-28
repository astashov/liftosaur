---
id: friends
title: "Friends"
shortDescription: "Follow your friends' training. Invite with a link or QR code, choose what each follower sees, react to workouts, and let a coach edit your program."
category: "Sharing and data"
order: 5
datePublished: "2026-11-27"
dateModified: "2026-11-27"
screenshots: [friends-feed, friends-list]
---

## Open Friends

![The nickname card on the Friends screen](/images/features/friends/friends-nickname.webp) ![The Friends list](/images/features/friends/friends-list.webp)

Go to **Me → Friends**. The row is in the **Account** group. It needs a signed-in account. Without one, the screen says "Log in to follow friends and see their workouts." and shows a **Log in** button.

With no friends yet, the screen says **Train together** and shows an **Invite a friend** button.

Your friends see your nickname. Until you set one, they see "A friend". The app asks for a nickname when you invite someone or ask to follow them. It also shows the **Pick a nickname your friends will see** card on the Friends screen. A nickname has up to 30 characters.

The list has four sections, each with a count:

- **Incoming requests**: people who want to follow you.
- **Following**: people you follow, with the time of their last workout.
- **Followers**: people who follow you, and what they can see.
- **Sent**: your requests that wait for approval, marked **Pending**. Tap the X to cancel one.

Following is one-way. When you follow someone, you see their training. They see yours only if they follow you too.

## Invite a friend

![The invite screen with a QR code](/images/features/friends/friends-invite.webp)

Tap **Invite a friend**. The screen shows a QR code with your nickname. Your friend scans it with the phone camera. Or tap **Share invite link** to send the link in a message.

Anyone with the link can ask to follow you for 7 days. After that, the link stops working and the app says "This invite expired. Ask for a new one.". Each visit to the invite screen makes a new link.

Your friend opens the link and taps **Follow** with your name. The request goes to you. Nobody follows you until you approve.

## Approve a request

![The follow request screen with permissions](/images/features/friends/friends-request.webp)

Tap **Approve** next to the request. The **Follow request** screen has the card **Choose what they can see**:

- **Workouts**: exercises, sets, reps and weights. Always on.
- **Exercise & workout notes**: the notes you write on exercises and workouts. Off by default.
- **See and edit my programs**: they can open your programs and change them. Off by default.

**Follow {name} back** is on by default. It sends them a follow request too, and they choose what you can see.

Tap **Approve** or **Decline**. To change the permissions later, open **Me → Friends**, tap the person under **Followers**, and switch them. **Remove follower** on that screen stops them from following you.

These permissions also apply to apps your friend connects, like AI assistants.

## See your friends' workouts

![A friend's workout in the Home feed](/images/features/friends/friends-feed.webp)

Your friends' workouts show up in the feed on the **Home** tab, next to your own. A card shows the friend's name, the program and day, each exercise with its sets, and the duration, volume, sets and reps. It shows notes only if the friend shares them with you.

Tap the friend's name to open their profile. It lists their workouts. **Unfollow** on the profile stops following them.

![A friend's profile](/images/features/friends/friends-profile.webp)

## React to a workout

![The reaction picker with nine dinos](/images/features/friends/friends-reactions.webp)

Tap **+** under a friend's workout and pick one of 9 dino reactions. You give one reaction per workout. Tap your reaction again to remove it. The line under the reactions says who reacted, like "You, Sam & 2 others".

Reactions on your own workouts show on your workout cards in the feed.

## Choose whose workouts you see

![The Show in Feed screen](/images/features/friends/friends-feed-filter.webp)

Tap the filter icon next to the week calendar on **Home**. The icon shows when you follow at least one person. The **Show in Feed** screen lists **You** and everyone you follow. Tap a person to hide or show their workouts. The feed changes right away. **Deselect all** hides everyone.

## Let a coach edit your program

When a follower has **See and edit my programs**, they can work on your programs as a coach. In their app, your profile gets a **Programs** row. It lists your programs, with **Current** on the one you run.

A program opens as a preview with an **Edit on the web** button. It opens the program in the [web editor](/features/web-editor) on liftosaur.com. Saving there changes the program on your phone right away. The editor warns your friend: "You're editing {name}'s program, not yours."

On your **Program** tab, a line says who changed the program and when, like "Sam edited this program · 2 hours ago". A red dot marks changes you have not seen. Tap the line to open **Changes by friends**. It shows each change as lines added and removed. Every change also shows in the program's history.

## Friends on the website

Sign in on [liftosaur.com](/) and open [Your Friends](/user/friends). The page lists the people you follow, with their last workout. **Workouts** shows a friend's feed, with reactions. If you can edit their programs, **Programs** lists them and opens each one in the web editor.

Invites and approvals happen only in the app.

## Notifications

![The Notifications settings](/images/features/friends/friends-notifications.webp)

Go to **Me → Notifications**. Under **Friends**, three switches choose which pushes you get:

- **Reactions**: when a friend reacts to your workout.
- **Friend requests**: when someone wants to follow you, or accepts your request.
- **Program edits**: when a friend you share programs with edits one of them.

All of them are on by default. If notifications are off for Liftosaur on the phone, the screen shows **Open settings**.

## Friends through AI and the API

An AI assistant connected through MCP can list your friends, read their workouts, and read and edit the programs they let you edit. See [Using AI with Liftosaur](/features/chatgpt-claude-and-ai). The [API](/features/api) has the same endpoints under `/api/v1/friends`.
