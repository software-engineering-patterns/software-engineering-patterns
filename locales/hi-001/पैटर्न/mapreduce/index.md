---
title: MapReduce
slug: mapreduce
category: data
kind: pattern
summary: हर record को key-value जोड़ों में map करके, machines में जोड़ों को key द्वारा समूहित करके, और हर समूह को एक परिणाम में reduce करके एक विशाल dataset को समानांतर में संसाधित करें।
aliases:
  - मैपरिड्यूस
  - मैप-रिड्यूस
  - मैप और रिड्यूस
  - MapReduce
  - Map-Reduce
  - Map and Reduce
tags:
  - batch
  - distributed-systems
  - parallelism
  - big-data
related:
  - फ़ोर्क-जॉइन
  - स्कैटर-गैदर
  - स्ट्रीम-प्रोसेसिंग
  - पाइप-और-फ़िल्टर
  - फ़िक्स्ड-पार्टिशन
  - एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड
  - डेटा-लेक
  - ऑर्केस्ट्रेटर-वर्कर
---
# MapReduce

## सारांश

MapReduce एक machine के लिए बहुत बड़े डेटा पर batch processing के लिए एक प्रोग्रामिंग मॉडल है। आप दो फ़ंक्शन लिखते हैं: `map`, जो हर इनपुट record को शून्य या अधिक key-value जोड़ों में बदलता है, और `reduce`, जो एक key के सभी मान प्राप्त करता है और एक output उत्पन्न करता है। एक framework कई mappers को समानांतर में चलाता है, उनके output को फेंटता है ताकि एक दी गई key का हर मान उसी reducer तक पहुँचे, और आपके लिए partitioning, scheduling, और machine विफलताएँ संभालता है।

## अन्य नाम

मैप-रिड्यूस (Map-Reduce), मैप और रिड्यूस (map and reduce)। नाम फ़ंक्शनल प्रोग्रामिंग के [map](https://en.wikipedia.org/wiki/Map_(higher-order_function)) और [fold](https://en.wikipedia.org/wiki/Fold_(higher-order_function)) ऑपरेशनों से उधार लिया गया है। “MapReduce” Google के मूल सिस्टम और Hadoop कार्यान्वयन का भी नाम है; यह पृष्ठ पैटर्न के बारे में है।

## उद्देश्य

साधारण डेवलपरों को बड़े पैमाने की समानांतर गणनाओं को दो सरल, side-effect-मुक्त फ़ंक्शनों के रूप में व्यक्त करने दें, जबकि framework वितरण, डेटा आवाजाही, और दोष सहिष्णुता का ध्यान रखता है।

## समस्या

एक ऑनलाइन खुदरा विक्रेता एक वितरित file system में दो वर्षों के web server access logs रखता है: हज़ारों संपीड़ित files में लगभग 40 terabytes। merchandising टीम एक सरल प्रश्न पूछती है: हर उत्पाद के लिए, हर दिन कितने अलग आगंतुकों ने उसका पृष्ठ देखा, और उनमें से कितनों ने उसे अपने cart में जोड़ा?

एक machine पर, कुछ सौ megabytes प्रति सेकंड पर 40 terabytes क्रमिक रूप से पढ़ने वाली एक script को कोई गिनती करने से पहले ही दिन लगते हैं। प्रति-उत्पाद, प्रति-दिन आगंतुकों के समूहों को memory में रखना असंभव है। इसलिए टीम एक वितरित प्रोग्राम लिखती है: files को 200 machines में बाँटें, हर एक को स्थानीय रूप से गिनने दें, फिर मिलाएँ। एक सप्ताह के भीतर वे असमान विभाजनों से जूझ रहे हैं, एक machine जो आधे रास्ते मर जाती है और अपनी आंशिक गिनतियाँ खो देती है, एक मिलाने का चरण जो स्वयं एक machine के लिए बहुत बड़ा है, और यह अहसास कि अगले प्रश्न (प्रति श्रेणी शीर्ष referrers) को वही plumbing फिर से लिखनी होगी।

गिनती तर्क बीस पंक्तियाँ है। वितरण, recovery, और डेटा-आवाजाही तर्क हज़ारों है, और यह हर प्रश्न के लिए एक जैसा है।

## संदर्भ और प्रभावी कारक

- **डेटा एक machine से अधिक है।** पढ़ने का समय और memory दोनों आपको काम फैलाने पर मजबूर करते हैं।
- **machines विफल होती हैं।** सैकड़ों nodes पर, एक बहु-घंटे job के दौरान एक विफलता अपेक्षित है, असाधारण नहीं।
- **डेटा हिलाना महँगा है।** network bandwidth स्थानीय disk bandwidth से दुर्लभ है, इसलिए गणना को डेटा तक जाना चाहिए।
- **अधिकांश विश्लेषण एक आकार साझा करते हैं।** प्रति record कुछ निकालें, एक key द्वारा समूहित करें, प्रति समूह aggregate करें।
- **डेवलपर वितरित सिस्टम विशेषज्ञ नहीं हैं।** मॉडल इतना सरल होना चाहिए कि application डेवलपर सही jobs लिखें।
- **throughput latency को हराता है।** batch प्रश्नों के लिए मिनटों या घंटों में परिणाम स्वीकार्य हैं।

## समाधान

गणना को दो उपयोगकर्ता-प्रदत्त, शुद्ध फ़ंक्शनों के रूप में संरचित करें, और एक framework को उन्हें चलाने दें।

- **Map**: `(inputKey, inputValue) -> list of (k2, v2)`। प्रति इनपुट record एक बार कॉल होता है, स्वतंत्र रूप से, इनपुट विभाजनों में समानांतर में।
- **Shuffle**: framework द्वारा किया जाता है। यह map output को key द्वारा विभाजित करता है (आमतौर पर R reducers के लिए `hash(k2) mod R`), हर partition को key द्वारा क्रमबद्ध करता है, और उसे network पर उसके reducer तक ले जाता है।
- **Reduce**: `(k2, list of v2) -> list of output values`। प्रति अलग key एक बार कॉल होता है उस key के लिए उत्सर्जित हर मान के साथ।

दो वैकल्पिक फ़ंक्शन दक्षता सुधारते हैं:

- **Combiner**: एक स्थानीय, प्रति-mapper reduce जो shuffle से पहले पूर्व-aggregate करता है, तब वैध जब reduce ऑपरेशन [associative](https://en.wikipedia.org/wiki/Associative_property) और commutative हो (योग, गिनतियाँ, अधिकतम)।
- **Partitioner**: डिफ़ॉल्ट hash partitioning को अधिलेखित करता है, उदाहरण के लिए एक ग्राहक की सभी keys एक reducer को भेजने के लिए, या एक असमान key स्थान को संतुलित करने के लिए।

framework बाक़ी देता है। एक समन्वयक (Google का शोध-पत्र इसे master कहता है) इनपुट विभाजित करता है, map tasks को उन machines पर निर्धारित करता है जिनमें पहले से डेटा है (data locality), प्रगति ट्रैक करता है, विफल workers से tasks फिर से निष्पादित करता है, और एक job के अंत के पास पिछड़ने वालों के लिए दोहरे “backup” tasks शुरू करता है। क्योंकि map और reduce नियतात्मक और side-effect-मुक्त हैं, एक task फिर से चलाना हमेशा सुरक्षित है, जो इस सरल recovery मॉडल को काम करवाता है।

## संरचना

```mermaid
flowchart LR
    I1[Split 1] --> M1[Map + combine]
    I2[Split 2] --> M2[Map + combine]
    I3[Split 3] --> M3[Map + combine]
    M1 -->|partition 0| R1[Reduce 0]
    M1 -->|partition 1| R2[Reduce 1]
    M2 -->|partition 0| R1
    M2 -->|partition 1| R2
    M3 -->|partition 0| R1
    M3 -->|partition 1| R2
    R1 --> O1[(Output part 0)]
    R2 --> O2[(Output part 1)]
    C[Coordinator] -.schedules, retries.-> M1
    C -.-> R1
```

हर इनपुट विभाजन एक map task को जाता है। हर map task अपना output स्थानीय disk पर R partitions में लिखता है। shuffle में, हर reducer हर mapper से अपना partition खींचता है, उन्हें key द्वारा merge और क्रमबद्ध करता है, और प्रति key एक बार `reduce` कॉल करता है। समन्वयक सब देखता है और किसी भी task को फिर से निर्धारित करता है जिसका worker ग़ायब हो जाता है। output प्रति reducer एक file है।

## उदाहरण

नीचे का TypeScript मॉडल को एक अकेली प्रक्रिया में लागू करता है ताकि चलते हिस्से दिखें: एक सामान्य job परिभाषा, एक runner जो map tasks को समानांतर करता है, एक वैकल्पिक combiner, hash partitioning, और एक shuffle। फिर यह समस्या से उत्पाद-view job परिभाषित करता है। एक वास्तविक cluster पर runner Hadoop, Spark, या एक प्रबंधित सेवा होगा, लेकिन job कोड काफ़ी हद तक वैसा ही दिखेगा।

```typescript
interface MapReduceJob<In, K, V, Out> {
  map(record: In, emit: (key: K, value: V) => void): void;
  combine?(key: K, values: V[]): V;           // must be associative and commutative
  reduce(key: K, values: V[]): Out;
  keyToString(key: K): string;                // stable encoding for partitioning and grouping
}

function hashString(s: string): number {
  let h = 2166136261; // FNV-1a
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export async function runMapReduce<In, K, V, Out>(
  job: MapReduceJob<In, K, V, Out>,
  splits: AsyncIterable<In>[],
  reducers: number,
): Promise<Map<string, Out>> {
  // Map phase: one task per split, run concurrently. Each task returns R partitions.
  const mapOutputs = await Promise.all(splits.map(async (split) => {
    const local = new Map<string, { key: K; values: V[] }>();
    for await (const record of split) {
      job.map(record, (key, value) => {
        const k = job.keyToString(key);
        const group = local.get(k) ?? { key, values: [] };
        group.values.push(value);
        local.set(k, group);
      });
    }
    const partitions: Map<string, { key: K; values: V[] }>[] = Array.from({ length: reducers }, () => new Map());
    for (const [k, group] of local) {
      const values = job.combine ? [job.combine(group.key, group.values)] : group.values;
      partitions[hashString(k) % reducers].set(k, { key: group.key, values });
    }
    return partitions;
  }));

  // Shuffle and reduce: reducer r pulls partition r from every map task.
  const results = new Map<string, Out>();
  for (let r = 0; r < reducers; r++) {
    const merged = new Map<string, { key: K; values: V[] }>();
    for (const partitions of mapOutputs) {
      for (const [k, group] of partitions[r]) {
        const target = merged.get(k) ?? { key: group.key, values: [] };
        target.values.push(...group.values);
        merged.set(k, target);
      }
    }
    for (const k of [...merged.keys()].sort()) {
      const { key, values } = merged.get(k)!;
      results.set(k, job.reduce(key, values));
    }
  }
  return results;
}

// The application job: distinct viewers and add-to-cart conversions per product per day.
interface AccessLogLine { timestamp: string; visitorId: string; path: string; method: string }
type ProductDay = { productId: string; day: string };
type Signal = { viewers: Set<string>; adders: Set<string> };

const productPage = /^\/products\/([A-Za-z0-9-]+)$/;
const addToCart = /^\/cart\/items\/([A-Za-z0-9-]+)$/;

export const productEngagementJob: MapReduceJob<AccessLogLine, ProductDay, Signal, { viewers: number; adders: number; conversion: number }> = {
  map(line, emit) {
    const day = line.timestamp.slice(0, 10);
    const view = line.method === "GET" ? productPage.exec(line.path) : null;
    if (view) emit({ productId: view[1], day }, { viewers: new Set([line.visitorId]), adders: new Set() });
    const add = line.method === "POST" ? addToCart.exec(line.path) : null;
    if (add) emit({ productId: add[1], day }, { viewers: new Set(), adders: new Set([line.visitorId]) });
  },
  combine(_key, values) {
    // Set union is associative and commutative, so local pre-aggregation is safe.
    return values.reduce((acc, v) => ({
      viewers: new Set([...acc.viewers, ...v.viewers]),
      adders: new Set([...acc.adders, ...v.adders]),
    }));
  },
  reduce(key, values) {
    const all = productEngagementJob.combine!(key, values);
    const viewers = all.viewers.size;
    const adders = [...all.adders].filter((v) => all.viewers.has(v)).length;
    return { viewers, adders, conversion: viewers === 0 ? 0 : adders / viewers };
  },
  keyToString: (k) => `${k.productId}|${k.day}`,
};

// Usage
declare function readLogSplit(path: string): AsyncIterable<AccessLogLine>;
const splits = ["logs/2026-12-01/part-000.gz", "logs/2026-12-01/part-001.gz"].map(readLogSplit);
const report = await runMapReduce(productEngagementJob, splits, 8);
console.log(report.get("sofa-oslo-3|2026-12-01"));
```

ध्यान दें कि job लेखक क्या लिखता है: machines, networks, या विफलताओं के किसी ज्ञान के बिना तीन छोटे फ़ंक्शन। combiner सुरक्षित है क्योंकि set union समूहन या क्रम की परवाह नहीं करता। एक क्लासिक कमज़ोरी पर भी ध्यान दें: लोकप्रिय उत्पादों के लिए आगंतुक समूह भेजना महँगा है। production में आप deduplicate करने के लिए पहले job में key के रूप में `(productId, day, visitorId)` उत्सर्जित करेंगे, फिर दूसरे job में गिनेंगे, या HyperLogLog जैसा एक अनुमानित अलग counter उपयोग करेंगे।

## कब उपयोग करें

- आपको ऐसे datasets संसाधित करने हैं जो एक machine के लिए बहुत बड़े हैं, batch में, मिनटों या घंटों में परिणाम के साथ।
- गणना “हर record रूपांतरित करें, key द्वारा समूहित करें, हर समूह aggregate करें” आकार में फिट होती है, जैसे गिनती, indexing, joining, या inverted indexes बनाना।
- काम प्रति record [embarrassingly parallel](https://en.wikipedia.org/wiki/Embarrassingly_parallel) है, और प्रति key aggregation स्वतंत्र रूप से आगे बढ़ सकता है।
- आप commodity machines पर चलाते हैं जहाँ विफलताएँ नियमित हैं और स्वचालित रूप से संभाली जानी चाहिए।
- आप एक सरल, प्रतिबंधित मॉडल चाहते हैं जिसे कई डेवलपर सही ढंग से उपयोग कर सकें।

## कब उपयोग न करें

- आपको कम-latency या सतत परिणाम चाहिए; [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/) उपयोग करें।
- एल्गोरिद्म पुनरावृत्तीय है (graph एल्गोरिद्म, machine learning प्रशिक्षण) और दर्जनों jobs जोड़ेगा जो हर एक disk पर लिखता है; Apache Spark जैसे dataflow engines मध्यवर्ती डेटा memory में रखते हैं और कहीं बेहतर फिट होते हैं।
- डेटा एक machine पर आराम से फिट होता है। एक अकेली प्रक्रिया, या एक columnar डेटाबेस, तेज़ और कहीं सरल होगा।
- आप query को एक warehouse या lakehouse engine के विरुद्ध SQL में व्यक्त कर सकते हैं जो पहले से आपके लिए उसे समानांतर करता है।
- काम को tasks के बीच सूक्ष्म समन्वय या साझा परिवर्तनशील स्थिति चाहिए; एक machine के भीतर [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/) या एक अलग वितरित डिज़ाइन पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक बहुत सरल प्रोग्रामिंग मॉडल के साथ हज़ारों machines तक स्केल होता है | उच्च latency: हर job चरणों के बीच disk writes के साथ एक पूर्ण batch है |
| नियतात्मक tasks फिर से चलाकर स्वचालित दोष सहिष्णुता | पुनरावृत्तीय और बहु-चरण एल्गोरिद्म jobs की लंबी श्रृंखलाएँ बनते हैं |
| गणना को डेटा तक ले जाता है, network bandwidth बचाता हुआ | shuffle महँगा है और key असंतुलन के प्रति संवेदनशील है |
| शुद्ध फ़ंक्शन jobs को परखने और तर्क करने में आसान बनाते हैं | प्रतिबंधात्मक: कई गणनाओं को फिट होने के लिए भद्दे मोड़ चाहिए |
| commodity hardware और सस्ते भंडारण पर काम करता है | व्यवहार में बड़े पैमाने पर उच्च-स्तरीय dataflow और SQL engines द्वारा अधिक्रमित |

केंद्रीय तनाव सरलता बनाम अभिव्यंजकता है। MapReduce सफल हुआ क्योंकि मॉडल इतना प्रतिबंधित है कि एक framework उसमें लिखी किसी भी चीज़ को समानांतर और पुनर्प्राप्त कर सकता है। वही प्रतिबंध बहु-चरण pipelines को भद्दा और धीमा बनाता है, क्योंकि हर चरण अपना output materialize करता है। यही कारण है कि अधिकांश नया काम dataflow engines (Spark, Flink, Apache Beam) या SQL engines उपयोग करता है जो queries को map-जैसे और reduce-जैसे चरणों के graphs में compile करते हैं। पैटर्न उन सिस्टमों के अंदर जीवित रहता है भले ही कोई हाथ से `reduce` फ़ंक्शन न लिखे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **map और reduce को नियतात्मक रखें।** कोई random संख्याएँ, घड़ियाँ, या बाहरी कॉल नहीं जिनके परिणाम बदलते हैं, वरना फिर से निष्पादित tasks अलग output उत्पन्न करेंगे।
- **associative aggregates के लिए combiners उपयोग करें।** वे अक्सर shuffle मात्रा को परिमाण के कई क्रम घटाते हैं।
- **असंतुलन पर नज़र रखें।** एक बहुत गर्म key (एक bot आगंतुक, एक null उत्पाद ID) अधिकांश डेटा एक reducer को भेजती है और job को रोक देती है। छानें, key को salt करें, या एक कस्टम partitioner उपयोग करें।
- **output परमाणु रूप से लिखें।** reducers अस्थायी files में लिखते हैं और सफलता पर नाम बदलते हैं, ताकि एक फिर से प्रयास किया task कभी आंशिक output न छोड़े।
- **jobs को जान-बूझकर जोड़ें।** जटिल pipelines jobs के अनुक्रम बनती हैं; एक orchestrator को उनकी निर्भरताएँ ट्रैक करनी चाहिए, जैसे [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) में।
- **स्थानीय रूप से परखें।** क्योंकि मॉडल शुद्ध है, ऊपर वाले जैसा एक in-memory runner job तर्क के लिए एक उत्कृष्ट test harness बनाता है।

## ज्ञात उपयोग

- गूगल का मूल MapReduce सिस्टम, Jeffrey Dean और Sanjay Ghemawat द्वारा 2004 में वर्णित, जिसे Google ने कई दूसरे कामों के बीच अपना web search index बनाने के लिए उपयोग किया।
- अपाचे Hadoop MapReduce, open-source कार्यान्वयन जिसने HDFS के साथ मिलकर प्रारंभिक big data पारिस्थितिक तंत्र को परिभाषित किया।
- अपाचे Spark, Apache Flink, और Apache Beam मॉडल को operators के graphs में सामान्यीकृत करते हैं जिनमें `map`, `flatMap`, `groupByKey`, और `reduceByKey` शामिल हैं।
- अपाचे CouchDB अपने views परिभाषित करने के लिए map और reduce फ़ंक्शन उपयोग करता है।
- मोंगोडीबी ने एक `mapReduce` command दिया, जिसे बाद में अपनी aggregation pipeline के पक्ष में deprecate किया गया।

## संबंधित पैटर्न

- [फ़ोर्क-जॉइन](../फ़ोर्क-जॉइन/): एक machine पर threads में काम को पुनरावर्ती रूप से विभाजित करता है; MapReduce machines में विभाजित करता है और एक keyed shuffle जोड़ता है।
- [स्कैटर-गैदर](../स्कैटर-गैदर/): कई उत्तरदाताओं को एक अनुरोध भेजता है और उत्तरों को aggregate करता है; MapReduce डेटा विभाजित करता है, अनुरोध नहीं।
- [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/): समन्वयक-और-workers आकार जिसका MapReduce का master और tasks अनुसरण करते हैं।
- [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/): सतत समकक्ष, असीमित डेटा को आते ही संसाधित करता हुआ।
- [फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/): shuffle के hash-mod-R आवंटन के पीछे की partitioning तकनीक।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): संसाधन चरणों को जोड़ने की व्यापक शैली, जिसका बहु-job MapReduce pipelines अनुसरण करती हैं।
- [एक्सट्रैक्ट, ट्रांसफ़ॉर्म, लोड](../एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड/): MapReduce jobs बड़े पैमाने के ETL के लिए एक सामान्य transform engine थे।
- [डेटा लेक](../डेटा-लेक/): वह भंडारण प्रकार जिससे MapReduce jobs आमतौर पर पढ़ते और जिसमें लिखते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Jeffrey Dean और Sanjay Ghemawat, “MapReduce: Simplified Data Processing on Large Clusters”, OSDI 2004। <https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/>
- Jeffrey Dean और Sanjay Ghemawat, “MapReduce: Simplified Data Processing on Large Clusters”, *Communications of the ACM* 51(1), 2008। <https://doi.org/10.1145/1327452.1327492>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 10, “Batch Processing”। <https://dataintensive.net/>
- Tom White, *Hadoop: The Definitive Guide*, चौथा संस्करण, O'Reilly Media, 2015। <https://www.oreilly.com/library/view/hadoop-the-definitive/9781491901687/>
- Jimmy Lin और Chris Dyer, *Data-Intensive Text Processing with MapReduce*, Morgan & Claypool, 2010।
- Matei Zaharia et al., “Resilient Distributed Datasets: A Fault-Tolerant Abstraction for In-Memory Cluster Computing”, NSDI 2012। <https://www.usenix.org/conference/nsdi12/technical-sessions/presentation/zaharia>
- Apache Hadoop, “MapReduce Tutorial”। <https://hadoop.apache.org/docs/stable/hadoop-mapreduce-client/hadoop-mapreduce-client-core/MapReduceTutorial.html>
- Wikipedia, “MapReduce”। <https://en.wikipedia.org/wiki/MapReduce>
