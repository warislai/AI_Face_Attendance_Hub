# System Architecture

## Data Flow

1. The browser requests camera access.
2. `app.js` starts the video stream and recognition loops.
3. `faceRecognition.js` detects faces and creates 128D descriptors.
4. `storage.js` compares descriptors with locally registered people using Euclidean distance.
5. Matches at or below the configured threshold are marked present once per attendance cooldown.
6. `ui.js` updates KPIs, logs, people, charts, and exports.
7. `handTracking.js` processes MediaPipe landmarks and reports an extended-finger count.
8. `chatbot.js` answers local dashboard questions from the stored state.

## Matching

The default threshold is `0.58`. Lower values are more strict; higher values accept more matches.

Each person stores a 128-value Float32 descriptor in browser `localStorage`. Daily attendance is deduplicated by person ID and ISO date.

## Privacy Boundary

No registration, recognition, or attendance data is sent to a server. CDN scripts and remote model resources are the only network dependencies unless hosted locally.
