---
title: मेडेलियन आर्किटेक्चर
slug: मेडेलियन-आर्किटेक्चर
category: data
kind: pattern
summary: lake या lakehouse डेटा को bronze (कच्चा), silver (साफ़ और conformed), और gold (व्यवसाय-तैयार) परतों में व्यवस्थित करें, हर परत केवल अपने पहले वाली से बनी।
aliases:
  - मेडैलियन आर्किटेक्चर
  - पदक आर्किटेक्चर
  - मल्टी-हॉप आर्किटेक्चर
  - ब्रॉन्ज़ सिल्वर गोल्ड परतें
  - Medallion Architecture
  - Multi-hop architecture
  - Bronze
  - silver
  - gold layers
tags:
  - data-engineering
  - lakehouse
  - data-quality
  - pipelines
related:
  - डेटा-लेकहाउस
  - डेटा-लेक
  - पाइप-और-फ़िल्टर
  - स्टार-स्कीमा
  - एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म
  - डेटा-वॉल्ट
  - चेंज-डेटा-कैप्चर
  - क्वारंटीन
---
# मेडेलियन आर्किटेक्चर

## सारांश

medallion आर्किटेक्चर विश्लेषणात्मक डेटा को बढ़ती गुणवत्ता की तीन परतों में व्यवस्थित करता है। bronze कच्चा डेटा ठीक वैसा रखता है जैसा वह आया, silver ऐसा डेटा रखता है जो मान्य, deduplicated, और साफ़ entities में conformed किया गया है, और gold dashboards या machine learning features जैसे विशिष्ट उपयोगों के लिए बनी व्यवसाय-स्तरीय tables रखता है। हर परत अपने पहले वाली से गणना की जाती है, इसलिए आप हमेशा एक संख्या को उसके कच्चे स्रोत तक ट्रेस कर सकते हैं और तर्क बदलने पर एक परत फिर से बना सकते हैं।

## अन्य नाम

मल्टी-हॉप आर्किटेक्चर (multi-hop architecture); ब्रॉन्ज़, सिल्वर, और गोल्ड परतें। पुराने lake डिज़ाइन यही विचार दूसरे नामों से उपयोग करते हैं: कच्चे, मानकीकृत या साफ़, और क्यूरेटेड zones; या landing, staging, और presentation।

## उद्देश्य

एक [डेटा लेक](../डेटा-लेक/) या [डेटा लेकहाउस](../डेटा-लेकहाउस/) में हर dataset को उसकी गुणवत्ता और उद्देश्य के अनुसार एक स्पष्ट जगह दें, डेटा पकड़ने, साफ़ करने, और परोसने की चिंताओं को अलग करें, और स्रोत record से रिपोर्ट की गई संख्या तक के पथ को स्पष्ट और पुनः उत्पन्न करने योग्य बनाएँ।

## समस्या

एक ऑनलाइन किराना कंपनी के पास एक lakehouse है जो बिना योजना के बढ़ा। ऑर्डर इवेंट्स `orders` नामक एक table में उतरते हैं। एक job उन्हें `orders_clean` में साफ़ करता है, दूसरी टीम अलग deduplication नियमों के साथ `orders_v2` लिखती है, और finance dashboard `orders_final_fixed` पढ़ता है, जो कच्चे इवेंट्स को एक हाथ से बनाए रखी उत्पाद सूची के साथ जोड़ता है। जब एक भुगतान प्रदाता एक दिन के webhooks फिर से भेजता है, तो dashboard में राजस्व 4% उछलता है और कोई नहीं बता सकता कि किस table ने दोहराव पेश किए।

हर टीम उसी कच्चे डेटा को अपने तरीक़े से साफ़ करती है, इसलिए “कल का शुद्ध राजस्व” के तीन उत्तर हैं। जब सफ़ाई तर्क में एक bug ठीक होता है, तो downstream सब कुछ फिर से गणना करने का कोई स्पष्ट तरीक़ा नहीं, क्योंकि कोई नहीं जानता कि क्या किस पर निर्भर करता है। और क्योंकि कुछ jobs ने कच्ची tables को जगह पर अधिलेखित किया, पिछले वसंत के मूल payloads चले गए।

## संदर्भ और प्रभावी कारक

- **ट्रेस करने योग्यता।** auditors और विश्लेषकों को एक रिपोर्ट की गई संख्या को स्रोत records तक समझाना होता है।
- **पुनः संसाधन।** सफ़ाई और व्यावसायिक तर्क बदलेंगे; आपको उन स्रोतों से फिर से निकाले बिना पुनः गणना करने में सक्षम होना चाहिए जिनके पास शायद अब डेटा न हो।
- **साझा सफ़ाई बनाम स्थानीय आवश्यकताएँ।** deduplication, type सुधार, और key अनुरूपता एक बार होनी चाहिए, जबकि व्यावसायिक aggregations प्रति उपभोक्ता भिन्न होते हैं।
- **ताज़गी बनाम लागत।** हर अतिरिक्त परत latency, भंडारण, और compute जोड़ती है।
- **स्वामित्व।** platform टीमें ingestion की स्वामी होती हैं; domain या analytics टीमें व्यावसायिक परिभाषाओं की।
- **सरलता।** एक नामकरण परंपरा जिसे हर कोई समझता है एक परिष्कृत योजना को हराती है जिसका केवल उसका लेखक पालन करता है।

## समाधान

tables को तीन परतों में बाँटें और एक-तरफ़ा प्रवाह लागू करें: bronze से silver से gold।

- **Bronze (कच्चा)।** स्रोत डेटा की append-only प्रतियाँ, ingestion metadata (load समय, स्रोत file या offset, batch पहचानकर्ता) के साथ। schema स्रोत का schema है, संभवतः एक कच्चे string या अर्ध-संरचित column के रूप में संग्रहीत। यहाँ कुछ भी गिराया या ठीक नहीं किया जाता, इसलिए bronze आपका फिर से चलाने योग्य इतिहास है।
- **Silver (साफ़ और conformed)।** उचित types में parse किया, मान्य, deduplicated, और conformed keys से जोड़ा डेटा, ताकि हर table एक साफ़ व्यावसायिक entity या इवेंट दर्शाए: ग्राहक, ऑर्डर, भुगतान। अमान्य records ग़ायब होने के बजाय एक quarantine table में जाते हैं। silver वह है जहाँ अधिकांश पुनः उपयोग योग्य तर्क रहता है, और जहाँ [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) streams वर्तमान-स्थिति tables में merge होती हैं।
- **Gold (व्यवसाय-तैयार)।** उपभोग के लिए आकार दी tables: aggregates, BI के लिए [स्टार स्कीमा](../स्टार-स्कीमा/), machine learning के लिए feature tables, और दूसरी टीमों के लिए डेटा उत्पाद। gold “शुद्ध राजस्व” जैसी व्यावसायिक परिभाषाओं को एक जगह encode करता है।

परतें dataset स्तर पर [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) की एक pipeline हैं। हर hop एक job है, batch या streaming, जो केवल पिछली परत से पढ़ता है और अगली में idempotently लिखता है।

## संरचना

```mermaid
flowchart LR
    S1[Order service CDC] --> B1
    S2[Payment webhooks] --> B2
    S3[Product catalog export] --> B3
    subgraph Bronze
        B1[(bronze.order_events)]
        B2[(bronze.payment_events)]
        B3[(bronze.catalog_files)]
    end
    subgraph Silver
        O[(silver.orders)]
        P[(silver.payments)]
        C[(silver.products)]
        Q[(silver.quarantine)]
    end
    subgraph Gold
        G1[(gold.daily_revenue)]
        G2[(gold.fact_order_line)]
        G3[(gold.customer_features)]
    end
    B1 --> O
    B2 --> P
    B3 --> C
    B1 -.invalid.-> Q
    B2 -.invalid.-> Q
    O --> G1
    P --> G1
    O --> G2
    C --> G2
    O --> G3
```

स्रोत bronze में एक-से-एक उतरते हैं; इस hop पर कोई व्यावसायिक तर्क नहीं। silver तक का hop प्रति-entity सफ़ाई लागू करता है और अस्वीकृतियों को quarantine में भेजता है। gold तक का hop silver entities को उपभोक्ता-आकार की tables में जोड़ता और aggregate करता है। तीर कभी पीछे नहीं जाते और कभी silver को नहीं छोड़ते: bronze से सीधे बनी एक gold table परतबंदी के क्षय का पहला संकेत है।

## उदाहरण

नीचे का TypeScript भुगतान webhooks के लिए तीन hops चलाता है। एक `Table` इंटरफ़ेस lakehouse tables का स्थान लेता है (production में, Spark या एक SQL engine द्वारा लिखी Delta या Iceberg tables)। bronze लेखक payloads को अछूता संग्रहीत करता है, silver job parse, मान्य, deduplicate, और quarantine करता है, और gold job मुद्रा द्वारा दैनिक राजस्व aggregate करता है।

```typescript
interface Table<Row> {
  append(rows: readonly Row[]): Promise<void>;
  /** Replaces rows whose key matches; inserts the rest. */
  merge(rows: readonly Row[], key: (r: Row) => string): Promise<void>;
  /** Replaces one partition atomically. */
  overwritePartition(partition: string, rows: readonly Row[]): Promise<void>;
  read(filter?: (r: Row) => boolean): Promise<Row[]>;
}

interface BronzePayment {
  payload: string;     // raw JSON as received
  source: string;
  ingestedAt: string;
  batchId: string;
}

interface SilverPayment {
  paymentId: string;
  orderId: string;
  amountMinor: number; // integer cents to avoid float drift
  currency: string;
  status: "captured" | "refunded";
  occurredOn: string;  // YYYY-MM-DD
  sourceBatchId: string;
}

interface QuarantineRow {
  layer: "silver";
  table: string;
  reason: string;
  payload: string;
  batchId: string;
}

interface GoldDailyRevenue {
  day: string;
  currency: string;
  netRevenueMinor: number;
  payments: number;
}

async function landBronze(bronze: Table<BronzePayment>, payloads: string[], batchId: string) {
  const ingestedAt = new Date().toISOString();
  await bronze.append(payloads.map((payload) => ({ payload, source: "psp-webhook", ingestedAt, batchId })));
}

function toSilver(row: BronzePayment): SilverPayment | string {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(row.payload) as Record<string, unknown>;
  } catch {
    return "unparseable JSON";
  }
  const { id, order_id, amount, currency, type, created_at } = data;
  if (typeof id !== "string" || typeof order_id !== "string") return "missing identifiers";
  if (typeof amount !== "number" || !Number.isInteger(amount)) return "amount must be integer minor units";
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return "invalid currency";
  if (type !== "payment.captured" && type !== "payment.refunded") return `unsupported type ${String(type)}`;
  if (typeof created_at !== "string" || Number.isNaN(Date.parse(created_at))) return "invalid timestamp";
  return {
    paymentId: id,
    orderId: order_id,
    amountMinor: amount,
    currency,
    status: type === "payment.captured" ? "captured" : "refunded",
    occurredOn: created_at.slice(0, 10),
    sourceBatchId: row.batchId,
  };
}

async function refineSilver(
  bronze: Table<BronzePayment>,
  silver: Table<SilverPayment>,
  quarantine: Table<QuarantineRow>,
  batchId: string,
) {
  const raw = await bronze.read((r) => r.batchId === batchId);
  const clean = new Map<string, SilverPayment>(); // dedupes webhook redeliveries
  const rejects: QuarantineRow[] = [];
  for (const row of raw) {
    const result = toSilver(row);
    if (typeof result === "string") {
      rejects.push({ layer: "silver", table: "payments", reason: result, payload: row.payload, batchId });
    } else {
      clean.set(`${result.paymentId}:${result.status}`, result);
    }
  }
  await silver.merge([...clean.values()], (p) => `${p.paymentId}:${p.status}`);
  await quarantine.append(rejects);
  return { accepted: clean.size, rejected: rejects.length };
}

async function buildGold(silver: Table<SilverPayment>, gold: Table<GoldDailyRevenue>, day: string) {
  const payments = await silver.read((p) => p.occurredOn === day);
  const byCurrency = new Map<string, GoldDailyRevenue>();
  for (const p of payments) {
    const agg = byCurrency.get(p.currency) ?? { day, currency: p.currency, netRevenueMinor: 0, payments: 0 };
    agg.netRevenueMinor += p.status === "captured" ? p.amountMinor : -p.amountMinor;
    agg.payments += 1;
    byCurrency.set(p.currency, agg);
  }
  // Recomputing the whole day keeps the hop idempotent.
  await gold.overwritePartition(day, [...byCurrency.values()]);
}

// Usage: one micro-batch through all three layers.
async function runPaymentsPipeline(
  tables: {
    bronze: Table<BronzePayment>;
    silver: Table<SilverPayment>;
    quarantine: Table<QuarantineRow>;
    gold: Table<GoldDailyRevenue>;
  },
  webhookPayloads: string[],
) {
  const batchId = crypto.randomUUID();
  await landBronze(tables.bronze, webhookPayloads, batchId);
  const stats = await refineSilver(tables.bronze, tables.silver, tables.quarantine, batchId);
  const affectedDays = new Set(
    (await tables.silver.read((p) => p.sourceBatchId === batchId)).map((p) => p.occurredOn),
  );
  for (const day of affectedDays) await buildGold(tables.silver, tables.gold, day);
  console.log(`batch ${batchId}: ${stats.accepted} accepted, ${stats.rejected} quarantined`);
}
```

हर hop का एक काम है। bronze कभी कुछ अस्वीकार नहीं करता, इसलिए एक विकृत webhook की जाँच और उसे फिर से चलाया जा सकता है। silver भुगतान और status पर keyed एक merge के साथ फिर से भेजे webhooks को deduplicate करता है, जो ठीक वह bug है जिसने समस्या कहानी में राजस्व बढ़ाया। gold पूरे दिन partitions की पुनः गणना करता है, इसलिए silver सुधार के बाद इसे फिर से चलाना दोहरी गिनती के बजाय सुधारा उत्तर देता है।

## कब उपयोग करें

- आप कई स्रोतों और उपभोक्ताओं के साथ एक lake या lakehouse चलाते हैं और कच्चा, साफ़, और व्यावसायिक डेटा कहाँ रहता है इसके लिए एक साझा परंपरा चाहिए।
- आपको audit या debugging के लिए रिपोर्ट किए आँकड़ों से कच्चे स्रोत records तक lineage चाहिए।
- सफ़ाई और अनुरूपता तर्क कई उपभोक्ताओं द्वारा साझा है और एक बार लिखा जाना चाहिए।
- आप व्यावसायिक नियमों के बदलने की अपेक्षा करते हैं और बनाए रखे कच्चे इतिहास से downstream tables फिर से बनाना चाहते हैं।
- टीमों को एक स्पष्ट स्वामित्व सीमा चाहिए, उदाहरण के लिए एक platform टीम bronze और silver की स्वामी और domain टीमें gold की।

## कब उपयोग न करें

- आपके पास एक स्रोत और एक dashboard है। तीन परतें थोड़े लाभ के लिए jobs और tables को तिगुना करती हैं; एक अकेला transformation चरण पर्याप्त है।
- latency आवश्यकताएँ उप-सेकंड हैं। हर hop देरी जोड़ता है; सीधे परिणाम परोसने वाली एक [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/) pipeline बेहतर फिट है।
- परतें औपचारिक होंगी। अगर silver नाम बदले columns के साथ bronze की एक प्रति है, तो उसके लिए भुगतान करने के बजाय उसे हटा दें।
- आपका संगठन पहले से एक अलग, काम करती परतबंदी उपयोग करता है (उदाहरण के लिए [डेटा वॉल्ट](../डेटा-वॉल्ट/) से एक raw vault, business vault, और marts)। परतों का नाम bronze, silver, और gold करना कुछ नहीं जोड़ता।
- सख़्त डेटा न्यूनीकरण नियम कच्चे व्यक्तिगत डेटा को अनिश्चित काल तक बनाए रखने से मना करते हैं, और आपके पास bronze को समाप्त या redact करने की कोई योजना नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| dataset स्थान के लिए स्पष्ट, व्यापक रूप से समझी परंपरा | हर प्रति के लिए अतिरिक्त भंडारण और compute |
| कच्चा इतिहास पूर्ण replay और पुनर्निर्माण सक्षम करता है | प्रति hop जोड़ी latency |
| सफ़ाई तर्क साझा है और silver में एक बार परखा जाता है | परतें इस बारे में कुछ नहीं कहतीं कि उनके अंदर डेटा कैसे मॉडल करें |
| gold संख्याओं से bronze records तक lineage | अंधानुकरण आसान: परतें बिना उद्देश्य के बढ़ती हैं (“platinum”, “silver-2”) |
| प्रवाह के साथ गुणवत्ता पूर्वानुमेय रूप से सुधरती है | बनाया रखा कच्चा डेटा गोपनीयता और retention दायित्व बढ़ाता है |

केंद्रीय तनाव संरचना और ओवरहेड के बीच है। तीन परतें एक समझदार डिफ़ॉल्ट हैं क्योंकि वे उन चिंताओं को अलग करती हैं जो वास्तव में भिन्न हैं: पकड़ना, अनुरूपता, और उपभोग। यांत्रिक रूप से लागू करने पर वे ओवरहेड बनती हैं। परतों को अनिवार्य प्रतियों के बजाय गुणवत्ता अनुबंधों के रूप में मानें (bronze पूर्ण है, silver सही है, gold सार्थक है), और जहाँ एक अनुबंध कुछ नहीं जोड़ता वहाँ hops छोड़ें या मिलाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **bronze को append-only और पूर्ण रखें।** मूल payload संग्रहीत करें, भले ही आप कुछ columns parse भी करें। स्रोत offsets या file नाम दर्ज करें ताकि एक bronze पंक्ति को उसके मूल तक ट्रेस किया जा सके।
- **हर hop को idempotent बनाएँ।** silver में प्राकृतिक पहचानकर्ताओं पर keyed merges और gold में partition अधिलेखन उपयोग करें। विफलताओं के बाद फिर से चलाना तब नियमित बनता है।
- **quarantine करें, गिराएँ नहीं।** अमान्य records कारण के साथ एक [क्वारंटीन](../क्वारंटीन/) table में जाते हैं, और कोई उसकी समीक्षा का स्वामी है। quarantine दर को एक [data quality](https://en.wikipedia.org/wiki/Data_quality) metric के रूप में ट्रैक करें।
- **सीमाओं पर डेटा गुणवत्ता जाँचें रखें।** silver और gold लिखते समय अपेक्षाओं (गैर-null keys, वैध सीमाएँ, referential अखंडता) का दावा करें, और उल्लंघनों पर विफल हों या चेतावनी दें।
- **परतों के अंदर मॉडल करें।** medallion आर्किटेक्चर प्रवाह के बारे में है, मॉडलिंग के बारे में नहीं। gold में [स्टार स्कीमा](../स्टार-स्कीमा/) या चौड़ी tables उपयोग करें, और silver में [डेटा वॉल्ट](../डेटा-वॉल्ट/) या सामान्यीकृत entities पर विचार करें।
- **वृद्धिशील रूप से संसाधित करें।** सब कुछ फिर से scan करने के बजाय केवल नया bronze डेटा (batch, offset, या change feed द्वारा) पढ़ें, और एक पूर्ण पुनर्निर्माण करने की क्षमता रखें।
- **विलोपन की योजना बनाएँ।** गोपनीयता deletes को तीनों परतों तक पहुँचना होगा। व्यक्तिगत डेटा को कुछ प्रसिद्ध columns और tables में रखें ताकि वह मिल सके।

## ज्ञात उपयोग

- डेटाब्रिक्स medallion आर्किटेक्चर को lakehouse डेटा के लिए अपने अनुशंसित डिज़ाइन पैटर्न के रूप में दस्तावेज़ित करता है, और उसकी Lakeflow Declarative Pipelines (पहले Delta Live Tables) आमतौर पर इसी तरह व्यवस्थित होती हैं।
- माइक्रोसॉफ़्ट Fabric OneLake lakehouses के लिए medallion पैटर्न की अनुशंसा करता है, प्रति परत अलग lakehouses या workspaces पर मार्गदर्शन के साथ।
- माइक्रोसॉफ़्ट Learn पर Azure Databricks दस्तावेज़ीकरण उन्हीं परतों और उनकी अपेक्षाओं का वर्णन करता है।

## संबंधित पैटर्न

- [डेटा लेकहाउस](../डेटा-लेकहाउस/): वह platform जिस पर medallion आर्किटेक्चर सबसे अधिक लागू होता है।
- [डेटा लेक](../डेटा-लेक/): कच्चे, साफ़, और क्यूरेटेड zones का पहले का घर जिसे यह पैटर्न नया नाम देता है और औपचारिक बनाता है।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): प्रवाह का सामान्य आकार; हर hop datasets पर एक filter है।
- [स्टार स्कीमा](../स्टार-स्कीमा/): BI की सेवा करने वाली gold tables के लिए एक विशिष्ट मॉडल।
- [डेटा वॉल्ट](../डेटा-वॉल्ट/): एक वैकल्पिक या पूरक परतबंदी, raw vault अक्सर silver में रखा जाता है।
- [एक्सट्रैक्ट, लोड, ट्रांसफ़ॉर्म](../एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म/): वह loading शैली जिसे medallion मानता है: पहले उतारें, platform के अंदर रूपांतरित करें।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): एक सामान्य bronze इनपुट जिसे silver वर्तमान-स्थिति tables में merge करता है।
- [क्वारंटीन](../क्वारंटीन/): जहाँ silver सत्यापन में विफल records जाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Databricks, “What is the medallion lakehouse architecture?”, Databricks दस्तावेज़ीकरण। <https://docs.databricks.com/aws/en/lakehouse/medallion>
- Databricks, “Medallion Architecture”, शब्दावली। <https://www.databricks.com/glossary/medallion-architecture>
- Microsoft, “What is the medallion lakehouse architecture?”, Azure Databricks दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/databricks/lakehouse/medallion>
- Microsoft, “Implement medallion lakehouse architecture in Microsoft Fabric”, Microsoft Learn। <https://learn.microsoft.com/en-us/fabric/onelake/onelake-medallion-lakehouse-architecture>
- Michael Armbrust, Ali Ghodsi, Reynold Xin, और Matei Zaharia, “Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics”, CIDR 2021। <https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Joe Reis और Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022।
- Martin Fowler, “DataLake”, martinfowler.com, 2015। कच्चा डेटा रखने और उससे क्यूरेटेड views बनाने पर चर्चा करता है। <https://martinfowler.com/bliki/DataLake.html>
