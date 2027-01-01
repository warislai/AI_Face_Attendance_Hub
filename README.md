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

## 2026 Semester Project Timeline

The project was completed in the following linear phases:

1. **Project Planning** - Defined attendance, face recognition, hand tracking, and finger-counting requirements.
2. **Interface Design** - Created the responsive browser dashboard and attendance workspace.
3. **Face Recognition** - Added webcam detection, face registration, 128-dimensional descriptors, Present/Unknown matching, and match percentages.
4. **Hand Tracking** - Integrated MediaPipe for left-hand and right-hand landmark detection.
5. **Finger Counting** - Added finger names and numbering for both hands.
6. **Attendance Management** - Added manual P/A controls, attendance records, daily data, and absence/presence charts.
7. **Data Storage** - Stored face descriptors and attendance records locally in the browser.
8. **AI Assistant** - Added a local assistant for attendance and system questions.
9. **Model Integration** - Included face-api.js and MediaPipe model files for local loading.
10. **Deployment** - Published the project through GitHub Pages.
11. **Final Verification** - Verify camera access, model loading, face registration, recognition, hand tracking, attendance saving, and chart updates.

## Permanent Link

Open the deployed project at:

https://warislai.github.io/AI_Face_Attendance_Hub/
