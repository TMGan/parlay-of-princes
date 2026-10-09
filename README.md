# Parlay of Princes

A private sports pick'em league app. Everyone makes their picks each week, the app grades them, and each league gets its own leaderboard and chat.

Our league used to run on a shared spreadsheet that someone updated by hand every week, and it was wrong a lot. Now 16 of us use this weekly instead.

**Live:** https://parlay-of-princes.vercel.app (invite only)

## Features

- **Leagues.** Join multiple leagues, each with its own leaderboard, chat, and activity feed.
- **Weekly picks.** Browse live odds and player props, then lock in picks before the deadline.
- **Bet slip upload.** Upload a screenshot of a bet slip and the Claude API reads it and fills in the pick.
- **Auto grading.** A daily scheduled job grades picks. A Sunday job texts players a reminder.
- **Admin tools.** Resolve or override bets, adjust points, manage users and invite codes.

## Tech stack

Next.js, React, TypeScript, PostgreSQL (Supabase), Prisma, NextAuth, bcrypt, Tailwind CSS, Claude API, Twilio, Vercel

## Security

- **Invite-only sign up.** Each invite code can only be used once.
- **Hashed passwords.** bcrypt, never stored in plain text.
- **Roles.** Users, admins, and one super admin. Only the super admin can promote admins.
- **Checked on the server.** Admin pages are blocked for non-admins, and every admin API route checks the role again. Hiding a button is never the only protection.
- **Protected jobs.** Scheduled endpoints require a secret token.

## A bug I fixed

After deploying, the app kept running out of database connections. Serverless functions each open their own, and they used up everything Supabase allowed. I switched the app to Supabase's transaction mode connection pooler (port 6543) and kept a direct connection only for database migrations.

## How I built it

I used AI coding tools heavily, especially for the React and TypeScript frontend. I owned the database design, roles and permissions, feature decisions, and production debugging.
