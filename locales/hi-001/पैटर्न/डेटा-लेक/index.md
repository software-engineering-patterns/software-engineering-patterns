---
title: डेटा लेक
slug: डेटा-लेक
category: data
kind: pattern
summary: कई स्रोतों से कच्चे डेटा को उसके मूल format में सस्ते, स्केलेबल भंडारण में उतारें, और संरचना केवल तब लागू करें जब कोई उसे पढ़े।
aliases:
  - डेटा लेक
  - डेटा झील
  - स्कीमा-ऑन-रीड भंडार
  - एंटरप्राइज़ डेटा लेक
  - Data Lake
  - Schema-on-read store
  - Enterprise data lake
tags:
  - analytics
  - big-data
  - object-storage
  - data-engineering
related:
  - डेटा-लेकहाउस
  - मेडेलियन-आर्किटेक्चर
  - एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म
  - एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड
  - स्टार-स्कीमा
  - डेटा-मेश
  - लैम्ब्डा-आर्किटेक्चर
  - चेंज-डेटा-कैप्चर
---
# डेटा लेक

## सारांश

एक data lake एक केंद्रीय भंडार है जो कई स्रोतों से कच्चा डेटा, संरचित हो या नहीं, उसके मूल format में सस्ते, स्केलेबल भंडारण पर संग्रहीत करता है, जैसे एक वितरित file system या [object storage](https://en.wikipedia.org/wiki/Object_storage)। डेटा पहले लिखा जाता है और बाद में व्याख्या की जाती है: हर उपभोक्ता पढ़ते समय अपना schema लागू करता है (“schema on read”)। lake एक data warehouse की अग्रिम मॉडलिंग का सौदा लचीलेपन और कम ingestion लागत से करता है, और उपयोगी रहने के लिए इसे जान-बूझकर cataloging और शासन चाहिए।

## अन्य नाम

स्कीमा-ऑन-रीड भंडार (schema-on-read store); एंटरप्राइज़ डेटा लेक (enterprise data lake)। एक lake जिसने अपना catalog और स्वामित्व खो दिया है उसे अक्सर एक [data swamp](https://en.wikipedia.org/wiki/Data_swamp) कहा जाता है।

## उद्देश्य

सभी संभावित रूप से उपयोगी डेटा को सस्ते में और पूरी तरह पकड़ें, पहले यह तय किए बिना कि यह किन प्रश्नों का उत्तर देगा, ताकि विश्लेषक, data scientists, और downstream pipelines बाद में इसे खोज, पुनः संसाधित, और मॉडल कर सकें।

## समस्या

एक ride-hailing कंपनी एक क्लासिक [data warehouse](https://en.wikipedia.org/wiki/Data_warehouse) चलाती है। हर नया dataset एक अनुरोध से गुज़रता है: एक इंजीनियर tables डिज़ाइन करता है, एक [एक्सट्रैक्ट, ट्रांसफ़ॉर्म, लोड](../एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड/) job लिखता है, और कुछ भी गिरा देता है जिसके लिए लक्ष्य schema में जगह नहीं। driver app से GPS pings (प्रति दिन अरबों), कच्चा clickstream JSON, support chat प्रतिलेख, और भुगतान प्रदाता की दैनिक CSV files सभी या तो “रिपोर्टिंग डेटा नहीं” के रूप में अस्वीकार होते हैं या ऐसे columns में ठूँसे जाते हैं जो विवरण खोते हैं।

फिर data science टीम पिछले वर्ष के सेकंड-दर-सेकंड GPS traces पर एक मूल्य निर्धारण मॉडल प्रशिक्षित करना चाहती है। traces को load करने से पहले प्रति यात्रा एक पंक्ति में aggregate किया गया था, और कच्चे pings हटा दिए गए थे। प्रश्न का उत्तर नहीं दिया जा सकता, और कितना भी SQL विवरण वापस नहीं लाएगा।

warehouse उस मात्रा को रखने के लिए बहुत महँगा भी है। इसका भंडारण और compute युग्मित हैं और मॉडल किए डेटा पर इंटरैक्टिव queries के लिए मूल्यित हैं, पेटाबाइट्स अर्ध-संरचित files बनाए रखने के लिए नहीं जो शायद तिमाही में एक बार पढ़ी जाएँ।

## संदर्भ और प्रभावी कारक

- **अज्ञात भविष्य के प्रश्न।** उपयोगी विश्लेषण अक्सर डेटा एकत्र होने के बाद खोजे जाते हैं। load समय पर विवरण त्यागना दरवाज़े हमेशा के लिए बंद करता है।
- **विविधता।** JSON इवेंट्स, CSV exports, छवियाँ, logs, और डेटाबेस बदलाव streams एक relational schema में फिट नहीं होते।
- **मात्रा और लागत।** एक warehouse में वर्षों का कच्चा इतिहास रखना महँगा है; object storage प्रति terabyte परिमाण का एक क्रम सस्ता है।
- **Ingestion गति।** टीमें एक नया स्रोत आज एकत्र करना शुरू करना चाहती हैं, एक मॉडलिंग project के बाद नहीं।
- **खोजने योग्यता और भरोसा।** बिना catalog, स्वामी, या दस्तावेज़ीकरण वाली कच्ची files जल्दी अनुपयोगी और असुरक्षित हो जाती हैं।
- **सुरक्षा और गोपनीयता।** हर चीज़ की एक केंद्रीय प्रति संवेदनशील डेटा केंद्रित करती है और उसी अनुसार शासित होनी चाहिए।

## समाधान

डेटा संग्रहीत करने को उसे मॉडल करने से अलग करें। हर स्रोत को जैसा है वैसा टिकाऊ, सस्ते भंडारण में ingest करें, स्रोत और आगमन समय द्वारा व्यवस्थित, और एक catalog में दर्ज करें कि क्या उतरा। हर उपभोक्ता को उसे चाहिए schema के साथ कच्ची files पढ़ने दें, ऐसे engines का उपयोग करते हुए जो files को सीधे query कर सकें। lake के downstream क्यूरेटेड, मॉडल किए datasets (warehouse tables सहित) बनाएँ, ताकि वे हमेशा कच्ची प्रति से फिर से बनाए जा सकें।

प्रतिभागी हैं:

- **भंडारण परत**: ऑब्जेक्ट भंडारण (जैसे अमेज़न एस3, एज़्योर डेटा लेक स्टोरेज, गूगल क्लाउड स्टोरेज) या [Apache Hadoop](https://en.wikipedia.org/wiki/Apache_Hadoop) से एचडीएफ़एस जैसा एक वितरित फ़ाइल सिस्टम। सस्ता, टिकाऊ, प्रभावी रूप से असीमित, और गणना से अलग।
- **Ingestion**: batch file drops, streaming sinks, और [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) feeds जो डेटा को असंशोधित उतारते हैं, आमतौर पर एक [एक्सट्रैक्ट, लोड, ट्रांसफ़ॉर्म](../एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म/) मानसिकता के साथ।
- **Zones**: कच्चे (अपरिवर्तनीय landing), साफ़ या मानकीकृत, और क्यूरेटेड डेटा के लिए अलग क्षेत्र। नामकरण भिन्न होता है; [मेडेलियन आर्किटेक्चर](../मेडेलियन-आर्किटेक्चर/) एक लोकप्रिय परंपरा है।
- **कैटलॉग और मेटाडेटा**: डेटासेट, स्कीमा, स्वामियों, विभाजनों, और वंशावली की एक रजिस्ट्री (जैसे हाइव मेटास्टोर, एडब्ल्यूएस ग्लू डेटा कैटलॉग, यूनिटी कैटलॉग)। इसके बिना, lake फ़ाइलों का एक ढेर है।
- **Processing और query engines**: [Apache Spark](https://en.wikipedia.org/wiki/Apache_Spark), Trino, Presto, Hive, और serverless query सेवाएँ जो files को जगह पर पढ़ती हैं।
- **शासन**: access नियंत्रण, encryption, retention नियम, और डेटा वर्गीकरण।

## संरचना

```mermaid
flowchart LR
    subgraph Sources
        A[App events]
        B[Database CDC]
        C[Partner CSV files]
        D[Logs and images]
    end
    subgraph Lake["Object storage"]
        R[(raw zone)]
        S[(standardized zone)]
        K[(curated zone)]
    end
    CAT[[Catalog and lineage]]
    A --> R
    B --> R
    C --> R
    D --> R
    R --> S --> K
    R -.registers.-> CAT
    S -.registers.-> CAT
    K -.registers.-> CAT
    K --> WH[Warehouse and BI]
    S --> DS[Data science notebooks]
    R --> RE[Reprocessing jobs]
```

सब कुछ कच्चे zone से अछूता प्रवेश करता है और वहाँ कभी संपादित नहीं होता। jobs कच्चा डेटा पढ़ते हैं, types और formats ठीक करते हैं, और मानकीकृत zone लिखते हैं, आमतौर पर [Apache Parquet](https://en.wikipedia.org/wiki/Apache_Parquet) जैसे एक columnar format में। क्यूरेटेड datasets विशिष्ट उपयोगों की सेवा करते हैं। हर write catalog में पंजीकृत होता है। क्योंकि कच्चा zone बनाए रखा जाता है, कोई भी downstream dataset तर्क बदलने पर फिर से बनाया जा सकता है।

## उदाहरण

नीचे का TypeScript एक lake का application पक्ष है: एक lander जो कच्चे इवेंट batches को एक पूर्वानुमेय, विभाजित पथ के तहत object storage में लिखता है और उन्हें एक catalog में पंजीकृत करता है, और एक schema-on-read उपभोक्ता जो पढ़ते समय अपने parsing नियम लागू करता है। `ObjectStore` और `Catalog` इंटरफ़ेस एक S3-संगत client और एक metastore का स्थान लेते हैं।

```typescript
import { createHash, randomUUID } from "node:crypto";

interface ObjectStore {
  put(key: string, body: Uint8Array, metadata: Record<string, string>): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  list(prefix: string): Promise<string[]>;
}

interface DatasetRegistration {
  dataset: string;
  zone: "raw" | "standardized" | "curated";
  path: string;
  format: "jsonl" | "csv" | "parquet";
  owner: string;
  containsPersonalData: boolean;
  sourceSystem: string;
  recordCount: number;
  checksum: string;
  ingestedAt: string;
}

interface Catalog {
  register(entry: DatasetRegistration): Promise<void>;
}

class RawLander {
  private readonly encoder = new TextEncoder();

  constructor(
    private readonly store: ObjectStore,
    private readonly catalog: Catalog,
    private readonly owner: string,
  ) {}

  // Writes records exactly as received; no parsing, no dropped fields.
  async land(source: string, dataset: string, records: readonly unknown[], personal: boolean) {
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    const key = `raw/${source}/${dataset}/ingest_date=${day}/${now.getTime()}-${randomUUID()}.jsonl`;
    const body = this.encoder.encode(records.map((r) => JSON.stringify(r)).join("\n"));
    const checksum = createHash("sha256").update(body).digest("hex");

    await this.store.put(key, body, { source, dataset, checksum });
    await this.catalog.register({
      dataset: `${source}.${dataset}`,
      zone: "raw",
      path: key,
      format: "jsonl",
      owner: this.owner,
      containsPersonalData: personal,
      sourceSystem: source,
      recordCount: records.length,
      checksum,
      ingestedAt: now.toISOString(),
    });
    return key;
  }
}

// One consumer's view of the raw GPS data. Another team may read the same files differently.
interface GpsPing {
  driverId: string;
  at: Date;
  lat: number;
  lon: number;
}

function parsePing(line: string): GpsPing | undefined {
  const raw: unknown = JSON.parse(line);
  if (typeof raw !== "object" || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  // Old app versions sent "ts" in seconds; newer ones send "timestamp" in ISO format.
  const at =
    typeof r.timestamp === "string" ? new Date(r.timestamp)
    : typeof r.ts === "number" ? new Date(r.ts * 1000)
    : undefined;
  const lat = Number(r.lat);
  const lon = Number(r.lon ?? r.lng);
  if (!at || typeof r.driver_id !== "string" || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return undefined;
  }
  return { driverId: r.driver_id, at, lat, lon };
}

async function readPings(store: ObjectStore, day: string): Promise<GpsPing[]> {
  const decoder = new TextDecoder();
  const keys = await store.list(`raw/driver-app/gps/ingest_date=${day}/`);
  const pings: GpsPing[] = [];
  for (const key of keys) {
    const text = decoder.decode(await store.get(key));
    for (const line of text.split("\n")) {
      if (!line) continue;
      const ping = parsePing(line);
      if (ping) pings.push(ping);
    }
  }
  return pings;
}

// Usage
async function demo(store: ObjectStore, catalog: Catalog, incoming: unknown[]) {
  const lander = new RawLander(store, catalog, "mobility-data-team");
  await lander.land("driver-app", "gps", incoming, true);

  const pings = await readPings(store, new Date().toISOString().slice(0, 10));
  console.log(`parsed ${pings.length} pings`);
}
```

lander अर्थ के बारे में कोई निर्णय नहीं लेता, जो बात है: कच्ची file में जो कुछ app ने भेजा है वह है, उन fields सहित जिनका अभी कोई उपयोग नहीं करता। उपभोक्ता schema ले जाता है, दो ऐतिहासिक payload formats के ज्ञान सहित। वह लचीलापन ही जोखिम भी है: अगर पाँच टीमें हर एक अपना `parsePing` लिखती हैं, तो वे असहमत होंगी। जैसे ही एक से अधिक उपभोक्ता को इसकी ज़रूरत हो, साझा parsing को एक मानकीकृत zone dataset में बढ़ावा दें।

## कब उपयोग करें

- आपको उच्च-मात्रा, अर्ध-संरचित, या असंरचित डेटा (इवेंट्स, logs, sensor readings, दस्तावेज़, छवियाँ) कम लागत पर बनाए रखना है।
- डेटा के भविष्य के उपयोग अज्ञात हैं, और कच्चा विवरण रखना नए प्रश्नों का उत्तर देने का विकल्प संरक्षित करता है।
- data science और machine learning टीमों को कच्चा, बारीक डेटा चाहिए जिसे एक मॉडल किए warehouse ने aggregate करके हटा दिया होता।
- आप एक फिर से चलाने योग्य कच्ची प्रति चाहते हैं ताकि downstream मॉडल, warehouse tables सहित, तर्क बदलने पर फिर से बनाए जा सकें।
- कई स्रोतों को जल्दी onboard करना है, और मॉडलिंग बाद में आ सकती है।

## कब उपयोग न करें

- आपका डेटा अधिकतर relational, मध्यम आकार का, और अच्छी तरह समझी रिपोर्टिंग के लिए उपयोग होता है। एक [स्टार स्कीमा](../स्टार-स्कीमा/) वाला एक warehouse उसकी बेहतर और कम परिचालन काम के साथ सेवा करता है।
- आप cataloging, स्वामित्व, और access नियंत्रण के लिए कर्मचारी नहीं रख सकते। एक अशासित lake एक दलदल बन जाता है, और अगर उसमें व्यक्तिगत डेटा है तो एक अनुपालन जोखिम।
- उपयोगकर्ताओं को उन्हीं tables पर लेनदेन संबंधी updates, deletes, और संगत समवर्ती reads चाहिए। एक सादे file lake में [ACID](https://en.wikipedia.org/wiki/ACID) गारंटियों की कमी है; एक [डेटा लेकहाउस](../डेटा-लेकहाउस/) पर विचार करें।
- उपभोक्ताओं को कम-latency point lookups या उप-सेकंड प्रतिक्रिया वाले इंटरैक्टिव dashboards चाहिए। कच्ची files उसके लिए indexed नहीं हैं।
- “बस यदि हो तो सब कुछ संग्रहीत करें” प्रश्नगत डेटा के लिए गोपनीयता क़ानून के तहत डेटा न्यूनीकरण दायित्वों से टकराता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बड़ी मात्राओं और लंबे retention के लिए बहुत सस्ता भंडारण | catalog और स्वामियों के बिना, डेटा खोजने में असंभव और अविश्वसनीय बनता है |
| कोई भी format स्वीकार करता है; एक स्रोत onboard करना तेज़ है | हर उपभोक्ता को कच्चे formats समझने होंगे; schema तर्क दोहराया जाता है |
| कच्चा इतिहास पूर्ण पुनः संसाधन की अनुमति देता है | सादी files पर कोई अंतर्निहित transactions, updates, या deletes नहीं |
| भंडारण और compute स्वतंत्र रूप से स्केल होते हैं | query प्रदर्शन file layout, formats, और partitioning अनुशासन पर निर्भर करता है |
| data science और ML की सीधे सेवा करता है | संवेदनशील डेटा केंद्रित करता है; file स्तर पर access नियंत्रण मोटा है |

केंद्रीय तनाव निर्णय स्थगित करने और डेटा को उपयोगी बनाने के बीच है। schema on read लिखते समय मुक्तिदायक और पढ़ते समय महँगा है: हर प्रश्न कच्चे डेटा की व्याख्या की लागत फिर से चुकाता है, और हर टीम उसकी अलग व्याख्या कर सकती है। सफल lakes कच्चे zone को एक अपरिवर्तनीय archive के रूप में रखते हैं और जल्दी से थोड़ी संख्या में मानकीकृत, दस्तावेज़ित, स्वामित्व वाले datasets की ओर धकेलते हैं जिन्हें इसके बजाय अधिकांश लोग पढ़ते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कच्चे zone को append-only बनाएँ।** उतरी files को कभी संपादित न करें। सुधार नई files के रूप में उतरते हैं; downstream jobs तय करते हैं कि कौन सा version जीतता है।
- **छँटाई के लिए पथ डिज़ाइन करें।** तारीख़ और स्रोत (`ingest_date=2026-12-11`) द्वारा विभाजित करें ताकि engines अप्रासंगिक files छोड़ सकें। लाखों छोटी files से बचें; बाद के zones में उन्हें संकुचित करें।
- **जल्दी columnar formats में बदलें।** मानकीकृत zone में Parquet या ORC, JSON या CSV की तुलना में भंडारण और scan लागत नाटकीय रूप से घटाते हैं।
- **सब कुछ पंजीकृत करें।** catalog को बायपास करने वाले writes अनाथ डेटा बनाते हैं। पंजीकरण को landing कोड का हिस्सा बनाएँ, जैसा उदाहरण में, और [data lineage](https://en.wikipedia.org/wiki/Data_lineage) दर्ज करें।
- **landing पर संवेदनशील डेटा वर्गीकृत करें।** आगमन पर व्यक्तिगत डेटा tag करें, उसे encrypt करें, और योजना बनाएँ कि आप अपरिवर्तनीय भंडारण में विलोपन अनुरोधों का सम्मान कैसे करेंगे (उदाहरण के लिए व्यक्तिगत fields को अलग, हटाने योग्य files में रखकर या crypto-shredding द्वारा)।
- **प्रति zone retention सेट करें।** कच्चा एक archive भंडारण tier में वर्षों रखा जा सकता है; मध्यवर्ती zones छोटे हो सकते हैं।

## ज्ञात उपयोग

- जेम्स Dixon, तब Pentaho के CTO, ने 2010 के एक blog post में “data lake” शब्द गढ़ा, इसे “data mart” से विपरीत करते हुए, जिसकी उन्होंने बोतलबंद पानी से तुलना की।
- एचडीएफ़एस और Hive वाले Hadoop clusters enterprise data lakes की पहली लहर थे; अधिकांश तब से cloud object storage में चले गए।
- अमेज़न एस3 के साथ एडब्ल्यूएस लेक फ़ॉर्मेशन और ग्लू, एज़्योर डेटा लेक स्टोरेज जेन2, और बिगलेक के साथ गूगल क्लाउड स्टोरेज सामान्य क्लाउड निर्माण खंड हैं।

## संबंधित पैटर्न

- [डेटा लेकहाउस](../डेटा-लेकहाउस/): lake भंडारण के ऊपर लेनदेन संबंधी table formats और warehouse सुविधाएँ जोड़ता है, lake के सबसे कमज़ोर बिंदुओं को ठीक करता हुआ।
- [मेडेलियन आर्किटेक्चर](../मेडेलियन-आर्किटेक्चर/): एक lake या lakehouse के अंदर zones के लिए एक नामकरण और परत परंपरा।
- [एक्सट्रैक्ट, लोड, ट्रांसफ़ॉर्म](../एक्सट्रैक्ट-लोड-ट्रांसफ़ॉर्म/): वह loading शैली जो एक lake का तात्पर्य है, जहाँ कच्चा डेटा पहले उतरता है और बाद में रूपांतरित होता है।
- [एक्सट्रैक्ट, ट्रांसफ़ॉर्म, लोड](../एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड/): warehouse-शैली विकल्प जो डेटा को संग्रहीत करने से पहले आकार देता है।
- [स्टार स्कीमा](../स्टार-स्कीमा/): lake से बने क्यूरेटेड, query-तैयार datasets के लिए एक सामान्य आकार।
- [डेटा मेश](../डेटा-मेश/): केंद्रीय lake टीम के एक bottleneck बनने का एक संगठनात्मक उत्तर, domain द्वारा स्वामित्व वितरित करता हुआ।
- [लैम्ब्डा आर्किटेक्चर](../लैम्ब्डा-आर्किटेक्चर/): अक्सर batch परत के लिए lake को अपने अपरिवर्तनीय master dataset के रूप में उपयोग करता है।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): परिचालन डेटाबेस बदलावों को कच्चे zone में भरने का एक मानक तरीक़ा।

## संदर्भ और आगे पढ़ने के लिए

- James Dixon, “Pentaho, Hadoop, and Data Lakes”, 2010। <https://jamesdixon.wordpress.com/2010/10/14/pentaho-hadoop-and-data-lakes/>
- Martin Fowler, “DataLake”, martinfowler.com, 2015। <https://martinfowler.com/bliki/DataLake.html>
- Microsoft, “What is a data lake?”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/data-guide/scenarios/data-lake>
- Amazon Web Services, “What is a data lake?”। <https://aws.amazon.com/what-is/data-lake/>
- Joe Reis और Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 10 वितरित file systems में कच्चा डेटा संग्रहीत करने और बाद में उसकी व्याख्या करने पर चर्चा करता है। <https://dataintensive.net/>
- Michael Armbrust, Ali Ghodsi, Reynold Xin, और Matei Zaharia, “Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics”, CIDR 2021। दो-स्तरीय lake और warehouse व्यवस्थाओं की समस्याओं का वर्णन करता है। <https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Wikipedia, “Data lake”। <https://en.wikipedia.org/wiki/Data_lake>
