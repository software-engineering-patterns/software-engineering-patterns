---
title: चेंज डेटा कैप्चर
slug: चेंज-डेटा-कैप्चर
category: data
kind: pattern
summary: एक डेटाबेस में हर committed insert, update, और delete को बदलाव इवेंट्स की एक क्रमित stream में बदलें जिसका दूसरे सिस्टम उपभोग कर सकें।
aliases:
  - चेंज डेटा कैप्चर
  - परिवर्तन डेटा अभिग्रहण
  - सीडीसी
  - लॉग-आधारित परिवर्तन अभिग्रहण
  - Change Data Capture
  - CDC
  - Log-based change capture
tags:
  - data-integration
  - streaming
  - databases
  - event-driven
related:
  - ट्रांज़ैक्शन-लॉग-टेलिंग
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - पोलिंग-पब्लिशर
  - इवेंट-सोर्सिंग
  - राइट-अहेड-लॉग
  - एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड
  - इवेंट-कैरिड-स्टेट-ट्रांसफ़र
  - आइडेम्पोटेंट-रिसीवर
---
# चेंज डेटा कैप्चर

## सारांश

change data capture (CDC) एक डेटाबेस का अवलोकन करता है और आपकी परवाह की पंक्तियों में हर committed बदलाव के लिए commit क्रम में एक इवेंट उत्सर्जित करता है। सबसे मज़बूत रूप डेटाबेस का अपना transaction log पढ़ता है, इसलिए यह हर write देखता है, किसी भी application से, लिखने वाले कोड में बिना किसी बदलाव के। downstream सिस्टम जैसे search indexes, caches, data warehouses, और दूसरी सेवाएँ stream की सदस्यता लेते हैं और स्वयं को अद्यतन रखते हैं।

## अन्य नाम

सीडीसी (CDC), लॉग-आधारित परिवर्तन अभिग्रहण। ट्रिगर-आधारित और क्वेरी-आधारित रूप भी मौजूद हैं, और डेटाबेस-विशिष्ट नामों में लॉजिकल डिकोडिंग (पोस्टग्रेएसक्यूएल), बिनलॉग प्रतिकृति (माइएसक्यूएल), चेंज स्ट्रीम्स (मोंगोडीबी), और चेंज फ़ीड्स (एज़्योर कॉसमॉस डीबी) शामिल हैं।

## उद्देश्य

एक system of record में पहले से हो रहे बदलावों को एक भरोसेमंद, क्रमित इवेंट stream के रूप में उपलब्ध बनाएँ, ताकि व्युत्पन्न डेटा को दोहरे writes, batch exports, या हर लेखक में संशोधनों के बिना लगातार वर्तमान रखा जा सके।

## समस्या

एक marketplace अपनी product listings को PostgreSQL में रखता है। तीन दूसरे सिस्टमों को जानना है कि listings कब बदलती हैं: search cluster, listing API के सामने एक Redis cache, और pricing टीम द्वारा उपयोग किया data warehouse।

पहला दृष्टिकोण दोहरे writes है: हर `UPDATE listings` के बाद, listing सर्विस search engine को भी कॉल करती है और cache key हटाती है। यह तब तक काम करता है जब तक नहीं करता। जब search engine timeout होता है, तो डेटाबेस commit पहले ही हो चुका होता है, इसलिए खोज अब पुराना मूल्य दिखाती है। एक seller-tools सर्विस और एक रात्रि repricing job भी सीधे `listings` में लिखते हैं, और उनमें से कोई search या cache के बारे में नहीं जानता। ग्राहक खोज में ऐसे items देखते हैं जो घंटों पहले हटाए गए थे।

दूसरा दृष्टिकोण एक रात्रि [ETL](https://en.wikipedia.org/wiki/Extract,_transform,_load) export है: `SELECT * FROM listings WHERE updated_at > :last_run`। यह deletes पूरी तरह चूकता है (हटाई पंक्तियों में कोई `updated_at` नहीं), उन updates को चूकता है जिनका कोड `updated_at` छूना भूल गया, और warehouse एक दिन पीछे है। इसके बजाय इसे हर मिनट चलाना डेटाबेस पर scans की बौछार करता है।

इनमें से हर बदलाव पहले से, भरोसेमंद रूप से और क्रम में, डेटाबेस के [write-ahead log](https://en.wikipedia.org/wiki/Write-ahead_logging) में दर्ज है। डेटाबेस इसे crash recovery और replication के लिए उपयोग करता है। समस्या उस तक पहुँचना है।

## संदर्भ और प्रभावी कारक

- **कई सिस्टम एक स्रोत से डेटा निकालते हैं।** search, caches, analytics, और दूसरी सेवाएँ हर एक को अपना दृश्य चाहिए।
- **दोहरे writes परमाणु नहीं हैं।** application कोड से एक डेटाबेस और फिर एक दूसरे सिस्टम में लिखना उन्हें तब असंगत छोड़ता है जब भी दूसरा write विफल होता है।
- **हर लेखक आपके नियंत्रण में नहीं।** batch jobs, admin scripts, और दूसरी सेवाएँ सीधे tables में लिखती हैं।
- **deletes और हर मध्यवर्ती update मायने रखते हैं** कुछ उपभोक्ताओं के लिए, जैसे audit और warehouse इतिहास।
- **ताज़गी मायने रखती है।** मिनट या सेकंड, एक रात्रि batch नहीं।
- **स्रोत डेटाबेस को पीड़ित नहीं होना चाहिए।** polling queries भार जोड़ती हैं; log पढ़ना कहीं सस्ता है।
- **table schemas आंतरिक विवरण हैं।** उन्हें कई उपभोक्ताओं को उजागर करना उन उपभोक्ताओं को स्रोत के डेटा मॉडल से जोड़ता है।

## समाधान

स्रोत डेटाबेस से एक CDC connector जोड़ें। connector डेटाबेस के replication इंटरफ़ेस के ज़रिए transaction log पढ़ता है, हर committed बदलाव को एक संरचित इवेंट में decode करता है, और इवेंट्स को Apache Kafka जैसे एक टिकाऊ, क्रमित log में प्रकाशित करता है, primary key द्वारा विभाजित ताकि एक पंक्ति के सभी बदलाव क्रम में रहें। उपभोक्ता अपनी गति से पढ़ते हैं, अपनी स्थितियाँ ट्रैक करते हैं, और बदलावों को idempotently लागू करते हैं।

एक बदलाव इवेंट में आमतौर पर होता है:

- **ऑपरेशन**: create, update, delete, या snapshot read।
- **पंक्ति की पहले और बाद की छवियाँ** (पहले की छवि डेटाबेस कॉन्फ़िगरेशन पर निर्भर करती है)।
- **स्रोत स्थिति**: log sequence number या binlog स्थिति, जो क्रम देती है और फिर से शुरू करने का समर्थन करती है।
- **Metadata**: table, transaction ID, और commit timestamp।

प्रतिभागी हैं:

- **स्रोत डेटाबेस**: system of record, replication के लिए अपना log रखने और उजागर करने के लिए कॉन्फ़िगर किया गया।
- **CDC connector**: log पढ़ता है, मौजूदा पंक्तियों का एक प्रारंभिक संगत snapshot लेता है, और बदलाव इवेंट्स उत्सर्जित करता है, restarts में अपनी स्थिति याद रखते हुए।
- **बदलाव log**: टिकाऊ, विभाजित इवेंट stream।
- **उपभोक्ता**: indexers, cache अमान्यकर्ता, warehouse loaders, और दूसरी सेवाएँ जो बदलावों को idempotently लागू करती हैं।

बदलाव पकड़ने के तीन तरीक़े हैं, और वे समान रूप से अच्छे नहीं। **Log-आधारित CDC** transaction log पढ़ता है: पूर्ण, क्रमित, कम ओवरहेड, और deletes देखता है। **Trigger-आधारित CDC** डेटाबेस triggers से एक छाया table में बदलाव लिखता है: पूर्ण, और यह हर transaction में write ओवरहेड जोड़ता है। **Query-आधारित CDC** नए timestamp वाली पंक्तियों के लिए poll करता है: सरल, और यह deletes और मध्यवर्ती updates चूकता है। यह पृष्ठ अधिकतर log-आधारित CDC के बारे में है।

स्पष्ट रहें कि CDC अपने पड़ोसियों से कैसे संबंधित है। [ट्रांज़ैक्शन लॉग टेलिंग](../ट्रांज़ैक्शन-लॉग-टेलिंग/) इसी तंत्र को उन संदेशों को प्रकाशित करने के लिए उपयोग करने का microservices पैटर्न है जो एक सर्विस ने एक outbox table में लिखे; यह एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) पर लागू CDC है। अंतर मायने रखता है: व्यावसायिक tables पर CDC table schema को एक सार्वजनिक अनुबंध के रूप में उजागर करता है, जबकि एक outbox पर CDC उन इवेंट्स को प्रकाशित करता है जिन्हें सर्विस ने उद्देश्य से डिज़ाइन किया। [पोलिंग पब्लिशर](../पोलिंग-पब्लिशर/) query-आधारित विकल्प है। [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) इवेंट्स को सत्य का स्रोत बनाता है; CDC उस स्थिति से इवेंट्स निकालता है जो सत्य का स्रोत बनी रहती है।

## संरचना

```mermaid
flowchart LR
    W1[Listing service] -->|SQL writes| DB[(PostgreSQL)]
    W2[Repricing job] -->|SQL writes| DB
    DB -->|write-ahead log via logical replication| C[CDC connector]
    C -->|change events keyed by row| K[[Change log topic]]
    K --> S[Search indexer]
    K --> R[Cache invalidator]
    K --> WH[Warehouse loader]
```

लेखक कुछ विशेष नहीं करते; वे डेटाबेस में commit करते हैं। connector log से committed बदलाव पढ़ता है, repricing job के writes सहित, और उन्हें commit क्रम में प्रकाशित करता है। हर उपभोक्ता अपना offset रखता है, इसलिए एक धीमा warehouse loader search को विलंबित नहीं करता, और एक नया उपभोक्ता एक ताज़ा snapshot से शुरू कर सकता है।

## उदाहरण

नीचे के इवेंट्स Debezium, एक व्यापक रूप से उपयोग किए open-source CDC platform, द्वारा उपयोग किए envelope आकार का अनुसरण करते हैं: `before`, `after`, `op`, और log स्थिति के साथ एक `source` block। उपभोक्ता एक search index और एक cache को `listings` table के साथ क़दम में रखता है।

```typescript
type Op = "c" | "u" | "d" | "r"; // create, update, delete, snapshot read

interface ListingRow {
  id: string;
  seller_id: string;
  title: string;
  price_cents: number;
  status: "active" | "paused" | "removed";
}

interface ChangeEvent<Row> {
  before: Row | null;
  after: Row | null;
  op: Op;
  ts_ms: number;
  source: { table: string; lsn: number; txId: number; snapshot?: string };
}

// The consumer abstraction: at-least-once delivery, ordered per key.
interface ChangeRecord<Row> {
  key: string;
  value: ChangeEvent<Row> | null; // null value is a tombstone that follows a delete
  commit(): Promise<void>;
}

interface SearchIndex {
  // Applies the document only if sourceLsn is newer than the stored one.
  upsertIfNewer(doc: { id: string; title: string; priceCents: number; sellerId: string; sourceLsn: number }): Promise<void>;
  deleteIfNewer(id: string, sourceLsn: number): Promise<void>;
}

interface Cache {
  delete(key: string): Promise<void>;
}

export class ListingChangeConsumer {
  constructor(
    private readonly search: SearchIndex,
    private readonly cache: Cache,
  ) {}

  async handle(record: ChangeRecord<ListingRow>): Promise<void> {
    const event = record.value;
    if (event !== null) await this.apply(event);
    await record.commit(); // only after the change is applied, so a crash means redelivery, not loss
  }

  private async apply(event: ChangeEvent<ListingRow>): Promise<void> {
    const lsn = event.source.lsn;
    const row = event.after ?? event.before;
    if (!row) return; // nothing usable, for example a delete without a before image configured

    await this.cache.delete(`listing:${row.id}`);

    const after = event.op === "d" ? null : event.after;
    if (!after || after.status !== "active") {
      await this.search.deleteIfNewer(row.id, lsn);
      return;
    }
    await this.search.upsertIfNewer({
      id: after.id,
      title: after.title,
      priceCents: after.price_cents,
      sellerId: after.seller_id,
      sourceLsn: lsn,
    });
  }
}

// Wiring with a generic consumer loop:
export async function runListingIndexer(
  records: AsyncIterable<ChangeRecord<ListingRow>>,
  consumer: ListingChangeConsumer,
): Promise<void> {
  for await (const record of records) {
    await consumer.handle(record);
  }
}
```

कई विवरण यहाँ सहीपन ले जाते हैं। उपभोक्ता एक बदलाव लागू करने के बाद ही अपनी स्थिति commit करता है, इसलिए इसे at-least-once वितरण मिलता है। क्योंकि पुनः वितरण होता है, दोनों index ऑपरेशन log sequence number पर सशर्त हैं, जो उन्हें दोहराने के लिए सुरक्षित बनाता है और सुरक्षित अगर एक snapshot ऐसी पंक्तियाँ फिर से चलाए जो index में पहले से हैं (एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/))। repricing job द्वारा रोकी गई एक listing खोज से ग़ायब हो जाती है भले ही repricing job search के बारे में कुछ नहीं जानता। और cache को अपडेट करने के बजाय अमान्य किया जाता है, जो इस उपभोक्ता को सरल रखता है और फिर से भरने को read पथ पर छोड़ता है। production में, जाँचें कि आपका connector बड़ी log स्थितियों को कैसे encode करता है; कुछ 64-bit मान हैं जिनकी आपको `bigint` या strings के रूप में तुलना करनी चाहिए।

## कब उपयोग करें

- कई downstream सिस्टम (search, caches, warehouses, दूसरी सेवाएँ) को एक डेटाबेस के साथ क़दम में रहना होगा, और दोहरे writes अविश्वसनीय साबित हुए हैं।
- आपके नियंत्रण से बाहर के लेखक स्रोत tables संशोधित करते हैं, इसलिए application-स्तरीय hooks हर बदलाव नहीं देख सकते।
- आपको केवल नवीनतम स्थिति नहीं, deletes और मध्यवर्ती updates चाहिए, उदाहरण के लिए audit या warehouse इतिहास के लिए।
- आप स्रोत डेटाबेस पर न्यूनतम भार के साथ लगभग-वास्तविक-समय प्रसार चाहते हैं।
- आप सिस्टमों के बीच डेटा migrate कर रहे हैं, उदाहरण के लिए एक strangler-शैली migration के दौरान, और नए भंडार को पुराने को लगातार ट्रैक करना है।

## कब उपयोग न करें

- downstream उपभोक्ताओं को पंक्ति diffs नहीं, सार्थक व्यावसायिक इवेंट्स (“OrderShipped”) चाहिए। इसके बजाय एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के ज़रिए domain इवेंट्स प्रकाशित करें, या CDC केवल outbox table पर लागू करें।
- आप आंतरिक tables को दूसरी टीमों को एक निहित अनुबंध के रूप में उजागर करेंगे। हर column नाम बदलना उनके लिए एक तोड़ने वाला बदलाव बनता है।
- आपका डेटाबेस या hosting आपको transaction log तक पहुँच नहीं देता, और triggers अस्वीकार्य write ओवरहेड जोड़ेंगे।
- एक दैनिक batch वास्तव में पर्याप्त है। [एक्सट्रैक्ट, ट्रांसफ़ॉर्म, लोड](../एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड/) jobs एक streaming pipeline से चलाने में सरल हैं।
- एक उपभोक्ता है, उसी सर्विस में, जिसे उसी transaction में अपडेट किया जा सकता है। इसके बजाय वह करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर committed बदलाव पकड़ता है, हर लेखक से, बिना application बदलावों के | चलाने के लिए connectors, एक log platform, और उपभोक्ता जोड़ता है |
| बदलाव commit क्रम में, सेकंडों के भीतर आते हैं | भौतिक table संरचना उजागर करता है; schema बदलाव उपभोक्ताओं तक लहराते हैं |
| polling की तुलना में स्रोत पर कम भार | log retention और replication slots प्रबंधित करने होंगे, वरना स्रोत disk भर सकती है |
| दोहरे writes और उनकी असंगतियों को समाप्त करता है | इवेंट्स पंक्तियों का वर्णन करते हैं, इरादे का नहीं; उपभोक्ताओं को अर्थ अनुमान लगाना होगा |
| उपभोक्ता अलग हैं और एक snapshot से फिर से चला या फिर से बना सकते हैं | at-least-once वितरण को idempotent, क्रम-जागरूक उपभोक्ता चाहिए |

केंद्रीय तनाव पूर्णता और युग्मन के बीच है। log-आधारित CDC सब कुछ देखता है, यही ठीक कारण है कि यह व्युत्पन्न डेटा को सही रखने के लिए इतना उपयोगी है। यह आपका आंतरिक schema भी प्रकाशित करता है, यही ठीक कारण है कि यह टीमों के बीच एक integration अनुबंध के रूप में जोखिम भरा है। उस डेटा के लिए कच्चा-table CDC स्वतंत्र रूप से उपयोग करें जिसके आप स्वामी हैं और स्वयं निकालते हैं (आपका अपना search index, आपका अपना cache, आपकी अपनी warehouse tables), और अपने और दूसरी टीमों के बीच एक जान-बूझकर डिज़ाइन किया इवेंट अनुबंध रखें, आमतौर पर एक outbox।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रारंभिक snapshot नियोजित करें।** connectors streaming से पहले मौजूदा पंक्तियाँ पढ़ते हैं; बड़ी tables के लिए, उसमें घंटे लगते हैं और इसे log retention के साथ समन्वित करना होगा ताकि बीच में कोई बदलाव न खोए।
- **replication slots और log retention पर नज़र रखें।** PostgreSQL में, एक निष्क्रिय logical replication slot server को पुराने log segments त्यागने से रोकता है, और disk उपयोग तब तक बढ़ता है जब तक slot का उपभोग या उसे हटाया न जाए।
- **पहले की छवियाँ जान-बूझकर कॉन्फ़िगर करें।** कुछ डेटाबेस updates और deletes की पहले की छवि में केवल primary key शामिल करते हैं जब तक अन्यथा कॉन्फ़िगर न किया जाए।
- **इवेंट्स को primary key द्वारा key करें** ताकि एक पंक्ति का हर बदलाव उसी partition में, क्रम में, उतरे।
- **schema विकास संभालें।** उपभोक्ता पक्ष पर एक schema registry या एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) उपयोग करें, और column बदलावों की घोषणा किसी भी दूसरे API बदलाव की तरह करें।
- **उपभोक्ताओं को idempotent और क्रम-जागरूक बनाएँ**, log स्थितियों या पंक्ति versions का उपयोग करते हुए, जैसा उदाहरण में।
- **स्रोत के पास छानें और रूपांतरित करें।** उन columns को जो उपभोक्ताओं को नहीं देखने चाहिए, जैसे व्यक्तिगत डेटा, हर उपभोक्ता के बजाय connector कॉन्फ़िगरेशन में हटाएँ।
- **end-to-end lag की निगरानी करें** commit समय से उपभोक्ता लागू समय तक, केवल connector स्वास्थ्य नहीं।

## ज्ञात उपयोग

- डेबेज़ियम PostgreSQL, MySQL, SQL Server, MongoDB, Oracle, और दूसरों के लिए log-आधारित CDC connectors देता है, आमतौर पर Kafka Connect पर चलते हुए।
- पोस्टग्रेएसक्यूएल logical decoding और replication slots के ज़रिए committed बदलाव उजागर करता है, जिन पर CDC tools बनते हैं।
- माइक्रोसॉफ़्ट SQL Server में अंतर्निहित change data capture है जो transaction log से बदलावों को change tables में दर्ज करता है।
- अमेज़न डायनमोडीबी स्ट्रीम्स, मोंगोडीबी के चेंज स्ट्रीम्स, और एज़्योर कॉसमॉस डीबी का चेंज फ़ीड डेटाबेस सुविधाओं के रूप में CDC-शैली बदलाव धाराएँ देते हैं।
- लिंक्डइन ने Databus बनाया और open-source किया, search indexes और caches जैसे downstream उपभोक्ताओं तक डेटाबेस बदलाव प्रसारित करने के लिए एक CDC सिस्टम।

## संबंधित पैटर्न

- [ट्रांज़ैक्शन लॉग टेलिंग](../ट्रांज़ैक्शन-लॉग-टेलिंग/): संदेशों को भरोसेमंद रूप से प्रकाशित करने के लिए एक outbox table पर लागू CDC।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): स्थिति बदलाव के उसी transaction में इच्छित इवेंट्स दर्ज करता है; CDC उन्हें आगे भेजने का एक सामान्य तरीक़ा है।
- [पोलिंग पब्लिशर](../पोलिंग-पब्लिशर/): query-आधारित विकल्प, सरल और कम पूर्ण।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): स्थिति से इवेंट्स निकालने के बजाय इवेंट्स को सत्य के स्रोत के रूप में संग्रहीत करता है।
- [राइट-अहेड लॉग](../राइट-अहेड-लॉग/): वह डेटाबेस तंत्र जिसे log-आधारित CDC पढ़ता है।
- [एक्सट्रैक्ट, ट्रांसफ़ॉर्म, लोड](../एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड/): डेटा की batch आवाजाही, जिसे CDC ताज़गी के लिए अक्सर बदलता है।
- [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/): CDC इवेंट्स अक्सर पूरी पंक्ति स्थिति ले जाते हैं, जो उपभोक्ताओं को स्थानीय प्रतियाँ रखने देता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): उपभोक्ता पक्ष पर आवश्यक क्योंकि वितरण at least once है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 11 change data capture और event sourcing से उसके संबंध को कवर करता है। <https://dataintensive.net/>
- Martin Kleppmann, “Turning the database inside-out with Apache Samza”, Confluent blog, 2015। <https://www.confluent.io/blog/turning-the-database-inside-out-with-apache-samza/>
- Jay Kreps, “The Log: What every software engineer should know about real-time data's unifying abstraction”, LinkedIn Engineering blog, 2013।
- Chris Richardson, “Pattern: Transaction log tailing”, microservices.io। <https://microservices.io/patterns/data/transaction-log-tailing.html>
- Debezium दस्तावेज़ीकरण। <https://debezium.io/documentation/reference/stable/index.html>
- PostgreSQL दस्तावेज़ीकरण, “Logical Decoding”। <https://www.postgresql.org/docs/current/logicaldecoding.html>
- Microsoft, “What is change data capture (CDC)?”, SQL Server दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/sql/relational-databases/track-changes/about-change-data-capture-sql-server>
- Amazon Web Services, “Change data capture for DynamoDB Streams”, Amazon DynamoDB Developer Guide। <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html>
- MongoDB दस्तावेज़ीकरण, “Change Streams”। <https://www.mongodb.com/docs/manual/changeStreams/>
- Wikipedia, “Change data capture”। <https://en.wikipedia.org/wiki/Change_data_capture>
