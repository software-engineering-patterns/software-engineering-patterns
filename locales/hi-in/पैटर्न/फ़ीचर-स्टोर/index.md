---
title: फ़ीचर स्टोर
slug: फ़ीचर-स्टोर
category: ai-and-ml
kind: pattern
summary: machine learning features को एक बार परिभाषित करें, उन्हें एक जगह गणना करें, और वही मान training को point-in-time-सही इतिहास के रूप में और production को कम-latency lookups के रूप में परोसें।
aliases:
  - फ़ीचर स्टोर
  - फ़ीचर भंडार
  - फ़ीचर प्लेटफ़ॉर्म
  - Feature Store
  - Feature Platform
tags:
  - machine-learning
  - mlops
  - data-engineering
  - feature-engineering
related:
  - ट्रांसफ़ॉर्म-ml
  - ml-पाइपलाइन
  - एम्बेडिंग
  - मॉडल-वर्ज़निंग
  - स्टेटलेस-सर्विंग-फ़ंक्शन
  - बैच-सर्विंग
  - लैम्ब्डा-आर्किटेक्चर
  - मटीरियलाइज़्ड-व्यू
---
# फ़ीचर स्टोर

## सारांश

एक feature store एक साझा सिस्टम है जो machine learning features की परिभाषाओं का स्वामी है, उनकी गणना करता है, और उन्हें दो interfaces के ज़रिए परोसता है: एक offline store जो training सेट बनाने के लिए ऐतिहासिक मान लौटाता है, और एक online store जो milliseconds में live पूर्वानुमानों के लिए नवीनतम मान लौटाता है। क्योंकि दोनों एक ही परिभाषाओं से पढ़ते हैं, model training और production में एक ही features देखता है, और टीमें features को फिर से बनाने के बजाय उनका पुन: उपयोग कर सकती हैं।

## अन्य नाम

फ़ीचर प्लेटफ़ॉर्म (Feature Platform)। कुछ संगठन “feature store” केवल भंडारण परत के लिए और “feature platform” पूरे सिस्टम के लिए उपयोग करते हैं, गणना और registry सहित।

## उद्देश्य

feature engineering को model विकास से अलग करें, उन features के बीच संगति की गारंटी दें जिन पर एक model प्रशिक्षित हुआ और जो इसे serving के समय मिलते हैं, और features को टीमों और models में खोजने योग्य और पुन: प्रयोज्य बनाएँ।

## समस्या

एक payments कंपनी एक धोखाधड़ी model चलाती है जो प्राधिकरण से पहले हर card लेनदेन को अंक देता है। इसके सबसे मज़बूत [features](https://en.wikipedia.org/wiki/Feature_(machine_learning)) में से दो हैं “इस card ने पिछले घंटे में कितने लेनदेन किए” और “इस ग्राहक ने पिछले 30 दिनों में औसत कितना खर्च किया”।

model बनाने वाले data scientist ने इन्हें data warehouse के विरुद्ध SQL के साथ एक notebook में गणना किया। model ship करने के लिए, एक backend engineer ने उन्हें प्राधिकरण सर्विस में TypeScript में फिर से लागू किया, लेनदेन database से पढ़ते हुए। छह महीने बाद, offline सटीकता उत्कृष्ट है और production सटीकता औसत दर्जे की। जाँच तीन समस्याएँ पाती है:

- SQL ने अस्वीकृत लेनदेन गिने; सर्विस नहीं गिनती। यह training-serving skew है: एक ही feature नाम, दो अलग गणनाएँ।
- training query ने “पिछले 30 दिनों में औसत” की गणना उस दिन के warehouse का उपयोग करके की जिस दिन query चली, हर लेनदेन के timestamp के अनुसार नहीं। पुराने लेनदेनों के लिए, feature में वे ख़रीदारियाँ शामिल थीं जो उनके *बाद* हुईं। model ने उस जानकारी से सीखा जो इसके पास पूर्वानुमान समय पर कभी नहीं हो सकती थी, [leakage](https://en.wikipedia.org/wiki/Leakage_(machine_learning)) का एक रूप।
- इस बीच chargebacks टीम ने तीसरी परिभाषा के साथ अपना “पिछले घंटे में लेनदेन” बनाया, और marketing टीम के पास चौथी है।

हर समस्या एक अनुशासन विफलता है, लेकिन वे दोहराती हैं क्योंकि architecture उन्हें आसान बनाता है। features बिना स्वामी के कोड हैं, दो भाषाओं में दो बार गणना किए, दो data स्रोतों के विरुद्ध, समय की कोई साझा धारणा के बिना।

## संदर्भ और प्रभावी कारक

- **training और serving को अलग पहुँच patterns चाहिए।** training को थोक में लाखों entities के लिए महीनों का इतिहास चाहिए; serving को कुछ milliseconds में एक entity के लिए मुट्ठी भर वर्तमान मान चाहिए।
- **समय सटीकता मायने रखती है।** हर training उदाहरण को feature मान वैसे देखने चाहिए जैसे वे इसके अपने timestamp पर थे, वरना offline metrics झूठ बोलते हैं।
- **features बनाने में महँगे और साझा करने में मूल्यवान हैं।** एक अच्छा aggregate वास्तविक प्रयास लेता है; प्रति टीम इसे फिर से बनाना उस प्रयास को बर्बाद करता है और परिभाषाओं को गुणा करता है।
- **ताज़गी भिन्न होती है।** कुछ features प्रति घंटा बदलते हैं (खर्च वेग), कुछ दैनिक (account आयु), कुछ real time में (पिछले मिनट में लेनदेन)।
- **platforms खर्च करते हैं।** एक feature store भंडारण, pipelines, और on-call ज़रूरतों वाला infrastructure है। छोटी टीमें इसकी भरपाई नहीं कर सकतीं।

## समाधान

feature परिभाषा को काम की इकाई बनाएँ। एक feature परिभाषा एक entity (card, ग्राहक, व्यापारी), एक गणना, एक ताज़गी आवश्यकता, और एक time-to-live का नाम देती है। platform गणना चलाता है और timestamps के साथ परिणामों को एक offline store में लिखता है। एक materialization job प्रति entity नवीनतम मान को एक online store में कॉपी करता है। training jobs एक point-in-time join के ज़रिए features माँगते हैं; serving कोड उन्हें entity key द्वारा माँगता है।

प्रतिभागी हैं:

- **Feature registry**: feature परिभाषाओं, स्वामियों, entities, schemas, और वंशावली की सूची। यह वह तरीका है जिससे टीमें features खोजती और पुन: उपयोग करती हैं।
- **Transformation engine**: batch jobs, stream processors, या on-demand functions जो कच्चे data से feature मान गणना करते हैं।
- **Offline store**: timestamped feature मानों का एक columnar या warehouse store, training और batch scoring के लिए उपयोग किया जाता है।
- **Online store**: प्रति entity और feature नवीनतम मान रखने वाला एक कम-latency key-value store, real-time inference के लिए उपयोग किया जाता है।
- **Point-in-time join**: retrieval संचालन जो, एक entity key और घटना timestamp वाली हर training पंक्ति के लिए, नवीनतम feature मान लौटाता है जिसका timestamp घटना पर या उससे पहले और time-to-live के भीतर है।
- **Materialization**: वह प्रक्रिया जो online store को offline store या stream के साथ sync में रखती है।

feature store [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/) पैटर्न का एक निकट संबंधी है। Transform preprocessing को model के साथ पैकेज करके समान रखता है। एक feature store features को किसी भी model के बाहर एक बार गणना करके और कई models को परोसकर समान रखता है। कई सिस्टम दोनों उपयोग करते हैं: store से साझा aggregates, model के अपने transform में model-विशिष्ट scaling और encoding।

## संरचना

```mermaid
flowchart LR
    R[(Raw events and tables)] --> T[Transformation engine<br/>batch and streaming]
    REG[Feature registry] -.definitions.-> T
    T --> OFF[(Offline store<br/>timestamped history)]
    T --> ON[(Online store<br/>latest values)]
    OFF -- materialize --> ON
    OFF -- point-in-time join --> TR[Training job]
    TR --> M[Model]
    ON -- lookup by entity key --> S[Serving function]
    M --> S
```

registry में feature परिभाषाएँ transformation engine को चलाती हैं, जो timestamped मान offline store में और वर्तमान मान online store में लिखता है (सीधे streams से, या offline store से materialization द्वारा)। training point-in-time joins के ज़रिए इतिहास पढ़ती है, इसलिए हर उदाहरण दुनिया को वैसे देखता है जैसी वह थी। serving key द्वारा नवीनतम मान पढ़ती है। दोनों पथ परिभाषाएँ साझा करते हैं, इसलिए एक ही नाम हमेशा एक ही गणना का अर्थ रखता है। एक batch पथ और एक streaming पथ के बीच विभाजन [लैम्ब्डा आर्किटेक्चर](../लैम्ब्डा-आर्किटेक्चर/) की प्रतिध्वनि है।

## उदाहरण

उदाहरण धोखाधड़ी मॉडल के लिए एक छोटे फ़ीचर स्टोर का एप्लिकेशन पक्ष दिखाता है: टाइप की गई फ़ीचर परिभाषाएँ, ऑफ़लाइन इतिहास पर एक समय-बिंदु जोड़, एक भौतिकीकरण चरण, और प्राधिकरण के दौरान उपयोग होने वाली एक ऑनलाइन खोज। प्रोडक्शन में ऑफ़लाइन स्टोर एक वेयरहाउस या लेकहाउस तालिका होगा, ऑनलाइन स्टोर एक की-वैल्यू डेटाबेस, और रूपांतरण स्पार्क, एसक्यूएल, या स्ट्रीम जॉब होंगे।

```typescript
export type EntityKey = string;

export interface FeatureDefinition {
  name: string;           // e.g. "card.txn_count_1h"
  entity: "card" | "customer" | "merchant";
  ttlMs: number;          // older values are treated as missing
  defaultValue: number;
  owner: string;
  description: string;
}

export interface FeatureRow {
  feature: string;
  entity: EntityKey;
  eventTime: number;      // when the value became true
  value: number;
}

export class FeatureRegistry {
  private readonly defs = new Map<string, FeatureDefinition>();

  register(def: FeatureDefinition): void {
    if (this.defs.has(def.name)) throw new Error(`Feature ${def.name} already registered`);
    this.defs.set(def.name, def);
  }

  get(name: string): FeatureDefinition {
    const def = this.defs.get(name);
    if (!def) throw new Error(`Unknown feature ${name}`);
    return def;
  }
}

export class OfflineStore {
  private readonly history = new Map<string, FeatureRow[]>(); // key: feature|entity, sorted by eventTime

  constructor(private readonly registry: FeatureRegistry) {}

  append(rows: FeatureRow[]): void {
    for (const row of rows) {
      const key = `${row.feature}|${row.entity}`;
      const list = this.history.get(key) ?? [];
      list.push(row);
      list.sort((a, b) => a.eventTime - b.eventTime);
      this.history.set(key, list);
    }
  }

  /** Latest value at or before asOf and within TTL: never a value from the future. */
  valueAsOf(feature: string, entity: EntityKey, asOf: number): number {
    const def = this.registry.get(feature);
    const list = this.history.get(`${feature}|${entity}`) ?? [];
    let lo = 0, hi = list.length - 1, found: FeatureRow | undefined;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid].eventTime <= asOf) { found = list[mid]; lo = mid + 1; } else hi = mid - 1;
    }
    return found && asOf - found.eventTime <= def.ttlMs ? found.value : def.defaultValue;
  }

  pointInTimeJoin<T extends { entity: EntityKey; timestamp: number }>(
    labels: T[],
    features: string[],
  ): (T & Record<string, number>)[] {
    return labels.map((row) => {
      const values: Record<string, number> = {};
      for (const f of features) values[f] = this.valueAsOf(f, row.entity, row.timestamp);
      return { ...row, ...values };
    });
  }

  latest(feature: string): FeatureRow[] {
    return [...this.history.entries()]
      .filter(([key]) => key.startsWith(`${feature}|`))
      .map(([, rows]) => rows[rows.length - 1]);
  }
}

export interface OnlineStore {
  put(feature: string, entity: EntityKey, value: number, eventTime: number): Promise<void>;
  getMany(features: string[], entity: EntityKey): Promise<Map<string, { value: number; eventTime: number }>>;
}

export async function materialize(offline: OfflineStore, online: OnlineStore, features: string[]): Promise<void> {
  for (const feature of features) {
    for (const row of offline.latest(feature)) {
      await online.put(feature, row.entity, row.value, row.eventTime);
    }
  }
}
```

training और serving फिर दो अलग पथों के ज़रिए एक ही feature नाम उपयोग करते हैं।

```typescript
declare const registry: FeatureRegistry;
declare const offline: OfflineStore;
declare const online: OnlineStore;
declare const fraudModel: { score(features: Record<string, number>): number };

const HOUR = 3_600_000;
registry.register({
  name: "card.txn_count_1h", entity: "card", ttlMs: 2 * HOUR, defaultValue: 0,
  owner: "risk-features", description: "Authorized and declined transactions on the card in the last hour",
});
registry.register({
  name: "card.avg_amount_30d", entity: "card", ttlMs: 48 * HOUR, defaultValue: 0,
  owner: "risk-features", description: "Mean authorized amount in USD over the trailing 30 days",
});

const FRAUD_FEATURES = ["card.txn_count_1h", "card.avg_amount_30d"];

// Training: each labeled transaction sees features as of its own timestamp.
interface LabeledTxn { entity: string; timestamp: number; amount: number; isFraud: boolean }
export function buildTrainingSet(labels: LabeledTxn[]) {
  return offline.pointInTimeJoin(labels, FRAUD_FEATURES);
}

// Serving: the authorization path reads the latest values by card id.
export async function scoreAuthorization(cardId: string, amount: number, now = Date.now()): Promise<number> {
  const stored = await online.getMany(FRAUD_FEATURES, cardId);
  const features: Record<string, number> = { amount };
  for (const name of FRAUD_FEATURES) {
    const def = registry.get(name);
    const hit = stored.get(name);
    features[name] = hit && now - hit.eventTime <= def.ttlMs ? hit.value : def.defaultValue;
  }
  return fraudModel.score(features);
}
```

ध्यान दें कि TTL और default दोनों पथों पर registry से आते हैं। अगर एक stream पीछे रह जाती है और एक मान बासी हो जाता है, serving उसी default पर लौटती है जो training ने लापता इतिहास के लिए उपयोग किया, model को चुपचाप एक पुरानी संख्या खिलाने के बजाय।

## कब उपयोग करें

- कई models या टीमों को अतिव्याप्त features चाहिए, जैसे ग्राहक, व्यापारी, या product aggregates।
- models उन features से real-time पूर्वानुमान करते हैं जो अनुरोध पथ पर गणना करने में महँगे हैं (rolling गणनाएँ, लंबी-window औसत, embeddings)।
- आपने दोहराए feature तर्क से training-serving skew देखा है, या इससे डरते हैं।
- training data को point-in-time सटीकता चाहिए क्योंकि labels घटनाओं के बहुत बाद आते हैं (धोखाधड़ी, churn, credit जोखिम)।
- आपको शासन चाहिए: संवेदनशील data से बने features के लिए वंशावली, स्वामित्व, और पहुँच नियंत्रण।

## कब उपयोग न करें

- अनुरोध से ही गणना किए कुछ features वाला एक अकेला model। [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/) का उपयोग करके तर्क को model के साथ पैकेज करें।
- केवल-batch scoring जहाँ training और scoring एक ही warehouse में एक ही SQL चलाते हैं। एक अच्छी तरह परीक्षित query और [बैच सर्विंग](../बैच-सर्विंग/) पर्याप्त हैं।
- शुरुआती प्रयोग, जब आप अभी नहीं जानते कि कौन से features मायने रखते हैं। बाद में औपचारिक बनाएँ, जब features स्थिर हों।
- एक और stateful platform संचालित करने की क्षमता के बिना एक छोटी टीम। एक प्रबंधित पेशकश या स्पष्ट परिपाटियों वाली सादी tables बेहतर सेवा कर सकती हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रति feature एक परिभाषा, training और serving में उपयोग | बनाने या ख़रीदने, और संचालित करने के लिए महत्वपूर्ण platform |
| point-in-time joins training data में leakage रोकते हैं | streaming features जटिलता और विफलता मोड जोड़ते हैं |
| online inference के लिए कम-latency feature पहुँच | online store लागत और अनुरोध पथ पर एक और निर्भरता जोड़ता है |
| features खोजने योग्य और पुन: प्रयोज्य बनते हैं | साझा features को स्वामित्व और बदलाव प्रबंधन चाहिए, वरना एक टीम का बदलाव दूसरे का model तोड़ता है |
| feature ताज़गी और drift की वंशावली और निगरानी | अगर कुछ भी सेवानिवृत्त न हो तो feature फैलाव को प्रोत्साहित कर सकता है |

केंद्रीय तनाव साझा संगति बनाम टीम स्वायत्तता और गति है। features को केंद्रीकृत करना दोहराए तर्क और skew को समाप्त करता है, लेकिन हर साझा feature एक interface बन जाता है जिस पर अन्य टीमें निर्भर हैं, जो बदलाव को धीमा करता है। features को सार्वजनिक APIs की तरह मानें: उन्हें version करें, उन्हें स्वामी दें, उन्हें जानबूझकर अप्रचलित करें, और टीमों को प्रायोगिक features को तब तक निजी रखने दें जब तक वे साझा करने लायक न हों।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **घटना समय संग्रहीत करें, प्रसंस्करण समय नहीं।** point-in-time joins केवल तब काम करते हैं जब हर मान वह समय वहन करे जब यह सत्य हुआ।
- **TTLs उपयोग करें।** अपने TTL से पुराने मान को लापता माना जाना चाहिए, training और serving में समान रूप से।
- **परिभाषाओं को version करें।** एक गणना बदलना एक नया feature version बनाता है; पुराने models फिर से प्रशिक्षित होने तक पुराना पढ़ते रहते हैं।
- **सावधानी से backfill करें।** जब आप एक feature जोड़ते हैं, training window के लिए इतिहास गणना करें। ध्यान रखें कि backfilled मानों को उस data का उपयोग नहीं करना चाहिए जो उसके दावा किए घटना समय से बाद आया।
- **ताज़गी और skew की निगरानी करें।** जब materialization पिछड़े तब alert करें, और drift पकड़ने के लिए online feature वितरणों की training वितरणों से तुलना करें।
- **परोसे features log करें।** हर पूर्वानुमान के लिए उपयोग किए सटीक features को log करना आपको अगले model के लिए skew-मुक्त training data देता है।
- **on-demand features अलग रखें।** अनुरोध पर ही निर्भर मान (लेनदेन राशि) अनुरोध समय पर गणना किए जाते हैं; केवल पूर्व-गणना aggregates store में आते हैं।
- **embeddings भी फ़िट होते हैं।** पूर्व-गणना user और मद [एम्बेडिंग](../एम्बेडिंग/) एक सामान्य feature प्रकार हैं।

## ज्ञात उपयोग

- ऊबर के Michelangelo platform, 2017 में वर्णित, में एक केंद्रीकृत feature store शामिल था जिसमें टीमें विहित features बनाती और साझा करती हैं, Spark और Hive के ज़रिए query किए एक HDFS data lake में offline data और Cassandra में संग्रहीत पूर्व-गणना online features के साथ।
- फ़ीस्ट ऑफ़लाइन और ऑनलाइन स्टोर, एक रजिस्ट्री, और समय-बिंदु जोड़ वाला एक ओपन-सोर्स फ़ीचर स्टोर है।
- प्रमुख क्लाउड मशीन लर्निंग प्लेटफ़ॉर्म, गूगल वर्टेक्स एआई, अमेज़न सेजमेकर, और डेटाब्रिक्स सहित, प्रबंधित फ़ीचर स्टोर प्रदान करते हैं।
- टेक्टॉन Michelangelo टीम के सदस्यों द्वारा स्थापित एक व्यावसायिक feature platform प्रदान करता है।

## संबंधित पैटर्न

- [ट्रांसफ़ॉर्म (ML)](../ट्रांसफ़ॉर्म-ml/): preprocessing को model के साथ पैकेज करके सुसंगत रखता है; feature store models में गणना किए features साझा करके ऐसा करता है।
- [ML पाइपलाइन](../ml-पाइपलाइन/): उन training jobs का संचालन करती है जो offline store से पढ़ते हैं।
- [एम्बेडिंग](../एम्बेडिंग/): संग्रहीत feature का एक सामान्य प्रकार।
- [मॉडल वर्ज़निंग](../मॉडल-वर्ज़निंग/): models को उन feature versions से बँधा होना चाहिए जिन पर वे प्रशिक्षित हुए।
- [स्टेटलेस सर्विंग फ़ंक्शन](../स्टेटलेस-सर्विंग-फ़ंक्शन/): online पूर्वानुमान पथ जो online store से पढ़ता है।
- [बैच सर्विंग](../बैच-सर्विंग/): थोक scoring के लिए offline store पढ़ता है।
- [लैम्ब्डा आर्किटेक्चर](../लैम्ब्डा-आर्किटेक्चर/): batch-और-streaming आकार जिसका कई feature pipelines पालन करती हैं।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): online store प्रभावी रूप से नवीनतम feature मानों का एक materialized view है।

## संदर्भ और आगे पढ़ने के लिए

- Valliappa Lakshmanan, Sara Robinson, और Michael Munn, *Machine Learning Design Patterns*, O'Reilly Media, 2020, अध्याय 6, “Reproducibility Design Patterns”। <https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Jeremy Hermann और Mike Del Balso, “Meet Michelangelo: Uber's Machine Learning Platform”, Uber Engineering blog, 2017। <https://www.uber.com/blog/michelangelo-machine-learning-platform/>
- D. Sculley और अन्य, “Hidden Technical Debt in Machine Learning Systems”, Advances in Neural Information Processing Systems 28 (NeurIPS 2015)। <https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Chip Huyen, *Designing Machine Learning Systems*, O'Reilly Media, 2022।
- Feast दस्तावेज़ीकरण। <https://docs.feast.dev/>
- Feast दस्तावेज़ीकरण, “Point-in-time joins”। <https://docs.feast.dev/getting-started/concepts/point-in-time-joins>
- Wikipedia, “Leakage (machine learning)”। <https://en.wikipedia.org/wiki/Leakage_(machine_learning)>
