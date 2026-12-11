---
title: Checkpoints
slug: checkpoints
category: ai-and-ml
kind: pattern
summary: Periodically save the complete training state of a model so that training can resume after a failure, and so that intermediate models can be evaluated, compared, and reused.
aliases:
  - Training Checkpoints
  - Model Checkpointing
tags:
  - machine-learning
  - model-training
  - fault-tolerance
  - reproducibility
related:
  - model-versioning
  - transfer-learning
  - ml-pipeline
  - snapshot-event-sourcing
  - memento
  - continued-model-evaluation
---

# Checkpoints

## Summary

A checkpoint is a snapshot of everything needed to continue training exactly where it stopped: model weights, optimizer state, the step and epoch counters, the learning-rate schedule, and the random number generator state. Saving one at regular intervals turns a crash after 40 hours of training into a loss of minutes, lets you pick the best model from any point in training rather than only the last one, and gives you starting points for fine-tuning and experimentation.

## Also known as

Training checkpoints, model checkpointing. The general technique outside machine learning is [application checkpointing](https://en.wikipedia.org/wiki/Application_checkpointing).

## Intent

Make long training runs resilient to interruption, and make intermediate states of a model durable and addressable so that you can resume, roll back, select, and branch from them.

## Problem

Your team trains a demand-forecasting model for 2,000 stores on a cluster of discounted, preemptible GPU machines. A full run takes three days. On the second night the cloud provider reclaims two machines, the job dies, and the only artifact is whatever the training script wrote at the end, which is nothing. The run starts over. It happens again on day two of the restart.

Meanwhile, a second problem surfaces in the runs that do finish. Validation loss bottomed out around epoch 14, then crept upward as the model began to [overfit](https://en.wikipedia.org/wiki/Overfitting). The script saved the weights from epoch 30, the worst of the late epochs. To get the epoch-14 model, you would have to retrain and stop at the right moment, which you only know in hindsight.

A third team wants to fine-tune the forecasting model for a new region. They need a well-trained starting point, not the raw architecture. And when someone asks "what changed between last month's model and this one?", the only things to compare are two final weight files with no history between them.

All three problems share a root cause: training state lives only in memory, and memory does not survive.

## Context and forces

- **Training is long and expensive.** Hours to weeks of compute; losing it costs real money and calendar time.
- **Failures are routine at scale.** Preemptible machines, hardware faults, out-of-memory errors, and deployments that restart nodes all interrupt jobs.
- **The best model is rarely the last one.** Overfitting, unstable learning rates, and noisy validation curves mean the optimum often lies in the middle of training.
- **Weights alone are not enough to resume.** Adaptive optimizers such as Adam keep per-parameter state; schedules depend on the step count; shuffling depends on the random seed. Restoring only the weights resumes a subtly different run.
- **Checkpoints are large.** A big model's full state can be several times the size of its weights, so storage and write time are real costs.
- **Writes can be interrupted too.** A job killed mid-save can leave a corrupt file that looks valid.

## Solution

Decide on the full training state, serialize it at regular intervals to durable storage, and make the training script restore from the latest valid checkpoint on startup.

Training state includes:

- Model parameters (weights and biases).
- Optimizer state (momentum buffers, adaptive moment estimates).
- Counters: global step, epoch, and position within the epoch.
- Learning-rate scheduler state.
- Random number generator state for shuffling, dropout, and augmentation.
- Metrics at the time of saving, especially validation loss, so you can choose among checkpoints later.

Save on a schedule (every N steps or minutes) and also on demand, for example when the platform sends a preemption signal. Write to a temporary location and atomically rename, so a partial write never becomes "latest". Keep a bounded number of recent checkpoints plus the best by validation metric, and delete the rest.

Participants:

- **Trainer**: the loop that updates the model and decides when to checkpoint.
- **Training state**: the complete, serializable set of values listed above.
- **Checkpoint store**: durable storage with atomic writes, listing, and retention.
- **Selector**: picks the checkpoint to resume from (latest) or to export (best).

## Structure

```mermaid
sequenceDiagram
  participant J as Training job
  participant S as Checkpoint store
  J->>S: latest()
  S-->>J: checkpoint at step 4,000 (or none)
  J->>J: restore weights, optimizer, RNG, step
  loop every 500 steps
    J->>J: train
    J->>J: evaluate on validation set
    J->>S: save(state, metrics) via temp file and rename
    S->>S: keep last 3 and best
  end
  Note over J: preempted at step 5,320
  J->>S: latest()
  S-->>J: checkpoint at step 5,000
```

On every start the job asks the store for the latest checkpoint and restores from it if one exists. During training it saves periodically; the store enforces retention. After a preemption, at most 500 steps of work are lost. At the end, the selector exports the best checkpoint, not necessarily the last.

## Example

The trainer below fits a [logistic regression](https://en.wikipedia.org/wiki/Logistic_regression) churn model with momentum [stochastic gradient descent](https://en.wikipedia.org/wiki/Stochastic_gradient_descent). It checkpoints complete state, including the seeded random number generator, so a resumed run produces the same result as an uninterrupted one. The store is an interface; the in-memory version stands in for object storage.

```typescript
type TrainingState = {
  step: number;
  epoch: number;
  weights: number[];
  velocity: number[]; // momentum optimizer state
  rngState: number;
  learningRate: number;
};

type Checkpoint = {
  id: string;
  state: TrainingState;
  validationLoss: number;
  savedAt: string;
};

interface CheckpointStore {
  save(checkpoint: Checkpoint): Promise<void>;
  latest(): Promise<Checkpoint | undefined>;
  best(): Promise<Checkpoint | undefined>;
}

class InMemoryCheckpointStore implements CheckpointStore {
  private readonly checkpoints: Checkpoint[] = [];
  constructor(private readonly keepLast = 3) {}

  async save(checkpoint: Checkpoint): Promise<void> {
    // Deep copy emulates serialization; a real store writes a temp object, then renames.
    this.checkpoints.push(structuredClone(checkpoint));
    const best = await this.best();
    const recent = this.checkpoints.slice(-this.keepLast);
    const keep = new Set([...recent, ...(best ? [best] : [])]);
    this.checkpoints.splice(0, this.checkpoints.length, ...this.checkpoints.filter((c) => keep.has(c)));
  }
  async latest() {
    return this.checkpoints.at(-1);
  }
  async best() {
    return [...this.checkpoints].sort((a, b) => a.validationLoss - b.validationLoss)[0];
  }
}

// Mulberry32: tiny seeded PRNG whose whole state is one integer.
function nextRandom(state: number): [value: number, nextState: number] {
  const s = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
}

type Example = { features: number[]; churned: 0 | 1 };

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);

function logLoss(weights: number[], data: readonly Example[]): number {
  const total = data.reduce((sum, ex) => {
    const p = Math.min(Math.max(sigmoid(dot(weights, ex.features)), 1e-7), 1 - 1e-7);
    return sum - (ex.churned * Math.log(p) + (1 - ex.churned) * Math.log(1 - p));
  }, 0);
  return total / data.length;
}

async function train(
  store: CheckpointStore,
  trainSet: readonly Example[],
  validationSet: readonly Example[],
  options: { epochs: number; checkpointEvery: number; stopAtStep?: number },
): Promise<TrainingState> {
  const dims = trainSet[0].features.length;
  const resumed = await store.latest();
  const state: TrainingState = resumed
    ? structuredClone(resumed.state)
    : { step: 0, epoch: 0, weights: Array(dims).fill(0), velocity: Array(dims).fill(0), rngState: 42, learningRate: 0.1 };
  if (resumed) console.log(`resuming from ${resumed.id}`);

  const stepsPerEpoch = trainSet.length;
  const totalSteps = options.epochs * stepsPerEpoch;
  while (state.step < totalSteps) {
    const [r, next] = nextRandom(state.rngState);
    state.rngState = next;
    const ex = trainSet[Math.floor(r * trainSet.length)];

    const error = sigmoid(dot(state.weights, ex.features)) - ex.churned;
    for (let d = 0; d < dims; d++) {
      state.velocity[d] = 0.9 * state.velocity[d] + error * ex.features[d];
      state.weights[d] -= state.learningRate * state.velocity[d];
    }
    state.step++;
    if (state.step % stepsPerEpoch === 0) {
      state.epoch++;
      state.learningRate *= 0.95; // schedule state lives in the checkpoint too
    }

    if (state.step % options.checkpointEvery === 0) {
      await store.save({
        id: `step-${state.step}`,
        state: structuredClone(state),
        validationLoss: logLoss(state.weights, validationSet),
        savedAt: new Date().toISOString(),
      });
    }
    if (state.step === options.stopAtStep) throw new Error('preempted');
  }
  return state;
}

// Usage: simulate a preemption, then resume and export the best checkpoint.
const customers: Example[] = Array.from({ length: 200 }, (_, i) => {
  const tenureYears = (i % 10) / 2;
  const supportTickets = (i * 7) % 5;
  return { features: [1, tenureYears, supportTickets], churned: supportTickets > tenureYears ? 1 : 0 };
});
const store = new InMemoryCheckpointStore();

try {
  await train(store, customers.slice(0, 160), customers.slice(160), { epochs: 5, checkpointEvery: 100, stopAtStep: 430 });
} catch (err) {
  console.log((err as Error).message, 'at step 430');
}
await train(store, customers.slice(0, 160), customers.slice(160), { epochs: 5, checkpointEvery: 100 });

const best = await store.best();
console.log('export', best?.id, 'validation loss', best?.validationLoss.toFixed(4));
```

Three details make this work. The checkpoint holds the optimizer's `velocity`, the learning rate, and the RNG state, so a resumed run continues the same trajectory rather than a similar one. The store keeps the best checkpoint even after it falls out of the "last three" window, which is what lets you export the epoch-14 model from the Problem section. And the resume logic runs unconditionally at startup, so the same command both starts and restarts the job, which is what orchestrators expect.

## When to use

- Training runs longer than you are willing to lose, which in practice means anything over a few minutes on shared or preemptible infrastructure.
- You want [early stopping](https://en.wikipedia.org/wiki/Early_stopping) without guessing in advance when to stop: train past the optimum, then choose the best checkpoint.
- You run on spot or preemptible instances to save money.
- Other work will start from this model: fine-tuning, [Transfer Learning](../transfer-learning/), distillation, or warm-starting a retrain with new data.
- You need to debug training dynamics, such as a loss spike at step 80,000, by reloading the state just before it.

## When to not use

- Training takes seconds or minutes on a laptop and rerunning it is cheaper than writing the save and resume logic.
- You only need the final model for serving; publishing that is [Model Versioning](../model-versioning/), not checkpointing, and does not need optimizer state.
- Checkpoints cannot be stored securely, for example when model weights memorize sensitive training data and storage would violate data-handling rules.
- Checkpoint writes would dominate run time (very frequent saves of very large models) and the failure rate is low; save less often or save asynchronously instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Failures cost minutes, not days | Storage cost grows with model size and retention |
| Enables cheaper preemptible compute | Save time pauses training unless done asynchronously |
| Choose the best model after the fact | Resume logic is easy to get subtly wrong (missing RNG or optimizer state) |
| Starting points for fine-tuning and experiments | Old checkpoints may not load after code or library changes |
| History for debugging training dynamics | Checkpoints may contain sensitive data memorized by the model |

The central tension is between checkpoint frequency and overhead. Saving more often reduces lost work and gives finer choice of the best model, but costs storage, I/O bandwidth, and training throughput. A useful estimate: choose the interval so that the expected work lost per failure (about half the interval) is comparable to the cumulative time spent saving between failures. Asynchronous checkpointing, where a copy of the state is written in the background while training continues, shifts this balance considerably for large models.

## Implementation notes

- **Save the whole state.** Weights only is enough for inference and for [Transfer Learning](../transfer-learning/); resuming training needs the optimizer, scheduler, counters, and RNG too.
- **Write atomically.** Write to a temporary path, verify, then rename or update a "latest" pointer. Never overwrite the only good checkpoint in place.
- **Handle preemption signals.** Many platforms send a termination notice before reclaiming a machine. Catch it and save immediately.
- **Retain deliberately.** Keep the last few, the best few by validation metric, and perhaps one per epoch for analysis. Delete the rest automatically.
- **Record context.** Store the code version, data snapshot ID, and hyperparameters next to each checkpoint, so you can reproduce or explain it later.
- **Test resume equivalence.** A valuable test: train for N steps uninterrupted; train for N/2, restore, train N/2 more; assert the final weights match (or match within tolerance on nondeterministic hardware).
- **Distributed training.** Each worker may hold a shard of the state. Coordinate saves so all shards come from the same step, and prefer the framework's sharded checkpoint support over a custom one.
- **Not the same as event-sourcing snapshots.** A [Snapshot](../snapshot-event-sourcing/) in event sourcing caches state derivable from an event log. A training checkpoint is the only record of state that cannot be recomputed without rerunning training. The [Memento](../memento/) pattern is the object-level version of the same idea.

## Known uses

- PyTorch documents saving a dictionary of `model.state_dict()`, `optimizer.state_dict()`, epoch, and loss for resuming training.
- TensorFlow's `tf.train.Checkpoint` and `tf.train.CheckpointManager` save object graphs and manage retention.
- Keras offers the `ModelCheckpoint` callback, with an option to save only the best model by a monitored metric.
- Hugging Face Transformers' `Trainer` saves checkpoints at configurable step intervals and accepts `resume_from_checkpoint`.
- Cloud training services such as Amazon SageMaker document checkpointing as a requirement for managed spot training.

## Related patterns

- [Model Versioning](../model-versioning/): publishes selected checkpoints as named, deployable model versions.
- [Transfer Learning](../transfer-learning/): starts a new task from a checkpoint of a model trained on a related one.
- [ML Pipeline](../ml-pipeline/): orchestrates training steps and records which checkpoint each later step consumed.
- [Continued Model Evaluation](../continued-model-evaluation/): evaluates deployed models over time; checkpoints let you compare against earlier states.
- [Snapshot](../snapshot-event-sourcing/): a similar save-and-restore idea for event-sourced aggregates, where state is derivable rather than unique.
- [Memento](../memento/): captures an object's internal state so it can be restored later, the in-process analog.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020. Describes Checkpoints among the patterns that modify model training. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- PyTorch, "Saving and Loading Models", PyTorch Tutorials. <https://pytorch.org/tutorials/beginner/saving_loading_models.html>
- TensorFlow, "Training checkpoints", TensorFlow Core guide. <https://www.tensorflow.org/guide/checkpoint>
- Lutz Prechelt, "Early Stopping - But When?", in *Neural Networks: Tricks of the Trade*, Springer, 1998.
- Ian Goodfellow, Yoshua Bengio, and Aaron Courville, *Deep Learning*, MIT Press, 2016, section 7.8 on early stopping. <https://www.deeplearningbook.org/>
- Wikipedia, "Application checkpointing". <https://en.wikipedia.org/wiki/Application_checkpointing>
- Wikipedia, "Early stopping". <https://en.wikipedia.org/wiki/Early_stopping>
