export class FaceRecognition {
  constructor(threshold, modelUrl) {
    this.threshold = threshold;
    this.modelUrl = modelUrl;
    this.ready = false;
  }

  async initialize() {
    if (!window.faceapi) throw new Error("Face API library did not load.");
    await window.faceapi.nets.tinyFaceDetector.loadFromUri(this.modelUrl);
    await window.faceapi.nets.faceLandmark68Net.loadFromUri(this.modelUrl);
    await window.faceapi.nets.faceRecognitionNet.loadFromUri(this.modelUrl);
    this.ready = true;
  }

  async detect(video) {
    if (!this.ready) return [];
    return window.faceapi
      .detectAllFaces(video, new window.faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 }))
      .withFaceLandmarks()
      .withFaceDescriptors();
  }

  match(descriptor, people) {
    if (!descriptor || !people.length) return null;
    let best = null;
    let bestDistance = Infinity;
    people.forEach((person) => {
      if (!person.descriptor) return;
      const known = new Float32Array(person.descriptor);
      const distance = window.faceapi.euclideanDistance(descriptor, known);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = person;
      }
    });
    return bestDistance <= this.threshold
      ? { person: best, distance: bestDistance, matchPercent: Math.max(0, Math.min(100, Math.round((1 - bestDistance / this.threshold) * 100))) }
      : null;
  }

  async registerDescriptor(video) {
    if (!this.ready) throw new Error("Face recognition models are still loading.");
    const result = await window.faceapi
      .detectSingleFace(video, new window.faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.6 }))
      .withFaceLandmarks()
      .withFaceDescriptor();
    if (!result) throw new Error("No clear face detected. Move closer to the camera.");
    return result.descriptor;
  }

  async registerDescriptorFromImage(image) {
    if (!this.ready) throw new Error("Face recognition models are still loading.");
    const result = await window.faceapi
      .detectSingleFace(image, new window.faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.5 }))
      .withFaceLandmarks()
      .withFaceDescriptor();
    if (!result) throw new Error("No clear face found in the uploaded image.");
    return result.descriptor;
  }

  drawDetections(canvas, video, detections, people) {
    const width = video.clientWidth;
    const height = video.clientHeight;
    canvas.width = width;
    canvas.height = height;
    const displaySize = { width, height };
    window.faceapi.matchDimensions(canvas, displaySize);
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, width, height);

    detections.forEach((detection) => {
      const box = window.faceapi.resizeResults(detection, displaySize).detection.box;
      const match = this.match(detection.descriptor, people);
      const label = match ? `${match.person.name} ${match.matchPercent}%` : "Unknown";
      const color = match ? "#20b8a6" : "#dc6b7a";
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.strokeRect(box.x, box.y, box.width, box.height);
      context.fillStyle = color;
      context.fillRect(box.x, Math.max(0, box.y - 24), box.width, 24);
      context.fillStyle = "#ffffff";
      context.font = "700 11px Manrope";
      context.fillText(label, box.x + 8, Math.max(12, box.y - 8));
    });
  }
}
