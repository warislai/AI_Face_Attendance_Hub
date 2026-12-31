# AI Face Attendance & Finger Counting Hub

A real-time browser attendance system that combines face recognition, hand tracking, finger counting, daily attendance records, and a live AI assistant.

## Features

- Live webcam face detection
- Face registration from a clear JPG, PNG, or WebP photo
- 128-dimensional face descriptors
- Present and Unknown face detection
- Match percentage display
- MediaPipe left-hand and right-hand tracking
- Five-finger names and numbering
- Manual P/A attendance controls
- Present versus absent attendance chart
- Live recognition event log
- Local browser data storage
- AI assistant for attendance questions

## Run

### Windows

Double-click `start_local_server.bat`, or run:

```bat
cd AI_Face_Attendance_Hub
python -m http.server 8080
```

Open `http://localhost:8080`.

## Model Setup

The face-api.js and MediaPipe model files are included locally under `models/`. Setup instructions are in [models/README.md](models/README.md).

Camera access is restricted to `localhost` or HTTPS contexts.

## Privacy

Face descriptors and attendance records are stored only in the current browser. This project does not upload biometric data.
