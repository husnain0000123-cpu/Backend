# Khan Copier Solutions backend

The API of the Khan Copier Solutions store: Node.js, Express 5 and MongoDB. It runs as a normal server on a computer and as a Netlify Function online. The website is in a separate repository.

## Run it on a computer

Needs Node.js 22.12 or newer.

1. `npm install`
2. Copy `.env.example` to `.env` and fill in `MONGODB_URI`, `JWT_SECRET` and `CSRF_SECRET`.
3. `npm run dev`, then open http://localhost:5000/api/health

Never put `.env` on GitHub. `.gitignore` leaves it out when you use git, but **not** when you drag files onto the GitHub website.

## Deploy on Netlify

1. In MongoDB Atlas, open **Network Access** and allow `0.0.0.0/0`. Netlify has no fixed address, so the database password is then the only protection: make it long and random.
2. In Netlify, choose **Add new site → Import an existing project** and pick this repository. The build settings come from `netlify.toml`.
3. Add these environment variables, then deploy:

| Variable | Value |
|---|---|
| `MONGODB_URI` | The Atlas connection string, including the database name |
| `JWT_SECRET` | A new random value |
| `CSRF_SECRET` | Another new random value |
| `CLIENT_ORIGIN` | Address of the website, such as `https://your-shop.netlify.app` |

Make each secret with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.

4. Open `https://your-backend.netlify.app/api/health`. It should show `{"status":"ok"}`.
5. Put the address of this site in `BACKEND_URL` in the website's Netlify settings.

Online, pictures are kept in MongoDB, because functions have no permanent disk. `npm run upload-images` copies pictures from the local `uploads` folder to the database.

## Commands

| Command | Effect |
|---|---|
| `npm run dev` | Starts the API and restarts it after changes |
| `npm test` | Runs all tests on a temporary database |
| `npm run create-admin` | Creates the administrator in `ADMIN_EMAIL` and `ADMIN_PASSWORD`, or resets the password |
| `npm run upload-images` | Copies local pictures to the database |
| `npm run db` | Starts a local MongoDB for development |
| `npm run seed` / `seed:demo` | Adds the demo catalogue / also customers and orders |
| `npm run seed:reset` | **Deletes all store data** in the database in `MONGODB_URI` |

All settings are explained in `.env.example`.

## Not included

Online card payments, emails (including password reset links), and coupon codes.
