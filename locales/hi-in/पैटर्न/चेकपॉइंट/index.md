---
title: चेकपॉइंट
slug: चेकपॉइंट
category: ai-and-ml
kind: pattern
summary: "एक model की पूर्ण training स्थिति को समय-समय पर सहेजें ताकि एक विफलता के बाद training फिर से शुरू हो सके, और ताकि मध्यवर्ती models का मूल्यांकन, तुलना, और पुन: उपयोग किया जा सके।"
aliases:
  - चेकपॉइंट
  - प्रशिक्षण चेकपॉइंट
  - मॉडल चेकपॉइंटिंग
  - Checkpoints
  - Training Checkpoints
  - Model Checkpointing
tags:
  - machine-learning
  - model-training
  - fault-tolerance
  - reproducibility
related:
  - मॉडल-वर्ज़निंग
  - ट्रांसफ़र-लर्निंग
  - ml-पाइपलाइन
  - स्नैपशॉट
  - मेमेंटो
  - निरंतर-मॉडल-मूल्यांकन
---
# चेकपॉइंट

## सारांश

एक checkpoint उस सब का snapshot है जो training को ठीक वहीं से जारी रखने के लिए आवश्यक है जहाँ यह रुकी: model weights, optimizer स्थिति, step और epoch गणक, learning-rate schedule, और random number generator स्थिति। नियमित अंतराल पर एक सहेजना 40 घंटे की training के बाद एक crash को मिनटों के नुकसान में बदल देता है, आपको केवल अंतिम के बजाय training में किसी भी बिंदु से सर्वश्रेष्ठ model चुनने देता है, और आपको fine-tuning और प्रयोग के लिए शुरुआती बिंदु देता है।

## अन्य नाम

प्रशिक्षण चेकपॉइंट (training checkpoints), मॉडल चेकपॉइंटिंग (model checkpointing)। machine learning के बाहर सामान्य तकनीक [application checkpointing](https://en.wikipedia.org/wiki/Application_checkpointing) है।

## उद्देश्य

लंबे training runs को व्यवधान के प्रति लचीला बनाएँ, और एक model की मध्यवर्ती स्थितियों को टिकाऊ और संबोधित करने योग्य बनाएँ ताकि आप उनसे फिर से शुरू, वापस, चयन, और शाखा कर सकें।

## समस्या

आपकी टीम छूट वाली, preemptible GPU machines के एक cluster पर 2,000 stores के लिए एक माँग-पूर्वानुमान model प्रशिक्षित करती है। एक पूर्ण run तीन दिन लेता है। दूसरी रात cloud प्रदाता दो machines वापस ले लेता है, job मर जाता है, और एकमात्र artifact वह है जो training script ने अंत में लिखा, जो कुछ भी नहीं है। run फिर से शुरू होता है। फिर से शुरू होने के दूसरे दिन यह फिर होता है।

इस बीच, पूरे होने वाले runs में एक दूसरी समस्या सामने आती है। validation loss epoch 14 के आसपास न्यूनतम पर पहुँचा, फिर धीरे-धीरे ऊपर गया जब model [overfit](https://en.wikipedia.org/wiki/Overfitting) करने लगा। script ने epoch 30 से weights सहेजे, देर के epochs में सबसे ख़राब। epoch-14 model पाने के लिए, आपको फिर से प्रशिक्षित करना और सही क्षण पर रुकना होगा, जो आप केवल पीछे देखकर जानते हैं।

एक तीसरी टीम एक नए क्षेत्र के लिए पूर्वानुमान model को fine-tune करना चाहती है। उन्हें एक अच्छी तरह प्रशिक्षित शुरुआती बिंदु चाहिए, कच्चा architecture नहीं। और जब कोई पूछता है “पिछले महीने के model और इसके बीच क्या बदला?”, तुलना करने के लिए केवल दो अंतिम weight files हैं जिनके बीच कोई इतिहास नहीं।

तीनों समस्याओं का एक मूल कारण है: training स्थिति केवल memory में रहती है, और memory जीवित नहीं रहती।

## संदर्भ और प्रभावी कारक

- **training लंबी और महँगी है।** घंटों से हफ़्तों तक की गणना; इसे खोना वास्तविक पैसा और कैलेंडर समय खर्च करता है।
- **पैमाने पर विफलताएँ नियमित हैं।** preemptible machines, hardware दोष, out-of-memory त्रुटियाँ, और nodes को फिर से शुरू करने वाले deployments सभी jobs को बाधित करते हैं।
- **सर्वश्रेष्ठ model शायद ही कभी अंतिम होता है।** overfitting, अस्थिर learning rates, और शोर वाले validation वक्रों का मतलब है कि इष्टतम अक्सर training के बीच में होता है।
- **केवल weights फिर से शुरू करने के लिए पर्याप्त नहीं।** Adam जैसे adaptive optimizers प्रति-parameter स्थिति रखते हैं; schedules step गिनती पर निर्भर हैं; shuffling random seed पर निर्भर है। केवल weights बहाल करना एक सूक्ष्म रूप से अलग run फिर से शुरू करता है।
- **checkpoints बड़े हैं।** एक बड़े model की पूर्ण स्थिति इसके weights के आकार से कई गुना हो सकती है, इसलिए भंडारण और लेखन समय वास्तविक लागतें हैं।
- **लेखन भी बाधित हो सकते हैं।** सहेजने के बीच में मारा गया एक job एक दूषित file छोड़ सकता है जो वैध दिखती है।

## समाधान

पूर्ण training स्थिति तय करें, इसे नियमित अंतराल पर टिकाऊ भंडारण में serialize करें, और training script को startup पर नवीनतम वैध checkpoint से बहाल कराएँ।

training स्थिति में शामिल है:

- model parameters (weights और biases)।
- optimizer स्थिति (momentum buffers, adaptive moment अनुमान)।
- गणक: global step, epoch, और epoch के भीतर स्थिति।
- learning-rate scheduler स्थिति।
- shuffling, dropout, और augmentation के लिए random number generator स्थिति।
- सहेजने के समय metrics, विशेष रूप से validation loss, ताकि आप बाद में checkpoints में से चुन सकें।

एक समय-सारणी पर (हर N steps या मिनट) और माँग पर भी सहेजें, उदाहरण के लिए जब platform एक preemption संकेत भेजता है। एक अस्थायी स्थान पर लिखें और परमाणु रूप से नाम बदलें, ताकि एक आंशिक लेखन कभी “नवीनतम” न बने। हाल के checkpoints की एक सीमित संख्या और validation metric द्वारा सर्वश्रेष्ठ रखें, और बाक़ी हटा दें।

प्रतिभागी:

- **Trainer**: loop जो model अपडेट करता है और तय करता है कि कब checkpoint करना है।
- **Training स्थिति**: ऊपर सूचीबद्ध मानों का पूर्ण, serializable समूह।
- **Checkpoint store**: परमाणु लेखन, सूचीकरण, और प्रतिधारण वाला टिकाऊ भंडारण।
- **Selector**: फिर से शुरू करने के लिए (नवीनतम) या निर्यात करने के लिए (सर्वश्रेष्ठ) checkpoint चुनता है।

## संरचना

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

हर start पर job store से नवीनतम checkpoint माँगता है और अगर एक मौजूद है तो उससे बहाल करता है। training के दौरान यह समय-समय पर सहेजता है; store प्रतिधारण लागू करता है। एक preemption के बाद, अधिकतम 500 steps का काम खोता है। अंत में, selector सर्वश्रेष्ठ checkpoint निर्यात करता है, ज़रूरी नहीं कि अंतिम।

## उदाहरण

नीचे का trainer momentum [stochastic gradient descent](https://en.wikipedia.org/wiki/Stochastic_gradient_descent) के साथ एक [logistic regression](https://en.wikipedia.org/wiki/Logistic_regression) churn model fit करता है। यह पूर्ण स्थिति checkpoint करता है, seeded random number generator सहित, इसलिए एक फिर से शुरू किया run एक अबाधित run के समान परिणाम उत्पन्न करता है। store एक interface है; in-memory संस्करण object storage का स्थान लेता है।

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

तीन विवरण इसे काम कराते हैं। checkpoint optimizer का `velocity`, learning rate, और RNG स्थिति रखता है, इसलिए एक फिर से शुरू किया run एक समान के बजाय वही पथ जारी रखता है। store सर्वश्रेष्ठ checkpoint को “अंतिम तीन” window से बाहर गिरने के बाद भी रखता है, जो आपको समस्या खंड से epoch-14 model निर्यात करने देता है। और resume तर्क startup पर बिना शर्त चलता है, इसलिए वही command job को शुरू और फिर से शुरू दोनों करता है, जो orchestrators अपेक्षा करते हैं।

## कब उपयोग करें

- प्रशिक्षण रन उतने से लंबे चलते हैं जितना आप खोने को तैयार हैं, जिसका व्यवहार में मतलब है साझा या प्रीएम्प्टिबल इन्फ़्रास्ट्रक्चर पर कुछ मिनटों से अधिक कुछ भी।
- आप पहले से अनुमान लगाए बिना कि कब रुकना है [early stopping](https://en.wikipedia.org/wiki/Early_stopping) चाहते हैं: इष्टतम से आगे प्रशिक्षित करें, फिर सर्वश्रेष्ठ चेकपॉइंट चुनें।
- आप पैसे बचाने के लिए स्पॉट या प्रीएम्प्टिबल इंस्टेंस पर चलाते हैं।
- अन्य काम इस मॉडल से शुरू होगा: फ़ाइन-ट्यूनिंग, [ट्रांसफ़र लर्निंग](../ट्रांसफ़र-लर्निंग/), डिस्टिलेशन, या नए डेटा के साथ एक पुनः प्रशिक्षण को गर्म-शुरू करना।
- आपको प्रशिक्षण गतिशीलता डीबग करनी है, जैसे स्टेप 80,000 पर एक लॉस उछाल, उससे ठीक पहले की स्थिति फिर से लोड करके।

## कब उपयोग न करें

- training एक laptop पर सेकंड या मिनट लेती है और इसे फिर से चलाना save और resume तर्क लिखने से सस्ता है।
- आपको serving के लिए केवल अंतिम model चाहिए; उसे प्रकाशित करना [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/) है, checkpointing नहीं, और इसे optimizer स्थिति की ज़रूरत नहीं।
- checkpoints सुरक्षित रूप से संग्रहीत नहीं किए जा सकते, उदाहरण के लिए जब model weights संवेदनशील training data याद कर लेते हैं और भंडारण data-handling नियमों का उल्लंघन करेगा।
- checkpoint लेखन run समय पर हावी होंगे (बहुत बड़े models के बहुत बार saves) और विफलता दर कम है; इसके बजाय कम बार सहेजें या asynchronously सहेजें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विफलताएँ मिनट खर्च करती हैं, दिन नहीं | भंडारण लागत model आकार और प्रतिधारण के साथ बढ़ती है |
| सस्ती preemptible गणना सक्षम करता है | सहेजने का समय training रोकता है जब तक asynchronously न हो |
| बाद में सर्वश्रेष्ठ model चुनें | resume तर्क सूक्ष्म रूप से ग़लत करना आसान है (लापता RNG या optimizer स्थिति) |
| fine-tuning और प्रयोगों के लिए शुरुआती बिंदु | पुराने checkpoints कोड या library बदलावों के बाद load नहीं हो सकते |
| training गतिशीलता debug करने के लिए इतिहास | checkpoints में model द्वारा याद किया संवेदनशील data हो सकता है |

केंद्रीय तनाव checkpoint आवृत्ति और overhead के बीच है। अधिक बार सहेजना खोया काम घटाता है और सर्वश्रेष्ठ model का बारीक चयन देता है, लेकिन भंडारण, I/O bandwidth, और training throughput खर्च करता है। एक उपयोगी अनुमान: अंतराल ऐसा चुनें कि प्रति विफलता अपेक्षित खोया काम (अंतराल का लगभग आधा) विफलताओं के बीच सहेजने में बिताए संचयी समय के तुलनीय हो। asynchronous checkpointing, जहाँ training जारी रहने के दौरान स्थिति की एक प्रति पृष्ठभूमि में लिखी जाती है, बड़े models के लिए इस संतुलन को काफ़ी बदल देती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पूरी स्थिति सहेजें।** केवल weights inference के लिए और [ट्रांसफ़र लर्निंग](../ट्रांसफ़र-लर्निंग/) के लिए पर्याप्त हैं; training फिर से शुरू करने के लिए optimizer, scheduler, गणक, और RNG भी चाहिए।
- **परमाणु रूप से लिखें।** एक अस्थायी पथ पर लिखें, सत्यापित करें, फिर नाम बदलें या एक “नवीनतम” pointer अपडेट करें। एकमात्र अच्छे checkpoint को कभी उसी जगह overwrite न करें।
- **preemption संकेत संभालें।** कई platforms एक machine वापस लेने से पहले एक समाप्ति सूचना भेजते हैं। इसे पकड़ें और तुरंत सहेजें।
- **जानबूझकर प्रतिधारण करें।** अंतिम कुछ, validation metric द्वारा सर्वश्रेष्ठ कुछ, और शायद विश्लेषण के लिए प्रति epoch एक रखें। बाक़ी स्वचालित रूप से हटाएँ।
- **context दर्ज करें।** हर checkpoint के बगल में कोड version, data snapshot ID, और hyperparameters संग्रहीत करें, ताकि आप इसे बाद में पुनरुत्पादित या समझा सकें।
- **resume समतुल्यता का परीक्षण करें।** एक मूल्यवान परीक्षण: N steps के लिए अबाधित प्रशिक्षित करें; N/2 के लिए प्रशिक्षित करें, बहाल करें, N/2 और प्रशिक्षित करें; assert करें कि अंतिम weights मेल खाते हैं (या अनियतात्मक hardware पर सहनशीलता के भीतर मेल खाते हैं)।
- **वितरित training।** हर worker स्थिति का एक shard रख सकता है। saves का समन्वय करें ताकि सभी shards एक ही step से आएँ, और एक custom के बजाय framework के sharded checkpoint समर्थन को प्राथमिकता दें।
- **event-sourcing snapshots के समान नहीं।** event sourcing में एक [स्नैपशॉट](../स्नैपशॉट/) एक event log से व्युत्पन्न स्थिति को cache करता है। एक training checkpoint उस स्थिति का एकमात्र रिकॉर्ड है जिसे training फिर से चलाए बिना फिर से गणना नहीं किया जा सकता। [मेमेंटो](../मेमेंटो/) पैटर्न उसी विचार का object-स्तरीय संस्करण है।

## ज्ञात उपयोग

- पायटॉर्च प्रशिक्षण फिर से शुरू करने के लिए `model.state_dict()`, `optimizer.state_dict()`, एपॉक, और लॉस की एक डिक्शनरी सहेजने का दस्तावेज़ीकरण करता है।
- टेंसरफ़्लो के `tf.train.Checkpoint` और `tf.train.CheckpointManager` ऑब्जेक्ट ग्राफ़ सहेजते हैं और प्रतिधारण प्रबंधित करते हैं।
- केरस `ModelCheckpoint` कॉलबैक प्रदान करता है, एक निगरानी मीट्रिक द्वारा केवल सर्वश्रेष्ठ मॉडल सहेजने के विकल्प के साथ।
- हगिंग फ़ेस ट्रांसफ़ॉर्मर्स का `Trainer` कॉन्फ़िगर करने योग्य स्टेप अंतरालों पर चेकपॉइंट सहेजता है और `resume_from_checkpoint` स्वीकार करता है।
- अमेज़न सेजमेकर जैसी क्लाउड प्रशिक्षण सेवाएँ प्रबंधित स्पॉट प्रशिक्षण के लिए चेकपॉइंटिंग को एक आवश्यकता के रूप में प्रलेखित करती हैं।

## संबंधित पैटर्न

- [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/): चुने checkpoints को नामित, deploy करने योग्य model versions के रूप में प्रकाशित करता है।
- [ट्रांसफ़र लर्निंग](../ट्रांसफ़र-लर्निंग/): एक संबंधित पर प्रशिक्षित model के checkpoint से एक नया कार्य शुरू करता है।
- [ML पाइपलाइन](../ml-पाइपलाइन/): training चरणों का संचालन करती है और दर्ज करती है कि हर बाद के चरण ने कौन सा checkpoint उपभोग किया।
- [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/): समय के साथ deployed models का मूल्यांकन करता है; checkpoints आपको पहले की स्थितियों से तुलना करने देते हैं।
- [स्नैपशॉट](../स्नैपशॉट/): event-sourced aggregates के लिए एक समान save-और-restore विचार, जहाँ स्थिति अद्वितीय के बजाय व्युत्पन्न योग्य है।
- [मेमेंटो](../मेमेंटो/): एक object की आंतरिक स्थिति को पकड़ता है ताकि इसे बाद में बहाल किया जा सके, in-process समकक्ष।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020। model training को संशोधित करने वाले patterns में Checkpoints का वर्णन करता है। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- PyTorch, “Saving and Loading Models”, PyTorch Tutorials। <https://pytorch.org/tutorials/beginner/saving_loading_models.html>
- TensorFlow, “Training checkpoints”, TensorFlow Core guide। <https://www.tensorflow.org/guide/checkpoint>
- Lutz Prechelt, “Early Stopping - But When?”, *Neural Networks: Tricks of the Trade* में, Springer, 1998।
- Ian Goodfellow, Yoshua Bengio, और Aaron Courville, *Deep Learning*, MIT Press, 2016, early stopping पर खंड 7.8। <https://www.deeplearningbook.org/>
- Wikipedia, “Application checkpointing”। <https://en.wikipedia.org/wiki/Application_checkpointing>
- Wikipedia, “Early stopping”। <https://en.wikipedia.org/wiki/Early_stopping>
