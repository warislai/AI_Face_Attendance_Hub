export class HandTracker {
  constructor(video, onResult) {
    this.video = video;
    this.onResult = onResult;
    this.ready = false;
  }

  async initialize() {
    if (!window.Hands) throw new Error("MediaPipe Hands library did not load.");
    this.hands = new window.Hands({
      locateFile: (file) => `./models/mediapipe/hands/${file}`
    });
    this.hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.65,
      minTrackingConfidence: 0.65
    });
    this.hands.onResults((results) => {
      const count = this.countExtendedFingers(results);
      this.onResult(count);
    });
    this.ready = true;
  }

  async process() {
    if (!this.ready) return;
    await this.hands.send({ image: this.video });
  }

  countExtendedFingers(results) {
    if (!results.multiHandLandmarks || !results.multiHandLandmarks.length) return 0;
    const hand = results.multiHandLandmarks[0];
    const isRightHand = results.multiHandedness?.[0]?.label === "Right";
    let count = 0;
    const pairs = [[8,6],[12,10],[16,14],[20,18]];
    pairs.forEach(([tip, pip]) => {
      if (hand[tip].y < hand[pip].y - 0.02) count += 1;
    });
    const thumbTip = hand[4];
    const thumbMcp = hand[2];
    if (isRightHand ? thumbTip.x < thumbMcp.x - 0.03 : thumbTip.x > thumbMcp.x + 0.03) count += 1;
    return count;
  }
}
