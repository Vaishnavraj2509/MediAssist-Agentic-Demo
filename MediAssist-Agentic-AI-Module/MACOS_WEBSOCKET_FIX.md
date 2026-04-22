# macOS WebSocket TTS Connection Fix

> 🎯 **Quick Fix**: If Piper TTS is on your friend's machine at `192.168.1.6:5555`, use **port forwarding** or **NGrok** to make it accessible to your Mac.

---

## Problem Diagnosis

Your error happens because:

1. **Backend** (`application.properties`) has: `app.tts.piper.url=192.168.1.6:5555`
2. **Frontend** connects to backend WebSocket at `ws://localhost:8080/api/tts-stream`
3. **Backend** tries to reach Piper at that local network IP
4. **Your Mac** can't reach `192.168.1.6` (it's your friend's local network IP)
5. **WebSocket fails** → TTS doesn't work

---

## Network Diagram

```
Your Mac (localhost:8080)
    ↓ WebSocket
Backend Java Server (tries to reach Piper)
    ↓ HTTP
❌ 192.168.1.6:5555 (UNREACHABLE - friend's local network)
```

---

## ✅ Solution: Choose One

### **OPTION 1: Use NGrok (Easiest 🌟)**

**On your friend's machine** (where Piper runs):

```bash
# Install ngrok if needed
# Visit https://ngrok.com/download

# Start ngrok to expose port 5555
ngrok http 5555
```

You'll see output like:

```
Forwarding    https://1234-56-789-012.ngrok.io -> http://localhost:5555
```

**On your Mac**, set the `.env` file:

```bash
# Copy the .env.mac template
cp .env.mac .env

# Edit .env and update TTS_URL:
TTS_URL=https://1234-56-789-012.ngrok.io
```

Then restart the backend:

```bash
cd backend
mvn spring-boot:run
```

---

### **OPTION 2: SSH Port Forwarding (If You Have SSH Access)**

**On your Mac**, forward port 5555:

```bash
# Replace 'friend-user' and 'friend-ip' with actual values
ssh -N -L 5555:192.168.1.6:5555 friend-user@friend-ip
```

This keeps running; open **another terminal** on your Mac.

**In the new terminal**, update `.env`:

```bash
cp .env.mac .env

# Edit .env:
TTS_URL=http://localhost:5555
```

Restart backend (in the new terminal, NOT the SSH one):

```bash
cd backend
mvn spring-boot:run
```

---

### **OPTION 3: Same Local Network (If Both Are on Same WiFi)**

If you and your friend's machine are on the same WiFi:

```bash
# Find friend's machine IP (ask your friend to run on their machine):
# Mac/Linux: ifconfig | grep "inet "
# Windows: ipconfig

# Update .env on your Mac with the actual local IP:
TTS_URL=http://192.168.1.6:5555
```

---

## 🔧 Setup Instructions

### 1. **Create `.env` file**

```bash
cd /Users/prasadchede/Desktop/MediAssist/backend
cp ../.env.mac .env
```

### 2. **Edit `.env` with your TTS URL**

```bash
nano .env
# or use VS Code to open it
```

Update the TTS_URL based on your choice above (NGrok, SSH, or local network).

### 3. **Restart Backend**

```bash
cd /Users/prasadchede/Desktop/MediAssist/backend
mvn clean compile  # Rebuild to pick up new .env
mvn spring-boot:run
```

### 4. **Test WebSocket Connection**

Open [http://localhost:8080](http://localhost:8080) in your browser and:

- Go to Patient Assistant page
- Look for "Piper WebSocket test" panel
- Try to stream some text
- Check browser console (F12) for errors

---

## 🐛 Troubleshooting

### "WebSocket connection failed" Error

**Check 1**: Is the backend running?

```bash
# Should return: {"enabled":true,"available":true}
curl http://localhost:8080/api/tts/status
```

**Check 2**: Can backend reach Piper?

```bash
# Check if TTS_URL is reachable from terminal
curl http://YOUR_TTS_URL/api/tts/health
```

**Check 3**: Are environment variables loaded?

```bash
# Stop backend, then restart:
cd backend
mvn spring-boot:run
# Watch logs - should show: "TTS Configuration: piper" with correct URL
```

---

## 📝 Example Configurations

### ✅ Working: NGrok Setup

```
Friend's machine:
  - Piper running on localhost:5555
  - NGrok tunnel: https://xyz123.ngrok.io

Your .env:
  TTS_URL=https://xyz123.ngrok.io

Flow:
  Mac → Backend → NGrok → Friend's Piper
```

### ✅ Working: Local Network

```
Your Mac: 192.168.1.10
Friend's Machine: 192.168.1.6
Both on same WiFi

Your .env:
  TTS_URL=http://192.168.1.6:5555

Flow:
  Mac → Backend → Friend's Piper (via local network)
```

### ❌ NOT Working: Local Domain IP

```
Your .env:
  TTS_URL=http://192.168.1.6:5555

Why it fails:
  - 192.168.1.6 is ONLY accessible on friend's LOCAL network
  - Your Mac can't reach other people's local network IPs directly
  - Needs tunneling (NGrok) or port forwarding (SSH)
```

---

## 🚀 Quick Start Commands

```bash
# 1. Go to backend directory
cd /Users/prasadchede/Desktop/MediAssist/backend

# 2. Create .env from template
cp ../.env.mac .env

# 3. Edit .env (choose your TTS_URL based on network setup)
nano .env

# 4. Build and run
mvn clean package
mvn spring-boot:run

# 5. In another terminal, start frontend
cd /Users/prasadchede/Desktop/MediAssist/frontend
npm run dev

# 6. Open browser and test: http://localhost:5173
```

---

## ❓ Still Having Issues?

1. ✅ Backend logs showing TTS URL?
2. ✅ Can you curl that TTS URL from Mac terminal?
3. ✅ WebSocket connecting (check browser Network tab)?
4. ✅ Piper service actually running on friend's machine?

If all ✅, but still failing → Check firewall settings on friend's machine!
