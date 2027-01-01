# MediBridge — Care Without Distance

Live-Link : https://medibridge-telemedicine-v6c5.vercel.app/

A full-stack, security-first telemedicine platform built with **React + TypeScript + Vite + Tailwind CSS**, **Spring Boot 3 (Java 17)**, **PostgreSQL 18 + Flyway**, **WebRTC**, and **real SMTP email delivery**.

## Key Principles
- **Zero fabricated data:** No fake doctors, AI faces, invented registration numbers, testimonials, or fake API responses.
- **No hardcoded secrets:** All DB, JWT, encryption, SMTP, and TURN credentials are loaded from environment variables (`.env.example`).
- **Verified doctor directory:** Doctors appear publicly only after uploading private credentials and receiving administrator approval.
- **Real video consultations:** Uses browser `navigator.mediaDevices.getUserMedia()` + WebRTC (DTLS-SRTP) with server-validated room authorization and recording **disabled by default**.
- **Encryption at rest:** Medical records and credentials are encrypted with **AES-256-GCM** inside a private vault outside public folders.

## Project Layout
```text
Anti-Medibridge/
├── backend/    # Spring Boot 3.3.5 (Java 17, Maven Wrapper, port 8085)
├── frontend/   # React + TypeScript + Vite (port 5173, proxies /api & /ws -> 8085)
└── .env.example
```

## Quick Start (Windows / VS Code)

### 1. Create the PostgreSQL Database
Using PostgreSQL 18 (`C:\Program Files\PostgreSQL\18\bin\psql.exe`):
```sql
CREATE DATABASE medibridge;
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your local values (especially `DB_PASSWORD`, `JWT_SECRET`, and `FILE_ENCRYPTION_KEY_BASE64`). Never commit `.env`.

### 3. Run the Backend (port `8085`)
```powershell
cd backend
.\mvnw.cmd spring-boot:run
```
Swagger UI (dev profile): `http://localhost:8085/swagger-ui.html`  
Health Check: `http://localhost:8085/api/health`

### 4. Run the Frontend (port `5173`)
```powershell
cd frontend
npm install
npm run dev
```
Open: `http://localhost:5173`

### 5. Run Automated Tests
Backend integration tests (H2 PostgreSQL compatibility mode):
```powershell
cd backend
.\mvnw.cmd test
```
Frontend type-check and production build:
```powershell
cd frontend
npm run build
```

## Note on Port 8080 vs 8085
MediBridge defaults to backend port **`8085`** (`SERVER_PORT=8085`) to avoid colliding with other local Java services that may already bind to `8080`.
