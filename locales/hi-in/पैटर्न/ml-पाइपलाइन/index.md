---
title: ML पाइपलाइन
slug: ml-पाइपलाइन
category: ai-and-ml
kind: pattern
summary: data तैयारी, training, मूल्यांकन, और पंजीकरण को containerized, स्वतंत्र रूप से फिर से चलाने योग्य चरणों के एक versioned graph के रूप में व्यक्त करें, ताकि एक model को स्वचालित और पुनरुत्पादन योग्य रूप से फिर से बनाया जा सके।
aliases:
  - एमएल पाइपलाइन
  - मशीन लर्निंग पाइपलाइन
  - वर्कफ़्लो पाइपलाइन
  - प्रशिक्षण पाइपलाइन
  - एमएलऑप्स पाइपलाइन
  - ML Pipeline
  - Workflow Pipeline
  - Training Pipeline
  - MLOps Pipeline
tags:
  - mlops
  - orchestration
  - reproducibility
  - automation
related:
  - मॉडल-वर्ज़निंग
  - फ़ीचर-स्टोर
  - ट्रांसफ़ॉर्म-ml
  - निरंतर-मॉडल-मूल्यांकन
  - डिप्लॉयमेंट-पाइपलाइन
  - पाइप-और-फ़िल्टर
  - ऑर्केस्ट्रेशन
  - चेकपॉइंट
---
# ML पाइपलाइन

## सारांश

एक ML pipeline उन चरणों को जो एक model उत्पन्न करते हैं (ingest, validate, transform, train, evaluate, register) अलग चरणों के एक घोषित graph में बदलती है, हर एक typed inputs और outputs के साथ, एक orchestrator द्वारा चलाया गया। क्योंकि हर चरण अलग, versioned है, और अपने artifacts दर्ज करता है, आप एक चरण फिर से चला सकते हैं, बाक़ी को cache कर सकते हैं, एक समय-सारणी या एक trigger पर फिर से प्रशिक्षित कर सकते हैं, और ठीक-ठीक जान सकते हैं कि कोई भी model कैसे बना। pipeline, model नहीं, वह चीज़ बन जाती है जिसे आप विकसित और ship करते हैं।

## अन्य नाम

वर्कफ़्लो पाइपलाइन (Workflow Pipeline, Lakshmanan, Robinson, और Munn द्वारा उपयोग किया नाम), प्रशिक्षण पाइपलाइन (Training Pipeline), एमएलऑप्स पाइपलाइन (MLOps Pipeline)।

## उद्देश्य

model उत्पादन को दोहराने योग्य, स्वचालित करने योग्य, और निरीक्षण योग्य बनाएँ, इसे अच्छी तरह परिभाषित चरणों में बाँटकर जिन्हें स्वतंत्र रूप से विकसित, परीक्षित, scaled, और फिर से चलाया जा सके, और उन चरणों को साझा notebook स्थिति के बजाय दर्ज artifacts के ज़रिए जोड़कर।

## समस्या

एक retail कंपनी 40,000 products के लिए साप्ताहिक माँग का पूर्वानुमान लगाती है ताकि warehouses स्टॉक ऑर्डर कर सकें। पहला model एक data scientist की notebook से आया: एक cell जो बिक्री query करता था, [feature engineering](https://en.wikipedia.org/wiki/Feature_engineering) के कुछ cells, एक training cell, त्रुटियों का एक chart, और एक अंतिम cell जो model file को एक साझा drive पर कॉपी करता था। हर सोमवार कोई notebook खोलता, cells को ऊपर से नीचे चलाता, chart पर नज़र डालता, और deploy करने के लिए platform टीम को ping करता।

यह तब तक काम करता रहा जब तक नहीं किया। data scientist छुट्टी पर गया और विकल्प ने cells को एक अलग क्रम में चलाया, पिछले सप्ताह के data से गणना किए features पर training करते हुए। upstream एक schema बदलाव ने एक promotion flag को एक boolean से एक string में बदल दिया, notebook ने चुपचाप हर product को “promotion पर” माना, और पूर्वानुमान दोगुने हो गए। किसी ने ध्यान नहीं दिया जब तक warehouses patio furniture से भरे नहीं थे। जब टीम ने मौसमी बदलावों को पकड़ने के लिए अधिक बार फिर से प्रशिक्षित करने की कोशिश की, उन्होंने पाया कि पूरी notebook एक machine पर नौ घंटे लेती थी, अधिकतर एक feature चरण में जिसे केवल तब चलना था जब कच्चा data बदले।

Sculley और सहयोगी इस आकार को “pipeline jungles” और “glue code” के रूप में वर्णित करते हैं: एक production ML सिस्टम जहाँ model data संग्रह, निष्कर्षण, और सत्यापन के लिए तदर्थ scripts से घिरा एक छोटा box है जिसके बारे में कोई तर्क नहीं कर सकता। समस्या model नहीं है। यह है कि model बनाने वाली प्रक्रिया केवल मैन्युअल क्रियाओं के एक क्रम के रूप में मौजूद है।

## संदर्भ और प्रभावी कारक

- **models क्षय होते हैं।** [Concept drift](https://en.wikipedia.org/wiki/Concept_drift) का मतलब है कि एक model को नियमित रूप से फिर से प्रशिक्षित करना होगा, इसलिए build प्रक्रिया कई बार चलती है, एक बार नहीं।
- **चरणों के बहुत अलग आकार हैं।** data सत्यापन सस्ता है, feature गणना data-समानांतर और भारी है, training को GPUs चाहिए हो सकते हैं, मूल्यांकन को production आधार रेखा चाहिए। एक machine पर एक script उनमें से किसी को अच्छी तरह फ़िट नहीं करती।
- **data एक input है, कोड जितना ही।** उसी कोड और अलग data के साथ एक फिर से build एक अलग model देता है, इसलिए पुनरुत्पादन योग्यता को दोनों pin करने की ज़रूरत है।
- **मौन विफलताएँ ख़तरनाक हैं।** बुरा data शायद ही कभी training को crash करता है; यह एक विश्वसनीय लेकिन ग़लत model उत्पन्न करता है।
- **प्रयोग गति मायने रखती है।** data scientists को जल्दी iterate करना है, और एक भारी प्रक्रिया जो प्रयोगों को धीमा करती है उसे दरकिनार किया जाएगा।
- **स्वामित्व विभाजित है।** data engineers, data scientists, और platform engineers हर एक प्रवाह के हिस्सों के स्वामी हैं और उनके बीच स्पष्ट interfaces चाहिए।

## समाधान

model उत्पादन को एक [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph) (DAG) के रूप में जुड़े चरणों में विघटित करें। हर चरण घोषित, typed inputs और outputs वाली एक containerized इकाई है। चरण कभी memory या स्थानीय files साझा नहीं करते; वे केवल टिकाऊ भंडारण में लिखे और एक metadata store में दर्ज artifacts के ज़रिए संवाद करते हैं। एक orchestrator graph को, [topological order](https://en.wikipedia.org/wiki/Topological_sorting) में, उस गणना पर चलाता है जिसकी हर चरण को ज़रूरत है।

प्रतिभागी हैं:

- **Pipeline परिभाषा**: कोड जो चरणों, उनकी निर्भरताओं, और उनके parameters को घोषित करता है। यह किसी भी अन्य कोड की तरह source control में versioned है।
- **चरण (घटक)**: आत्मनिर्भर programs, जैसे data ingestion, data सत्यापन, रूपांतरण, training, मूल्यांकन, और पंजीकरण। हर एक [idempotent](https://en.wikipedia.org/wiki/Idempotence) है: वही inputs समतुल्य outputs उत्पन्न करते हैं।
- **Artifacts**: datasets, आँकड़े, schemas, रूपांतरित features, प्रशिक्षित models, और मूल्यांकन रिपोर्टें, हर एक अपरिवर्तनीय रूप से संग्रहीत और URI और content hash द्वारा पहचानी गई।
- **Metadata store**: हर run, हर चरण निष्पादन, और हर एक ने कौन से artifacts उपभोग और उत्पन्न किए दर्ज करता है। वंशावली और caching यहीं से आते हैं।
- **Orchestrator**: चरणों को निर्धारित करता है, विफलताओं को फिर से आज़माता है, उन परिणामों को cache करता है जिनके inputs नहीं बदले, और run इतिहास उजागर करता है।
- **Gates**: वे चरण जिनका काम pipeline को रोकना है, जैसे एक schema जाँच जो अप्रत्याशित data पर विफल होती है या एक मूल्यांकन चरण जो वर्तमान से बदतर model पंजीकृत करने से मना करता है।
- **Triggers**: जो एक run शुरू करता है: एक समय-सारणी, नए data का आगमन, एक कोड बदलाव, या [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/) से एक alert।

एक सफल run का output पूर्ण वंशावली वाला एक पंजीकृत model version है, बढ़ावे के लिए [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/) को सौंपा गया। pipeline सीधे users तक deploy नहीं करती; यह एक उम्मीदवार उत्पन्न करती है।

## संरचना

```mermaid
flowchart LR
    T((Trigger)) --> I[Ingest]
    I --> V{Validate data}
    V -->|schema or stats violation| X[Stop and alert]
    V --> F[Transform features]
    F --> TR[Train]
    TR --> E{Evaluate vs production}
    E -->|worse| X
    E -->|better| RG[Register model version]
    I -. artifacts and lineage .-> M[(Metadata store)]
    F -. artifacts and lineage .-> M
    TR -. artifacts and lineage .-> M
    E -. artifacts and lineage .-> M
```

एक trigger एक run शुरू करता है। ingest कच्चे data का snapshot लेता है ताकि run इससे pinned हो। सत्यापन snapshot के schema और आँकड़ों की अपेक्षाओं से तुलना करता है और अगर वे भिन्न हों तो run रोक देता है। रूपांतरण features गणना करता है, आदर्श रूप से उसी कोड के साथ जो serving उपयोग करती है ([ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/) देखें)। training एक model artifact उत्पन्न करती है, और मूल्यांकन इसकी तुलना उसी holdout data पर वर्तमान में production में model से करता है। केवल gate पास करने वाला model पंजीकृत होता है। हर चरण दर्ज करता है कि इसने क्या पढ़ा और लिखा, इसलिए एक बाद का run किसी भी चरण को छोड़ सकता है जिसके inputs अपरिवर्तित हैं।

## उदाहरण

वास्तविक pipelines Kubeflow Pipelines, Apache Airflow, या एक cloud सर्विस जैसे एक orchestrator पर चलती हैं, हर चरण अपने container में। नीचे का TypeScript आवश्यक तंत्र को लघु रूप में दिखाता है: typed चरण, content-hash caching वाला एक DAG runner, वंशावली रिकॉर्डिंग, और gates। चरण bodies उन सर्विसों को call करती हैं जो भारी काम करती हैं।

```typescript
import { createHash } from "node:crypto";

export interface Artifact {
  readonly uri: string;
  readonly sha256: string;
}

export interface StepContext {
  readonly runId: string;
  readonly params: Readonly<Record<string, string | number>>;
}

export interface Step<I extends Record<string, Artifact>, O extends Record<string, Artifact>> {
  readonly name: string;
  readonly version: string; // bump when the step's code changes behavior
  readonly dependsOn: readonly string[];
  run(inputs: I, ctx: StepContext): Promise<O>;
}

export class GateFailure extends Error {
  constructor(public readonly step: string, reason: string) {
    super(`${step} gate failed: ${reason}`);
    this.name = "GateFailure";
  }
}

export interface MetadataStore {
  findCached(cacheKey: string): Promise<Record<string, Artifact> | undefined>;
  record(entry: {
    runId: string; step: string; cacheKey: string;
    inputs: Record<string, Artifact>; outputs: Record<string, Artifact>; cached: boolean;
  }): Promise<void>;
}

type AnyStep = Step<Record<string, Artifact>, Record<string, Artifact>>;

export class PipelineRunner {
  constructor(private readonly steps: readonly AnyStep[], private readonly metadata: MetadataStore) {}

  async run(ctx: StepContext): Promise<Map<string, Record<string, Artifact>>> {
    const outputs = new Map<string, Record<string, Artifact>>();
    for (const step of this.topologicalOrder()) {
      const inputs = Object.assign({}, ...step.dependsOn.map((d) => outputs.get(d)!)) as Record<string, Artifact>;
      const cacheKey = this.cacheKey(step, inputs, ctx);

      const cached = await this.metadata.findCached(cacheKey);
      const produced = cached ?? (await step.run(inputs, ctx));
      await this.metadata.record({ runId: ctx.runId, step: step.name, cacheKey, inputs, outputs: produced, cached: !!cached });
      outputs.set(step.name, produced);
    }
    return outputs;
  }

  // Same step code, same parameters, same input content: reuse the earlier result.
  private cacheKey(step: AnyStep, inputs: Record<string, Artifact>, ctx: StepContext): string {
    const inputHashes = Object.entries(inputs).sort().map(([k, a]) => `${k}=${a.sha256}`);
    return createHash("sha256")
      .update(JSON.stringify([step.name, step.version, inputHashes, ctx.params]))
      .digest("hex");
  }

  private topologicalOrder(): AnyStep[] {
    const byName = new Map(this.steps.map((s) => [s.name, s]));
    const visited = new Set<string>();
    const visiting = new Set<string>();
    const order: AnyStep[] = [];
    const visit = (name: string): void => {
      if (visited.has(name)) return;
      if (visiting.has(name)) throw new Error(`cycle at ${name}`);
      const step = byName.get(name);
      if (!step) throw new Error(`unknown step ${name}`);
      visiting.add(name);
      step.dependsOn.forEach(visit);
      visiting.delete(name);
      visited.add(name);
      order.push(step);
    };
    this.steps.forEach((s) => visit(s.name));
    return order;
  }
}
```

यहाँ उन हिस्सों से बनी माँग पूर्वानुमान pipeline है। सत्यापन और मूल्यांकन चरण gates हैं; पंजीकरण चरण परिणाम को model registry को सौंपता है।

```typescript
declare const warehouse: { snapshotSales(weeks: number): Promise<Artifact> };
declare const dataChecks: { profile(a: Artifact): Promise<{ nullRate: Record<string, number>; schemaMatches: boolean }> };
declare const featureJob: { compute(sales: Artifact, transformVersion: string): Promise<Artifact> };
declare const trainingJob: { fit(features: Artifact, params: Record<string, string | number>): Promise<Artifact> };
declare const evaluator: { mape(model: Artifact | "production", holdout: Artifact): Promise<number> };
declare const modelRegistry: { register(model: Artifact, lineageRunId: string): Promise<string> };
declare const metadataStore: MetadataStore;

const none = {} as Record<string, Artifact>;

const ingest: AnyStep = {
  name: "ingest", version: "1", dependsOn: [],
  run: async (_in, ctx) => ({ sales: await warehouse.snapshotSales(Number(ctx.params.weeks)) }),
};

const validate: AnyStep = {
  name: "validate", version: "3", dependsOn: ["ingest"],
  run: async ({ sales }) => {
    const profile = await dataChecks.profile(sales);
    if (!profile.schemaMatches) throw new GateFailure("validate", "sales schema changed");
    const worst = Object.entries(profile.nullRate).find(([, rate]) => rate > 0.02);
    if (worst) throw new GateFailure("validate", `${worst[0]} is ${(worst[1] * 100).toFixed(1)}% null`);
    return none;
  },
};

const transform: AnyStep = {
  name: "transform", version: "7", dependsOn: ["ingest", "validate"],
  run: async ({ sales }) => ({ features: await featureJob.compute(sales, "demand-features@7") }),
};

const train: AnyStep = {
  name: "train", version: "4", dependsOn: ["transform"],
  run: async ({ features }, ctx) => ({ model: await trainingJob.fit(features, ctx.params) }),
};

const evaluate: AnyStep = {
  name: "evaluate", version: "2", dependsOn: ["train", "transform"],
  run: async ({ model, features }) => {
    const [candidate, production] = await Promise.all([
      evaluator.mape(model, features), evaluator.mape("production", features),
    ]);
    // Require a real improvement, not noise.
    if (candidate > production * 0.98) {
      throw new GateFailure("evaluate", `MAPE ${candidate.toFixed(3)} vs production ${production.toFixed(3)}`);
    }
    return none;
  },
};

const register: AnyStep = {
  name: "register", version: "1", dependsOn: ["train", "evaluate"],
  run: async ({ model }, ctx) => {
    await modelRegistry.register(model, ctx.runId);
    return none;
  },
};

const pipeline = new PipelineRunner([ingest, validate, transform, train, evaluate, register], metadataStore);

try {
  await pipeline.run({ runId: crypto.randomUUID(), params: { weeks: 104, learningRate: 0.05, maxDepth: 8 } });
} catch (error) {
  if (error instanceof GateFailure) console.warn(`pipeline stopped safely: ${error.message}`);
  else throw error;
}
```

केवल `learningRate` बदलना training, मूल्यांकन, और पंजीकरण को फिर से चलाता है, जबकि ingest, सत्यापन, और transform परिणाम cache से आते हैं। एक promotion-flag schema बदलाव अब दोगुने पूर्वानुमान उत्पन्न करने के बजाय validate gate पर run रोकता है, और हर पंजीकृत model एक run ID की ओर इंगित करता है जिसकी वंशावली सटीक बिक्री snapshot और feature कोड का नाम देती है। (मूल्यांकन चरण में, एक वास्तविक pipeline training features के बजाय एक समर्पित holdout विभाजन के विरुद्ध अंक देगी; shortcut उदाहरण को छोटा रखता है।)

## कब उपयोग करें

- एक मॉडल कभी-कभार से अधिक फिर से प्रशिक्षित होता है, एक समय-सारणी पर या ड्रिफ़्ट के जवाब में।
- एक से अधिक व्यक्ति या टीम उन चरणों में योगदान देते हैं जो एक मॉडल बनाते हैं।
- चरणों की बहुत अलग गणना ज़रूरतें हैं, जैसे वितरित फ़ीचर गणना और जीपीयू प्रशिक्षण।
- आपको ऑडिट, डीबगिंग, या विनियमित निर्णयों के लिए पुनरुत्पादन योग्यता और वंशावली चाहिए।
- आप एक नोटबुक से निरंतर प्रशिक्षण की ओर जाना चाहते हैं, गूगल के एमएलऑप्स मार्गदर्शन में वर्णित “स्तर 1” स्वचालन।
- महँगे चरणों को कैश किया जाना चाहिए ताकि प्रयोग जल्दी आगे बढ़ें।

## कब उपयोग न करें

- खोजपूर्ण शोध जहाँ चरण स्वयं हर घंटे बदलते हैं; बहुत जल्दी औपचारिक बनाना ग़लत आकार को जमा देता है। काम के स्थिर होने पर इसे एक pipeline में बढ़ावा दें।
- एक बार प्रशिक्षित और शायद ही कभी, अगर कभी, फिर से प्रशिक्षित एक model, जैसे एक device firmware release में embedded एक जमा classifier।
- बिना training या fine-tuning के एक API के ज़रिए एक hosted foundation model को call करना; बनाने के लिए कुछ नहीं है, हालाँकि मूल्यांकन अभी भी स्वचालित हो सकता है।
- जब एक पूरा run एक machine पर मिनट लेता है और एक व्यक्ति इसका स्वामी है। version control के तहत एक अकेली अच्छी तरह परीक्षित script, शीर्ष पर एक data जाँच के साथ, ऊपर के बल प्रकट होने तक पर्याप्त हो सकती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| data से पूर्वानुमान तक वंशावली वाले पुनरुत्पादन योग्य models | orchestrator, metadata store, और containers चलाने के लिए वास्तविक infrastructure हैं |
| gates release से पहले बुरे data और कमज़ोर models पकड़ते हैं | containers में debugging एक notebook में step करने से कठिन है |
| caching और प्रति-चरण गणना फिर से training को तेज़ और सस्ता बनाते हैं | चरण सीमाएँ serialization overhead और artifact भंडारण लागत जोड़ती हैं |
| स्पष्ट interfaces टीमों को स्वतंत्र रूप से चरणों के स्वामी होने देते हैं | ख़राब चुनी चरण बारीकी या तो monoliths या छोटे चरणों का झुंड बनाती है |
| निरंतर training और स्वचालित फिर से training triggers सक्षम करता है | gate thresholds को tuning चाहिए; बहुत सख़्त अच्छे models रोकते हैं, बहुत ढीले बुरे वालों को आने देते हैं |

केंद्रीय तनाव कठोरता और iteration गति के बीच है। हर सीमा, schema, और gate सुरक्षा जोड़ता है और लचीलापन खर्च करता है, और data scientists एक pipeline को दरकिनार करेंगे जो एक-पंक्ति प्रयोग को एक घंटा लेने देती है। इसे हल करें उसी चरण कोड को स्थानीय रूप से छोटे नमूनों के विरुद्ध और orchestrator में पूर्ण पैमाने पर चलने देकर, आक्रामक रूप से caching करके ताकि केवल बदले चरण फिर से चलें, और कुछ, मोटे चरणों (ingest, validate, train, evaluate) से शुरू करके और उन्हें केवल तब विभाजित करके जब एक चरण की गणना ज़रूरतें या स्वामित्व भिन्न हों।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे एक Deployment Pipeline से अलग करें।** एक [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) कोड build और release करती है। एक ML pipeline स्वयं कोड है जिसे एक deployment pipeline को परीक्षित और release करना चाहिए; इसके runs models उत्पन्न करते हैं। परिपक्व सेटअप में दोनों हैं, साथ ही [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/) के ज़रिए models के लिए एक release पथ।
- **इसे Pipes and Filters से अलग करें।** [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) records को in-process या messaging चरणों से stream करता है। एक ML pipeline के चरण batches में पूरे artifacts का आदान-प्रदान करते हैं, और इसका मूल्य caching, वंशावली, और gates से आता है।
- **रूपांतरण कोड को serving के साथ साझा करें।** training-serving skew क्लासिक विफलता है। [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/) या एक [फ़ीचर स्टोर](../फ़ीचर-स्टोर/) उपयोग करें ताकि रूपांतरण चरण और serving पथ समान तर्क चलाएँ।
- **data pin करें, केवल कोड नहीं।** ingest को स्रोत data के एक अपरिवर्तनीय version का snapshot लेना या संदर्भ देना चाहिए; एक live table के विरुद्ध एक query पुनरुत्पादन योग्य नहीं है।
- **वितरणों को सत्यापित करें, केवल schemas नहीं।** सही प्रकार और सामान्य से दोगुने औसत वाला एक column अधिक सामान्य विफलता है। आँकड़ों की एक आधार रेखा से तुलना करें।
- **चरणों को idempotent और फिर से आज़माने योग्य बनाएँ।** orchestrator उन्हें फिर से आज़माएगा और फिर से चलाएगा। लंबे training चरणों के लिए, [चेकपॉइंट](../चेकपॉइंट/) लिखें ताकि एक retry फिर से शुरू करने के बजाय जारी रहे।
- **चरण कोड को स्पष्ट रूप से version करें।** cache keys में चरण का कोड version शामिल होना चाहिए, वरना एक bug सुधार छोड़ दिया जाएगा क्योंकि inputs अपरिवर्तित दिखते हैं।
- **pipeline का स्वयं परीक्षण करें।** इसे एक छोटे fixture dataset पर निरंतर एकीकरण में शुरू से अंत तक चलाएँ, और हर चरण के तर्क का unit परीक्षण करें। Breck और सहयोगियों का ML Test Score एक उपयोगी जाँच-सूची है।
- **यहाँ choreography पर orchestration को प्राथमिकता दें।** दृश्य run इतिहास वाला एक केंद्रीय [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/) engine ML काम के लिए एक-दूसरे की घटनाओं पर प्रतिक्रिया करने वाले चरणों से कहीं बेहतर है।

## ज्ञात उपयोग

- टेंसरफ़्लो एक्सटेंडेड (टीएफ़एक्स) मानक घटक परिभाषित करता है (ExampleGen, StatisticsGen, SchemaGen, ExampleValidator, Transform, Trainer, Evaluator, Pusher) और उन्हें क्यूबफ़्लो पाइपलाइंस या अपाचे एयरफ़्लो जैसे ऑर्केस्ट्रेटरों पर चलाता है।
- क्यूबफ़्लो पाइपलाइंस आर्टिफ़ैक्ट ट्रैकिंग और कैशिंग के साथ कुबेरनेटीज़ पर एक डीएजी के रूप में कंटेनरीकृत चरण चलाती है।
- वर्टेक्स एआई पाइपलाइंस और एज़्योर मशीन लर्निंग पाइपलाइनें वंशावली और चरण पुन: उपयोग के साथ प्रबंधित पाइपलाइन निष्पादन प्रदान करती हैं।
- अपाचे एयरफ़्लो प्रशिक्षण और बैच स्कोरिंग डीएजी निर्धारित करने के लिए व्यापक रूप से उपयोग किया जाता है।
- ऊबर के मिकेलएंजेलो प्लेटफ़ॉर्म ने ऊबर की टीमों में डेटा प्रबंधन, प्रशिक्षण, मूल्यांकन, और मॉडल डिप्लॉय करने के कार्यप्रवाह को मानकीकृत किया।

## संबंधित पैटर्न

- [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/): हर पंजीकृत model प्राप्त करता है और उपभोक्ताओं को इसकी release नियंत्रित करता है।
- [फ़ीचर स्टोर](../फ़ीचर-स्टोर/): transform और training चरणों को सुसंगत, versioned features प्रदान करता है।
- [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/): preprocessing को pipeline और serving के बीच समान रखता है।
- [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/): production पर नज़र रखता है और गुणवत्ता गिरने पर pipeline शुरू करता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): कोड-release समकक्ष जिसे pipeline परिभाषा को स्वयं परीक्षित और ship करना चाहिए।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): streaming records के लिए एक संबंधित विघटन, artifact caching या gates के बिना।
- [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/): समन्वय शैली जो एक ML pipeline का runner उपयोग करता है।
- [चेकपॉइंट](../चेकपॉइंट/): लंबे training चरणों को विफलता के बाद जारी रखने देते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, अध्याय 6, “Reproducibility Design Patterns”, जो Workflow Pipeline को कवर करता है। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley और अन्य, “Hidden Technical Debt in Machine Learning Systems”, Advances in Neural Information Processing Systems 28 (NeurIPS), 2015। <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Denis Baylor और अन्य, “TFX: A TensorFlow-Based Production-Scale Machine Learning Platform”, Proceedings of the 23rd ACM SIGKDD International Conference on Knowledge Discovery and Data Mining, 2017। <https://doi.org/10.1145/3097983.3098021>
- Eric Breck, Shanqing Cai, Eric Nielsen, Michael Salib, और D. Sculley, “The ML Test Score: A Rubric for ML Production Readiness and Technical Debt Reduction”, IEEE International Conference on Big Data, 2017।
- Google Cloud, “MLOps: Continuous delivery and automation pipelines in machine learning”, Cloud Architecture Center। <https://cloud.google.com/architecture/mlops-continuous-delivery-and-automation-pipelines-in-machine-learning>
- Danilo Sato, Arif Wider, और Christoph Windheuser, “Continuous Delivery for Machine Learning”, martinfowler.com, 2019। <https://martinfowler.com/articles/cd4ml.html>
- TensorFlow दस्तावेज़ीकरण, “TFX: ML Production Pipelines”। <https://www.tensorflow.org/tfx>
- Kubeflow दस्तावेज़ीकरण, “Kubeflow Pipelines”। <https://www.kubeflow.org/docs/components/pipelines/>
- Microsoft, “What are machine learning pipelines?”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/machine-learning/concept-ml-pipelines>
- Jeremy Hermann और Mike Del Balso, “Meet Michelangelo: Uber's Machine Learning Platform”, Uber Engineering Blog, 2017। <https://www.uber.com/blog/michelangelo-machine-learning-platform/>
