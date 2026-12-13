---
title: मोनोलिथिक पर्सिस्टेंस
slug: मोनोलिथिक-पर्सिस्टेंस
category: anti-patterns
kind: anti-pattern
summary: एक application द्वारा उत्पन्न हर प्रकार का data एक data store में संग्रहीत करना, इसलिए असंबंधित workloads उन्हीं संसाधनों के लिए प्रतिस्पर्धा करते हैं और किसी को भी वह storage नहीं मिलता जिसकी उसे ज़रूरत है।
aliases:
  - मोनोलिथिक पर्सिस्टेंस
  - एकाश्म दृढ़ता
  - सब कुछ के लिए एक डेटाबेस
  - एक स्टोर सबके लिए
  - Monolithic Persistence
  - One Database for Everything
  - Single Store Fits All
tags:
  - performance
  - cloud
  - data-storage
  - scalability
related:
  - पॉलीग्लॉट-पर्सिस्टेंस
  - बिज़ी-डेटाबेस
  - साझा-डेटाबेस
  - डेटाबेस-पर-सर्विस
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - मटीरियलाइज़्ड-व्यू
  - शार्डिंग
---
# मोनोलिथिक पर्सिस्टेंस

## सारांश

Monolithic Persistence का मतलब एक application के सारे data को, उसके आकार, मात्रा, या पहुँच pattern चाहे जो हो, एक अकेले data store में रखना है, आमतौर पर वह [relational database](https://en.wikipedia.org/wiki/Relational_database) जिससे टीम ने शुरुआत की। orders, audit logs, session स्थिति, clickstream events, upload किए दस्तावेज़, और search indexes सभी CPU cores का एक set, एक disk, एक lock manager, और एक connection सीमा साझा करते हैं। store एक बाधा बन जाता है, और सस्ते, कम-मूल्य writes (log पंक्तियाँ, telemetry) का एक विस्फोट महँगे, उच्च-मूल्य वालों (checkouts) को धीमा कर सकता है।

## अन्य नाम

नाम Microsoft के Azure प्रदर्शन antipatterns catalog से आता है। टीमें इसे “सब कुछ के लिए एक database”, “database एकीकरण बिंदु है”, या बस “बड़ा Postgres” के रूप में वर्णित करती हैं। यह [साझा डेटाबेस](../साझा-डेटाबेस/) एकीकरण शैली से ओवरलैप करता है, लेकिन ज़ोर अलग है: Shared Database कई applications के एक schema के ज़रिए coupling के बारे में है, जबकि Monolithic Persistence एक application के बहुत अलग workloads को एक store में मजबूर करने के बारे में है।

## लक्षण

- **असंबंधित features एक दूसरे को धीमा करते हैं।** checkout latency हर बार बढ़ती है जब marketing टीम का analytics job चलता है, या जब एक deployment के बाद एक logging विस्फोट होता है।
- **database हर घटना में सबसे गर्म संसाधन है।** CPU, प्रति सेकंड I/O operations, या log write throughput pinned है, फिर भी कोई अकेली query महँगी नहीं दिखती।
- **कुछ tables बाक़ी से कहीं तेज़ी से बढ़ती हैं।** एक `audit_log` या `events` table 95 प्रतिशत पंक्तियाँ और अधिकांश write traffic रखती है, जबकि मूल business tables छोटी हैं।
- **lock और latch प्रतिस्पर्धा।** transaction log, index pages, या row locks पर प्रतीक्षाएँ शिखरों के दौरान database के wait आँकड़ों में दिखती हैं।
- **ग़लत आकार में अजीब डेटा।** टेबल कॉलमों में संग्रहीत बड़े बाइनरी ऑब्जेक्ट, पूर्ण स्कैन से खोजे गए जेसन ब्लॉब, एक लगातार बढ़ते टाइमस्टैम्प द्वारा अनुक्रमित समय-श्रृंखला डेटा, और `LIKE '%term%'` से की गई पूर्ण-पाठ खोज।
- **scaling का मतलब एक बड़ी मशीन है।** एकमात्र लीवर जो कोई खींचता है वह एक database का लंबवत scaling है, और हर कदम पिछले से अधिक लागत लेता है।

## कारण

- **यह छोटा शुरू हुआ।** एक अकेला relational database एक नए product के लिए एक समझदार डिफ़ॉल्ट है। हर नए प्रकार का data वहाँ जोड़ा गया क्योंकि connection string पहले से मौजूद था।
- **transactions सुरक्षित लगते हैं।** order और उसकी audit प्रविष्टि को एक ही transaction में लिखना मज़बूत संगति देता है जिसे कोई छोड़ना नहीं चाहता, भले ही audit प्रविष्टि को इसकी ज़रूरत न हो।
- **नई तकनीक का परिचालन डर।** एक दूसरा store चलाने का मतलब कुछ नए के लिए backups, monitoring, access control, और on-call ज्ञान है।
- **कोई पूरे data model का स्वामी नहीं।** features स्वतंत्र रूप से tables जोड़ते हैं; कोई पीछे हटकर यह नहीं पूछता कि कौन सा data एक साथ होना चाहिए।
- **परिचालन store में पूरी की गई reporting ज़रूरतें।** विश्लेषक सीधे production को query करते हैं क्योंकि कोई warehouse या read replica नहीं।

## परिणाम

- **workloads के बीच प्रतिस्पर्धा।** उच्च-मात्रा, कम-मूल्य writes महत्वपूर्ण transactions के साथ transaction log, buffer pool, और I/O बजट साझा करते हैं।
- **बेमेल storage।** relational engines transactional records में उत्कृष्ट हैं और blobs, append-only time series, या search के लिए ख़राब मूल्य हैं। आप data को एक ऐसे रूप में संग्रहीत करने के लिए प्रीमियम कीमतें चुकाते हैं जो इसकी बुरी तरह सेवा करता है।
- **सीमित scaling विकल्प।** आप audit workload को order workload से स्वतंत्र रूप से scale नहीं कर सकते। सब कुछ एक साथ scale होता है, या बिल्कुल नहीं।
- **बड़ा विस्फोट दायरा।** एक बेलगाम migration, एक लंबा lock, या logs के कारण एक भरी disk पूरे application को गिरा देती है।
- **धीमा रखरखाव।** backups, restores, index rebuilds, और schema migrations अधिक समय लेते हैं क्योंकि database मूल domain की ज़रूरत से कहीं अधिक data रखता है।

## उदाहरण

एक online दुकान हर checkout के लिए हर order, एक audit trail प्रविष्टि, और एक analytics event दर्ज करती है। तीनों एक ही relational database में, एक ही transaction में जाते हैं।

```typescript
import { Pool, type PoolClient } from "pg";

interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

const db = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });

export async function placeOrder(order: Order, requestMeta: { ip: string; userAgent: string }): Promise<void> {
  const client: PoolClient = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO orders (id, customer_id, status) VALUES ($1, $2, 'placed')", [order.id, order.customerId]);
    for (const line of order.lines) {
      await client.query(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    // Audit trail: append-only, kept for seven years, rarely read.
    await client.query(
      "INSERT INTO audit_log (entity, entity_id, action, payload, at) VALUES ('order', $1, 'placed', $2, now())",
      [order.id, JSON.stringify(order)],
    );
    // Clickstream analytics: high volume, read only by nightly reports.
    await client.query(
      "INSERT INTO analytics_events (type, customer_id, ip, user_agent, payload, at) VALUES ('checkout', $1, $2, $3, $4, now())",
      [order.customerId, requestMeta.ip, requestMeta.userAgent, JSON.stringify(order)],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

वही `analytics_events` table अन्य endpoints से page views, search queries, और product impressions भी प्राप्त करती है, प्रति मिनट दसियों हज़ार पंक्तियाँ। एक sale के दौरान, transaction log analytics inserts से भर जाता है, order transaction उनके पीछे प्रतीक्षा करता है, और checkout latency तिगुनी हो जाती है। एक रात्रि report जो `analytics_events` को scan करती है order tables को buffer cache से निकाल देती है, इसलिए सुबह के पहले checkouts भी धीमे हैं।

## रीफ़ैक्टर किया गया समाधान

data को इस आधार पर अलग करें कि इसका उपयोग कैसे होता है, और हर प्रकार को एक store दें जो इसके लिए फ़िट हो। यह एक मापी गई समस्या के जवाब में लागू [पॉलीग्लॉट पर्सिस्टेंस](../पॉलीग्लॉट-पर्सिस्टेंस/) है। transactional मूल को relational रखें; append-only, उच्च-मात्रा, या अलग आकार के data को कहीं और ले जाएँ।

```typescript
import { Pool } from "pg";

interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

interface DomainEvent {
  id: string;
  type: string;
  occurredAt: string;
  payload: unknown;
}

// Analytics events go to a stream or log store built for high-volume appends.
interface EventStream {
  publish(topic: string, events: DomainEvent[]): Promise<void>;
}

const orders = new Pool({ connectionString: process.env.ORDERS_DATABASE_URL, max: 20 });

export async function placeOrder(order: Order): Promise<void> {
  const client = await orders.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO orders (id, customer_id, status) VALUES ($1, $2, 'placed')", [order.id, order.customerId]);
    await client.query(
      `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents)
       SELECT $1, l.sku, l.quantity, l.unit_price_cents
       FROM jsonb_to_recordset($2::jsonb) AS l(sku text, quantity int, unit_price_cents int)`,
      [order.id, JSON.stringify(order.lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unit_price_cents: l.unitPriceCents })))],
    );
    // One small outbox row replaces the audit and analytics inserts.
    await client.query(
      "INSERT INTO outbox (id, type, payload) VALUES (gen_random_uuid(), 'OrderPlaced', $1)",
      [JSON.stringify(order)],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// A relay drains the outbox to the event stream. Audit and analytics consumers
// subscribe and write to their own stores (object storage, a columnar warehouse).
export async function relayOutbox(stream: EventStream, batchSize = 500): Promise<number> {
  const client = await orders.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string; type: string; payload: unknown; created_at: Date }>(
      "SELECT id, type, payload, created_at FROM outbox ORDER BY created_at LIMIT $1 FOR UPDATE SKIP LOCKED",
      [batchSize],
    );
    if (rows.length > 0) {
      await stream.publish(
        "orders",
        rows.map((r) => ({ id: r.id, type: r.type, occurredAt: r.created_at.toISOString(), payload: r.payload })),
      );
      await client.query("DELETE FROM outbox WHERE id = ANY($1::uuid[])", [rows.map((r) => r.id)]);
    }
    await client.query("COMMIT");
    return rows.length;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

page-view और search events जिन्हें पहले स्थान पर कभी एक transaction की ज़रूरत नहीं थी database को पूरी तरह छोड़ देते हैं: वे endpoints सीधे event stream पर प्रकाशित करते हैं। नीचे की ओर:

- **audit उपभोक्ता** events को तिथि द्वारा partitioned append-only, अपरिवर्तनीय object storage पर लिखता है, सात-वर्ष की आवश्यकता से मेल खाने वाली एक retention नीति के साथ। यह सस्ता, टिकाऊ है, और कभी checkouts से प्रतिस्पर्धा नहीं करता।
- **analytics उपभोक्ता** events को एक columnar warehouse में load करता है जहाँ रात्रि reports चलती हैं, परिचालन database से दूर।
- **session स्थिति** समाप्ति के साथ एक key-value store में जाती है, और product images एक `bytea` column से एक content delivery network के पीछे object storage में जाती हैं।

[ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उस गारंटी को रखता है जो मायने रखती है (एक order कभी उसके event के बिना नहीं रखा जाता) जबकि भारी data को बाहर ले जाता है। migration के लिए कुछ मार्गदर्शन:

- **विभाजित करने से पहले मापें।** यह खोजने के लिए database के आँकड़ों का उपयोग करें कि कौन सी tables सबसे अधिक writes, I/O, और storage लेती हैं। सबसे बड़े, सबसे कम-transactional workload को पहले ले जाएँ।
- **पूछें कि data के हर टुकड़े को वास्तव में किस संगति की ज़रूरत है।** audit और analytics आमतौर पर सेकंडों की देरी सहन करते हैं। inventory आरक्षण आमतौर पर नहीं।
- **परिचालन लागत गिनें।** हर नए store को backups, monitoring, सुरक्षा, और विशेषज्ञता चाहिए। दो या तीन अच्छी तरह चुने stores अक्सर सात से बेहतर हैं।
- **reads को भी अलग करें।** जब reporting queries समस्या हैं, तो एक read replica या एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) काफ़ी हो सकता है, data कहाँ लिखा जाता है उसे बदले बिना। [CQRS](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) उस विभाजन को औपचारिक बनाता है।
- **जब आकार फ़िट हो तो एक store के भीतर partition करें।** अगर एक विशाल table समस्या है लेकिन इसका पहुँच pattern engine के अनुकूल है, तो [शार्डिंग](../शार्डिंग/) या table partitioning एक नई तकनीक से सरल हो सकता है।

## कब उपयोग करें

एक अकेला store अक्सर सही, जानबूझकर चुनाव है:

- **प्रारंभिक उत्पाद और छोटी टीमें।** एक अच्छी तरह चलाया रिलेशनल डेटाबेस कई की तुलना में संचालित करने में सस्ता और तर्क करने में आसान है। बाद में विभाजित करें, जब माप ऐसा कहें।
- **डेटा जिसे वास्तव में क्रॉस-एंटिटी ट्रांज़ैक्शन चाहिए।** अगर ऑडिट प्रविष्टियों को क़ानूनी रूप से उस बदलाव के साथ परमाणु रूप से कमिट होना आवश्यक है जिसे वे दर्ज करती हैं, तो उन्हें एक साथ रखना सही हो सकता है; इसके बजाय तालिका को पार्टीशन करने पर विचार करें।
- **मामूली, अनुमानित मात्रा।** जब कुल भार डेटाबेस की क्षमता का एक छोटा अंश है और वृद्धि धीमी है, तो प्रतिस्पर्धा नहीं दिखेगी।
- **एक स्टोर जो पहले से कई आकारों के लिए अच्छी तरह फ़िट है।** आधुनिक डेटाबेस जेसन, पूर्ण-पाठ खोज, और पार्टीशनिंग प्रदान करते हैं। जब वर्कलोड छोटे हों तो उन सुविधाओं का उपयोग करना उचित है।

## कब उपयोग न करें

- **जब उच्च-मात्रा, कम-मूल्य writes महत्वपूर्ण transactions के साथ संसाधन साझा करते हैं।** logs, telemetry, और clickstream data को payments से प्रतिस्पर्धा नहीं करनी चाहिए।
- **जब data का एक स्पष्ट रूप से अलग आकार है।** बड़े binaries, time series, graphs, और search indexes के लिए हर एक के लिए बने stores हैं।
- **जब retention आवश्यकताएँ बेतहाशा भिन्न हैं।** सात साल के audit data को आज के orders के backups को धीमा नहीं करना चाहिए।
- **जब आपको स्वतंत्र scaling चाहिए।** अगर एक workload को शिखरों के दौरान दस गुना बढ़ना होगा जबकि दूसरा सपाट रहता है, तो उन्हें अलग करें।
- **जब reporting queries परिचालन store के विरुद्ध चलती हैं।** analytics को एक replica या warehouse पर ले जाएँ।

## संबंधित पैटर्न

- [पॉलीग्लॉट पर्सिस्टेंस](../पॉलीग्लॉट-पर्सिस्टेंस/): सकारात्मक pattern; प्रति data type और पहुँच pattern stores चुनें।
- [बिज़ी डेटाबेस](../बिज़ी-डेटाबेस/): database में बहुत अधिक प्रसंस्करण रखने के बारे में एक भाई-बहन anti-pattern, जो अक्सर इसके साथ दिखता है।
- [साझा डेटाबेस](../साझा-डेटाबेस/): एक schema के ज़रिए एकीकृत होने वाले कई applications, एक अलग लेकिन संबंधित प्रकार का coupling।
- [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/): microservices संस्करण, जहाँ हर सर्विस अपने store की स्वामी है।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): जब आप द्वितीयक data को मुख्य store से बाहर ले जाते हैं तो एक परमाणु हस्तांतरण रखता है।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): write और read models को अलग करता है, अक्सर अलग stores में।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): read models की पूर्व-गणना करता है ताकि reports transactional tables से टकराना बंद करें।
- [शार्डिंग](../शार्डिंग/): एक store के data को nodes में फैलाता है जब समस्या आकार के बजाय मात्रा है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Monolithic Persistence antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/monolithic-persistence/>
- Microsoft, “Busy Database antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-database/>
- Martin Fowler, “PolyglotPersistence”, martinfowler.com, 2011। <https://martinfowler.com/bliki/PolyglotPersistence.html>
- Pramod J. Sadalage और Martin Fowler, *NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*, Addison-Wesley, 2012।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। storage engines, replication, और व्युत्पन्न data पर अध्याय समझाते हैं कि एक store शायद ही कभी हर workload के लिए फ़िट क्यों होता है।
- Chris Richardson, “Pattern: Database per service”, microservices.io। <https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson, “Pattern: Transactional outbox”, microservices.io। <https://microservices.io/patterns/data/transactional-outbox.html>
- Wikipedia, “Polyglot persistence”। <https://en.wikipedia.org/wiki/Polyglot_persistence>
