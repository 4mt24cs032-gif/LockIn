# 🔒 LockIn — Student Collaboration Platform

> **Study together. Stay locked in.**
>
> Repository: [github.com/4mt24cs032-gif/LockIn](https://github.com/4mt24cs032-gif/LockIn)

LockIn is a full-stack student collaboration platform built with the **MERN** stack (MongoDB, Express, React, Node.js). It seamlessly combines:
- 👥 **Study Groups** (like Discord servers with public/private circles, announcements & embedded chat)
- 💬 **Q&A Discussions Forum** (like Reddit with nested threaded replies & voting)
- 📚 **Study Material Sharing** (like Google Drive with previews, helpful counters & downloads)
- 📅 **Task Planning & Deadlines** (like Trello with list and calendar views, overdue tracking & group assignment)
- 🤝 **Study Partner Matcher** (rule-based compatibility scoring, peer discovery & LinkedIn-style connections)
- ⚡ **Real-Time Direct & Group Chat** (Socket.IO messaging, typing indicators & unread counts)
- 🔔 **Instant In-App Notifications** (task deadline cron reminders, invitations & alerts)
- 🛡️ **Platform Admin Console** (user moderation, content reviews & analytics charts)
- 🎨 **Pastel Midnight Design System** (responsive dark-first theme with lavender, mint, and soft pastels)

---

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite, React Router 6, Tailwind CSS, Axios, Socket.IO Client, react-hot-toast, react-big-calendar, Recharts, Lucide React, date-fns, moment |
| **Backend** | Node.js, Express.js (MVC Architecture), Mongoose, Socket.IO, JWT, bcryptjs, Multer, express-validator, Nodemailer, node-cron, helmet, cors, morgan, express-rate-limit |
| **Database** | Local MongoDB (`mongodb://127.0.0.1:27017/lockin`), managed via MongoDB Compass |
| **Theme** | Pastel Midnight (default dark theme with CSS variable tokens + crisp light mode toggle) |

---

## 📋 Prerequisites

Before running the platform, ensure you have installed:
1. **Node.js** (v18.x or v20.x+) and **npm**
2. **MongoDB Community Server** running locally on port `27017`
3. **MongoDB Compass** (optional GUI to view and manage collections)

---

## 🚀 Quick Setup & Run

### 1. Start MongoDB
Ensure MongoDB is running locally. You can verify connection in **MongoDB Compass** by connecting to:
```
mongodb://127.0.0.1:27017
```

> **Local MongoDB vs MongoDB Atlas:** Compass is only a GUI client — it can connect to either a local server or Atlas. This repo is pre-configured for a **local** server. For deployment, create a free Atlas cluster and replace `MONGO_URI` in `backend/.env` with the Atlas connection string (also allow your host's IP in Atlas Network Access), because a deployed backend cannot reach `127.0.0.1` on your laptop.

### 2. Install All Dependencies
From the repository root directory:
```bash
# Installs root, backend, and frontend packages
npm run install:all
```
*(Or install manually in each folder: `cd backend && npm install`, then `cd ../frontend && npm install`)*

### 3. Environment Variables
Both `backend/.env` and `frontend/.env` are pre-configured:

**Backend (`backend/.env`):**
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/lockin
JWT_SECRET=lockin_jwt_secret_key_2024_very_long_and_secure
JWT_EXPIRE=7d
CLIENT_URL=http://localhost:5173
```

**Frontend (`frontend/.env`):**
```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

### 4. Seed the Database
Populate the database with sample students, study groups, discussions, materials, and tasks:
```bash
npm run seed
# or: cd backend && node seed.js
```

### 5. Launch the Platform
Start both backend (port 5000) and frontend (port 5173) concurrently:
```bash
npm run dev
```

Visit the app in your browser at: **`http://localhost:5173`**

---

## ☁️ Deployment

The React client is **Vercel-ready**: `vercel.json` builds `frontend/`, publishes `frontend/dist`, and rewrites all routes to `index.html` for client-side routing.

Vercel hosts the static frontend only. The Express + Socket.IO backend needs a persistent Node host (Render, Railway, or Fly.io) because it uses WebSockets, `node-cron`, and local uploads. Point Vercel at that backend with `VITE_API_URL` and `VITE_SOCKET_URL`.

Step-by-step instructions, environment variables, Atlas setup, and troubleshooting are in **[DEPLOYMENT.md](DEPLOYMENT.md)**.

---

## 🔑 Demo Accounts

All student accounts use password: **`Student@123`**  
The platform admin account uses password: **`Admin@123`**

| Role | Name | Email | Department / Details |
|---|---|---|---|
| **Platform Admin** | Admin User | `admin@lockin.com` | Platform Administration |
| **Student** | Alice Chen | `alice@university.edu` | Computer Science (Year 2) |
| **Student** | Bob Martinez | `bob@university.edu` | Computer Science (Year 3) |
| **Student** | Priya Sharma | `priya@university.edu` | Mathematics (Year 1) |
| **Student** | James Wilson | `james@university.edu` | Physics (Year 4) |
| **Student** | Sofia Rodriguez | `sofia@university.edu` | Computer Science (Year 2) |
| **Student** | Liam Patel | `liam@university.edu` | Business Administration (Year 3) |
| **Student** | Emma Thompson | `emma@university.edu` | Psychology (Year 2) |
| **Student** | Noah Kim | `noah@university.edu` | Computer Science (Year 1) |
| **Student** | Zara Ahmed | `zara@university.edu` | Design & HCI (Year 3) |

---

## 🌟 Modules & Features

### 1. Authentication & Onboarding
- Student Registration with university, department, and academic year.
- Login, Logout, and Forgot Password (15-minute reset token, logged to terminal if SMTP not configured).
- First-time profile setup wizard: avatar upload, bio, skills, interests, and academic goals.

### 2. 3-Column Student Dashboard
- **Left Column:** Responsive navigation rail with unread badge indicators.
- **Center Column:** Personal greeting banner, 4 Quick Actions, Joined Study Groups, Recent Discussions, and Recent Materials.
- **Right Column:** Study Statistics with progress bar, Upcoming Deadlines, and Recommended Groups.

### 3. Study Groups
- Public & Private groups with category filters, tags, semester, and cover images.
- Instant join for public groups; request/approval workflow for private groups.
- Group admins can invite students directly into a private group (search by name, email, or course).
- Group detail tabs: Posts & Pinned Announcements, Members list, Shared Materials, Collaborative Tasks, and Real-Time Group Chat.
- Group Admin permissions: delete posts, post pinned announcements, manage join requests, remove members.

### 4. Study Materials Hub
- Upload lecture slides, cheat sheets, and past papers (PDF, DOCX, PPTX, Images up to 10 MB).
- Search, filter by file type and subject; sort by Newest or Most Helpful.
- Helpful toggle counter, direct download, and inappropriate content reporting.

### 5. Discussions Forum
- Create posts with title, rich description, and subject tags.
- Search and sort by Newest or Most Upvoted.
- Threaded nested replies with upvotes on comments, editing, and reporting.

### 6. Study Partner Finder
- Rule-based algorithmic matching (Max 100%):
  - Same Department / College: 30 pts
  - Same Academic Year: 20 pts
  - Common Subjects: up to 30 pts (proportional)
  - Common Interests: up to 20 pts (proportional)
- Badge color hints: Mint (80%+), Lavender (50–79%), Muted (<50%).
- Send, accept, decline connection requests and view detailed student profiles.

### 7. Task Planner & Calendar
- CRUD personal tasks with priority (Low, Medium, High) and status (Pending, In Progress, Completed).
- Overdue tasks highlighted with danger border and overdue badge.
- Interactive **Calendar View** (`react-big-calendar`) with priority color-coded deadline dots.
- Group Admins can assign collaborative tasks to all group members.

### 8. Real-Time Chat (Socket.IO)
- Private 1-on-1 chat between connected students.
- Group study room chat for all group members.
- Live typing indicators, online/offline presence indicators, and message history persistence.

### 9. Notifications & Daily Cron
- Real-time alerts for incoming messages, comments, replies, group requests, and approvals.
- Daily 8:00 AM `node-cron` job that scans for tasks due within 24 hours and delivers reminder notifications.
- Mark single/all as read, delete notifications.

### 10. Platform Admin Console (`admin` role)
- Analytics Dashboard with Recharts: monthly student registrations & daily discussion frequency.
- User management: search, block/unblock accounts, delete accounts.
- Content moderation: audit and delete flagged posts, comments, or materials.
- Complaint resolution workflow: review reports and dismiss or delete violating content.

---

## 📂 Project Structure

```
LockIn/
├── backend/
│   ├── config/           # Database connection (db.js)
│   ├── controllers/      # MVC controllers (auth, user, group, material, post, task, message, admin...)
│   ├── middleware/       # Auth (JWT), Role, Multer file upload, Error handling, Express-validator
│   ├── models/           # Mongoose schemas (User, Group, Material, Post, Comment, Task, Message...)
│   ├── routes/           # REST endpoints (/api/auth, /api/groups, /api/posts...)
│   ├── sockets/          # Socket.IO connection and real-time event handlers
│   ├── utils/            # JWT token generator, node-cron scheduler, helpers
│   ├── uploads/          # Static file uploads directory
│   ├── seed.js           # Full database seeder with demo accounts & content
│   ├── server.js         # Express HTTP + Socket.IO entry point
│   └── .env.example
├── frontend/
│   ├── public/           # Favicon and assets
│   ├── src/
│   │   ├── api/          # Axios API client modules
│   │   ├── components/   # UI components (Button, Input, Modal, Avatar, Cards, Badges...)
│   │   ├── context/      # AuthContext, SocketContext, ThemeContext
│   │   ├── hooks/        # Custom React hooks (useSocket, useDebounce, usePagination...)
│   │   ├── layouts/      # 3-column MainLayout, Sidebar, Navbar
│   │   ├── pages/        # Module pages (Dashboard, Groups, Discussions, Tasks, Messages, Admin...)
│   │   ├── styles/       # Pastel Midnight theme.css & index.css
│   │   ├── utils/        # Partner match score algorithms, date & color helpers
│   │   ├── App.jsx       # Route tree and auth guards
│   │   └── main.jsx
│   ├── tailwind.config.js # Pastel Midnight design token mappings
│   ├── vite.config.js
│   └── .env.example
├── package.json          # Root orchestration script (npm run dev)
└── README.md
```

---

## 📡 API Endpoints Reference

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Create student account
- `POST /api/auth/login` — Sign in and receive JWT
- `POST /api/auth/logout` — Invalidate session
- `POST /api/auth/forgot-password` — Send 15-minute reset token
- `PUT /api/auth/reset-password/:token` — Set new password
- `GET /api/auth/me` — Get current authenticated student

### Students & Profiles (`/api/users`)
- `GET /api/users/partners` — Discover partners with match scoring & filters
- `GET /api/users/connections` — Get accepted study partners
- `GET /api/users/connections/pending` — Get sent and received connection requests
- `POST /api/users/connections/:userId` — Send connection request
- `PUT /api/users/connections/:connectionId` — Accept or reject request
- `POST /api/users/profile/setup` — Complete onboarding profile
- `PUT /api/users/profile` — Update profile & avatar
- `PUT /api/users/change-password` — Update password
- `GET /api/users/:id` — View public student profile

### Study Groups (`/api/groups`)
- `GET /api/groups` — Search & list study groups
- `POST /api/groups` — Create study group (with cover image)
- `GET /api/groups/my` — Get groups joined by current user
- `GET /api/groups/:id` — Group details & membership status
- `PUT /api/groups/:id` — Update group settings (Group Admin only)
- `DELETE /api/groups/:id` — Delete group (Admin only)
- `POST /api/groups/:id/join` — Join public group or request private group
- `POST /api/groups/:id/leave` — Leave study group
- `GET /api/groups/:id/join-requests` — Review pending requests (Admin only)
- `PUT /api/groups/:id/join-requests/:requestId` — Approve/Reject request
- `GET /api/groups/:id/invite-candidates` — Search students who can be invited (Admin only)
- `POST /api/groups/:id/invite` — Add a student directly to the group (Admin only)
- `POST /api/groups/:id/announcements` — Create pinned announcement

### Study Materials (`/api/materials`)
- `GET /api/materials` — Search, filter & sort materials
- `POST /api/materials` — Upload document/file (Multer, max 10MB)
- `GET /api/materials/:id` — View material details
- `PUT /api/materials/:id/helpful` — Toggle helpful endorsement
- `DELETE /api/materials/:id` — Delete file (Uploader or Admin)
- `POST /api/materials/:id/report` — Report material

### Discussions (`/api/posts` & `/api/comments`)
- `GET /api/posts` — Get discussions feed (search, subject filter, sort)
- `POST /api/posts` — Create discussion topic
- `GET /api/posts/:id` — Get discussion details & vote status
- `PUT /api/posts/:id` — Edit discussion
- `DELETE /api/posts/:id` — Delete discussion
- `PUT /api/posts/:id/upvote` — Toggle upvote
- `GET /api/posts/:postId/comments` — Threaded nested comments tree
- `POST /api/posts/:postId/comments` — Add comment or reply
- `PUT /api/comments/:id/upvote` — Upvote comment
- `DELETE /api/comments/:id` — Delete comment

### Tasks & Planner (`/api/tasks`)
- `GET /api/tasks` — List tasks with status & priority filters
- `POST /api/tasks` — Create task (optional group assignment)
- `GET /api/tasks/calendar` — Get tasks formatted for calendar view
- `GET /api/tasks/stats` — Study statistics (total, completed, pending)
- `PUT /api/tasks/:id` — Update task status or fields
- `DELETE /api/tasks/:id` — Delete task

### Messages (`/api/messages`)
- `GET /api/messages/conversations` — List conversations with unread counts
- `POST /api/messages/conversations/:userId` — Get/create private chat
- `GET /api/messages/group/:groupId` — Get/create group chat
- `GET /api/messages/:conversationId` — Get paginated message history
- `POST /api/messages/:conversationId` — Send message (emits Socket.IO event)

### Notifications (`/api/notifications`)
- `GET /api/notifications` — List notifications
- `PUT /api/notifications/:id/read` — Mark single as read
- `PUT /api/notifications/read-all` — Mark all as read
- `DELETE /api/notifications/:id` — Delete notification

### Admin Console (`/api/admin`)
- `GET /api/admin/stats` — Platform counters and Recharts time-series data
- `GET /api/admin/users` — Search and paginate users
- `PUT /api/admin/users/:id/block` — Block/unblock user
- `DELETE /api/admin/users/:id` — Delete user
- `GET /api/admin/reports` — List flagged reports
- `PUT /api/admin/reports/:id` — Dismiss or delete reported content

---

## 🎨 Design System

Defined in `frontend/src/styles/theme.css` and mapped into `tailwind.config.js`:
- `--bg: #1A1B26` (App background)
- `--sidebar: #15161F` (Sidebar & navigation)
- `--surface: #252739` (Cards, panels, modals)
- `--surface-2: #2E3048` (Hover states, input chips)
- `--primary: #C3B1FF` (Pastel lavender main accent)
- `--on-primary: #1A1B26` (Dark text on lavender)
- `--accent: #9EE6CF` (Mint progress, success, online status)
- Extra pastels: `--pink: #F5B8D0`, `--peach: #FFCFA8`, `--sky: #A9D4FF`, `--butter: #F7E3A1`
- Fonts: **Space Grotesk** (display & headers) + **Plus Jakarta Sans** (UI text)
