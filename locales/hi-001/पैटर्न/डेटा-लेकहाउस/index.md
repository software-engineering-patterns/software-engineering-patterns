---
title: डेटा लेकहाउस
slug: डेटा-लेकहाउस
category: data
kind: pattern
summary: सस्ते object storage में खुली files पर सीधे एक लेनदेन संबंधी table परत और warehouse सुविधाएँ (schemas, ACID commits, indexing, शासन) रखें, ताकि डेटा की एक प्रति BI और machine learning दोनों की सेवा करे।
aliases:
  - डेटा लेकहाउस
  - लेकहाउस
  - Data Lakehouse
  - Lakehouse
tags:
  - analytics
  - object-storage
  - table-formats
  - data-engineering
related:
  - डेटा-लेक
  - मेडेलियन-आर्किटेक्चर
  - स्टार-स्कीमा
  - लैम्ब्डा-आर्किटेक्चर
  - कप्पा-आर्किटेक्चर
  - चेंज-डेटा-कैप्चर
  - राइट-अहेड-लॉग
  - डेटा-मेश
---
# डेटा लेकहाउस

## सारांश

एक data lakehouse डेटा को कम लागत वाले object storage में खुली columnar files के रूप में संग्रहीत करता है, एक [डेटा लेक](../डेटा-लेक/) की तरह, और एक metadata परत जोड़ता है जो files के समूहों को [ACID](https://en.wikipedia.org/wiki/ACID) transactions, लागू schemas, versioning, और तेज़ queries के लिए आँकड़ों वाली वास्तविक tables में बदलती है। BI dashboards, SQL विश्लेषक, streaming jobs, और machine learning कोड सभी उन्हीं tables को पढ़ते और लिखते हैं, जो दो-स्तरीय आर्किटेक्चर द्वारा बनाए रखी अलग warehouse प्रति को हटाता है।

## अन्य नाम

लेकहाउस (lakehouse)। यह शब्द 2020 में Databricks द्वारा लोकप्रिय हुआ और Armbrust, Ghodsi, Xin, और Zaharia के CIDR 2021 शोध-पत्र में औपचारिक हुआ।

## उद्देश्य

एक data lake के सस्ते, खुले, स्केलेबल भंडारण को छोड़े बिना एक data warehouse की विश्वसनीयता, प्रदर्शन, और शासन पाएँ, ताकि एक संगठन अपने विश्लेषणात्मक डेटा की एक आधिकारिक प्रति एक खुले format में रखे।

## समस्या

एक streaming media कंपनी सामान्य दो-स्तरीय व्यवस्था चलाती है। कच्चे इवेंट्स और डेटाबेस extracts एक object-storage lake में Parquet के रूप में उतरते हैं। हर रात, एक [एक्सट्रैक्ट, ट्रांसफ़ॉर्म, लोड](../एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड/) job dashboards के लिए एक क्यूरेटेड उपसमूह को एक cloud warehouse में कॉपी करता है। data science टीम सीधे lake files पर सिफ़ारिश मॉडल प्रशिक्षित करती है।

दरारें जल्दी दिखती हैं। एक partition फिर से लिखने वाला एक Spark job आधे रास्ते विफल होता है, और छह घंटों के लिए पाठक पुरानी और नई files का मिश्रण देखते हैं। दो jobs एक साथ उसी table में जोड़ते हैं और एक चुपचाप दूसरे के output को अधिलेखित करता है। एक गोपनीयता अनुरोध एक उपयोगकर्ता की पंक्तियाँ हटाने की माँग करता है, जिसका मतलब सैकड़ों files को हाथ से फिर से लिखना है। warehouse प्रति एक दिन पुरानी है, इसलिए dashboards और मॉडल कल रात की देखने की संख्याओं पर असहमत हैं। कंपनी उसी डेटा को दो बार संग्रहीत और शासित करने के लिए भुगतान करती है, access नियमों के दो समूहों के साथ जो अलग भटकते हैं।

lake सस्ता और खुला है लेकिन अविश्वसनीय; warehouse विश्वसनीय है लेकिन महँगा, बंद, और हमेशा पीछे। किसी ने दो सिस्टम बनाए रखना नहीं चुना; यह बस हो गया।

## संदर्भ और प्रभावी कारक

- **object storage पर विश्वसनीयता।** object stores अकेले objects के टिकाऊ writes देते हैं, लेकिन बहु-object transactions नहीं, इसलिए कई files से बनी एक table का कोई परमाणु update नहीं।
- **एक प्रति बनाम विशेषीकृत प्रतियाँ।** हर अतिरिक्त प्रति भंडारण, pipelines, पुरानापन, और शासन प्रयास की लागत लेती है।
- **खुले formats।** टीमें vendor lock-in के बिना Spark, SQL engines, Python, और भविष्य के उपकरणों से उसी डेटा को query करना चाहती हैं।
- **BI प्रदर्शन।** dashboards को warehouse जैसी गति चाहिए, जिसे आँकड़े, file छँटाई, caching, और अच्छी तरह व्यवस्थित files चाहिए।
- **उत्परिवर्तन।** [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) से upserts, देर से सुधार, और गोपनीयता deletes प्रथम-श्रेणी ऑपरेशन होने चाहिए।
- **streaming और batch साथ।** वही table streaming appends स्वीकार करे और batch queries की सेवा करे।

## समाधान

डेटा को object storage पर खुली columnar files (व्यवहार में [Apache Parquet](https://en.wikipedia.org/wiki/Apache_Parquet)) में रखें, और हर table को files के बगल में संग्रहीत एक transaction log या metadata वृक्ष द्वारा परिभाषित करें। log दर्ज करता है कि कौन सी files table के हर version को बनाती हैं। एक commit पहले नई डेटा files लिखता है, फिर परमाणु रूप से एक नई log प्रविष्टि जोड़ता है जो उन्हें संदर्भित करती है। पाठक log से एक version चुनते हैं और केवल उन files को पढ़ते हैं जिन्हें वह सूचीबद्ध करता है, इसलिए वे कभी आधा-अधूरा write नहीं देखते। यह files पर बना [multiversion concurrency control](https://en.wikipedia.org/wiki/Multiversion_concurrency_control) है।

उस परत के ऊपर lakehouse warehouse क्षमताएँ जोड़ता है: schema प्रवर्तन और विकास, पहले के versions तक time travel, data skipping के लिए प्रति-file आँकड़े, compaction और clustering, एक catalog के ज़रिए सूक्ष्म access नियंत्रण, और इन tables पर SQL के लिए अनुकूलित engines।

प्रतिभागी हैं:

- **Object storage**: डेटा files और logs के लिए सस्ता, टिकाऊ भंडारण।
- **खुला table format**: [Delta Lake](https://en.wikipedia.org/wiki/Delta_Lake), [Apache Iceberg](https://en.wikipedia.org/wiki/Apache_Iceberg), या Apache Hudi; log, snapshot, और commit protocol परिभाषित करता है।
- **कैटलॉग**: tables को नाम देता है, उन्हें उनके वर्तमान metadata से map करता है, और अनुमतियाँ लागू करता है (जैसे यूनिटी कैटलॉग, एडब्ल्यूएस ग्लू, अपाचे पोलारिस, हाइव मेटास्टोर)।
- **Engines**: Spark, Trino, Flink, warehouse engines, और Python libraries जो table format के ज़रिए पढ़ती और लिखती हैं।
- **Table सेवाएँ**: पृष्ठभूमि compaction, असंदर्भित files का vacuuming, और आँकड़े संग्रह।

## संरचना

```mermaid
flowchart TB
    subgraph Engines
        BI[SQL and BI engine]
        SP[Spark batch jobs]
        ST[Streaming writer]
        ML[ML and Python]
    end
    CAT[[Catalog and access control]]
    subgraph Storage["Object storage"]
        LOG[(Transaction log: versions 0..n)]
        F1[(Parquet data files)]
    end
    BI --> CAT
    SP --> CAT
    ST --> CAT
    ML --> CAT
    CAT --> LOG
    LOG -->|lists files per version| F1
    TS[Table services: compaction, vacuum] --> LOG
```

हर engine catalog के ज़रिए एक table नाम हल करता है, log से नवीनतम (या एक अनुरोधित) version पढ़ता है, और फिर केवल उन डेटा files को पढ़ता है जिन्हें वह version सूचीबद्ध करता है। लेखक files जोड़ते हैं और फिर अगली log प्रविष्टि बनाने की दौड़ लगाते हैं; हर version संख्या ठीक एक जीतता है, और हारने वाला नई स्थिति के विरुद्ध फिर से प्रयास करता है। table सेवाएँ साधारण commits के ज़रिए छोटी files को बड़ी में फिर से लिखती हैं, इसलिए पाठक कभी परेशान नहीं होते।

## उदाहरण

वास्तविक table formats बड़े हैं, लेकिन उनका मूल दिखाने के लिए पर्याप्त छोटा है। नीचे का TypeScript एक object store पर एक न्यूनतम लेनदेन संबंधी table लागू करता है: JSON commit files का एक append-only log जहाँ हर version एक सशर्त “put if absent” के साथ बनाया जाता है, संघर्ष पर आशावादी पुनः प्रयास, snapshot reads, और time travel। अधिकांश object stores, Amazon S3, Azure Blob Storage, और Google Cloud Storage सहित, अब इस तरह का सशर्त write देते हैं।

```typescript
import { randomUUID } from "node:crypto";

interface ObjectStore {
  /** Resolves false if the key already exists; the write is atomic. */
  putIfAbsent(key: string, body: string): Promise<boolean>;
  put(key: string, body: string): Promise<void>;
  get(key: string): Promise<string | undefined>;
  list(prefix: string): Promise<string[]>;
}

type Action =
  | { kind: "add"; path: string; rows: number; minDate: string; maxDate: string }
  | { kind: "remove"; path: string };

interface Commit {
  version: number;
  timestamp: string;
  operation: "append" | "overwrite" | "delete";
  actions: Action[];
}

interface Snapshot {
  version: number;
  files: Map<string, Extract<Action, { kind: "add" }>>;
}

class ConcurrentCommitError extends Error {}

class LakehouseTable {
  constructor(private readonly store: ObjectStore, private readonly root: string) {}

  private logKey(version: number): string {
    return `${this.root}/_log/${String(version).padStart(20, "0")}.json`;
  }

  async snapshot(asOfVersion?: number): Promise<Snapshot> {
    const keys = (await this.store.list(`${this.root}/_log/`)).sort();
    const files: Snapshot["files"] = new Map();
    let version = -1;
    for (const key of keys) {
      const body = await this.store.get(key);
      if (!body) continue;
      const commit = JSON.parse(body) as Commit;
      if (asOfVersion !== undefined && commit.version > asOfVersion) break;
      for (const a of commit.actions) {
        if (a.kind === "add") files.set(a.path, a);
        else files.delete(a.path);
      }
      version = commit.version;
    }
    return { version, files };
  }

  /** Data files are written first; the commit makes them visible atomically. */
  async commit(
    operation: Commit["operation"],
    build: (current: Snapshot) => Action[],
    maxAttempts = 5,
  ): Promise<number> {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const current = await this.snapshot();
      const next: Commit = {
        version: current.version + 1,
        timestamp: new Date().toISOString(),
        operation,
        actions: build(current),
      };
      if (await this.store.putIfAbsent(this.logKey(next.version), JSON.stringify(next))) {
        return next.version;
      }
      // Another writer took this version. Rebuild actions against the new snapshot.
    }
    throw new ConcurrentCommitError(`gave up after ${maxAttempts} attempts on ${this.root}`);
  }

  async writeDataFile(rowsAsParquet: string): Promise<string> {
    const path = `${this.root}/data/${randomUUID()}.parquet`;
    await this.store.put(path, rowsAsParquet);
    return path;
  }
}

// Usage: append a day of viewing events, then read with data skipping and time travel.
async function nightlyAppend(store: ObjectStore, encodedParquet: string) {
  const table = new LakehouseTable(store, "s3://media-lake/tables/viewing_events");
  const path = await table.writeDataFile(encodedParquet);

  const version = await table.commit("append", () => [
    { kind: "add", path, rows: 1_250_000, minDate: "2026-12-10", maxDate: "2026-12-10" },
  ]);

  const latest = await table.snapshot();
  const filesForDay = [...latest.files.values()].filter(
    (f) => f.minDate <= "2026-12-10" && f.maxDate >= "2026-12-10",
  );
  console.log(`v${version}: ${filesForDay.length} files to scan for 2026-12-10`);

  const yesterday = await table.snapshot(version - 1); // time travel
  console.log(`previous version had ${yesterday.files.size} files`);
}
```

इस छोटे डिज़ाइन से चार lakehouse गुण निकलते हैं। writes परमाणु हैं क्योंकि एक version केवल तब मौजूद है जब उसकी log प्रविष्टि हो। समवर्ती लेखक सशर्त write द्वारा क्रमबद्ध होते हैं, और हारने वाला ताज़ा स्थिति के विरुद्ध फिर से बनाता है। पाठकों को संगत snapshots मिलते हैं और वे log में जल्दी रुककर time travel कर सकते हैं। प्रति-file min और max आँकड़े एक query को files खोले बिना उन्हें छोड़ने देते हैं। production formats checkpoints जोड़ते हैं ताकि पाठकों को पूरा log फिर से न चलाना पड़े, संघर्ष पहचान जो गैर-अतिव्यापी लेखकों को दोनों को सफल होने देती है, schema metadata, और बहुत कुछ।

## कब उपयोग करें

- आप एक data lake और एक warehouse दोनों चलाते हैं, या बनाने वाले हैं, और उनके बीच कॉपी करना, पुरानापन, और दोहरा शासन चोट पहुँचाते हैं।
- BI, SQL analytics, streaming, और machine learning को वही डेटा चाहिए, और आप एक खुले format में एक प्रति चाहते हैं जिसे कई engines पढ़ सकें।
- आपको बड़ी विश्लेषणात्मक tables पर updates, merges, और deletes चाहिए, उदाहरण के लिए CDC streams लागू करना या गोपनीयता विलोपन अनुरोधों का सम्मान करना।
- पुनरुत्पादकता मायने रखती है: आप एक रिपोर्ट फिर से चलाना या एक मॉडल को पहले उपयोग किए ठीक उसी table version के विरुद्ध फिर से प्रशिक्षित करना चाहते हैं।
- आप अपने विश्लेषणात्मक डेटा को एक vendor के मालिकाना भंडारण में बंद करने से बचना चाहते हैं।

## कब उपयोग न करें

- आपका डेटा एक प्रबंधित warehouse में आराम से फिट होता है और टीम अधिकतर dashboards के लिए SQL लिखती है। अकेला एक warehouse सरल है, और कई warehouses अब वैसे भी खुले table formats पढ़ते हैं।
- आपको millisecond latency के साथ उच्च-दर, पंक्ति-स्तरीय लेनदेन संबंधी updates चाहिए। वह एक परिचालन डेटाबेस कार्यभार है; lakehouse commits मोटे हैं और सेकंडों में मापे जाते हैं।
- आपके पास table रखरखाव (compaction, vacuum, आँकड़े) चलाने की क्षमता नहीं। इसके बिना, छोटी files और पुराने snapshots प्रदर्शन और लागत को लगातार गिराते हैं।
- आपके कार्यभार लगभग पूरी तरह असंरचित (छवियाँ, audio) हैं बिना किसी tabular querying के; अच्छी cataloging वाला एक सादा [डेटा लेक](../डेटा-लेक/) पर्याप्त है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| BI, SQL, streaming, और ML के लिए डेटा की एक प्रति | तेज़ रहने के लिए table रखरखाव में अनुशासन चाहिए |
| सस्ते भंडारण पर ACID commits, snapshots, और time travel | commit throughput सीमित है; कई छोटे समवर्ती writes टकराते हैं |
| कई engines द्वारा पठनीय खुले formats | format और catalog पारिस्थितिक तंत्र अभी भी अभिसरण कर रहे हैं; अंतरसंचालनीयता को परीक्षण चाहिए |
| बड़ी tables पर updates, merges, और deletes | पुरानी files vacuum होने तक deletes तार्किक हैं, जो गोपनीयता समय सीमाओं के लिए मायने रखता है |
| भंडारण और compute स्वतंत्र रूप से स्केल होते हैं | अत्यधिक समवर्ती, छोटी queries के लिए BI प्रदर्शन एक tuned warehouse से पीछे रह सकता है |

केंद्रीय तनाव एकीकरण और विशेषीकरण के बीच है। एक lakehouse यह दाँव लगाता है कि एक अकेली खुली भंडारण परत, लेनदेन संबंधी बनाई गई, लगभग हर विश्लेषणात्मक कार्यभार की इतनी अच्छी सेवा कर सकती है कि एक दूसरी, विशेषीकृत प्रति अपनी लागत के लायक़ नहीं। वह दाँव आमतौर पर बड़े, मिश्रित कार्यभारों के लिए सफल होता है। यह कम सफल होता है जब एक कार्यभार हावी हो और एक विशेषीकृत सिस्टम उसकी कहीं बेहतर सेवा करे, और वहाँ ईमानदार उत्तर एक lakehouse साथ में एक छोटा serving भंडार हो सकता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **tables को परतों में व्यवस्थित करें।** अधिकांश lakehouses [मेडेलियन आर्किटेक्चर](../मेडेलियन-आर्किटेक्चर/) अपनाते हैं: कच्ची bronze tables, साफ़ silver tables, और व्यवसाय-तैयार gold tables, अक्सर [स्टार स्कीमा](../स्टार-स्कीमा/) के रूप में मॉडल की गई।
- **छोटी files से लड़ें।** streaming और बार-बार appends कई छोटी files बनाते हैं। compaction निर्धारित करें, और सामान्य filter columns पर clustering या Z-ordering उपयोग करें।
- **सावधानी से vacuum करें।** हाल के versions द्वारा अब संदर्भित न होने वाली files हटाना जगह वापस पाता है और deletes को अंतिम रूप देता है, और उन versions तक time travel भी समाप्त करता है। अपनी सबसे लंबी चलने वाली queries और audit आवश्यकताओं को कवर करने के लिए retention सेट करें।
- **partitioning रूढ़िवादी रूप से चुनें।** उच्च-cardinality columns द्वारा अति-partitioning छोटी files बनाती है। मोटे partitions साथ में file आँकड़े या format की अपनी clustering सुविधाओं को प्राथमिकता दें।
- **एक catalog चुनें।** access नियंत्रण, lineage, और खोज एक अकेले catalog में होने चाहिए जिसे हर engine उपयोग करे; वरना आप वही शासन अंतर फिर से बनाते हैं जिसे आप बंद करने की कोशिश कर रहे थे।
- **समवर्ती लेखकों का परीक्षण करें।** एक ही table में commit करने वाले दो jobs का अनुकरण करें और पुष्टि करें कि आपका format और settings पुनः प्रयास उत्पन्न करते हैं, खोए updates नहीं।

## ज्ञात उपयोग

- डेल्टा लेक, Databricks द्वारा बनाया और अब एक Linux Foundation project, Databricks platform के नीचे का table format है।
- अपाचे आइसबर्ग, मूल रूप से नेटफ़्लिक्स में विकसित, स्नोफ़्लेक, एडब्ल्यूएस (एथीना, ईएमआर, एस3 टेबल्स), गूगल बिगक्वेरी, ट्रीनो, स्पार्क, और फ़्लिंक द्वारा समर्थित है।
- अपाचे Hudi, मूल रूप से Uber में विकसित, lake tables पर incremental upserts और बदलाव streams पर केंद्रित है।
- माइक्रोसॉफ़्ट Fabric अपनी OneLake tables को Delta Lake format में संग्रहीत करता है।

## संबंधित पैटर्न

- [डेटा लेक](../डेटा-लेक/): पूर्ववर्ती; एक lakehouse एक लेनदेन संबंधी table परत और warehouse सुविधाएँ जोड़ा गया एक lake है।
- [मेडेलियन आर्किटेक्चर](../मेडेलियन-आर्किटेक्चर/): एक lakehouse के अंदर tables को परतबद्ध करने का सामान्य तरीक़ा।
- [स्टार स्कीमा](../स्टार-स्कीमा/): BI की सेवा करने वाली gold-परत tables के लिए सामान्य मॉडल।
- [लैम्ब्डा आर्किटेक्चर](../लैम्ब्डा-आर्किटेक्चर/) और [कप्पा आर्किटेक्चर](../कप्पा-आर्किटेक्चर/): streaming डिज़ाइन जिन्हें एक lakehouse सरल बनाता है, क्योंकि एक table streaming writes स्वीकार कर सकती है और batch reads की सेवा कर सकती है।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): merges के ज़रिए परिचालन बदलावों को lakehouse tables में भरता है।
- [राइट-अहेड लॉग](../राइट-अहेड-लॉग/): डेटाबेस पैमाने पर वही विचार; table format का transaction log इच्छित file बदलावों का एक log है।
- [डेटा मेश](../डेटा-मेश/): एक संगठनात्मक मॉडल जो अक्सर domain डेटा उत्पादों के लिए एक साझा lakehouse platform उपयोग करता है।

## संदर्भ और आगे पढ़ने के लिए

- Michael Armbrust, Ali Ghodsi, Reynold Xin, और Matei Zaharia, “Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics”, Conference on Innovative Data Systems Research (CIDR), 2021। <https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Michael Armbrust et al., “Delta Lake: High-Performance ACID Table Storage over Cloud Object Stores”, Proceedings of the VLDB Endowment 13(12), 2020। <https://www.vldb.org/pvldb/vol13/p3411-armbrust.pdf>
- Databricks, “What is a data lakehouse?”, शब्दावली। <https://www.databricks.com/glossary/data-lakehouse>
- Microsoft, “What is a data lakehouse?”, Azure Databricks दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/databricks/lakehouse/>
- Apache Iceberg दस्तावेज़ीकरण। <https://iceberg.apache.org/>
- Delta Lake दस्तावेज़ीकरण। <https://delta.io/>
- Apache Hudi दस्तावेज़ीकरण। <https://hudi.apache.org/>
- Joe Reis और Matt Housley, *Fundamentals of Data Engineering*, O'Reilly, 2022।
- Wikipedia, “Data lakehouse”। <https://en.wikipedia.org/wiki/Data_lakehouse>
