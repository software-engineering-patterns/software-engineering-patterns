---
title: Transfer Learning
slug: transfer-learning
category: ai-and-ml
kind: pattern
summary: Start from a model trained on a large, related task and adapt it to your task, so you need far less labeled data and compute than training from scratch.
aliases:
  - Fine-Tuning
  - Pretrain then Fine-Tune
  - Feature Extraction from a Pretrained Model
tags:
  - machine-learning
  - model-training
  - deep-learning
  - data-efficiency
related:
  - embeddings
  - checkpoints
  - few-shot-prompting
  - model-versioning
  - retrieval-augmented-generation
  - ensembles
  - reframing
---

# Transfer Learning

## Summary

[Transfer learning](https://en.wikipedia.org/wiki/Transfer_learning) reuses what a model learned on one task as the starting point for another. You take a network pretrained on a large dataset, keep most of its layers (often frozen), replace the task-specific output layer, and train on your own small labeled dataset. The pretrained layers already know how to represent images, text, or audio; you only teach the model what to do with those representations.

## Also known as

Fine-tuning (when pretrained weights are updated), feature extraction (when they are frozen), pretrain then fine-tune. Closely related to [domain adaptation](https://en.wikipedia.org/wiki/Domain_adaptation).

## Intent

Build an accurate model for a task with limited labeled data, limited compute, or both, by transferring representations learned from a larger source task.

## Problem

Your insurance company wants to route incoming claim emails to the right team: auto, home, travel, health, or fraud review. You have 3,000 labeled emails, labeled by a busy claims supervisor over two weeks. A text classifier trained from scratch on 3,000 examples learns brittle keyword rules: it sends anything mentioning "car" to auto, including a home claim about a car that crashed into a garage. It cannot recognize that "my flight was canceled and the hotel would not refund me" is a travel claim, because those exact words appear in only a few training emails.

Getting 300,000 labels would take years of supervisor time. Training a large language model from scratch would cost far more than the project is worth, and it would still need those labels.

What you want is a model that already understands English, so the 3,000 examples only have to teach it the five categories. That model exists: someone else trained it on billions of sentences. The task is to borrow its knowledge without inheriting its original job.

## Context and forces

- **Labels are expensive; unlabeled data and compute for pretraining are someone else's.** Public and commercial pretrained models embody enormous training budgets.
- **Lower layers are general, upper layers are specific.** Early layers of a vision network detect edges and textures; early layers of a language model encode syntax and word meaning. These transfer well. The final layers encode the source task and usually do not.
- **Source and target must be related.** Transfer from photographs to X-rays works partially; transfer from English text to protein sequences works poorly.
- **Small data overfits large models.** Updating every weight of a 100-million-parameter model with 3,000 examples can destroy what it knew, a form of [catastrophic interference](https://en.wikipedia.org/wiki/Catastrophic_interference).
- **Pretrained models carry baggage.** Their licenses, biases, input formats, and size come along with their knowledge.
- **Serving cost follows the base model.** A small head on a large encoder still pays for the encoder on every request.

## Solution

Start from a pretrained model, cut it at a layer whose output is a general representation (often called the bottleneck layer), attach a new task-specific head, and train.

Two main strategies sit at the ends of a spectrum:

1. **Feature extraction.** Freeze the pretrained layers completely. Run your data through them to get [embeddings](../embeddings/), and train only the new head. Fast, cheap, robust with very little data, and you can precompute the embeddings once.
2. **Fine-tuning.** Initialize from the pretrained weights and continue training some or all layers on your data, usually with a much smaller learning rate than the original training. More accurate when you have enough data and the target domain differs from the source, at higher cost and risk of overfitting.

Between them lies gradual unfreezing: train the head first with everything frozen, then unfreeze the top block, then the next, each with a lower learning rate. Parameter-efficient variants such as adapters and low-rank adaptation (LoRA) train a small number of added weights while keeping the original ones fixed.

Participants:

- **Source model**: pretrained on a large dataset, loaded from a [checkpoint](../checkpoints/).
- **Bottleneck**: the layer whose output becomes the representation for the new task.
- **Task head**: a new, randomly initialized layer (or small network) for the target labels.
- **Freezing policy**: which layers train, and at what learning rate.
- **Target dataset**: the small labeled set for your task.

## Structure

```mermaid
flowchart LR
  subgraph Pretrained["Pretrained source model (frozen or slow learning rate)"]
    I[input text] --> L1[lower layers: tokens, syntax]
    L1 --> L2[middle layers: meaning]
    L2 --> BN[bottleneck representation]
    BN -.-> OH[original head: discarded]
  end
  BN --> H[new task head: 5 claim types]
  H --> Y[predicted team]
  D[(3,000 labeled emails)] --> H
```

The pretrained layers turn raw input into a rich representation. The original output layer is dropped. A new head maps the representation to your labels and is the only part trained in feature-extraction mode. In fine-tuning mode, gradients also flow back into the pretrained layers, usually with a much smaller learning rate.

## Example

The routing service below uses a pretrained sentence encoder as a frozen feature extractor and trains a [softmax](https://en.wikipedia.org/wiki/Softmax_function) head on the labeled claims. The encoder is an interface: in production it wraps a pretrained model served by an inference runtime; here a deterministic stand-in keeps the example self-contained.

```typescript
interface SentenceEncoder {
  readonly modelId: string; // for example "multilingual-e5-small@v2"
  readonly dimensions: number;
  encode(texts: readonly string[]): Promise<Float32Array[]>;
}

const ClaimTeams = ['auto', 'home', 'travel', 'health', 'fraud-review'] as const;
type ClaimTeam = (typeof ClaimTeams)[number];

type LabeledClaim = { text: string; team: ClaimTeam };

class SoftmaxHead {
  readonly weights: Float32Array[]; // one row per class

  constructor(readonly dims: number, readonly classes: number) {
    this.weights = Array.from({ length: classes }, () => new Float32Array(dims + 1)); // +1 bias
  }

  probabilities(x: Float32Array): number[] {
    const logits = this.weights.map((w) => w[this.dims] + x.reduce((s, v, i) => s + v * w[i], 0));
    const max = Math.max(...logits);
    const exps = logits.map((l) => Math.exp(l - max));
    const total = exps.reduce((a, b) => a + b, 0);
    return exps.map((e) => e / total);
  }

  step(x: Float32Array, label: number, learningRate: number, l2: number): void {
    const p = this.probabilities(x);
    for (let c = 0; c < this.classes; c++) {
      const grad = p[c] - (c === label ? 1 : 0);
      const w = this.weights[c];
      for (let i = 0; i < this.dims; i++) w[i] -= learningRate * (grad * x[i] + l2 * w[i]);
      w[this.dims] -= learningRate * grad;
    }
  }
}

class ClaimRouter {
  private constructor(
    private readonly encoder: SentenceEncoder,
    private readonly head: SoftmaxHead,
  ) {}

  // Feature extraction: the encoder is frozen; only the head learns.
  static async train(encoder: SentenceEncoder, data: readonly LabeledClaim[], epochs = 30): Promise<ClaimRouter> {
    const embeddings = await encoder.encode(data.map((d) => d.text)); // computed once
    const labels = data.map((d) => ClaimTeams.indexOf(d.team));
    const head = new SoftmaxHead(encoder.dimensions, ClaimTeams.length);
    for (let epoch = 0; epoch < epochs; epoch++) {
      const lr = 0.5 / (1 + epoch * 0.1);
      embeddings.forEach((x, i) => head.step(x, labels[i], lr, 1e-4));
    }
    return new ClaimRouter(encoder, head);
  }

  async route(emailBody: string): Promise<{ team: ClaimTeam; confidence: number; encoder: string }> {
    const [x] = await this.encoder.encode([emailBody]);
    const p = this.head.probabilities(x);
    const best = p.indexOf(Math.max(...p));
    return { team: ClaimTeams[best], confidence: p[best], encoder: this.encoder.modelId };
  }
}

// Stand-in for a pretrained encoder: hashed, normalized bag of words.
const demoEncoder: SentenceEncoder = {
  modelId: 'demo-hash-encoder@1',
  dimensions: 256,
  async encode(texts) {
    return texts.map((text) => {
      const v = new Float32Array(256);
      for (const word of text.toLowerCase().match(/[a-z]+/g) ?? []) {
        let h = 0;
        for (const ch of word) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
        v[h % 256] += 1;
      }
      const norm = Math.hypot(...v) || 1;
      return v.map((x) => x / norm);
    });
  },
};

const labeled: LabeledClaim[] = [
  { text: 'Rear-ended at a stop light, bumper and trunk damaged', team: 'auto' },
  { text: 'Pipe burst in the basement and flooded the kitchen', team: 'home' },
  { text: 'Flight canceled and the hotel refused to refund my booking', team: 'travel' },
  { text: 'Emergency room visit after a fall, need reimbursement', team: 'health' },
  { text: 'Same receipt submitted under three different policy numbers', team: 'fraud-review' },
];

const router = await ClaimRouter.train(demoEncoder, labeled);
console.log(await router.route('The airline canceled my flight and I lost two hotel nights'));
```

The design choices carry the pattern. The encoder's identity travels with every prediction, so you can tell which base model produced it. Embeddings are computed once per training example, which makes training the head nearly free and lets you retrain it in seconds when labels change. And because the encoder is behind an interface, moving to fine-tuning later (where the encoder's weights change too) means producing a new encoder version, not rewriting the router.

## When to use

- You have a few hundred to a few tens of thousands of labeled examples, too few to train a deep model from scratch.
- A pretrained model exists for the same modality (images, text, audio, code) and a related domain.
- You need a strong baseline quickly; a frozen encoder plus a linear head is often a surprisingly hard benchmark to beat.
- Many related tasks share one input type: one encoder can feed several cheap heads.
- Training compute is limited, but inference on the pretrained model is affordable.

## When to not use

- You have abundant labeled data in a domain very different from any available pretrained model; training from scratch may be both feasible and better.
- Structured tabular data with meaningful columns, where gradient-boosted trees usually outperform transferred deep representations.
- The pretrained model's license, provenance, or known biases make it unacceptable for your use.
- Inference must run on tiny hardware and the smallest suitable pretrained model is still too large; consider distillation or a purpose-built small model.
- A large language model with [Few-Shot Prompting](../few-shot-prompting/) already meets your accuracy target; no training at all may be cheaper to build and maintain.
- The knowledge you need is factual and changes often (product catalogs, policies); [Retrieval-Augmented Generation](../retrieval-augmented-generation/) supplies facts at query time rather than baking them into weights.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Good accuracy from small labeled datasets | Inherits the source model's biases, blind spots, and license terms |
| Large savings in training compute and time | Serving cost and latency are set by the base model's size |
| Strong, quick baselines | Negative transfer when source and target domains differ too much |
| One encoder can serve many tasks | Fine-tuning small data can erase general knowledge (catastrophic forgetting) |
| Precomputed embeddings make head retraining cheap | Upgrading the base model invalidates every head built on it |

The central tension is between how much you keep and how much you adapt. Freezing everything is cheap, stable, and data-efficient, but caps accuracy at what the source representation can express about your problem. Fine-tuning everything adapts fully but needs more data, careful learning rates, and validation to avoid wrecking the representation. Most teams start frozen, measure, and unfreeze only as far as the data supports.

## Implementation notes

- **Match preprocessing exactly.** Use the base model's tokenizer, image size, and normalization. This is the [Transform](../transform-ml/) pattern applied to someone else's model.
- **Use a small learning rate for pretrained layers**, often 10 to 100 times smaller than for the new head, and warm up gradually.
- **Freeze batch normalization statistics** in vision models when fine-tuning with small batches, or they drift away from what the pretrained weights expect.
- **Version the base model and the head together.** A head trained on encoder v1 embeddings is meaningless with encoder v2. Record the pair in [Model Versioning](../model-versioning/).
- **Evaluate against a from-scratch baseline** and a frozen-encoder baseline before fine-tuning. If fine-tuning does not beat frozen features on held-out data, keep the simpler setup.
- **Watch for domain shift.** Inspect errors by subgroup; pretrained models often underperform on dialects, image conditions, or terminology underrepresented in the source data.
- **Parameter-efficient fine-tuning** (adapters, LoRA, prompt tuning) stores a small delta per task instead of a full copy of the model, which matters when you serve many tasks from one base.

## Known uses

- Image classification with ImageNet-pretrained backbones from torchvision or Keras Applications, a standard starting point in medical imaging, retail, and manufacturing inspection.
- BERT and its descendants, released explicitly to be fine-tuned for downstream language tasks (Devlin et al., 2018).
- ULMFiT introduced discriminative learning rates and gradual unfreezing for text classification (Howard and Ruder, 2018).
- Hugging Face Transformers and its model hub distribute pretrained checkpoints with APIs designed for fine-tuning.
- The Keras developer guide documents a freeze, train head, unfreeze, fine-tune workflow.

## Related patterns

- [Embeddings](../embeddings/): the representations a frozen pretrained model produces; transfer learning is often "train a head on embeddings".
- [Checkpoints](../checkpoints/): the saved states that make pretrained models portable.
- [Few-Shot Prompting](../few-shot-prompting/): adapts a large model through examples in the prompt, with no weight updates at all.
- [Retrieval-Augmented Generation](../retrieval-augmented-generation/): adds knowledge at query time instead of training it in.
- [Model Versioning](../model-versioning/): tracks base model and head versions as one unit.
- [Ensembles](../ensembles/): combining several fine-tuned models is a common way to squeeze out more accuracy.
- [Reframing](../reframing/): sometimes recasting the target task to resemble the source task makes transfer work better.

## References and further reading

- Valliappa Lakshmanan, Sara Robinson, and Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020. Describes Transfer Learning among the patterns that modify model training. <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Sinno Jialin Pan and Qiang Yang, "A Survey on Transfer Learning", *IEEE Transactions on Knowledge and Data Engineering*, 22(10), 2010. <https://doi.org/10.1109/TKDE.2009.191>
- Jason Yosinski, Jeff Clune, Yoshua Bengio, and Hod Lipson, "How transferable are features in deep neural networks?", Advances in Neural Information Processing Systems 27, 2014. <https://arxiv.org/abs/1411.1792>
- Jeremy Howard and Sebastian Ruder, "Universal Language Model Fine-tuning for Text Classification", ACL, 2018. <https://arxiv.org/abs/1801.06146>
- Jacob Devlin, Ming-Wei Chang, Kenton Lee, and Kristina Toutanova, "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding", 2018. <https://arxiv.org/abs/1810.04805>
- Edward J. Hu et al., "LoRA: Low-Rank Adaptation of Large Language Models", 2021. <https://arxiv.org/abs/2106.09685>
- Keras, "Transfer learning and fine-tuning", Keras developer guides. <https://keras.io/guides/transfer_learning/>
- Wikipedia, "Transfer learning". <https://en.wikipedia.org/wiki/Transfer_learning>
