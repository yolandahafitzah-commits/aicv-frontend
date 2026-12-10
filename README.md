# AICV Frontend (`aicv-frontend`)

Antarmuka web HRD untuk aplikasi **AICV (AI CV Ranking)** menggunakan React, TypeScript, TailwindCSS, Vite, dan Nginx.

Repository ini terhubung dengan repository backend **`aicv-backend`**.

## Struktur Folder

```text
aicv-frontend/
├── Dockerfile
├── docker-compose.yml               # Menjalankan container aicv-frontend (port 5173)
├── nginx.conf                       # Reverse proxy /api/ -> http://api:8000/
├── .dockerignore
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
├── vite.config.js
└── src/
```

## Menjalankan dengan Docker Compose (WSL2)

Pastikan **`aicv-backend`** sudah dijalankan lebih dulu (agar network `aicv-network` tersedia), lalu jalankan dari dalam folder `aicv-frontend/`:
```powershell
wsl docker compose up -d --build
```
- UI HRD: `http://127.0.0.1:5173` (Nginx otomatis mem-proxy `/api/` ke `http://api:8000/`)
- Hentikan container: `wsl docker compose down`

*(Jika backend dijalankan di host/domain terpisah tanpa container `aicv-backend`, buat network sekali dengan `docker network create aicv-network` atau arahkan `VITE_API_URL` ke URL backend saat build.)*

## Menjalankan Secara Lokal (Tanpa Docker)

```bash
npm install
npm run dev
```
- UI HRD: `http://127.0.0.1:5173`
- Secara default akan memanggil backend di `http://127.0.0.1:8000` (atau sesuai `VITE_API_URL` di `.env`).

## Tunneling Publik dengan Ngrok

Karena Nginx sudah mem-proxy `/api/` ke backend `api:8000`, cukup tunnel port `5173`:
```powershell
ngrok http 5173
```

## CI/CD (GitHub Actions -> GHCR -> VPS via SSH)

Workflow berada di [ci-cd.yml](.github/workflows/ci-cd.yml) menggunakan template [docker-compose.deploy.example.yml](docker-compose.deploy.example.yml) (`docker-compose.deploy.yml` masuk `.gitignore` sehingga tidak ikut ter-push ke repo):
- **Push ke `staging`**: build & push image `ghcr.io/<owner>/<repo>:staging`, lalu deploy via SSH ke `~/aicv/staging/frontend` (container `aicv-frontend-staging`, port `127.0.0.1:5174:80`, network `aicv-network-staging`).
- **Push ke `main`**: build & push image `ghcr.io/<owner>/<repo>:prod` & `:latest`, lalu deploy via SSH ke `~/aicv/prod/frontend` (container `aicv-frontend-prod`, port `127.0.0.1:5173:80`, network `aicv-network-prod`).

### GitHub Secrets yang Wajib Diisi
Di **Settings → Secrets and variables → Actions** pada repository GitHub:
- `VPS_HOST` — IP atau hostname VPS
- `VPS_USER` — User SSH di VPS (harus punya izin menjalankan `docker`)
- `VPS_SSH_KEY` — Private key SSH untuk login ke VPS
- `VPS_PORT` *(opsional)* — Port SSH (default `22`)
- `GHCR_TOKEN` *(wajib jika package GHCR private)* — GitHub PAT (`read:packages`) untuk `docker pull` dari VPS
- `GHCR_USERNAME` *(opsional)* — Username GitHub pemilik token (default: `github.actor`)

