# AI Model Files

This dashboard uses face-api.js browser models for 128-dimensional face descriptors.

Download these model directories from the face-api.js model package:

- tiny_face_detector_model-weights_manifest.json
- tiny_face_detector_model-shard1
- face_landmark_68_model-weights_manifest.json
- face_landmark_68_model-shard1
- face_recognition_model-weights_manifest.json
- face_recognition_model-shard1
- face_recognition_model-shard2

Place the files directly in this `models/` directory. The app loads them from `./models`.

Source: https://github.com/justadrian/face-api.js/tree/master/weights

No model files are downloaded or committed by this project. Hand tracking uses MediaPipe from its CDN.
