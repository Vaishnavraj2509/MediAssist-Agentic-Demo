# MediAssist 🏥

**AI-Powered Healthcare Platform** - Connecting doctors and patients through smart queues, virtual consultations, and voice-assisted care.

[![Backend CI](https://github.com/ctpl-india/MediAssist/actions/workflows/backend-ci.yml/badge.svg)](https://github.com/ctpl-india/MediAssist/actions/workflows/backend-ci.yml)
[![Frontend CI](https://github.com/ctpl-india/MediAssist/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/ctpl-india/MediAssist/actions/workflows/frontend-ci.yml)

## What is MediAssist?

MediAssist is a full-stack telemedicine solution designed for small clinics and hospitals. It features:

- **Virtual Waiting Room**: Patients join doctor-specific queues with real-time status
- **Doctor Dashboard**: Manage consultations, view patient history, prescribe medications, order labs
- **Patient Portal**: Profile management, queue joining, visit history
- **Secure Authentication**: JWT-based login for doctors and patients
- **Voice AI Assistant**: Voice commands for hands-free operation
- **Face Scan Authentication**: Biometric verification
- **Real-time Updates**: Live queue progress and notifications

## Architecture

```
MediAssist
├── backend/          # Spring Boot API (Java 17)
├── frontend/         # React + Vite SPA
├── MySQL Database    # Patient/Doctor data, queues, consultations
└── GitHub Actions    # CI/CD pipelines
```

- **Backend**: REST API with Spring Security, JPA, MySQL, OpenAPI/Swagger
- **Frontend**: Modern React app with Vite, React Router, real-time hooks
- **Communication**: JWT tokens, REST endpoints

## Features

### Patient Side

- Quick registration and profile setup
- Browse available doctors
- Preview & join virtual queues
- Real-time queue status & estimated wait time
- Visit history & prescriptions
- Voice commands for queue management

### Doctor Side

- Profile setup & availability scheduling
- Live patient queue management
- Current consultation dashboard
- Patient medical history & vitals
- Consultation notes, diagnosis, prescriptions, lab orders
- All patients overview

## Quick Start 🚀

### Prerequisites

Make sure you have installed:

```bash
# Check versions
java --version     # Java 17+
mvn --version      # Maven 3.8+
node --version     # Node 20+
npm --version      # npm 9+
brew services list | grep mysql  # MySQL 8+ running
```

### 1. Database Setup

```bash
# Start MySQL (if using Homebrew)
brew services start mysql

# Login to MySQL and create database
mysql -u root -p
CREATE DATABASE mediassist CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
EXIT;
```

### 2. Backend (API Server)

```bash
cd backend
mvn clean install    # First time only
mvn spring-boot:run  # Starts on http://localhost:8080/api
```

**API Ready!** Open Swagger docs: [http://localhost:8080/api/swagger-ui/index.html](http://localhost:8080/api/swagger-ui/index.html)

Before starting the project on a new machine, use the root `.env.example` as the shared template for both backend and frontend values.
At minimum, configure the database credentials. For live doctor-agent responses, set `GROQ_API_KEY`.
For shared Piper usage, point `TTS_URL` to the host machine that runs `backend/piper/app.py`. Teammates do not need a local Piper install in the default HTTP setup.

### 3. Frontend (in new terminal)

```bash
cd frontend
npm install          # First time only
npm run dev          # Starts on http://localhost:5173
```

**App Ready!** Open: [http://localhost:5173](http://localhost:5173)

If you need local WebSocket Piper streaming on the same machine, set `VITE_ENABLE_TTS_STREAM=true`, configure `VITE_TTS_STREAM_WS_URL`, and install local Piper on that machine only.

## How to Use 🎮

### Patient Flow

1. **Register**: Go to Register page → Fill basic details → Complete profile (DOB, allergies, etc.)
2. **Login**: Use patient credentials
3. **Find Doctor**: Browse available doctors by specialization
4. **Join Queue**: Preview wait time → Join queue → Track status live
5. **Consultation**: Called in → Voice commands available

### Doctor Flow

1. **Register**: Doctor registration with license → Setup profile & availability
2. **Login**: Doctor portal login
3. **Dashboard**: View waiting patients, current consultation
4. **Consult**: Record vitals → Diagnosis → Prescriptions → Labs → Complete
5. **History**: Access patient medical records

## API Endpoints 📖

Base URL: `http://localhost:8080/api`

| Endpoint                  | Method | Auth    | Description                                       |
| ------------------------- | ------ | ------- | ------------------------------------------------- |
| `/auth/health`            | GET    | None    | Health check                                      |
| `/auth/register`          | POST   | None    | Patient registration                              |
| `/auth/doctors/register`  | POST   | None    | Doctor registration                               |
| `/auth/login`             | POST   | None    | Login (add `portal: \"patient\"` or `\"doctor\"`) |
| `/auth/doctors/available` | GET    | None    | List available doctors                            |
| `/auth/queue/preview`     | POST   | Patient | Preview queue wait time                           |
| `/auth/queue/join`        | POST   | Patient | Join doctor queue                                 |
| `/auth/queue/status`      | GET    | Patient | Current queue status                              |

The backend also exposes additional doctor dashboard and doctor-mode routes; see [backend/SWAGGER_TESTING.md](backend/SWAGGER_TESTING.md) for the current full list.

**Full API Docs**: See [backend/SWAGGER_TESTING.md](backend/SWAGGER_TESTING.md) or Swagger UI above.

**Pro Tip**: Test endpoints first in Swagger, then use frontend!

## Configuration 🔧

Primary defaults live in `backend/src/main/resources/application.properties`, but machine-specific values should be supplied through environment variables instead of hardcoding personal paths, secrets, or passwords in the repo.

Use the root `.env.example` as the single template for local machine-specific values.

```properties
DB_URL=jdbc:mysql://localhost:3306/mediassist
DB_USERNAME=root
DB_PASSWORD=
JWT_SECRET=your-super-secret-jwt-key-here-min32chars
GROQ_API_KEY=
TTS_URL=http://localhost:5555
VITE_ENABLE_TTS_STREAM=false
```

Notes:
- The default teammate setup uses shared Piper over HTTP through `/api/tts`.
- WebSocket Piper streaming is optional and should only be enabled on a machine that also runs local Piper.
- The checked-in `backend/src/main/resources/models/...onnx` file is only a placeholder, not a usable model binary.
- Do not commit personal API keys, local filesystem paths, or local database passwords into `application.properties`.

## Shared Piper Setup

This project supports a shared Piper host so teammates do not need to install Piper or download voice models on their own machines.

Architecture:

`Frontend -> local MediAssist backend /api/tts -> shared Piper host -> audio`

### Host machine setup

Do these steps only on the machine that will host Piper.

1. Install Python.
2. Install the Piper binary on the host machine.
3. Open `backend/piper`.
4. Install dependencies:

```bash
pip install -r requirements.txt
```

5. Download the Piper models on the host machine:

```bash
cd backend/piper
bash setup_models.sh
```

The `backend/piper` model files are host-local downloads and should not be committed to git.

6. Start the shared Piper API:

```bash
cd backend/piper
python app.py
```

7. Verify the shared Piper API locally:

```bash
curl http://localhost:5555/health
```

8. Find the host machine IP address and share it with teammates.
9. If needed, open port `5555` in the firewall.

Example shared URL:

```env
TTS_URL=http://192.168.1.5:5555
```

### Teammate setup

Teammates do not need:

- Piper installation
- Piper models
- `backend/piper`
- `setup_models.sh`

They only need to point their local MediAssist backend to the shared Piper host.

Update the teammate `.env`:

```env
TTS_URL=http://192.168.1.5:5555
VITE_API_BASE_URL=http://localhost:8080/api
VITE_TTS_BACKEND_URL=http://localhost:8080/api/tts
VITE_ENABLE_TTS_STREAM=false
VITE_TTS_STREAM_WS_URL=
VITE_PIPER_TTS_URL=
```

Notes:

- `VITE_ENABLE_TTS_STREAM=false` keeps teammates on the shared HTTP TTS path.
- Only the host machine should enable WebSocket streaming with local Piper.

### Windows teammate check

After starting the normal MediAssist backend and frontend:

```powershell
curl http://HOST_IP:5555/health
curl http://localhost:8080/api/tts/health
curl http://localhost:8080/api/tts/status
```

Then test synthesis:

```powershell
curl -X POST http://localhost:8080/api/tts/synthesize ^
  -H "Content-Type: application/json" ^
  -d "{\"text\":\"Hello from shared Piper\",\"language\":\"en\"}"
```

### Mac teammate check

After starting the normal MediAssist backend and frontend:

```bash
curl http://HOST_IP:5555/health
curl http://localhost:8080/api/tts/health
curl http://localhost:8080/api/tts/status
```

Then test synthesis:

```bash
curl -X POST http://localhost:8080/api/tts/synthesize \
  -H "Content-Type: application/json" \
  -d '{"text":"Hello from shared Piper","language":"en"}'
```

### Success criteria

The shared Piper setup is working when:

- The host responds on `/health`
- The local MediAssist backend responds on `/api/tts/health`
- `/api/tts/status` shows TTS available
- Audio playback works in the UI
- Teammates are not running Piper locally

## Folder Structure 📁

```
MediAssist/
├── README.md                 # This file!
├── backend/                  # Spring Boot API
│   ├── pom.xml
│   ├── src/main/java/...     # Controllers, Services, Entities
│   └── src/main/resources/   # Configs
├── frontend/                 # React App
│   ├── package.json
│   ├── src/pages/            # Login, Dashboard, Queue pages
│   ├── src/api/              # API calls
│   └── src/components/       # UI Components
└── .github/workflows/        # CI/CD
```

## Testing 🧪

1. **Backend Tests**: `cd backend && mvn test`
2. **API Testing**: Use Swagger UI or Postman with endpoints from SWAGGER_TESTING.md
3. **Frontend**: `cd frontend && npm run build && npm run preview`
4. **End-to-End**: Follow Quick Start → Register users → Join queue → Doctor dashboard

## Development Scripts

```bash
# Clean everything
cd backend
./mvnw clean
cd ..
# macOS/Linux
rm -rf frontend/node_modules frontend/package-lock.json
# Windows PowerShell
Remove-Item -Recurse -Force frontend\node_modules, frontend\package-lock.json

# Run both services
# Terminal 1: cd backend && mvn spring-boot:run
# Terminal 2: cd frontend && npm run dev

# Production build
cd backend && mvn package -DskipTests
cd ../frontend && npm run build
```

## Troubleshooting

| Issue                   | Solution                                        |
| ----------------------- | ----------------------------------------------- |
| MySQL connection failed | Start MySQL: `brew services start mysql`        |
| Port 8080 in use        | Change `server.port` in application.properties  |
| JWT errors              | Update `app.jwt.secret`                         |
| Frontend CORS           | Backend runs on 8080, frontend 5173 (dev works) |
| Queue not updating      | Check WebSocket/realtime hooks in devtools      |
| Shared Piper HTTP fails | Verify `TTS_URL` points to the host machine and that `http://HOST:5555/health` is reachable |
| Piper websocket fails   | Enable it only on a machine with local Piper, then verify `PIPER_EXECUTABLE` and `PIPER_MODEL` |

## Contributing 🤝

1. Fork the repo
2. Create feature branch (`git checkout -b feature/queue-improvements`)
3. Commit changes (`git commit -m 'Add: queue notifications'`)
4. Push & PR

## License

© 2024 Ctpl India. MIT License - see LICENSE file or create one.
