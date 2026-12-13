---
title: लैम्ब्डा आर्किटेक्चर
slug: लैम्ब्डा-आर्किटेक्चर
category: data
kind: pattern
summary: एक अपरिवर्तनीय master dataset को दो बार संसाधित करें, एक धीमी, सटीक batch परत और एक तेज़, अनुमानित speed परत के साथ, और query समय पर उनके views को मिलाएँ।
aliases:
  - लैम्ब्डा आर्किटेक्चर
  - लैम्ब्डा
  - Lambda Architecture
  - Lambda
tags:
  - big-data
  - stream-processing
  - batch-processing
  - analytics
related:
  - कप्पा-आर्किटेक्चर
  - स्ट्रीम-प्रोसेसिंग
  - mapreduce
  - इवेंट-सोर्सिंग
  - मटीरियलाइज़्ड-व्यू
  - डेटा-लेक
  - डेटा-लेकहाउस
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
---
# लैम्ब्डा आर्किटेक्चर

## सारांश

Lambda आर्किटेक्चर, Nathan Marz द्वारा वर्णित, दो समानांतर पथों के साथ big data पर परिणामों की गणना करता है। एक batch परत अब तक प्राप्त सभी डेटा के एक अपरिवर्तनीय log से समय-समय पर पूर्ण, सटीक views की पुनः गणना करती है। एक speed परत केवल हाल का डेटा संसाधित करती है, वृद्धिशील रूप से और कम latency के साथ, उन घंटों को कवर करने के लिए जिन तक batch परत अभी नहीं पहुँची। एक serving परत batch view को real-time view के साथ मिलाकर queries का उत्तर देती है।

## अन्य नाम

लैम्ब्डा (Lambda)। नाम का AWS Lambda या प्रोग्रामिंग भाषाओं में lambda expressions से कोई संबंध नहीं, हालाँकि पैटर्न एक फ़ंक्शनल विचार पर निर्भर करता है: हर view सभी डेटा का एक शुद्ध फ़ंक्शन है।

## उद्देश्य

बहुत बड़े, लगातार बढ़ते datasets पर कम-latency उत्तर दें जबकि सिस्टम को मानवीय और सॉफ़्टवेयर त्रुटियों के प्रति मज़बूत रखें, आधिकारिक परिणाम को अपरिवर्तनीय कच्चे डेटा से एक शुद्ध पुनः गणना बनाकर और तेज़, वृद्धिशील, त्रुटि-प्रवण संसाधन को एक छोटी, फेंकने योग्य खिड़की तक सीमित करके।

## समस्या

एक विज्ञापन platform को हर विज्ञापनदाता को दिखाना होगा कि उनके campaigns को पिछले 90 दिनों में, प्रति घंटे, कितने impressions और clicks मिले। traffic लगभग दस लाख इवेंट्स प्रति सेकंड है। विज्ञापनदाता अपेक्षा करते हैं कि आज की संख्याएँ सेकंडों में अपडेट हों, और उनसे उन्हीं संख्याओं से bill किया जाता है, इसलिए योग सही होने चाहिए।

पहले डिज़ाइन ने एक वृद्धिशील stream processor उपयोग किया जो हर इवेंट के लिए एक डेटाबेस में counters अपडेट करता था। यह तेज़ था, और यह ठीक उन तरीक़ों से ग़लत हुआ जिनसे वृद्धिशील सिस्टम ग़लत होते हैं। एक bug वाले deployment ने दो घंटों के लिए clicks की दोहरी गिनती की; दूषित counters की मरम्मत नहीं हो सकी क्योंकि कच्चे इवेंट्स नहीं रखे गए थे। एक network partition ने पुनः प्रयास कराए जो दो बार लागू हुए। हर schema बदलाव को अरबों परिवर्तनशील counters के एक सावधान जगह पर migration की ज़रूरत थी।

एक शुद्ध batch डिज़ाइन, [MapReduce](../mapreduce/) के साथ हर कुछ घंटों में कच्चे logs से सब कुछ फिर से गणना करता हुआ, सही और मरम्मत योग्य होगा लेकिन घंटों पीछे, जिसे उत्पाद स्वीकार नहीं कर सकता।

## संदर्भ और प्रभावी कारक

- **Latency बनाम सहीपन।** उपयोगकर्ता ताज़ा संख्याएँ चाहते हैं; billing सटीक चाहता है।
- **मानवीय दोष सहिष्णुता।** bugs ship होंगे। अगर सत्य की एकमात्र प्रति परिवर्तनशील स्थिति है जिसे एक bug ने दूषित किया, तो recovery असंभव है।
- **पैमाना।** डेटा मात्रा हर query पर सब कुछ फिर से गणना करने को असंभव बनाती है।
- **उस समय की tooling।** जब पैटर्न का वर्णन हुआ (लगभग 2011), [Apache Storm](https://en.wikipedia.org/wiki/Apache_Storm) जैसे stream processors at-least-once वितरण और exactly-once स्थिति या पुनः संसाधन के लिए थोड़ा समर्थन देते थे, जबकि [Apache Hadoop](https://en.wikipedia.org/wiki/Apache_Hadoop) batch jobs विश्वसनीय लेकिन धीमे थे।
- **परिचालन लागत।** हर अतिरिक्त संसाधन पथ को बनाना, deploy करना, निगरानी करना, और दूसरों के साथ संगत रखना होगा।

## समाधान

सिस्टम को एक अपरिवर्तनीय master dataset के इर्द-गिर्द तीन परतों में विभाजित करें।

- **Batch परत।** master dataset संग्रहीत करती है: हर कच्चा इवेंट, append-only, कभी अपडेट नहीं। समय-समय पर [batch processing](https://en.wikipedia.org/wiki/Batch_processing) jobs चलाती है जो batch views को शुरू से फिर से गणना करते हैं, सभी डेटा के शुद्ध फ़ंक्शनों के रूप में। क्योंकि पुनः गणना हर बार कच्चे डेटा से शुरू होती है, एक bug कोड सुधारकर और फिर से चलाकर ठीक होता है।
- **Serving परत।** random reads के लिए batch views को index करती और परोसती है। यह batch परत द्वारा bulk-load होती है और जब एक नया batch view तैयार हो तो परमाणु रूप से बदली जाती है, इसलिए इसे random writes की ज़रूरत नहीं।
- **Speed परत।** उसी इवेंट stream को [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/) के साथ उपभोग करती है और केवल अंतिम पूर्ण batch run से नए डेटा को कवर करने वाले real-time views बनाए रखती है। इसके views वृद्धिशील हैं और अनुमानित हो सकते हैं। जब एक batch run पकड़ लेता है, तो संबंधित speed-परत स्थिति त्याग दी जाती है, इसलिए इसमें कोई भी त्रुटि अल्पकालिक है।

एक query दोनों को मिलाती है: परिणाम = merge(batch view, real-time view)। Marz और Warren की पुस्तक से मूलभूत समीकरण है query = function(all data), batch और speed परतें अलग समय सीमाओं पर उस फ़ंक्शन की गणना करने के दो तरीक़ों के रूप में।

## संरचना

```mermaid
flowchart LR
    E[Event stream] --> M[(Master dataset: immutable, append-only)]
    E --> SL[Speed layer: incremental stream processing]
    M --> BL[Batch layer: recompute views from all data]
    BL --> SV[(Serving layer: batch views)]
    SL --> RT[(Real-time views)]
    Q[Query] --> SV
    Q --> RT
    SV --> MG{Merge}
    RT --> MG
    MG --> A[Answer]
```

हर इवेंट दो जगह जाता है: master dataset में जोड़ा जाता है और speed परत द्वारा संसाधित होता है। batch परत एक अनुसूची पर चलती है; हर run एक horizon timestamp तक पूर्ण views उत्पन्न करता है। speed परत उस horizon के बाद सब कुछ कवर करती है। query समय पर, serving परत horizon तक batch परिणाम लौटाती है और उसके बाद real-time परिणाम जोड़ती है। जब अगला batch run समाप्त होता है, तो horizon आगे बढ़ता है और speed परत वह स्थिति गिराती है जिसकी उसे अब ज़रूरत नहीं।

## उदाहरण

नीचे का TypeScript query-पक्ष तर्क दिखाता है जो Lambda को काम करवाता है, प्रति घंटे campaign clicks गिनने के लिए: एक horizon वाला batch view, एक speed परत जो केवल horizon के बाद के इवेंट्स गिनती है और horizon बढ़ने पर स्थिति समाप्त करती है, और एक query जो उन्हें मिलाती है। batch गणना स्वयं master dataset पर एक Spark या MapReduce job के रूप में चलेगी; यहाँ यह एक शुद्ध फ़ंक्शन है ताकि उसकी भूमिका स्पष्ट हो।

```typescript
interface ClickEvent {
  eventId: string;
  campaignId: string;
  occurredAt: number; // epoch milliseconds
}

type HourKey = `${string}@${number}`; // campaignId@hourStartMs

const HOUR = 3_600_000;
const hourOf = (ms: number): number => Math.floor(ms / HOUR) * HOUR;
const keyOf = (campaignId: string, hourStart: number): HourKey => `${campaignId}@${hourStart}`;

interface BatchView {
  horizon: number; // complete for every event with occurredAt < horizon
  counts: ReadonlyMap<HourKey, number>;
}

/** Batch layer: a pure function of the whole master dataset. Rerun to fix bugs. */
function computeBatchView(masterDataset: Iterable<ClickEvent>, horizon: number): BatchView {
  const seen = new Set<string>();
  const counts = new Map<HourKey, number>();
  for (const e of masterDataset) {
    if (e.occurredAt >= horizon || seen.has(e.eventId)) continue; // exact dedupe
    seen.add(e.eventId);
    const k = keyOf(e.campaignId, hourOf(e.occurredAt));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return { horizon, counts };
}

/** Speed layer: incremental, recent data only, disposable. */
class SpeedLayer {
  private counts = new Map<HourKey, number>();
  private horizon = 0;

  onEvent(e: ClickEvent): void {
    if (e.occurredAt < this.horizon) return; // batch layer already owns this range
    const k = keyOf(e.campaignId, hourOf(e.occurredAt));
    this.counts.set(k, (this.counts.get(k) ?? 0) + 1); // at-least-once: may overcount briefly
  }

  /** Called when a new batch view is published; drops state the batch now covers. */
  advanceHorizon(horizon: number): void {
    this.horizon = horizon;
    for (const k of this.counts.keys()) {
      const hourStart = Number(k.slice(k.lastIndexOf("@") + 1));
      if (hourStart + HOUR <= horizon) this.counts.delete(k);
    }
  }

  countFor(campaignId: string, hourStart: number): number {
    return this.counts.get(keyOf(campaignId, hourStart)) ?? 0;
  }
}

class ServingLayer {
  private view: BatchView = { horizon: 0, counts: new Map() };

  constructor(private readonly speed: SpeedLayer) {}

  publish(view: BatchView): void {
    this.view = view; // atomic swap of the whole batch view
    this.speed.advanceHorizon(view.horizon);
  }

  /** Merge: batch is authoritative before the horizon, speed covers the rest. */
  clicks(campaignId: string, fromHour: number, toHour: number): Map<number, number> {
    const result = new Map<number, number>();
    for (let h = hourOf(fromHour); h <= hourOf(toHour); h += HOUR) {
      const fromBatch = this.view.counts.get(keyOf(campaignId, h)) ?? 0;
      const fromSpeed = h + HOUR > this.view.horizon ? this.speed.countFor(campaignId, h) : 0;
      result.set(h, fromBatch + fromSpeed);
    }
    return result;
  }
}

// Usage
const master: ClickEvent[] = [];
const speed = new SpeedLayer();
const serving = new ServingLayer(speed);

function ingest(e: ClickEvent): void {
  master.push(e);     // in production: append to the data lake
  speed.onEvent(e);   // in production: a stream processor consuming the same topic
}

function nightlyBatch(now: number): void {
  const horizon = hourOf(now); // only whole hours, so each hour has one owner
  serving.publish(computeBatchView(master, horizon));
}

const t0 = Date.UTC(2026, 11, 10, 9);
ingest({ eventId: "e1", campaignId: "winter-sale", occurredAt: t0 + 60_000 });
ingest({ eventId: "e1", campaignId: "winter-sale", occurredAt: t0 + 60_000 }); // duplicate delivery
ingest({ eventId: "e2", campaignId: "winter-sale", occurredAt: t0 + HOUR + 5_000 });

console.log(serving.clicks("winter-sale", t0, t0 + HOUR)); // speed layer: 2 then 1 (overcounted)
nightlyBatch(t0 + HOUR + 10_000);
console.log(serving.clicks("winter-sale", t0, t0 + HOUR)); // batch fixed the first hour: 1 then 1
```

दोहरा वितरण पैटर्न के वादे को लघु रूप में दिखाता है। speed परत पहले घंटे की अधिक गिनती करती है क्योंकि वह पूरे इतिहास में सटीक deduplication वहन नहीं कर सकती। जब batch run उस घंटे को पार करता है, तो batch view की सटीक गिनती उसे बदलती है, और speed परत अपनी अब-अनावश्यक स्थिति गिराती है। त्रुटि केवल अगले batch तक जीवित रही।

## कब उपयोग करें

- आपको उसी बड़े dataset पर कम-latency परिणाम और सटीक, पुनः उत्पन्न करने योग्य परिणाम दोनों चाहिए, और आपका streaming stack अपने आप exactly-once, पुनः संसाधित करने योग्य स्थिति नहीं दे सकता।
- कच्चे डेटा से batch पुनः गणना bugs के विरुद्ध आपकी मुख्य रक्षा है, और आप runs के बीच ताज़ा संख्याएँ चाहते हैं।
- batch तर्क पहले से मौजूद है (उदाहरण के लिए एक परिपक्व Spark या SQL pipeline में) और आप नवीनतम घंटों के लिए एक real-time view जोड़ रहे हैं।
- अनुमानित real-time संख्याएँ स्वीकार्य हैं जब तक वे बाद में सुधारी जाएँ, उदाहरण के लिए dashboards जो आज के लिए “अनंतिम” मान दिखाते हैं।

## कब उपयोग न करें

- आपका stream processor exactly-once स्थिति, event-time windows, और एक बनाए रखे log से replay का समर्थन करता है। तब एक अकेला streaming पथ, [कप्पा आर्किटेक्चर](../कप्पा-आर्किटेक्चर/), एक codebase के साथ वही सहीपन देता है।
- batch latency स्वीकार्य है। अगर कुछ घंटे पुराने परिणाम ठीक हैं, तो केवल batch परत चलाएँ।
- टीम एक ही व्यावसायिक तर्क के दो कार्यान्वयन बनाए नहीं रख सकती और उन्हें संगत नहीं रख सकती। batch और speed कोड के बीच विचलन सबसे सामान्य Lambda विफलता है।
- आपका platform एक [डेटा लेकहाउस](../डेटा-लेकहाउस/) है जिसकी tables streaming writes स्वीकार करती हैं और batch reads परोसती हैं; वृद्धिशील संसाधन वाली एक pipeline आमतौर पर दोनों आवश्यकताओं को कवर करती है।
- डेटा मात्राएँ इतनी मामूली हैं कि [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) वाला एक अकेला डेटाबेस queries का जल्दी उत्तर दे सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अपरिवर्तनीय master dataset त्रुटियों को पुनः गणना द्वारा पुनर्प्राप्त करने योग्य बनाता है | वही तर्क दो बार लागू, दो frameworks में, जो अलग भटकते हैं |
| speed परत से कम-latency परिणाम | query समय पर merge तर्क जटिलता और सूक्ष्म सीमा bugs जोड़ता है |
| speed-परत त्रुटियाँ अस्थायी हैं; batch उन्हें अधिलेखित करता है | deploy, निगरानी, स्केल, और भुगतान करने के लिए दो सिस्टम |
| batch views परोसने में सरल हैं (bulk load, कोई random writes नहीं) | real-time संख्याएँ दृश्य रूप से बदल सकती हैं जब batch परिणाम उन्हें बदलते हैं |
| exactly-once गारंटियों की कमी वाले streaming उपकरणों के साथ काम करता है | इसकी मूल प्रेरणा का अधिकांश हिस्सा नए stream processors ने हटा दिया है |

केंद्रीय तनाव पुनः गणना के ज़रिए सहीपन और काम दो बार करने की लागत के बीच है। Lambda ताज़गी और सही उत्तरों तक एक विश्वसनीय पथ दोनों पाने के लिए एक दोहरा कार्यान्वयन स्वीकार करता है। Jay Kreps की 2014 की आलोचना, जिसने Kappa आर्किटेक्चर पेश किया, ने तर्क दिया कि batch पथ केवल इसलिए मौजूद है क्योंकि stream processors कमज़ोर थे, और एक बनाए रखे log को फिर से चलाने में सक्षम एक stream processor दोनों काम कर सकता है। तब से, [Apache Flink](https://en.wikipedia.org/wiki/Apache_Flink) और Spark Structured Streaming जैसे engines ने उस तर्क को मज़बूत बनाया है। Lambda तब उचित रहता है जब आपके पास पहले से एक भरोसेमंद batch pipeline है और आपको ऊपर केवल एक पतली, फेंकने योग्य speed परत चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **व्यावसायिक तर्क साझा करें।** मूल transformations एक बार लिखें और उन्हें दोनों परतों में चलाएँ, उदाहरण के लिए एक framework के साथ जो उसी कोड से batch और streaming का समर्थन करता है (Apache Beam, Spark), या एक घोषणात्मक परिभाषा से दोनों उत्पन्न करके।
- **horizon को सटीक रूप से परिभाषित करें।** batch views को ठीक-ठीक बताना होगा कि वे कौन से इवेंट्स शामिल करते हैं। horizons को पूरी windows से संरेखित करें, जैसा उदाहरण घंटों के साथ करता है, ताकि कोई window परतों के बीच विभाजित न हो।
- **processing time पर event time चुनें।** देर से आए इवेंट्स को सही window में उतरना होगा; batch परत उन्हें स्वाभाविक रूप से संभालती है, और speed परत को उनके लिए एक नीति चाहिए।
- **master dataset को अपरिवर्तनीय और पूर्ण बनाएँ।** कच्चे इवेंट्स संग्रहीत करें, कभी aggregates नहीं। एक [डेटा लेक](../डेटा-लेक/) कच्चा zone या एक लंबे-retention log सामान्य घर है।
- **batch views को परमाणु रूप से बदलें।** एक नया version प्रकाशित करें और पाठकों को उस पर स्विच करें; एक serving view को कभी जगह पर अपडेट न करें।
- **लगातार मिलान करें।** batch के पकड़ने पर speed-परत परिणामों की batch परिणामों से तुलना करें, और विचलन पर चेतावनी दें। वह मापता है कि उपयोगकर्ता अपनी संख्याओं को कितना बदलते देखते हैं।

## ज्ञात उपयोग

- नेथन Marz ने BackType और Twitter में analytics बनाते समय विचार विकसित किए, जहाँ उन्होंने Apache Storm भी बनाया, और उन्हें 2011 के एक blog post और James Warren के साथ पुस्तक *Big Data* में वर्णित किया।
- कई हडूप-युग analytics platforms ने Hadoop या Spark batch jobs को Storm, Samza, या Spark Streaming speed परतों के साथ जोड़ा; Microsoft का Azure Architecture Center Lambda और Kappa आर्किटेक्चर को संदर्भ big data डिज़ाइनों के रूप में वर्णित करता है।
- अपाचे Druid जैसे सिस्टम, जो batch में बने ऐतिहासिक segments को हाल के डेटा के real-time ingestion के साथ जोड़ते हैं, query समय पर उसी batch-साथ-realtime merge का अनुसरण करते हैं।

## संबंधित पैटर्न

- [कप्पा आर्किटेक्चर](../कप्पा-आर्किटेक्चर/): batch परत हटाता है और stream processor के ज़रिए log फिर से चलाकर पुनः संसाधित करता है।
- [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/): वह तकनीक जिसे speed परत उपयोग करती है।
- [MapReduce](../mapreduce/): batch परत के लिए क्लासिक engine।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): application पैमाने पर वही विचार: सत्य के स्रोत के रूप में एक अपरिवर्तनीय इवेंट log, उससे निकाले views के साथ।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): batch और real-time views master dataset पर materialized views हैं।
- [डेटा लेक](../डेटा-लेक/): master dataset के लिए सामान्य भंडार।
- [डेटा लेकहाउस](../डेटा-लेकहाउस/): एक platform जो एक table को streaming और batch परोसने देता है, दो पथों की ज़रूरत घटाता हुआ।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): write मॉडल (अपरिवर्तनीय तथ्यों) को पहले से गणना किए read मॉडलों से भी अलग करता है।

## संदर्भ और आगे पढ़ने के लिए

- Nathan Marz और James Warren, *Big Data: Principles and best practices of scalable realtime data systems*, Manning, 2015। <https://www.manning.com/books/big-data>
- Nathan Marz, “How to beat the CAP theorem”, 2011। <http://nathanmarz.com/blog/how-to-beat-the-cap-theorem.html>
- Jay Kreps, “Questioning the Lambda Architecture”, O'Reilly Radar, 2014। <https://www.oreilly.com/radar/questioning-the-lambda-architecture/>
- Microsoft, “Big data architectures”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/databases/guide/big-data-architectures>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 11 Lambda आर्किटेक्चर और batch और stream processing के एकीकरण पर चर्चा करता है। <https://dataintensive.net/>
- Tyler Akidau, Slava Chernyak, और Reuven Lax, *Streaming Systems*, O'Reilly, 2018।
- Wikipedia, “Lambda architecture”। <https://en.wikipedia.org/wiki/Lambda_architecture>
