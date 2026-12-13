---
title: बैच सर्विंग
slug: बैच-सर्विंग
category: ai-and-ml
kind: pattern
summary: एक समय-सारणी पर एक बड़े dataset पर एक model चलाएँ, वितरित data-प्रसंस्करण infrastructure का उपयोग करते हुए, और पूर्वानुमानों को संग्रहीत करें ताकि applications model को call करने के बजाय उन्हें देख सकें।
aliases:
  - बैच सर्विंग
  - बैच पूर्वानुमान
  - ऑफ़लाइन अनुमान
  - पूर्व-गणना पूर्वानुमान
  - Batch Serving
  - Batch prediction
  - Offline inference
  - Precomputed predictions
tags:
  - machine-learning
  - model-serving
  - batch-processing
  - data-pipelines
related:
  - स्टेटलेस-सर्विंग-फ़ंक्शन
  - टू-फ़ेज़-प्रेडिक्शन
  - ml-पाइपलाइन
  - फ़ीचर-स्टोर
  - लैम्ब्डा-आर्किटेक्चर
  - मटीरियलाइज़्ड-व्यू
  - प्रतिस्पर्धी-कंज़्यूमर
  - निरंतर-मॉडल-मूल्यांकन
---
# बैच सर्विंग

## सारांश

Batch Serving एक साथ कई records को अंक देता है, असमकालिक रूप से, उसी वितरित infrastructure का उपयोग करते हुए जो आप बड़े data jobs के लिए उपयोग करते हैं। एक समय में एक अनुरोध का उत्तर देने के बजाय, एक निर्धारित job लाखों inputs पढ़ता है, उन पर समानांतर में model चलाता है, और पूर्वानुमानों को एक table या store में लिखता है। applications फिर एक सरल lookup के साथ पूर्व-गणना परिणाम पढ़ते हैं, जो तेज़ और सस्ता है, उन पूर्वानुमानों की क़ीमत पर जो केवल अंतिम run जितने ताज़ा हैं।

## अन्य नाम

बैच पूर्वानुमान (batch prediction), ऑफ़लाइन अनुमान (offline inference), थोक स्कोरिंग (bulk scoring), पूर्व-गणना पूर्वानुमान (precomputed predictions)। क्लाउड प्लेटफ़ॉर्म इसे “बैच ट्रांसफ़ॉर्म”, “बैच एंडपॉइंट”, या “बैच पूर्वानुमान जॉब” के रूप में बेचते हैं।

## उद्देश्य

जब किसी caller को तुरंत उत्तर की ज़रूरत न हो, तो inference को एक [batch processing](https://en.wikipedia.org/wiki/Batch_processing) job के रूप में चलाकर और परिणामों को बाद के उपयोग के लिए संग्रहीत करके, inputs के एक बड़े समूह के लिए कुशलता और किफ़ायत से पूर्वानुमान उत्पन्न करें।

## समस्या

एक subscription व्यवसाय अपने 60 लाख ग्राहकों में से हर एक के लिए एक churn अंक चाहता है। retention टीम हर सुबह यह चुनने के लिए अंक उपयोग करती है कि किसे call मिलती है, email platform अभियान प्रकार चुनने के लिए उन्हें उपयोग करता है, और analytics टीम उनसे साप्ताहिक dashboards बनाती है। model पहले से support app के लिए एक online endpoint के रूप में चलता है।

पहली योजना ग्राहक table में loop करके प्रति ग्राहक एक बार online endpoint call करना है। प्रति call 20 milliseconds और कुछ सौ समवर्ती अनुरोधों पर, वह घंटों लेता है, support app से real-time traffic से प्रतिस्पर्धा करता है, रात 2 बजे दर्जनों replicas तक autoscaling शुरू करता है, और आधे रास्ते में विफल होता है जब एक replica फिर से शुरू होता है, बिना किसी रिकॉर्ड के कि किन ग्राहकों को अंक मिले। इस बीच, email platform उन्हीं ग्राहकों के लिए ख़ुद endpoint call करता है, इसलिए वही अंक बिना कारण दिन में दो बार गणना होता है।

यहाँ किसी को 100 milliseconds से कम में एक अंक की ज़रूरत नहीं। उन्हें सुबह 7 बजे तक सभी 60 लाख अंक चाहिए, एक model version के साथ सुसंगत रूप से गणना किए, न्यूनतम संभव लागत पर।

## संदर्भ और प्रभावी कारक

- **throughput latency से अधिक मायने रखता है।** लक्ष्य एक समय-सीमा तक लाखों पूर्वानुमान पूरे करना है, किसी एक का जल्दी उत्तर देना नहीं।
- **अधिकांश inputs धीरे बदलते हैं।** ग्राहक features, product catalogs, और user इतिहास दैनिक बदलते हैं, हर सेकंड नहीं, इसलिए कल का पूर्वानुमान आमतौर पर अभी भी अच्छा है।
- **online infrastructure ग़लत उपकरण है।** अनुरोध-प्रतिक्रिया endpoints latency के लिए अनुकूलित हैं, प्रति-अनुरोध overhead वहन करते हैं, और interactive traffic के साथ साझा हैं।
- **data platforms थोक काम के लिए बने हैं।** वितरित engines विशाल tables को कुशलता से पढ़ते, विभाजित करते, और लिखते हैं और worker विफलताओं से उबरते हैं।
- **उपभोक्ताओं में संगति।** कई टीमों को एक ही दिन एक ही ग्राहक के लिए एक ही अंक देखना चाहिए।
- **कुछ पूर्वानुमान उन inputs के लिए चाहिए जिन्हें किसी ने अभी तक नहीं देखा।** एक batch केवल वही अंकित कर सकता है जो इसके चलने पर मौजूद है; नए ग्राहक या नए items दरारों से गिर जाते हैं।
- **jobs बीच में विफल होते हैं।** एक लंबे job को परिणामों को दोहराए या दूषित किए बिना फिर से शुरू करने योग्य होना चाहिए।

## समाधान

inference को एक data pipeline में एक और चरण के रूप में मानें। एक समय-सारणी पर, या जब नया data आता है, एक batch job:

1. warehouse या data lake से अंकित करने के लिए inputs का पूर्ण समूह (या केवल वे जो बदले) पढ़ता है।
2. उन्हें विभाजित करता है और हर विभाजन पर समानांतर में model चलाता है, हर CPU या GPU का अधिकतम लाभ उठाने के लिए बड़े batches का उपयोग करते हुए।
3. input के पहचानकर्ता द्वारा keyed पूर्वानुमान, model version और run पहचानकर्ता के साथ tagged, एक store में लिखता है।
4. run को सत्यापित करता है (पंक्ति गिनतियाँ, अंक वितरण) और फिर इसे प्रकाशित करता है, ताकि उपभोक्ता परमाणु रूप से नए परिणामों पर स्विच करें।

उपभोक्ता अब model को call नहीं करते। वे key द्वारा संग्रहीत पूर्वानुमान देखते हैं, जो एक database read है। batch से लापता inputs के लिए, वे या तो एक default उपयोग करते हैं, एक [फ़ॉलबैक](../फ़ॉलबैक/) के रूप में एक online model call करते हैं, या अगले run की प्रतीक्षा करते हैं।

प्रतिभागी हैं:

- **Scheduler या trigger**: job को दैनिक, प्रति घंटा, या जब upstream data तैयार हो शुरू करता है।
- **Input reader**: पैमाने पर features पढ़ता है, अक्सर training के साथ सुसंगत रहने के लिए एक [फ़ीचर स्टोर](../फ़ीचर-स्टोर/) की offline tables से।
- **Scoring workers**: model को एक बार load करते हैं और समानांतर में बड़े batches में विभाजनों को अंकित करते हैं। workers में विभाजनों को वितरित करना [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) का एक अनुप्रयोग है।
- **Prediction store**: एक table, key-value store, या search index जो input पहचानकर्ता द्वारा keyed परिणाम रखता है।
- **Publisher**: एक पूर्ण run को सत्यापित और परमाणु रूप से बढ़ावा देता है, ताकि पाठक कभी आधा-लिखा परिणाम न देखें।
- **उपभोक्ता**: applications और विश्लेषक जो संग्रहीत पूर्वानुमान पढ़ते हैं।

prediction store प्रभावी रूप से “वर्तमान data पर लागू model” का एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) है। किसी भी materialized view की तरह, यह पढ़ने की गति के लिए ताज़गी का व्यापार करता है।

## संरचना

```mermaid
flowchart LR
    Scheduler[Scheduler: daily at 02:00] --> Job[Batch scoring job]
    Warehouse[(Data warehouse: customer features)] --> Job
    Registry[(Model registry)] --> Job
    Job --> W1[Worker: partition 1]
    Job --> W2[Worker: partition 2]
    Job --> W3[Worker: partition N]
    W1 --> Staging[(Predictions, staged by run id)]
    W2 --> Staging
    W3 --> Staging
    Staging --> Validate[Validate and publish run]
    Validate --> Current[(Current predictions)]
    Current --> Retention[Retention dashboard]
    Current --> Email[Email platform]
    Current --> Support[Support app lookup]
```

job inputs और एक pinned model version पढ़ता है, काम को workers में बाँटता है, और अपने run पहचानकर्ता के तहत एक staging क्षेत्र में लिखता है। केवल सत्यापन के बाद publisher “current” को नए run पर इंगित करता है। उपभोक्ता हमेशा “current” से पढ़ते हैं, इसलिए वे या तो कल का पूर्ण परिणाम या आज का पूर्ण परिणाम देखते हैं, कभी मिश्रण नहीं।

## उदाहरण

यह TypeScript job keyset pagination का उपयोग करके pages में ग्राहकों को अंकित करता है, सीमित समवर्तिता के साथ निश्चित-आकार batches में inference चलाता है, परिणामों को idempotently लिखता है, प्रगति को checkpoint करता है ताकि एक restart वहीं से फिर शुरू हो जहाँ यह रुका, और केवल एक sanity जाँच के बाद run प्रकाशित करता है। एक वास्तविक deployment में वही तर्क अक्सर एक वितरित engine (Spark, Beam, या एक प्रबंधित batch endpoint) के अंदर चलता है, हर worker एक विभाजन संभालता है।

```typescript
export interface CustomerFeatures {
  tenureMonths: number;
  monthlySpendUsd: number;
  supportTickets90d: number;
  daysSinceLastLogin: number;
}

export interface CustomerRow {
  customerId: string;
  features: CustomerFeatures;
}

export interface PredictionRow {
  customerId: string;
  churnProbability: number;
  modelVersion: string;
  runId: string;
  scoredAt: string;
}

export interface CustomerSource {
  // Keyset pagination: stable under concurrent inserts, unlike OFFSET.
  readPage(afterCustomerId: string | undefined, limit: number): Promise<CustomerRow[]>;
}

export interface BatchModel {
  readonly version: string;
  predictBatch(features: readonly CustomerFeatures[]): Promise<number[]>;
}

export interface PredictionStore {
  upsertStaged(rows: readonly PredictionRow[]): Promise<void>; // keyed by (runId, customerId)
  loadCheckpoint(runId: string): Promise<string | undefined>;
  saveCheckpoint(runId: string, lastCustomerId: string): Promise<void>;
  stagedStats(runId: string): Promise<{ count: number; meanProbability: number }>;
  publish(runId: string): Promise<void>; // atomically repoint "current" to this run
}

export interface BatchOptions {
  runId: string;
  pageSize: number;
  batchSize: number;
  concurrency: number;
  expectedMinRows: number;
  meanProbabilityRange: [number, number];
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function mapWithConcurrency<T, R>(items: readonly T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]!);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function runBatchScoring(
  source: CustomerSource,
  model: BatchModel,
  store: PredictionStore,
  options: BatchOptions,
): Promise<{ scored: number; published: boolean }> {
  let cursor = await store.loadCheckpoint(options.runId); // resume after a crash
  let scored = 0;

  for (;;) {
    const page = await source.readPage(cursor, options.pageSize);
    if (page.length === 0) break;

    const scoredAt = new Date().toISOString();
    await mapWithConcurrency(chunk(page, options.batchSize), options.concurrency, async (batch) => {
      const probabilities = await model.predictBatch(batch.map((row) => row.features));
      await store.upsertStaged(
        batch.map((row, i) => ({
          customerId: row.customerId,
          churnProbability: probabilities[i]!,
          modelVersion: model.version,
          runId: options.runId,
          scoredAt,
        })),
      );
    });

    cursor = page.at(-1)!.customerId;
    await store.saveCheckpoint(options.runId, cursor);
    scored += page.length;
  }

  const stats = await store.stagedStats(options.runId);
  const [low, high] = options.meanProbabilityRange;
  if (stats.count < options.expectedMinRows || stats.meanProbability < low || stats.meanProbability > high) {
    console.error(`Run ${options.runId} failed validation`, stats);
    return { scored, published: false }; // keep serving yesterday's predictions
  }
  await store.publish(options.runId);
  return { scored, published: true };
}
```

रात्रिकालीन प्रवेश बिंदु model version को pin करता है और तारीख़ से run पहचानकर्ता व्युत्पन्न करता है, इसलिए उसी रात के job को फिर से चलाना duplicates बनाने के बजाय उन्हीं staged पंक्तियों को अपडेट करता है।

```typescript
declare const warehouse: CustomerSource;
declare const predictions: PredictionStore;
declare function loadModelFromRegistry(name: string, version: string): Promise<BatchModel>;

const asOf = new Date().toISOString().slice(0, 10);
const model = await loadModelFromRegistry("churn", "2026-11-28");

const result = await runBatchScoring(warehouse, model, predictions, {
  runId: `churn-${asOf}-${model.version}`,
  pageSize: 50_000,
  batchSize: 1_024,
  concurrency: 4,
  expectedMinRows: 5_500_000,
  meanProbabilityRange: [0.02, 0.15],
});
console.log(`Scored ${result.scored} customers; published: ${result.published}`);
```

पढ़ने के पक्ष पर, उपभोक्ता एक key lookup करते हैं और तय करते हैं कि लापता या बासी परिणामों के बारे में क्या करना है:

```typescript
interface CurrentPredictions {
  get(customerId: string): Promise<PredictionRow | undefined>;
}

declare const current: CurrentPredictions;

export async function churnScoreFor(customerId: string): Promise<{ score: number; source: "batch" | "default" }> {
  const row = await current.get(customerId);
  const ageHours = row ? (Date.now() - Date.parse(row.scoredAt)) / 3_600_000 : Infinity;
  if (row && ageHours < 48) return { score: row.churnProbability, source: "batch" };
  return { score: 0.05, source: "default" }; // new or unscored customer: use the base rate
}
```

तीन गुण इसे मज़बूत बनाते हैं। लेखन run और ग्राहक द्वारा keyed हैं, इसलिए retries [idempotent](https://en.wikipedia.org/wiki/Idempotence) हैं। checkpoint एक विफल job को फिर से शुरू करने के बजाय जारी रखने देता है। और सत्यापित-फिर-प्रकाशित चरण का मतलब है कि एक टूटा model या एक आधी-ख़ाली input table कभी उपभोक्ताओं तक नहीं पहुँचती; वे कल का run पढ़ते रहते हैं।

## कब उपयोग करें

- आपको इनपुट के एक बड़े, ज्ञात समूह के लिए पूर्वानुमान चाहिए (सभी ग्राहक, सभी उत्पाद, अनुशंसा के लायक सभी उपयोगकर्ता-वस्तु जोड़े)।
- उपभोक्ता घंटों या एक दिन पुराने पूर्वानुमान सहन कर सकते हैं।
- वही पूर्वानुमान कई उपभोक्ताओं द्वारा, या उन विश्लेषकों द्वारा उपयोग किए जाते हैं जिन्हें वे वेयरहाउस में चाहिए।
- मॉडल इतना महँगा है कि समर्पित हार्डवेयर पर बड़े बैचों में स्कोरिंग प्रति अनुरोध स्कोरिंग से बहुत सस्ती है।
- रीयल-टाइम अनुरोधों को पूंछ विलंबता कम रखने के लिए मॉडल अनुमान के बजाय एक सस्ते लुकअप से परोसा जाना चाहिए।

## कब उपयोग न करें

- inputs केवल अनुरोध समय पर मौजूद हैं: एक search query, एक अभी-अपलोड photo, एक अधिकृत होता लेनदेन। एक [स्टेटलेस सर्विंग फ़ंक्शन](../स्टेटलेस-सर्विंग-फ़ंक्शन/) उपयोग करें।
- ताज़गी मिनटों के भीतर मायने रखती है। कल रात गणना किया एक धोखाधड़ी अंक आज सुबह चोरी हुए card के लिए बेकार है।
- input क्षेत्र गिनने के लिए बहुत बड़ा है, उदाहरण के लिए user और query का हर संभव जोड़ा। इसके बजाय batch में उम्मीदवारों को पूर्व-गणना करें और उन्हें online अंकित करें।
- पूर्व-गणना पूर्वानुमानों का केवल एक छोटा अंश कभी पढ़ा जाता है। आप लाखों records अंकित करने के लिए भुगतान करते हैं जिन्हें कोई नहीं देखता।
- आपको ऐसे पूर्वानुमान चाहिए जो एक session में user की नवीनतम क्रिया को दर्शाते हैं, जैसे “लोग जिन्होंने अभी यह item cart में जोड़ा”।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| spot या निष्क्रिय क्षमता का उपयोग करके, प्रति पूर्वानुमान कम लागत पर बहुत ऊँचा throughput | runs के बीच पूर्वानुमान बासी हैं |
| reads पूर्वानुमेय, कम latency वाले सरल key lookups हैं | उन inputs को अंकित नहीं कर सकता जो run समय पर मौजूद नहीं थे |
| हर उपभोक्ता और analytics के लिए परिणामों का एक सुसंगत समूह | ऐसे पूर्वानुमान गणना करता है जो कभी पढ़े न जाएँ |
| विफलताएँ सीमित हैं: एक बुरा run प्रकाशित नहीं होता और कल के परिणाम रहते हैं | लंबे jobs को checkpointing, idempotent लेखन, और orchestration चाहिए |
| online infrastructure से inference भार हटाता है | परिणाम भंडारण बढ़ता है और प्रति run प्रतिधारण नीतियाँ चाहिए |

केंद्रीय तनाव ताज़गी बनाम लागत है। job को अधिक बार चलाना पूर्वानुमानों को वर्तमान रखता है और गणना खर्च गुणा करता है; इसे कम बार चलाना पैसा बचाता है और पूर्वानुमानों को बासी होने देता है। कई सिस्टम दोनों मोड जोड़कर इसे हल करते हैं, जैसे [लैम्ब्डा आर्किटेक्चर](../लैम्ब्डा-आर्किटेक्चर/) एक batch परत को एक speed परत के साथ जोड़ता है: रात में सब कुछ batch-अंकित करें, फिर दिन के दौरान जिस उपसमूह के inputs बदले उसे एक online model या एक छोटे वृद्धिशील job से ताज़ा करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रति run model version pin करें।** एक run को ठीक एक model version उपयोग करना होगा, हर पंक्ति के साथ दर्ज। run के बीच में versions मिलाना परिणामों की व्याख्या असंभव बनाता है।
- **वही features पढ़ें जो training ने उपयोग किए।** एक feature store की offline tables से पढ़ना, या साझा रूपांतरण कोड उपयोग करना, training-serving skew से बचाता है।
- **आक्रामक रूप से batch करें।** सैकड़ों या हज़ारों के batches पर inference एक समय में एक से कहीं अधिक कुशल है, विशेष रूप से GPUs पर। memory के विरुद्ध batch आकार tune करें।
- **लेखन को idempotent और runs को परमाणु बनाएँ।** staged पंक्तियों को run और input पहचानकर्ता द्वारा key करें, और एक pointer, एक view, या एक table alias बदलकर प्रकाशित करें।
- **प्रकाशित करने से पहले सत्यापित करें।** पिछले run के विरुद्ध पंक्ति गिनतियाँ, null दरें, और अंक वितरण जाँचें। औसत अंक में अचानक उछाल अक्सर एक upstream data bug है, दुनिया में बदलाव नहीं।
- **जब कर सकें केवल वही अंकित करें जो बदला।** अंतिम run के बाद जिन inputs के features बदले उनकी वृद्धिशील scoring लागत को नाटकीय रूप से घटा सकती है; जब model बदले तो पूर्ण फिर से scoring करें।
- **अंकित inputs रखें।** हर पूर्वानुमान के साथ उपयोग किए features संग्रहीत करना वह है जो बाद में [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/) के लिए परिणामों से तुलना की अनुमति देता है।
- **pipeline में orchestrate करें।** batch scoring [ML पाइपलाइन](../ml-पाइपलाइन/) में आती है, training और feature गणना के downstream, retries और alerts के साथ।

## ज्ञात उपयोग

- अमेज़न सेजमेकर बैच ट्रांसफ़ॉर्म एक स्थायी एंडपॉइंट के बिना अमेज़न एस3 में एक डेटासेट पर एक मॉडल चलाता है।
- एज़्योर मशीन लर्निंग बैच एंडपॉइंट गणना क्लस्टरों पर समानांतर में बड़े डेटा पर स्कोरिंग जॉब चलाते हैं।
- गूगल क्लाउड वर्टेक्स एआई मॉडलों के लिए बैच पूर्वानुमान जॉब प्रदान करता है, और बिगक्वेरी एमएल का `ML.PREDICT` फ़ंक्शन एसक्यूएल के साथ सीधे तालिकाओं को स्कोर करता है।
- स्पार्क और अपाचे बीम पाइपलाइनें आमतौर पर पूरी तालिकाओं पर मॉडल लागू करती हैं, अक्सर प्रति वर्कर एक बार मॉडल लोड करते हुए।
- अनुशंसक प्रणालियाँ अक्सर हर उपयोगकर्ता के लिए बैच में उम्मीदवार अनुशंसाएँ पूर्व-गणना करती हैं, फिर उन्हें ऑनलाइन रैंक या फ़िल्टर करती हैं।

## संबंधित पैटर्न

- [स्टेटलेस सर्विंग फ़ंक्शन](../स्टेटलेस-सर्विंग-फ़ंक्शन/): online समकक्ष; इसे तब उपयोग करें जब inputs अनुरोध समय पर आते हैं या ताज़गी मायने रखती है।
- [टू-फ़ेज़ प्रेडिक्शन](../टू-फ़ेज़-प्रेडिक्शन/): जब विस्तृत परिणाम प्रतीक्षा कर सकें तो batch serving को अपने दूसरे चरण के रूप में उपयोग कर सकता है।
- [लैम्ब्डा आर्किटेक्चर](../लैम्ब्डा-आर्किटेक्चर/): batch परिणामों को एक real-time परत के साथ जोड़ता है, batch बासीपन को ठीक करने का एक सामान्य तरीका।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): पूर्व-गणना पूर्वानुमानों के एक store के पीछे सामान्य विचार।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): scoring काम कई workers में कैसे वितरित होता है।
- [ML पाइपलाइन](../ml-पाइपलाइन/): orchestrated कार्यप्रवाह जिसमें batch scoring एक चरण है।
- [फ़ीचर स्टोर](../फ़ीचर-स्टोर/): batch और online scoring के लिए features का सुसंगत स्रोत।
- [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/): सटीकता ट्रैक करने के लिए संग्रहीत पूर्वानुमानों को बाद के परिणामों से जोड़ता है।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, अध्याय 5, “Batch Serving”। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Jeffrey Dean और Sanjay Ghemawat, “MapReduce: Simplified Data Processing on Large Clusters”, OSDI 2004। <https://www.usenix.org/legacy/events/osdi04/tech/dean.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 10, “Batch Processing”।
- Nathan Marz और James Warren, *Big Data: Principles and Best Practices of Scalable Realtime Data Systems*, Manning, 2015।
- Microsoft, “What are batch endpoints?”, Azure Machine Learning दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/machine-learning/concept-endpoints-batch>
- Amazon Web Services, “Batch transform for inference with Amazon SageMaker AI”। <https://docs.aws.amazon.com/sagemaker/latest/dg/batch-transform.html>
- Chip Huyen, *Designing Machine Learning Systems*, O'Reilly Media, 2022, अध्याय 7, “Model Deployment and Prediction Service”। <https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
- Wikipedia, “Batch processing”। <https://en.wikipedia.org/wiki/Batch_processing>
