# Ovi-Kréta tervező – projektútmutató

## Architektúra
- **Frontend:** `frontend/` – statikus oldalak. Build: `node scripts/build-nethely.js` (kimenet: `dist-nethely/`, git által figyelmen kívül hagyva; `API_BASE_URL` env, `--test` kapcsoló). Deploy: Nethely FTP, GitHub Actions (`.github/workflows/deploy-nethely.yml`).
- **Backend:** `backend/server.js` – Node.js (>=22) / Express, Render deploy (`render.yaml`). Szolgáltatások: `backend/services/`, route-ok: `backend/routes/`.
- **Adatbázis:** Supabase – `supabase/migrations/` + `supabase/RUN_ALL_PENDING_MIGRATIONS.sql` (új migráció esetén ezt is frissíteni kell).
- **Tesztek:** `tests/*.test.js` + `scripts/check-site.js` (`npm test`; CI: `.github/workflows/test.yml`).
- **Közös konstansok:** `backend/services/siteConstants.js` (a build is ezt használja).

## Kötelező ellenőrzések minden módosítás után
```
node --check backend/server.js
npm test
node scripts/build-nethely.js
```

## Egyéb
- Helyi indítás: `npm run start:backend` / `npm run dev`; statikus kiszolgálás: `npm run serve`.
- Nyelv: a felület, a kommentek és a commit üzenetek magyarul készülnek.
- Titkokat (`.env`, API kulcsok) soha ne commitolj.
