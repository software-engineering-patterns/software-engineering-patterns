---
title: स्टेटलेस सर्विंग फ़ंक्शन
slug: स्टेटलेस-सर्विंग-फ़ंक्शन
category: ai-and-ml
kind: pattern
summary: एक प्रशिक्षित model को एक function के रूप में निर्यात करें जो बिना प्रति-अनुरोध स्थिति के एक अनुरोध को एक पूर्वानुमान से map करता है, और इसे एक web endpoint के पीछे परोसें जो स्वतंत्र रूप से scale out कर सके।
aliases:
  - स्टेटलेस सर्विंग फ़ंक्शन
  - स्थितिहीन सेवा फ़ंक्शन
  - ऑनलाइन पूर्वानुमान एंडपॉइंट
  - मॉडल-एज़-ए-सर्विस
  - Stateless Serving Function
  - Online prediction endpoint
  - Model-as-a-service
tags:
  - machine-learning
  - model-serving
  - inference
  - scalability
related:
  - बैच-सर्विंग
  - टू-फ़ेज़-प्रेडिक्शन
  - मॉडल-वर्ज़निंग
  - ट्रांसफ़ॉर्म-ml
  - फ़ीचर-स्टोर
  - ऑटोस्केलिंग
  - सर्वरलेस-आर्किटेक्चर
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
---
# स्टेटलेस सर्विंग फ़ंक्शन

## सारांश

एक Stateless Serving Function एक प्रशिक्षित model को input features से एक पूर्वानुमान तक एक शुद्ध function में बदलता है, एक भाषा-तटस्थ format में निर्यात किया गया और एक HTTP या gRPC endpoint के पीछे host किया गया। model weights एक बार loaded होते हैं और serving के दौरान कभी नहीं बदलते, और कोई अनुरोध किसी पहले वाले पर निर्भर नहीं करता। यह आपको उतनी समान प्रतियाँ चलाने देता है जितनी traffic को चाहिए, उन्हें एक load balancer के पीछे रखने देता है, और किसी भी भाषा से model को call करने देता है।

## अन्य नाम

ऑनलाइन पूर्वानुमान एंडपॉइंट (online prediction endpoint), रीयल-टाइम अनुमान एंडपॉइंट (real-time inference endpoint), मॉडल-एज़-ए-सर्विस (model-as-a-service)। TensorFlow Serving, TorchServe, और KServe जैसे serving सिस्टम इसे एक product के रूप में लागू करते हैं।

## उद्देश्य

एक प्रशिक्षित model को एक network interface के पीछे एक [stateless](https://en.wikipedia.org/wiki/Stateless_protocol) function के रूप में पैकेज करके, इसे कई clients द्वारा, किसी भी भाषा में, कम latency और क्षैतिज scalability के साथ call करने योग्य बनाएँ।

## समस्या

एक data science टीम ने Python में एक churn model प्रशिक्षित किया है। यह एक notebook में रहता है: एक pickled object load करें, एक dataframe पर `predict` call करें, संभावनाएँ पाएँ। अब तीन उपभोक्ता इसे चाहते हैं। customer-support web app (TypeScript) एक churn अंक चाहता है जब एक agent एक account खोलता है। retention email सर्विस (Go) offers भेजने से पहले इसे चाहती है। और mobile backend इसे यह तय करने के लिए चाहता है कि एक छूट banner दिखाना है या नहीं।

पहला प्रयास Python model को हर सर्विस में embed करता है। वह तुरंत विफल होता है: दो सर्विसें Python नहीं हैं, model की निर्भरताएँ web app की निर्भरताओं से टकराती हैं, और हर model अपडेट को अब तीन सर्विसें फिर से deploy करनी पड़ती हैं। दूसरा प्रयास एक छोटा Flask app है जो एक data scientist ने लिखा, जो “debugging के लिए” हाल के अनुरोधों का एक global dataframe रखता है, पहले अनुरोध पर model को आलसी रूप से load करता है, और 50 अनुरोध प्रति सेकंड पर गिर जाता है क्योंकि हर process एक समय में केवल एक call संभाल सकता है।

आपको जो चाहिए वह एक सर्विस के रूप में model है: एक artifact, inference के लिए डिज़ाइन किए एक process द्वारा परोसा गया, इसके callers से स्वतंत्र रूप से scaled, और उन्हें छुए बिना अपडेट किया गया।

## संदर्भ और प्रभावी कारक

- **training और serving की अलग ज़रूरतें हैं।** training notebooks, बड़ी machines, और लचीली libraries चाहती है। serving कम latency, छोटी images, और पूर्वानुमेय व्यवहार चाहती है।
- **उपभोक्ता बहुभाषी हैं।** कई भाषाओं में लिखे clients को एक ही पूर्वानुमान चाहिए; एक network call सामान्य हर है।
- **traffic भिन्न होता है।** अनुरोध व्यावसायिक घंटों और अभियानों के साथ उछलते हैं; आप replicas को स्वतंत्र रूप से जोड़ना और हटाना चाहते हैं।
- **inference पुनरुत्पादन योग्य होना चाहिए।** एक ही input को एक ही output उत्पन्न करना चाहिए, चाहे कोई भी replica इसे संभाले या पहले क्या आया।
- **preprocessing को training से मेल खाना होगा।** अगर serving training से अलग features गणना करती है, तो सटीकता चुपचाप ढह जाती है। यह training-serving skew है।
- **models बदलते हैं।** आप अक्सर फिर से प्रशिक्षित और फिर से deploy करेंगे, और clients को तब बदलने की ज़रूरत नहीं होनी चाहिए।
- **loading महँगी है।** model weights को load होने में सेकंड या मिनट लग सकते हैं, इसलिए आप उन्हें प्रति process एक बार load करते हैं, प्रति अनुरोध नहीं।

## समाधान

model को, इसकी preprocessing के साथ, एक घोषित input और output signature वाले एक अकेले function के रूप में निर्यात करें। उस function को एक serving process में host करें जो इसे startup पर load करता है, इसे HTTP या gRPC पर उजागर करता है, और अनुरोधों के बीच कोई परिवर्तनशील स्थिति नहीं रखता। एक load balancer के पीछे कई समान replicas चलाएँ और उन्हें माँग के साथ scale करें।

“Stateless” अनुरोध-संभाल स्थिति को संदर्भित करता है। process स्थिति रखता है: model weights और कोई भी lookup tables। लेकिन वह स्थिति startup के बाद केवल-पढ़ने योग्य है, replicas में समान है, और केवल एक नया version deploy करके बदली जाती है। एक अनुरोध जो कुछ करता है वह अगले अनुरोध को प्रभावित नहीं करता। वह गुण replicas को विनिमेय और सर्विस को scale, cache, retry, और roll back करने में आसान बनाता है।

प्रतिभागी हैं:

- **निर्यात किया model artifact**: एक portable format (TensorFlow SavedModel, ONNX, TorchScript) में प्रशिक्षित model एक घोषित signature के साथ: नामित inputs, प्रकार, आकार, और outputs।
- **Preprocessing**: feature रूपांतरण, अधिमानतः artifact के अंदर निर्यात किए या training कोड के साथ साझा, जैसा [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/) पैटर्न में।
- **Serving function**: कोड जो एक अनुरोध को सत्यापित करता है, इसे tensors में बदलता है, model को आह्वान करता है, और प्रतिक्रिया को format करता है।
- **Serving runtime और endpoint**: HTTP या gRPC server, health checks और metrics के साथ, एक container के रूप में पैकेज किया या एक serverless platform पर deploy किया।
- **Load balancer और autoscaler**: अनुरोध वितरित करते हैं और replicas की संख्या समायोजित करते हैं।
- **Clients**: कोई भी सर्विस जो features भेजती है और पूर्वानुमान प्राप्त करती है।

दो साथी विचार पैटर्न पूरा करते हैं। clients को एक अनुरोध में instances का एक batch भेजने में सक्षम होना चाहिए, क्योंकि models batches पर बहुत अधिक कुशल हैं। और प्रतिक्रियाओं में model version शामिल होना चाहिए, ताकि हर पूर्वानुमान को उसे बनाने वाले artifact तक वापस खोजा जा सके।

## संरचना

```mermaid
flowchart LR
    subgraph Training
        Train[Training job] --> Export[Export model plus preprocessing with signature]
    end
    Export --> Registry[(Model registry)]
    Registry --> R1[Replica 1: serving function]
    Registry --> R2[Replica 2: serving function]
    Registry --> R3[Replica N: serving function]
    ClientA[Support web app] --> LB[Load balancer]
    ClientB[Email service] --> LB
    ClientC[Mobile backend] --> LB
    LB --> R1
    LB --> R2
    LB --> R3
```

training एक निश्चित signature के साथ एक artifact उत्पन्न करती है और इसे एक registry में प्रकाशित करती है। हर serving replica startup पर artifact load करता है और load पूरा होने पर तैयार होता है। clients केवल endpoint URL और अनुरोध schema जानते हैं। क्योंकि हर replica समान और stateless है, load balancer किसी भी अनुरोध को कहीं भी भेज सकता है, और autoscaler किसी भी समय replicas जोड़ या हटा सकता है।

## उदाहरण

यह TypeScript सर्विस ONNX में निर्यात किए churn model को परोसती है, `onnxruntime-node` package और Node के अंतर्निहित HTTP server का उपयोग करते हुए। preprocessing एक module में रहती है जिसका उपयोग training pipeline भी अपने feature vectors बनाने के लिए करती है, इसलिए दोनों पक्ष features को एक ही तरह गणना करते हैं।

```typescript
// features.ts: shared by the training pipeline and the serving function.
export const PLANS = ["basic", "plus", "pro"] as const;
export type Plan = (typeof PLANS)[number];

export interface CustomerFeatures {
  tenureMonths: number;
  monthlySpendUsd: number;
  supportTickets90d: number;
  daysSinceLastLogin: number;
  plan: Plan;
}

export const FEATURE_WIDTH = 4 + PLANS.length;

export function parseFeatures(value: unknown): CustomerFeatures {
  if (typeof value !== "object" || value === null) throw new TypeError("instance must be an object");
  const v = value as Record<string, unknown>;
  const num = (key: string): number => {
    const n = v[key];
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0) throw new TypeError(`${key} must be a non-negative number`);
    return n;
  };
  if (!PLANS.includes(v.plan as Plan)) throw new TypeError(`plan must be one of ${PLANS.join(", ")}`);
  return {
    tenureMonths: num("tenureMonths"),
    monthlySpendUsd: num("monthlySpendUsd"),
    supportTickets90d: num("supportTickets90d"),
    daysSinceLastLogin: num("daysSinceLastLogin"),
    plan: v.plan as Plan,
  };
}

export function toVector(f: CustomerFeatures): number[] {
  return [
    Math.min(f.tenureMonths, 120) / 120,
    Math.log1p(f.monthlySpendUsd),
    Math.min(f.supportTickets90d, 20),
    Math.min(f.daysSinceLastLogin, 365) / 365,
    ...PLANS.map((p) => (p === f.plan ? 1 : 0)),
  ];
}
```

```typescript
// server.ts: the stateless serving function.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import * as ort from "onnxruntime-node";
import { FEATURE_WIDTH, parseFeatures, toVector, type CustomerFeatures } from "./features.js";

const MAX_INSTANCES = 256;
const MAX_BODY_BYTES = 1_000_000;

class ChurnModel {
  private constructor(
    private readonly session: ort.InferenceSession,
    readonly version: string,
  ) {}

  static async load(path: string, version: string): Promise<ChurnModel> {
    return new ChurnModel(await ort.InferenceSession.create(path), version);
  }

  async predict(instances: readonly CustomerFeatures[]): Promise<number[]> {
    const data = new Float32Array(instances.length * FEATURE_WIDTH);
    instances.forEach((instance, row) => data.set(toVector(instance), row * FEATURE_WIDTH));
    const input = new ort.Tensor("float32", data, [instances.length, FEATURE_WIDTH]);
    const outputs = await this.session.run({ [this.session.inputNames[0]!]: input });
    const probabilities = outputs[this.session.outputNames[0]!]!.data as Float32Array;
    return Array.from(probabilities, (p) => Math.round(p * 10_000) / 10_000);
  }
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new RangeError("request body too large");
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

// Loaded once per process; read-only afterward.
const model = await ChurnModel.load(
  process.env.MODEL_PATH ?? "/models/churn/model.onnx",
  process.env.MODEL_VERSION ?? "churn-2026-11-28",
);

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/healthz") return send(res, 200, { status: "ok", modelVersion: model.version });
  if (req.method !== "POST" || req.url !== "/v1/models/churn:predict") return send(res, 404, { error: "not found" });

  let instances: CustomerFeatures[];
  try {
    const body = (await readJson(req)) as { instances?: unknown };
    if (!Array.isArray(body.instances) || body.instances.length === 0 || body.instances.length > MAX_INSTANCES) {
      return send(res, 400, { error: `instances must be an array of 1 to ${MAX_INSTANCES} items` });
    }
    instances = body.instances.map(parseFeatures);
  } catch (error) {
    return send(res, 400, { error: error instanceof Error ? error.message : "invalid request" });
  }

  try {
    const probabilities = await model.predict(instances);
    send(res, 200, {
      modelVersion: model.version,
      predictions: probabilities.map((churnProbability) => ({ churnProbability })),
    });
  } catch (error) {
    console.error("inference failed", error);
    send(res, 500, { error: "inference failed" });
  }
});

server.listen(Number(process.env.PORT ?? 8080));
process.on("SIGTERM", () => server.close(() => process.exit(0)));
```

कोई भी client अब model को call कर सकता है, किसी भी भाषा में:

```typescript
const response = await fetch("https://ml.internal.example.com/v1/models/churn:predict", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    instances: [
      { tenureMonths: 7, monthlySpendUsd: 49, supportTickets90d: 3, daysSinceLastLogin: 21, plan: "plus" },
    ],
  }),
  signal: AbortSignal.timeout(500),
});
const { modelVersion, predictions } = (await response.json()) as {
  modelVersion: string;
  predictions: { churnProbability: number }[];
};
console.log(modelVersion, predictions[0]?.churnProbability);
```

सर्विस कोई अनुरोध इतिहास नहीं रखती, सुनना शुरू करने से पहले model load करती है, input को सख़्ती से सत्यापित करती है (बुरा input एक 400 है, एक अजीब पूर्वानुमान नहीं), batch आकार सीमित करती है, और हर प्रतिक्रिया पर model version रिपोर्ट करती है। एक `instances` array के साथ input format TensorFlow Serving के REST API और KServe के V1 protocol द्वारा उपयोग की परिपाटी को दर्शाता है, जो clients को serving stacks में portable रखता है।

## कब उपयोग करें

- कई एप्लिकेशन, संभवतः अलग भाषाओं में, एक ही मॉडल से पूर्वानुमान चाहते हैं।
- पूर्वानुमान समकालिक रूप से चाहिए, एक उपयोगकर्ता अंतःक्रिया या एक अनुरोध पथ के भीतर, आमतौर पर दसियों से सैकड़ों मिलीसेकंड में।
- ट्रैफ़िक इतना भिन्न होता है कि आप कॉल करने वाली सेवाओं से स्वतंत्र रूप से प्रतिकृतियों को ऊपर और नीचे स्केल करना चाहते हैं।
- आप मॉडल को बार-बार फिर से प्रशिक्षित और फिर से डिप्लॉय करते हैं और चाहते हैं कि क्लाइंट उन डिप्लॉयमेंट से अप्रभावित रहें।
- पूर्वानुमान के लिए आवश्यक इनपुट अनुरोध समय पर उपलब्ध हैं, या तो अनुरोध में या एक कम-विलंबता [फ़ीचर स्टोर](../फ़ीचर-स्टोर/) से।

## कब उपयोग न करें

- आपको एक समय-सारणी पर लाखों records के लिए पूर्वानुमान चाहिए, और कोई किसी एक की प्रतीक्षा नहीं करता। [बैच सर्विंग](../बैच-सर्विंग/) कहीं सस्ता है।
- model को वहाँ चलना होगा जहाँ कोई विश्वसनीय network नहीं, जैसे एक device पर। इसे वहाँ embed करें, संभवतः [टू-फ़ेज़ प्रेडिक्शन](../टू-फ़ेज़-प्रेडिक्शन/) के पहले चरण के रूप में।
- पूर्वानुमान एक session की संचित स्थिति पर निर्भर है, जैसे एक streaming model जो घटनाओं में छिपी स्थिति वहन करता है। स्थिति को client में या एक बाहरी store में रखें और इसे पास करें, या एक stateful stream processor उपयोग करें।
- एक छोटा model एक ही भाषा में एक सर्विस द्वारा बहुत ऊँची दरों पर call किया जाता है। एक in-process library call एक network hop से सरल और तेज़ हो सकता है।
- inputs विशाल हैं (लंबे videos, बड़े दस्तावेज़) और एक समकालिक call का समय समाप्त हो जाएगा। इसके बजाय एक असमकालिक job API उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक स्थिर API के ज़रिए हर client के लिए भाषा-तटस्थ पहुँच | हर पूर्वानुमान में एक network hop और serialization लागत जोड़ता है |
| replicas विनिमेय हैं, इसलिए scaling, retries, और rollbacks सरल हैं | cold starts धीमे हैं जब बड़े models को serving से पहले load होना होता है |
| model deployments client deployments से स्वतंत्र हैं | input सत्यापन और schema versioning बनाए रखने के लिए एक सार्वजनिक अनुबंध बन जाते हैं |
| preprocessing के साथ निर्यात किए signatures training-serving skew घटाते हैं | बाहरी data (aggregates, इतिहास) की ज़रूरत वाली preprocessing function के अंदर फ़िट नहीं होती |
| मानक infrastructure में फ़िट होता है: containers, load balancers, autoscalers, serverless | निष्क्रिय replicas, विशेष रूप से GPUs के साथ, traffic कम होने पर भी पैसा खर्च करते हैं |

केंद्रीय तनाव सरलता और उस स्थिति के बीच है जिसकी model को वास्तव में ज़रूरत है। अनुरोध से पूर्वानुमान तक एक शुद्ध function scale करने और तर्क करने में आसान है, लेकिन उपयोगी features अक्सर इतिहास (एक ग्राहक की पिछले 30 दिनों की गतिविधि) पर निर्भर करते हैं जो अनुरोध में नहीं है। उस स्थिति को function में धकेलना statelessness तोड़ता है; client से इसे गणना कराना feature तर्क को सर्विसों में फैलाता है। सामान्य समाधान serving function को stateless रखना और इतिहास-आधारित features को एक साझा, पढ़ने-अनुकूलित store से लाना है, ताकि सभी clients और training pipeline एक ही मान देखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सुनने से पहले load करें।** केवल तब तैयार रिपोर्ट करें जब model loaded हो और एक warm-up inference चल चुका हो, और उसे [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) से जोड़ें ताकि load balancer कभी एक ठंडे replica पर route न करे।
- **जहाँ संभव हो preprocessing को निर्यात किए artifact के अंदर रखें।** अन्यथा training और serving के बीच एक preprocessing module साझा करें, जैसा उदाहरण में, और परीक्षण करें कि दोनों एक ही input के लिए समान vectors उत्पन्न करते हैं।
- **batches स्वीकार करें और server-पक्ष batching सक्षम करें।** कई runtimes समवर्ती अनुरोधों को accelerators पर बेहतर throughput के लिए एक tensor batch में समूहित कर सकते हैं, एक छोटी latency लागत पर।
- **सब कुछ version करें।** हर प्रतिक्रिया में model version लौटाएँ, पुराने versions को deploy करने योग्य रखें, और rollouts के दौरान version द्वारा route करें; [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/) देखें।
- **सही scaling संकेत चुनें।** CPU उपयोग GPU-बद्ध inference के लिए एक ख़राब proxy है। [ऑटोस्केलिंग](../ऑटोस्केलिंग/) के साथ अनुरोध समवर्तिता या latency पर scale करें, और [cold starts](https://en.wikipedia.org/wiki/Cold_start_(computing)) से बचने के लिए एक न्यूनतम replica गिनती रखें।
- **serverless छोटे models के अनुकूल है।** एक [सर्वरलेस आर्किटेक्चर](../सर्वरलेस-आर्किटेक्चर/) उन models के लिए अच्छा काम करता है जो एक या दो सेकंड में load होते हैं और विस्फोटक traffic देखते हैं; बड़े models हमेशा-चालू replicas पर बेहतर करते हैं।
- **client keys को पास करें।** clients को हर instance के साथ एक पहचानकर्ता संलग्न करने दें और इसे वापस गूँजें, ताकि वे परिणामों को inputs से मिला सकें भले ही क्रम बदले या अनुरोध फिर से आज़माया जाए।
- **inputs और outputs log करें।** एक पहचानकर्ता द्वारा keyed, अनुरोधों और पूर्वानुमानों का एक नमूना वह है जो बाद में आपको [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/) के लिए पूर्वानुमानों को ground truth से जोड़ने देता है।

## ज्ञात उपयोग

- टेंसरफ़्लो सर्विंग सेव्डमॉडल आर्टिफ़ैक्ट लोड करता है और उन्हें रेस्ट और जीआरपीसी एपीआई के ज़रिए उजागर करता है, एक `:predict` एंडपॉइंट के साथ जो एक `instances` ऐरे स्वीकार करता है।
- केसर्व कुबेरनेटीज़ पर मॉडलों के लिए एक मानक अनुमान प्रोटोकॉल और ऑटोस्केलिंग (शून्य तक स्केल सहित) प्रदान करता है।
- एज़्योर मशीन लर्निंग ऑनलाइन एंडपॉइंट, अमेज़न सेजमेकर रीयल-टाइम एंडपॉइंट, और गूगल क्लाउड वर्टेक्स एआई एंडपॉइंट जैसे प्रबंधित एंडपॉइंट निर्यात किए मॉडलों को स्केलेबल, स्थितिहीन सेवाओं के रूप में होस्ट करते हैं।
- ओएनएनएक्स रनटाइम और एनवीडिया ट्राइटन इन्फ़रेंस सर्वर ऐसे एंडपॉइंट के पीछे व्यापक रूप से उपयोग किए जाने वाले रनटाइम हैं।
- क्लिपर, यूसी बर्कले की एक शोध प्रणाली, ने स्थितिहीन मॉडल कंटेनरों पर परतबद्ध अनुकूली बैचिंग और मॉडल चयन की खोज की।

## संबंधित पैटर्न

- [बैच सर्विंग](../बैच-सर्विंग/): offline समकक्ष, अनुरोधों का एक-एक करके उत्तर देने के बजाय एक समय-सारणी पर बड़े datasets को अंक देता है।
- [टू-फ़ेज़ प्रेडिक्शन](../टू-फ़ेज़-प्रेडिक्शन/): आमतौर पर अपने cloud चरण के रूप में एक stateless serving function उपयोग करता है।
- [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/): rollouts और संगतता के लिए function के कई versions को साथ-साथ चलने देता है।
- [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/): preprocessing को model के साथ पैकेज करके training और serving के बीच समान रखता है।
- [फ़ीचर स्टोर](../फ़ीचर-स्टोर/): अनुरोध समय पर इतिहास-आधारित features प्रदान करता है, ताकि function स्वयं stateless रह सके।
- [ऑटोस्केलिंग](../ऑटोस्केलिंग/): replica गिनती समायोजित करता है, जिसे statelessness सुरक्षित बनाती है।
- [सर्वरलेस आर्किटेक्चर](../सर्वरलेस-आर्किटेक्चर/): हल्के serving functions के लिए एक hosting विकल्प।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): model loaded होने के बाद ही तत्परता रिपोर्ट करता है।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, अध्याय 5, “Stateless Serving Function”। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Christopher Olston और सहयोगी, “TensorFlow-Serving: Flexible, High-Performance ML Serving”, 2017। <https://arxiv.org/abs/1712.06139>
- Daniel Crankshaw और सहयोगी, “Clipper: A Low-Latency Online Prediction Serving System”, USENIX NSDI 2017। <https://www.usenix.org/conference/nsdi17/technical-sessions/presentation/crankshaw>
- TensorFlow, “Serving models” (TFX guide)। <https://www.tensorflow.org/tfx/guide/serving>
- KServe दस्तावेज़ीकरण। <https://kserve.github.io/website/>
- ONNX Runtime दस्तावेज़ीकरण। <https://onnxruntime.ai/>
- Microsoft, “Online endpoints for real-time inference”, Azure Machine Learning दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/machine-learning/concept-endpoints-online>
- Chip Huyen, *Designing Machine Learning Systems*, O'Reilly Media, 2022। <https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
