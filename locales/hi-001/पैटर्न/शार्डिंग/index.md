---
title: शार्डिंग
slug: शार्डिंग
category: cloud
kind: pattern
summary: एक बड़े डेटासेट को कई स्वतंत्र डेटाबेसों में क्षैतिज रूप से बाँटें, जिन्हें shards कहते हैं, ताकि भंडारण, throughput, और विफलताएँ एक सर्वर की सीमाओं के बजाय shards की संख्या के साथ scale हों।
aliases:
  - शार्डिंग
  - खंडीकरण
  - क्षैतिज विभाजन
  - Sharding
  - Horizontal Partitioning
  - Partitioning
tags:
  - data
  - scalability
  - partitioning
  - distributed-systems
related:
  - फ़िक्स्ड-पार्टिशन
  - की-रेंज-पार्टिशन
  - कंसिस्टेंट-हैशिंग
  - इंडेक्स-टेबल
  - डिप्लॉयमेंट-स्टैम्प
  - शफ़ल-शार्डिंग
  - मटीरियलाइज़्ड-व्यू
  - जियोड
---
# शार्डिंग

## सारांश

शार्डिंग एक डेटासेट को क्षैतिज विभाजनों में बाँटता है, जिन्हें shards कहते हैं, और हर एक को एक अलग डेटाबेस में संग्रहित करता है। हर shard का एक ही schema है और वह पंक्तियों का एक अलग उपसमूह रखता है, जिसे एक shard key चुनती है जैसे एक tenant ID या customer ID। application, या एक routing परत, हर request को सही shard पर भेजने के लिए key उपयोग करती है, इसलिए किसी एक सर्वर को सारा डेटा रखना या सारा भार सोखना नहीं पड़ता।

## अन्य नाम

क्षैतिज विभाजन (horizontal partitioning)। कई डेटाबेस बस विभाजन (partitioning) कहते हैं; क्लेपमैन बताते हैं कि यही अवधारणा MongoDB, Elasticsearch, और SolrCloud में एक shard, HBase में एक region, Bigtable में एक tablet, और Cassandra और Riak में एक vnode कहलाती है।

## उद्देश्य

एक डेटा भंडार को एक अकेले सर्वर की भंडारण, compute, और नेटवर्क क्षमता से आगे scale करें, और विफलताओं का विस्फोट दायरा सीमित करें, डेटा को एक key के अनुसार स्वतंत्र भंडारों में वितरित करके।

## समस्या

एक business-to-business invoicing प्लेटफ़ॉर्म एक PostgreSQL सर्वर से शुरू हुआ। पाँच साल बाद यह 12,000 कंपनियों की सेवा करता है और 4 TB invoices संग्रहित करता है। cloud प्रदाता द्वारा दिया सबसे बड़ा instance प्रकार पहले से उपयोग में है, और डेटाबेस की गुंजाइश फिर भी ख़त्म हो रही है।

लक्षण जमा होते हैं। माह-अंत, जब हर ग्राहक एक साथ अपनी किताबें बंद करता है, write latency को 5 milliseconds से एक सेकंड से अधिक तक धकेलता है। vacuum और index रखरखाव बदलाव के साथ चलने में संघर्ष करते हैं। backups में नौ घंटे लगते हैं और restores में अधिक लगेंगे, इसलिए एक आपदा का मतलब हर ग्राहक के लिए एक दिन का downtime होगा। एक बड़े ग्राहक की एक बेलगाम रिपोर्ट सभी 12,000 के लिए invoicing धीमी करती है। एक नियोजित major-वर्ज़न upgrade दो बार स्थगित हुआ है क्योंकि इसका मतलब पूरे बिज़नेस के लिए एक रखरखाव खिड़की है।

read replicas ने रिपोर्टिंग queries में मदद की, लेकिन हर write अभी भी एक primary पर जाता है। ऊर्ध्वाधर scaling छत से टकरा गया है। डेटा और write भार को एक से अधिक मशीन पर फैलाना होगा।

## संदर्भ और प्रभावी कारक

- **अकेले सर्वरों की कठोर सीमाएँ हैं।** भंडारण, CPU, memory, IOPS (प्रति सेकंड input/output ऑपरेशन), और नेटवर्क bandwidth सभी की सीमा है, और सबसे बड़ी मशीनें अनुपातहीन रूप से महँगी हैं।
- **writes replicas के साथ scale नहीं होते।** प्रतिकृति reads फैलाती है, लेकिन एक single-leader setup में हर write अभी भी एक node पर उतरता है।
- **अधिकांश requests एक entity को छूते हैं।** कई सिस्टमों में, एक request एक tenant, एक उपयोगकर्ता, या एक ऑर्डर से संबंधित है, जो डेटा बाँटने के लिए एक स्वाभाविक key बनाता है।
- **कुछ queries सब कुछ फैलाती हैं।** सभी ग्राहकों पर रिपोर्टें, खोजें, और अद्वितीयता जाँचें डेटा बँटने के बाद कठिन हैं।
- **डेटा और भार विषम हैं।** कुछ tenants या keys बाक़ी से कहीं बड़े या व्यस्त हो सकते हैं।
- **डेटा बढ़ता और चलता है।** shards भरते हैं, और उनके बीच डेटा ले जाना online होना चाहिए।
- **स्थानीयता और अनुपालन।** कुछ डेटा को एक विशेष region या क्षेत्राधिकार में रहना होगा।

## समाधान

एक shard key चुनें जिसे अधिकांश requests शामिल करते हैं, एक रणनीति परिभाषित करें जो हर key को एक shard पर map करे, और हर request को उस mapping से route करें। हर shard एक पूरा, स्वतंत्र डेटाबेस है, अक्सर उपलब्धता के लिए अपनी replicas के साथ। Azure का मार्गदर्शन तीन रणनीतियों का वर्णन करता है:

- **Lookup।** एक shard map संग्रहित करता है कि कौन सा shard हर key या keys का समूह रखता है। यह सबसे अधिक नियंत्रण देता है: आप एक बड़े tenant को उसके अपने shard पर रख सकते हैं या किसी और को rehash किए बिना एक tenant को ले जा सकते हैं। लागत एक अतिरिक्त lookup है, जिसे आप आक्रामक रूप से cache करते हैं, और एक map जिसे स्वयं अत्यधिक उपलब्ध होना चाहिए।
- **Range।** keys क्रमबद्ध ranges में रखी जाती हैं, और हर range एक shard पर रहती है, जैसा [की-रेंज पार्टिशन](../की-रेंज-पार्टिशन/) में। आसन्न keys पर range scans एक shard पर रहते हैं, जो time series और क्रमबद्ध पहचानकर्ताओं के अनुकूल है। ख़तरा गर्म स्थान हैं: अगर नई keys हमेशा बढ़ती हैं, तो हर नया write अंतिम shard पर पड़ता है।
- **Hash।** key का एक hash shard तय करता है, जो keys को समान रूप से फैलाता है। सीधा “hash modulo shard count” एक shard जोड़ने पर लगभग हर key को ले जाने पर मजबूर करता है, इसलिए व्यावहारिक सिस्टम virtual buckets की एक बड़ी, निश्चित संख्या में hash करते हैं और buckets को shards पर map करते हैं ([फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/)), या [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/) उपयोग करते हैं।

वास्तविक सिस्टम अक्सर रणनीतियाँ जोड़ते हैं: keys को कुछ हज़ार buckets में hash करें, फिर buckets को भौतिक shards पर सौंपने के लिए एक lookup map उपयोग करें, जो एक समान फैलाव और buckets को एक-एक करके ले जाने की स्वतंत्रता देता है।

प्रतिभागी हैं:

- **Shard key**: वह विशेषता जो स्थान तय करती है। यह अधिकांश queries में मौजूद होनी चाहिए, उच्च cardinality वाली होनी चाहिए, और भार को समान रूप से फैलाना चाहिए।
- **Shard map या फ़ंक्शन**: keys को shards पर map करता है।
- **Shards**: समान schemas वाले स्वतंत्र डेटाबेस।
- **Router**: application library, proxy, या डेटाबेस परत जो हर query को सही shard पर भेजने के लिए map उपयोग करती है।
- **Rebalancer**: बिना downtime के shards बढ़ने पर उनके बीच डेटा ले जाता है।

शार्डिंग वितरण के बारे में है, अतिरेक के बारे में नहीं। इसे आमतौर पर प्रतिकृति के साथ जोड़ा जाता है, इसलिए हर shard का अपना primary और replicas है। [Wikipedia article on shards](https://en.wikipedia.org/wiki/Shard_(database_architecture)) और [database partitioning](https://en.wikipedia.org/wiki/Partition_(database)) का व्यापक विषय शब्दावली को कवर करते हैं।

## संरचना

```mermaid
flowchart LR
    App[Invoicing API] --> Router[Shard router]
    Router -->|lookup tenant| Map[(Shard map, cached)]
    Router -->|tenants in buckets 0-1023| S1[(Shard 1)]
    Router -->|tenants in buckets 1024-2047| S2[(Shard 2)]
    Router -->|tenants in buckets 2048-4095| S3[(Shard 3)]
    Router -->|dedicated tenant| S4[(Shard 4: large tenant)]
    Report[Cross-tenant report] -.->|fan-out| S1
    Report -.-> S2
    Report -.-> S3
    Report -.-> S4
```

API हर request के साथ tenant ID भेजता है। router पहले एक स्पष्ट स्थान के लिए shard map जाँचता है (बहुत बड़े tenant का अपना shard है); अन्यथा यह tenant को 4,096 buckets में से एक में hash करता है और खोजता है कि कौन सा shard उस bucket का मालिक है। एकल-tenant requests ठीक एक shard पर जाते हैं। कभी-कभार की cross-tenant रिपोर्ट हर shard पर फैलती है और परिणाम मिलाती है, जो धीमा है और एक अलग [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) या analytics भंडार से सबसे अच्छी तरह सेवा पाता है।

## उदाहरण

यह TypeScript router hash buckets को एक lookup map के साथ जोड़ता है, tenants को समर्पित shards पर pin करने का समर्थन करता है, और बीच में चल रहे buckets पर writes से इनकार करता है।

```typescript
import { createHash } from "node:crypto";

interface ShardConnection {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface ShardMap {
  version: number;
  bucketCount: number;                       // fixed forever, for example 4096
  bucketToShard: string[];                   // index = bucket, value = shard ID
  pinnedTenants: Record<string, string>;     // tenant ID -> shard ID
  movingBuckets: number[];                   // buckets being migrated right now
}

export class ShardMovingError extends Error {
  constructor(public readonly tenantId: string) {
    super(`Tenant ${tenantId} is being moved; retry shortly`);
  }
}

export class ShardRouter {
  constructor(
    private map: ShardMap,
    private readonly connections: Map<string, ShardConnection>,
  ) {}

  updateMap(next: ShardMap): void {
    if (next.version > this.map.version) this.map = next; // ignore stale map pushes
  }

  bucketFor(tenantId: string): number {
    const digest = createHash("sha256").update(tenantId).digest();
    return digest.readUInt32BE(0) % this.map.bucketCount;
  }

  shardIdFor(tenantId: string): string {
    return this.map.pinnedTenants[tenantId] ?? this.map.bucketToShard[this.bucketFor(tenantId)];
  }

  forTenant(tenantId: string, intent: "read" | "write"): ShardConnection {
    const pinned = this.map.pinnedTenants[tenantId];
    if (!pinned && intent === "write" && this.map.movingBuckets.includes(this.bucketFor(tenantId))) {
      throw new ShardMovingError(tenantId);
    }
    const shardId = pinned ?? this.map.bucketToShard[this.bucketFor(tenantId)];
    const connection = this.connections.get(shardId);
    if (!connection) throw new Error(`No connection configured for shard ${shardId}`);
    return connection;
  }

  // Cross-shard queries are explicit and visibly more expensive.
  async fanOut<T>(sql: string, params: unknown[]): Promise<T[]> {
    const shardIds = new Set([...this.map.bucketToShard, ...Object.values(this.map.pinnedTenants)]);
    const results = await Promise.all(
      [...shardIds].map((id) => this.connections.get(id)!.query<T>(sql, params)),
    );
    return results.flat();
  }
}
```

repository परत हमेशा router से होकर जाती है, और हर query shard के अंदर भी tenant ID शामिल करती है, जो routing bugs से एक tenant का डेटा दूसरे को लीक होने से बचाता है:

```typescript
interface Invoice { id: string; tenantId: string; customerName: string; totalCents: number; dueDate: string; status: "draft" | "sent" | "paid" }

export class InvoiceRepository {
  constructor(private readonly router: ShardRouter) {}

  async create(invoice: Invoice): Promise<void> {
    const db = this.router.forTenant(invoice.tenantId, "write");
    await db.query(
      "INSERT INTO invoices (id, tenant_id, customer_name, total_cents, due_date, status) VALUES ($1, $2, $3, $4, $5, $6)",
      [invoice.id, invoice.tenantId, invoice.customerName, invoice.totalCents, invoice.dueDate, invoice.status],
    );
  }

  async listOverdue(tenantId: string, today: string): Promise<Invoice[]> {
    const db = this.router.forTenant(tenantId, "read");
    return db.query<Invoice>(
      "SELECT * FROM invoices WHERE tenant_id = $1 AND status = 'sent' AND due_date < $2 ORDER BY due_date",
      [tenantId, today],
    );
  }

  // Platform-wide total for the operations dashboard: touches every shard.
  async totalOutstandingCents(): Promise<number> {
    const rows = await this.router.fanOut<{ total: string | null }>(
      "SELECT SUM(total_cents)::text AS total FROM invoices WHERE status = 'sent'",
      [],
    );
    return rows.reduce((sum, row) => sum + Number(row.total ?? 0), 0);
  }
}

declare const initialMap: ShardMap;
declare const connections: Map<string, ShardConnection>;

const router = new ShardRouter(initialMap, connections);
const invoices = new InvoiceRepository(router);
const overdue = await invoices.listOverdue("tenant-8812", "2026-12-11");
console.log(`${overdue.length} overdue invoices`);
```

इस डिज़ाइन के दो चुनाव बाद में फल देते हैं। bucket गणना निश्चित और बड़ी है, इसलिए एक shard जोड़ने का मतलब कुछ buckets फिर से सौंपना है, हर tenant को rehash करना नहीं। और चालें प्रति bucket होती हैं: rebalancer एक bucket को moving चिह्नित करता है, उसकी पंक्तियाँ कॉपी करता है, map प्रविष्टि पलटता है, और flag साफ़ करता है, इसलिए केवल उस एक bucket के tenants एक संक्षिप्त write विराम देखते हैं।

## कब उपयोग करें

- एक डेटाबेस सर्वर डेटा नहीं रख सकता या write भार नहीं झेल सकता, उस सबसे बड़े आकार पर भी जिसके लिए आप भुगतान करने को तैयार हैं।
- अधिकांश ऑपरेशन स्वाभाविक रूप से एक key शामिल करते हैं, जैसे एक tenant, उपयोगकर्ता, या खाता, और शायद ही एक साथ कई keys से डेटा चाहिए।
- आप विफलताओं, रखरखाव, और शोरगुल वाले tenants के विस्फोट दायरे को अपने ग्राहकों के एक अंश तक सीमित करना चाहते हैं।
- आपको latency या डेटा निवास के लिए कुछ डेटा विशिष्ट regions में रखना है, और shard key उसे व्यक्त कर सकती है।
- एक बड़े डेटाबेस के backup, restore, और upgrade समय परिचालन जोखिम बन गए हैं।

## कब उपयोग न करें

- read replicas, बेहतर indexes, या पुराने डेटा के archiving के साथ एक अकेला, अच्छी तरह tuned डेटाबेस फिर भी आपकी ज़रूरतें पूरी करेगा। शार्डिंग को पलटना कठिन है; इसे तब तक स्थगित करें जब तक संख्याएँ मजबूर न करें।
- अधिकांश महत्वपूर्ण queries सभी keys पर join या समुच्चय करती हैं। आप अपना जीवन fan-out queries लिखने और cross-shard सुसंगतता से लड़ने में बिताएँगे।
- कोई अच्छी shard key नहीं: कोई विशेषता अधिकांश queries में नहीं दिखती और भार को समान रूप से नहीं फैलाती।
- आपको मज़बूत सुसंगतता के साथ मनमानी keys पर बहु-entity ट्रांज़ैक्शन चाहिए। shards पर वितरित ट्रांज़ैक्शन धीमे और जटिल हैं।
- आपके पास एक प्रबंधित वितरित डेटाबेस उपलब्ध है जो स्वचालित रूप से विभाजित करता है। उसे स्थान और पुनर्संतुलन संभालने दें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भंडारण और write throughput shards की संख्या के साथ scale out होते हैं | cross-shard queries, joins, और ट्रांज़ैक्शन धीमे या अनुपलब्ध हो जाते हैं |
| एक विफलता या रखरखाव इवेंट केवल एक shard की keys को प्रभावित करता है | एक ख़राब चुनी shard key गर्म shards पैदा करती है और बदलना बहुत महँगा है |
| छोटे डेटाबेस तेज़ी से backup, restore, और upgrade होते हैं | डेटा को online पुनर्संतुलित करना जटिल और जोखिम भरा है |
| शोरगुल वाले tenants को समर्पित shards पर अलग किया जा सकता है | अद्वितीय constraints और sequences को वैश्विक या फिर से डिज़ाइन करना होगा |
| डेटा को उपयोगकर्ताओं के पास या आवश्यक क्षेत्राधिकारों के भीतर रखा जा सकता है | निगरानी, patch, सुरक्षित, और भुगतान करने को अधिक डेटाबेस |

केंद्रीय तनाव स्वतंत्रता और सामंजस्य के बीच है। हर shard जितना अधिक स्वयं requests सेवा कर सके, शार्डिंग उतना बेहतर scale होता है और विफलताओं को सीमित करता है। आपकी queries और अपरिवर्तनीय नियम जितने अधिक shards में फैलते हैं, आप fan-out latency, वितरित समन्वय, और परिचालन जटिलता में उतना अधिक चुकाते हैं। shard key वह जगह है जहाँ आप इसे हल करते हैं: इसे ऐसे चुनें कि जिन ऑपरेशनों की आपको सबसे अधिक परवाह है, और जिन ट्रांज़ैक्शनों को atomic होना है, वे सभी एक अकेले shard के भीतर रहें। जो काम फ़िट नहीं होता, जैसे analytics और वैश्विक खोज, उसके अलग, व्युत्पन्न भंडारों में जाने की अपेक्षा करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **key को अपने पहुँच पैटर्नों से चुनें।** अपनी दस सबसे महत्वपूर्ण queries और ट्रांज़ैक्शन लिखें; shard key लगभग सभी में दिखनी चाहिए।
- **विषमता की योजना बनाएँ।** प्रति key आकार और भार की निगरानी करें, और एक व्हेल tenant को उसका अपना shard देने का तरीक़ा रखें, जैसा pinned-tenant map करता है।
- **range शार्डिंग के साथ एकरस बढ़ती keys से बचें।** timestamps और auto-incrementing IDs हर insert को अंतिम shard पर भेजते हैं। उन्हें hash करें, या एक बेहतर-वितरित मान से prefix करें।
- **वैश्विक रूप से अद्वितीय IDs बनाएँ।** प्रति-shard sequences के बजाय जो टकराते हैं, UUIDs या एक ऐसी योजना उपयोग करें जो shard या bucket को शामिल करे।
- **साझा संदर्भ डेटा छोटा और प्रतिकृत रखें।** देश codes और कर दरें हर shard पर कॉपी की जा सकती हैं; उनके लिए shards पर join न करें।
- **shard map को cache करें, version करें, और बासीपन संभालें।** एक पुराने map वाले router को एक स्पष्ट “ग़लत shard” या “moving” संकेत मिलना चाहिए, चुपचाप पुराने स्थान पर लिखना नहीं।
- **पुनर्संतुलन का पूर्वाभ्यास करें।** एक bucket ले जाने में कॉपी करना, बदलावों के साथ बराबरी पर आना, एक संक्षिप्त write जमाव, और एक map बदलाव शामिल हैं। ज़रूरत से पहले इसे automate करें और इसका अभ्यास करें।
- **property-based tests से routing टेस्ट करें।** कई keys बनाएँ और assert करें कि हर key ठीक एक shard पर map होती है, एक नक़ली पुनर्संतुलन से पहले और बाद में।

## ज्ञात उपयोग

- विटेस, मूल रूप से YouTube पर बनाया गया, एक routing proxy के पीछे MySQL को shard करता है।
- सिटस PostgreSQL को एक distribution column से sharded वितरित tables के साथ बढ़ाता है।
- मोंगोडीबी sharded clusters collections को एक shard key से chunks में बाँटते हैं जो shards में संतुलित होते हैं।
- एज़्योर SQL Database एक shard map manager और डेटा-निर्भर routing के साथ elastic database tools देता है।
- अमेज़न DynamoDB और Azure Cosmos DB application द्वारा चुनी एक partition key से डेटा को स्वचालित रूप से विभाजित करते हैं।
- गूगल Bigtable और Apache HBase tables को tablets और regions कहलाने वाली key ranges में बाँटते हैं।

## संबंधित पैटर्न

- [फ़िक्स्ड पार्टिशन](../फ़िक्स्ड-पार्टिशन/): nodes पर map किए तार्किक partitions की एक निश्चित संख्या, उदाहरण के buckets के पीछे की तकनीक।
- [की-रेंज पार्टिशन](../की-रेंज-पार्टिशन/): range रणनीति, scans के लिए उसकी शक्तियों और गर्म स्थानों के जोखिमों के साथ।
- [कंसिस्टेंट हैशिंग](../कंसिस्टेंट-हैशिंग/): एक hash रणनीति जो nodes जोड़ने या हटाने पर कम keys ले जाती है।
- [इंडेक्स टेबल](../इंडेक्स-टेबल/): हर shard पर फैले बिना shard key के अलावा विशेषताओं से lookups देती है।
- [डिप्लॉयमेंट स्टैम्प](../डिप्लॉयमेंट-स्टैम्प/): tenants के प्रति समूह पूरे application stack की प्रतिकृति बनाता है; शार्डिंग केवल डेटा परत बाँटता है।
- [शफ़ल शार्डिंग](../शफ़ल-शार्डिंग/): विफलताओं को सीमित करने के लिए हर ग्राहक को संसाधनों का एक यादृच्छिक संयोजन सौंपता है; नाम के बावजूद, यह अलगाव के बारे में है, डेटा स्थान के बारे में नहीं।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): cross-shard queries को एक पहले से गणना की, query-आकार की कॉपी से सेवा देता है।
- [जियोड](../जियोड/): कई regions में पूरे backends तैनात करता है; यह अक्सर भूगोल से sharded या प्रतिकृत डेटा पर निर्भर करता है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Sharding pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/sharding>
- Microsoft, “Data partitioning guidance”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/data-partitioning>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 6, “Partitioning”। <https://dataintensive.net/>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। “Fixed Partitions” और “Key-Range Partitions” देखें। <https://martinfowler.com/articles/patterns-of-distributed-systems/>
- David Karger, Eric Lehman, Tom Leighton, Rina Panigrahy, Matthew Levine, और Daniel Lewin, “Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web”, *Proceedings of the 29th Annual ACM Symposium on Theory of Computing*, ACM, 1997। <https://doi.org/10.1145/258533.258660>
- Giuseppe DeCandia et al., “Dynamo: Amazon's Highly Available Key-value Store”, *Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP)*, 2007। <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Fay Chang et al., “Bigtable: A Distributed Storage System for Structured Data”, *7th USENIX Symposium on Operating Systems Design and Implementation (OSDI)*, 2006। <https://research.google/pubs/bigtable-a-distributed-storage-system-for-structured-data/>
- Microsoft, “Scaling out with Azure SQL Database”, Azure SQL दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/azure-sql/database/elastic-scale-introduction>
- Wikipedia, “Shard (database architecture)”। <https://en.wikipedia.org/wiki/Shard_(database_architecture)>
