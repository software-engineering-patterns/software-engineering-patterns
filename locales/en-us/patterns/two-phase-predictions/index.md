---
title: Two-Phase Predictions
slug: two-phase-predictions
category: ai-and-ml
kind: pattern
summary: Split a prediction into a small, fast model that runs on the device and decides whether something interesting happened, and a larger model in the cloud that runs only when the first one says yes.
aliases:
  - Edge-cloud split inference
  - Two-stage inference
tags:
  - machine-learning
  - edge-computing
  - model-serving
  - mobile
related:
  - cascade
  - stateless-serving-function
  - batch-serving
  - fallback
  - graceful-degradation
  - continued-model-evaluation
  - model-versioning
---

# Two-Phase Predictions

## Summary

Two-Phase Predictions splits one prediction task across two models in two places. A compact model on the device (a phone, a camera, a sensor) handles the frequent, simple question, such as "is there a person in this frame?", and does so offline and cheaply. Only when it says yes does the device send the input to a larger, more accurate model in the cloud for the detailed question. You get the responsiveness and privacy of on-device inference and the accuracy of a big model, without paying the cloud cost for every input.

## Also known as

Edge-cloud split inference, two-stage inference, on-device triage. Keyword spotting followed by cloud speech recognition is the most familiar instance.

## Intent

Serve predictions in constrained environments by running a small model at the edge for a coarse decision, and deferring the expensive, detailed prediction to a larger model only for the inputs that need it.

## Problem

You are building a smart video doorbell. Customers want a notification that says what happened: "package delivered", "Alex is at the door", "unknown person". The model that can tell those apart is a few hundred megabytes, needs a GPU to run in under a second, and is retrained every few weeks as new faces and package types are labeled.

The doorbell has a low-power ARM processor, limited memory, and a home Wi-Fi connection that drops now and then. It captures a frame several times per second, all day. Streaming every frame to the cloud would cost a fortune in bandwidth and inference, raise obvious privacy concerns, and still fail whenever Wi-Fi blinks. Running the big model on the device is impossible. Shrinking it to fit would cost too much accuracy on the fine-grained question.

Most frames show an empty porch. The expensive question only needs answering for the small fraction of frames where someone is actually there.

## Context and forces

- **Edge devices are constrained.** Memory, compute, battery, and thermal limits rule out large models.
- **Connectivity is intermittent.** The device must keep working, at least partially, when it cannot reach the cloud.
- **Most inputs are uninteresting.** A wake word is spoken a few times a day; the microphone hears audio constantly. Filtering locally eliminates most traffic.
- **Some questions need a big model.** Fine-grained classification, open-vocabulary recognition, and personalized results benefit from model size and fresh data that only the cloud has.
- **Privacy favors local processing.** Sending only the frames or clips that matter reduces the data that leaves the home.
- **Latency matters for the first reaction.** A light turning on or a chime ringing should not wait for a network round trip.
- **Two models drift apart.** The edge model ships with firmware and updates slowly; the cloud model can change weekly.

## Solution

Divide the problem into a coarse question and a detailed one, and place each where it fits.

- **Phase 1 (edge)** answers a simple, usually binary question with high recall: wake word or not, person or not, anomaly or not. Build it from a small architecture, shrink it with [quantization](https://en.wikipedia.org/wiki/Quantization_(signal_processing)), pruning, or [knowledge distillation](https://en.wikipedia.org/wiki/Knowledge_distillation), and run it with an on-device runtime. Tune its threshold to rarely miss positives; false positives only cost a cloud call.
- **Phase 2 (cloud)** answers the detailed question for inputs that phase 1 passes. It is a full-size model behind an online endpoint, typically a [Stateless Serving Function](../stateless-serving-function/), and it can be retrained and redeployed independently.
- **The device** decides when to call phase 2, rate-limits those calls, handles timeouts, and falls back to a phase-1-only result when the cloud is unreachable.

A variation runs both phases on the device, with the second model loaded only on demand, or replaces the cloud model with an offline one that processes uploaded data later through [Batch Serving](../batch-serving/).

The participants are:

- **Edge model**: small, fast, high-recall detector running on the device.
- **Gate**: the threshold and rate-limiting logic deciding which inputs go to phase 2.
- **Cloud model**: large, accurate model serving detailed predictions over the network.
- **Fallback handler**: produces a useful, degraded result when phase 2 is unavailable.
- **Telemetry**: records phase-1 scores and phase-2 outcomes, so that both models can be evaluated and retrained.

This differs from [Cascade](../cascade/), which chains models trained together to route unusual cases inside one serving environment. In Two-Phase Predictions, the split is driven by where the models can run, and the two phases are usually trained, deployed, and versioned separately.

## Structure

```mermaid
sequenceDiagram
    participant Camera
    participant Edge as Edge model (device)
    participant Gate
    participant Cloud as Cloud model (endpoint)
    participant App as User notification
    Camera->>Edge: frame
    Edge->>Gate: person score
    alt score below threshold
        Gate-->>Camera: discard frame
    else score above threshold and not rate-limited
        Gate->>Cloud: frame (JPEG) with edge model version
        alt cloud answers in time
            Cloud-->>Gate: detailed label and confidence
            Gate->>App: "Package delivered"
        else timeout or offline
            Gate->>App: "Someone is at your door" (fallback)
        end
    end
```

Every frame goes through phase 1, which is cheap. The gate drops most of them. The rare frame that passes is sent to phase 2, along with metadata such as the edge model version. If phase 2 answers, the user gets a precise notification; if it does not, the user still gets a coarse one, because the edge model already knows something happened.

## Example

This TypeScript runs on the doorbell's application processor. The edge model is hidden behind an interface; in practice it wraps an on-device runtime such as LiteRT (formerly TensorFlow Lite) or ONNX Runtime with a quantized model. The cloud call uses `fetch` with a timeout.

```typescript
export interface Frame {
  capturedAt: Date;
  jpeg: ArrayBuffer;
}

export interface EdgeDetector {
  readonly version: string;
  personScore(frame: Frame): Promise<number>; // 0..1, high recall by design
}

export type DoorEvent = "package_delivery" | "known_visitor" | "unknown_person" | "no_person";

export interface CloudPrediction {
  event: DoorEvent;
  visitorName?: string;
  confidence: number;
  modelVersion: string;
}

export interface Notifier {
  send(message: string, frame: Frame): Promise<void>;
}

export class CloudClassifier {
  constructor(
    private readonly endpoint: string,
    private readonly deviceToken: string,
  ) {}

  async classify(frame: Frame, edgeVersion: string, timeoutMs: number): Promise<CloudPrediction> {
    const response = await fetch(this.endpoint, {
      method: "POST",
      headers: {
        "content-type": "image/jpeg",
        authorization: `Bearer ${this.deviceToken}`,
        "x-edge-model-version": edgeVersion,
        "x-captured-at": frame.capturedAt.toISOString(),
      },
      body: frame.jpeg,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Cloud classifier returned ${response.status}`);
    return (await response.json()) as CloudPrediction;
  }
}

export interface TwoPhaseOptions {
  triggerThreshold: number; // low on purpose: phase 1 must not miss people
  cooldownMs: number;       // at most one cloud call per visit
  cloudTimeoutMs: number;
  now?: () => number;
}

export type FrameOutcome =
  | { phase: 1; action: "ignored" | "suppressed"; score: number }
  | { phase: 2; action: "notified"; prediction: CloudPrediction }
  | { phase: 2; action: "fallback"; reason: string };

export class TwoPhaseDoorbell {
  private lastCloudCallAt = Number.NEGATIVE_INFINITY;
  private readonly now: () => number;

  constructor(
    private readonly edge: EdgeDetector,
    private readonly cloud: CloudClassifier,
    private readonly notifier: Notifier,
    private readonly options: TwoPhaseOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  async onFrame(frame: Frame): Promise<FrameOutcome> {
    const score = await this.edge.personScore(frame);
    if (score < this.options.triggerThreshold) return { phase: 1, action: "ignored", score };
    if (this.now() - this.lastCloudCallAt < this.options.cooldownMs) {
      return { phase: 1, action: "suppressed", score };
    }
    this.lastCloudCallAt = this.now();

    try {
      const prediction = await this.cloud.classify(frame, this.edge.version, this.options.cloudTimeoutMs);
      if (prediction.event !== "no_person") {
        await this.notifier.send(describe(prediction), frame);
      }
      return { phase: 2, action: "notified", prediction };
    } catch (error) {
      // Phase 1 already knows someone is there; say so rather than say nothing.
      await this.notifier.send("Someone is at your door", frame);
      return { phase: 2, action: "fallback", reason: error instanceof Error ? error.message : String(error) };
    }
  }
}

function describe(prediction: CloudPrediction): string {
  switch (prediction.event) {
    case "package_delivery":
      return "A package was delivered";
    case "known_visitor":
      return `${prediction.visitorName ?? "A familiar visitor"} is at your door`;
    case "unknown_person":
      return "Someone you don't know is at your door";
    case "no_person":
      return "";
  }
}
```

Wiring it together on the device:

```typescript
declare function loadQuantizedDetector(path: string): Promise<EdgeDetector>;
declare function frames(): AsyncIterable<Frame>;
declare const pushNotifier: Notifier;
declare function recordTelemetry(outcome: FrameOutcome): void;

const doorbell = new TwoPhaseDoorbell(
  await loadQuantizedDetector("/opt/models/person-detector-int8.tflite"),
  new CloudClassifier("https://inference.example.com/v1/doorbell:classify", "device-token-from-provisioning"),
  pushNotifier,
  { triggerThreshold: 0.35, cooldownMs: 60_000, cloudTimeoutMs: 3_000 },
);

for await (const frame of frames()) {
  const outcome = await doorbell.onFrame(frame);
  if (outcome.phase === 2) recordTelemetry(outcome); // feeds evaluation of both models
}
```

Notice what each phase is optimized for. The edge threshold of 0.35 is deliberately low, trading extra cloud calls for almost no missed visitors. The cooldown keeps one visit from producing dozens of uploads. The cloud model's response includes its version so that later analysis can attribute errors correctly, and the fallback guarantees the customer still hears about a visitor during a Wi-Fi outage.

## When to use

- Inputs arrive continuously on a constrained device, and only a small fraction need a detailed prediction.
- The detailed prediction needs a model too large for the device, or data (user profiles, recent labels) that only the server has.
- The device must remain partly useful when offline.
- Bandwidth, cloud inference cost, or privacy make sending every input to the server unacceptable.
- The first reaction (chime, light, wake sound) must happen within milliseconds, while the detailed answer can take a second.

## When to not use

- A single compact model on the device already meets your accuracy target. One model is simpler to build, test, and update.
- The device is always online with plenty of bandwidth, and inputs are infrequent. Send everything to a single server-side model.
- Phase 1 cannot reach high recall cheaply. If the edge model misses many positives, phase 2 never sees them and no cloud accuracy can recover them.
- Strict regulations forbid sending any raw input off the device. Then both phases must run locally, or you need a different design such as federated learning.
- The coarse and detailed questions are really the same question; splitting adds a second model without filtering anything.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Cuts bandwidth and cloud inference cost by filtering most inputs on the device | Two models to train, version, deploy, and monitor instead of one |
| Fast local reaction and partial offline operation | Phase-1 misses are invisible to phase 2 and hard to measure |
| Large, frequently retrained model where accuracy matters | Edge model updates ride on firmware release cycles and lag behind |
| Less raw data leaves the device | Version skew between edge and cloud models can produce odd combinations |
| Each phase can be optimized independently for its environment | End-to-end latency for detailed results includes a network round trip |

The central tension is phase-1 recall against cost. Lowering the edge threshold catches more true events and sends more false positives to the cloud; raising it saves money and quietly drops events nobody will ever see. Because phase 2 cannot evaluate what it never receives, you need deliberate measurement of phase-1 misses: sample a small fraction of rejected inputs (with user consent) for labeling, or run periodic offline audits with recorded data.

## Implementation notes

- **Design phase 1 for recall, not accuracy.** Pick its threshold from a precision-recall curve on representative device data, with a recall target such as 99 percent.
- **Send context with the payload.** Include the edge model version, the phase-1 score, and capture time so phase 2 can log them and evaluation can slice by edge version.
- **Make phase 2 independent of phase 1's version.** A cloud model that silently assumes a particular edge preprocessing step breaks when old devices linger. Version the contract, and test against every edge version still in the field; see [Model Versioning](../model-versioning/).
- **Plan the offline path.** Decide what the user gets when phase 2 is unreachable: a coarse result, a queued upload for later, or both. Use [Fallback](../fallback/) and [Graceful Degradation](../graceful-degradation/) thinking explicitly.
- **Shrink models carefully.** Quantization and distillation reduce size and latency but shift score distributions, so recalibrate thresholds after every conversion and test on the target hardware.
- **Measure both phases in production.** Track phase-2 "no event" rates as a proxy for phase-1 false positives, and sample discarded inputs to estimate phase-1 misses. [Continued Model Evaluation](../continued-model-evaluation/) applies to both models.
- **Rate-limit at the edge.** A misbehaving phase 1 (for example, a tree branch moving in wind) can flood the cloud. Cooldowns and per-device quotas keep a single device from becoming a load test.

## Known uses

- Voice assistants detect their wake word with a small on-device [keyword spotting](https://en.wikipedia.org/wiki/Keyword_spotting) model and only then stream audio to cloud speech recognition.
- Many consumer security cameras perform on-device motion or person detection and send clips to cloud services for richer classification.
- Lakshmanan, Robinson, and Munn present the pattern with an on-device model that detects a class of sounds and a cloud model that classifies them in detail.
- On-device runtimes such as LiteRT (formerly TensorFlow Lite), Core ML, and ONNX Runtime Mobile exist largely to run the phase-1 side of such systems.

## Related patterns

- [Cascade](../cascade/): also chains models, but within one environment and usually trained jointly to handle rare cases; Two-Phase Predictions splits by deployment location and resource limits.
- [Stateless Serving Function](../stateless-serving-function/): the usual way to host the phase-2 cloud model.
- [Batch Serving](../batch-serving/): an alternative phase 2 when detailed results can wait for an offline run.
- [Fallback](../fallback/): what the device does when phase 2 times out or the network is down.
- [Graceful Degradation](../graceful-degradation/): the broader design stance that phase-1-only results put into practice.
- [Continued Model Evaluation](../continued-model-evaluation/): measures both phases, including the misses phase 2 never sees.
- [Model Versioning](../model-versioning/): keeps edge and cloud models compatible while they update on different schedules.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, chapter 5, "Two-Phase Predictions". <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Andrew G. Howard and colleagues, "MobileNets: Efficient Convolutional Neural Networks for Mobile Vision Applications", 2017. <https://arxiv.org/abs/1704.04861>
- Geoffrey Hinton, Oriol Vinyals, and Jeff Dean, "Distilling the Knowledge in a Neural Network", 2015. <https://arxiv.org/abs/1503.02531>
- Benoit Jacob and colleagues, "Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference", CVPR 2018. <https://arxiv.org/abs/1712.05877>
- Google AI Edge, "LiteRT" documentation. <https://ai.google.dev/edge/litert>
- ONNX Runtime documentation. <https://onnxruntime.ai/>
- Wikipedia, "Edge computing". <https://en.wikipedia.org/wiki/Edge_computing>
- Wikipedia, "Keyword spotting". <https://en.wikipedia.org/wiki/Keyword_spotting>
