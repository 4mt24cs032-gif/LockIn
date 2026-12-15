# Deploying LockIn

LockIn is split into two deployable parts:

| Part | Host | Why |
|---|---|---|
| React + Vite frontend (`frontend/`) | **Vercel** | Static SPA with client-side routing |
| Express + Socket.IO API (`backend/`) | **Render / Railway / Fly.io** | Needs a long-running process for WebSockets, cron jobs, and uploads |

> **Vercel cannot host the backend as-is.** Vercel Functions do not provide a persistent Socket.IO server, `node-cron` scheduler, or durable local uploads. Deploying the API to a persistent Node host and pointing Vercel at it is the supported setup in this repository.

## Live deployment

| Part | URL |
|---|---|
| Frontend (Vercel) | https://lockin-blush-phi.vercel.app |
| API (Render) | https://lockin-api-k23k.onrender.com |
| Health check | https://lockin-api-k23k.onrender.com/api/health |
| Database | MongoDB Atlas — database `lockin`, seeded with demo data |

Demo accounts: `admin@lockin.com` / `Admin@123` and `alice@university.edu` / `Student@123`.

The Render service is defined in `render.yaml` (root directory `backend`, Node 22, free plan). Pushes to `main` redeploy it automatically; Vercel currently needs a manual redeploy (`vercel --prod` or the dashboard) because the GitHub integration is not installed on the Vercel project.

The repository already contains:

- `vercel.json` — builds `frontend/`, outputs `frontend/dist`, and rewrites all routes to `index.html` for the SPA.
- `.vercelignore` — keeps local databases, dependencies, and uploads out of the Vercel upload.
- `frontend/.env.example` — documents the two production variables Vercel needs.

---

## 1. Create a MongoDB Atlas database

A deployed backend cannot reach `mongodb://127.0.0.1:27017`.

1. Create a free cluster at [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user (Atlas → **Database Access**).
3. Allow your backend host under **Network Access**. For a quick demo, `0.0.0.0/0` works; restrict it later.
4. Copy the connection string and add a database name, for example:
   ```env
   MONGO_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/lockin?retryWrites=true&w=majority
   ```
5. Optionally seed the hosted database from your machine:
   ```bash
   cd backend
   # temporarily point MONGO_URI in backend/.env at Atlas, then:
   node seed.js
   ```
   `backend/.env` is git-ignored — never commit real credentials.

---

## 2. Deploy the backend (Render example)

1. Push this repository to GitHub:
   ```bash
   git clone https://github.com/4mt24cs032-gif/LockIn.git
   ```
2. In [Render](https://render.com), choose **New → Web Service** and connect the repository.
3. Use these settings:

   | Setting | Value |
   |---|---|
   | Root Directory | `backend` |
   | Build Command | `npm install` |
   | Start Command | `npm start` |
   | Health Check Path | `/api/health` |

4. Add environment variables:

   | Key | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `MONGO_URI` | Your Atlas connection string |
   | `JWT_SECRET` | A long random value (see below) |
   | `JWT_EXPIRE` | `7d` |
   | `CLIENT_URL` | `https://your-app.vercel.app` (add the Vercel URL after step 3) |
   | `SMTP_*` | Optional; password-reset tokens log to the server console when unset |

   Generate a JWT secret:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   Do **not** set `PORT` on Render — it injects one automatically and `server.js` reads `process.env.PORT`.

5. Deploy and verify:
   ```bash
   curl https://your-backend.onrender.com/api/health
   ```
   You should receive `{"success":true,...}`.

### Uploads on Render

The free filesystem is ephemeral: files in `backend/uploads` disappear on redeploy or restart. For production:

- Attach a Render persistent disk and mount it at the uploads directory (for example `/opt/render/project/src/backend/uploads`), **or**
- Move uploads to cloud storage (Cloudinary, S3, etc.) before relying on materials/avatars.

---

## 3. Deploy the frontend to Vercel

1. Go to [Vercel → Add New → Project](https://vercel.com/new) and import `4mt24cs032-gif/LockIn`.
2. Keep **Root Directory** at the repository root (`./`). `vercel.json` handles the `frontend/` build.
3. The build settings are read from `vercel.json`:
   - Install: `cd frontend && npm install`
   - Build: `cd frontend && npm run build`
   - Output: `frontend/dist`
4. Add environment variables (Project → **Settings → Environment Variables**):

   | Key | Value |
   |---|---|
   | `VITE_API_URL` | `https://your-backend.onrender.com/api` |
   | `VITE_SOCKET_URL` | `https://your-backend.onrender.com` |

   Apply them to **Production**, **Preview**, and **Development** as needed.

5. Deploy. Vercel serves the SPA at `https://your-app.vercel.app`.
6. Return to Render and set `CLIENT_URL` to the final Vercel URL, then redeploy the backend so CORS and Socket.IO accept the browser origin.

### Deploy with the Vercel CLI (optional)

```bash
npm install -g vercel
vercel login
vercel link
vercel env add VITE_API_URL production
vercel env add VITE_SOCKET_URL production
vercel --prod
```

Use `npm run dev` for local development. Vercel only hosts the static frontend; there is no `/api` route on Vercel.

---

## 4. Verify the deployment

1. Open the Vercel URL and log in with a seeded demo account.
2. Check the browser devtools **Network** tab: requests should go to `https://your-backend.onrender.com/api/...`, not `localhost`.
3. Open two sessions and send a chat message to confirm Socket.IO is connected.
4. Upload a material/avatar to confirm the backend upload path is writable and persistent.
5. Confirm password-reset emails work, or read the reset token from the backend logs when SMTP is unset.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `CORS blocked for origin` | Set the backend's `CLIENT_URL` to the exact frontend origin (no trailing slash), then redeploy. Multiple origins can be comma-separated. |
| Requests go to `localhost:5000` | `VITE_API_URL` is missing from Vercel. Add it and redeploy — Vite bakes env vars in at build time. |
| Socket.IO won't connect | `VITE_SOCKET_URL` must be the backend origin (no `/api`), and the backend must be on a host that supports WebSockets. |
| 404 after refreshing a page | Ensure Vercel is using the repository-root `vercel.json` SPA rewrite. |
| Backend cannot connect to MongoDB | Check the Atlas connection string, database user, and Network Access allowlist. |
| Free Render service is slow to respond | Free instances spin down when idle; the first request after inactivity takes a few seconds. |
| Uploaded files disappear | Use a persistent disk or external object storage (see above). |

---

## Environment variable summary

**Backend host (Render/Railway):**

```env
NODE_ENV=production
MONGO_URI=mongodb+srv://...
JWT_SECRET=<long-random-value>
JWT_EXPIRE=7d
CLIENT_URL=https://your-app.vercel.app
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=noreply@lockin.com
```

**Vercel:**

```env
VITE_API_URL=https://your-backend.onrender.com/api
VITE_SOCKET_URL=https://your-backend.onrender.com
```
