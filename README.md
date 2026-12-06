# OMLUMAR — the world is breathing together

**A social network for spiritual practice.** Teachers from around the world stream live yoga, meditation, breathwork and sound healing. Students see on a living globe who is practising right now, join for free or book a class, and keep their practice in one calm personal space.

🌐 Live demo: **[www.omlumar.com](https://www.omlumar.com)** · ✉️ omlumar.app@gmail.com

⬇️ **Desktop app:** [Mac](https://github.com/viktoriia-zagorodnikova/omlumar-showcase/releases/latest/download/Omlumar-mac.dmg) · [Windows](https://github.com/viktoriia-zagorodnikova/omlumar-showcase/releases/latest/download/Omlumar-windows.exe) · [Linux](https://github.com/viktoriia-zagorodnikova/omlumar-showcase/releases/latest/download/Omlumar-linux.AppImage) · 📱 Phone: open www.omlumar.com and add it to the home screen

> **Status: working prototype, in active development (December 2026).**
> Real accounts, a real database, schedules, bookings, messages and a live room already work. Design is still being refined, and payments run in test mode only.
> This repository is a showcase and the home of the Omlumar desktop app (`desktop/`). The platform's source code is kept in a private repository and can be shown on request.

![The world is breathing](screens/02-world.jpg)

---

## The idea

Practice is lonelier than it should be. Teachers are spread across Instagram, Zoom links, WhatsApp groups and payment apps. Students never feel that, at this very moment, thousands of people around the planet are breathing and meditating with them.

Omlumar brings all of this into one place:

- **A living globe** shows where practice is happening right now and what starts soon.
- **Live streams are about the moment.** They are not recorded. Teachers upload separate recordings as playlists and courses.
- **A fair start for teachers.** A teacher first publishes at least five free lessons (30+ minutes each) before selling paid ones, so students get to know them first.
- **Spiritual language, not social-media language.** "My space" instead of a profile, a schedule shown as a "tree", gratitude instead of tips.

## What already works

| Area | What it does |
| --- | --- |
| **Landing & sign-up** | Starry landing page with a live 3D globe. Email + password sign-in (Google sign-in ready to connect), "I practise" / "I teach" roles, email verification, password reset |
| **World (home)** | Globe with live and upcoming classes, practice filters, "Live now" and "Starting soon" panels, booking from the panel |
| **Live** | A live stream page that always keeps a place for the stream, "Remind me" and follow, teacher info, upcoming classes |
| **Live room** | In-browser live room for a teacher and students (WebRTC) |
| **Practices** | Recorded practices with free/paid filters, the **Breath builder** and the **Sound healing room** |
| **Teachers** | Teacher directory with filters, public teacher pages with videos, a week schedule and stats |
| **My space** | For students: booked classes, follows, saved and bought videos. For teachers: "I teach / I'm booked" switch, "Go live", and a schedule tree for a month ahead, shown one week at a time |
| **Teacher studio** | Create live classes, upload videos, the five-free-lessons rule, payments report |
| **Messages** | Private messenger between students and teachers, with no phone numbers shown |
| **Wallet** | Top up a balance and pay for classes (test mode) |
| **Admin & design editor** | Admin panel for applications and integrations, and a visual editor that lets the owner restyle the site without code |
| **Apps** | Desktop app for Mac, Windows and Linux; the site installs on phones like an app |
| **Languages** | English, Russian, Spanish, Portuguese, French, German, picked automatically from the device |

### Screens

| | |
| --- | --- |
| ![Landing](screens/00-landing.jpg) Landing with a live globe | ![Live](screens/03-live.jpg) Live |
| ![Practices](screens/04-practices.jpg) Practices: breath builder, sound room, recordings | ![Teachers](screens/05-teachers.jpg) Teachers |
| ![Teacher page](screens/06-teacher-page.jpg) Public teacher page | ![My space](screens/07-my-space.jpg) Teacher's My space |
| ![Schedule tree](screens/08-schedule.jpg) Schedule tree, a month ahead | ![Studio](screens/09-studio.jpg) Teacher studio |

**On the phone**

![Mobile](screens/mobile.jpg)

## Under the hood

- **Front end:** React 19, Vite, a custom canvas globe renderer, its own glass-style design system
- **Back end:** Node.js 22, Express, SQLite, a mail queue with reminders 24 h and 1 h before class, `.ics` calendar files
- **Video and live:** WebRTC live room, Cloudflare Stream for uploads and streaming (signed playback)
- **Payments:** Stripe (test mode), verified webhooks, access granted only after confirmed payment
- **Security:** hashed sessions, CSRF protection, rate limits, OAuth with PKCE, data export and account deletion
- **Quality:** automated tests for sign-up, payments, access to paid video, admin rights and the schedule
- **Hosting:** Render, with the custom domain omlumar.com

## What comes next

1. **Design polish** on every screen (in progress now)
2. Real live streaming in HD through Cloudflare Stream
3. Real payments, teacher payouts and gratitude gifts during free live classes
4. Comments and questions under videos
5. Email notifications from the omlumar.com domain
6. Final legal documents (privacy, terms, 18+ video checks)
7. Desktop and mobile apps
8. **VR worlds** for meditation (the first world, an oasis with a waterfall, is being built in Unity)
9. Marketing and bringing the first teachers and students

## For partners and investors

Omlumar is looking for **early partners and investors** who believe in a calmer, more connected internet.

Investment will go to the launch steps above: streaming infrastructure, payments, legal work, mobile apps and bringing the first teachers onto the platform. Terms are discussed personally. Please write to **omlumar.app@gmail.com**.

## About the founder

**Viktoriia Zagorodnikova** — founder, product, design and project management.

- Engineer by education in land and construction, worked as a designer-planner
- Founded and ran her own landscape design company
- Organizes projects end to end: her own, and engineering projects for others
- Completed a course in software testing (QA)
- Builds Omlumar herself: idea, product, design and the app
- Next: a desktop version of Omlumar and the marketing strategy

---

© 2026 Omlumar. All rights reserved. The idea, design, texts and images shown here belong to the author and may not be copied or used without written permission.
