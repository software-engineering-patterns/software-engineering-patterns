---
title: कप्पा आर्किटेक्चर
slug: कप्पा-आर्किटेक्चर
category: data
kind: pattern
summary: एक अपरिवर्तनीय, फिर से चलाने योग्य log को system of record मानें और हर गणना, लाइव और ऐतिहासिक, एक stream processing पथ से चलाएँ।
aliases:
  - कप्पा आर्किटेक्चर
  - लॉग-केंद्रित आर्किटेक्चर
  - Kappa Architecture
  - Log-centric architecture
tags:
  - streaming
  - event-log
  - data-pipelines
  - reprocessing
related:
  - लैम्ब्डा-आर्किटेक्चर
  - स्ट्रीम-प्रोसेसिंग
  - इवेंट-सोर्सिंग
  - चेंज-डेटा-कैप्चर
  - मटीरियलाइज़्ड-व्यू
  - विंडोइंग
  - वॉटरमार्क
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
---
# कप्पा आर्किटेक्चर

## सारांश

Kappa आर्किटेक्चर सभी आने वाले डेटा को एक टिकाऊ, append-only log में रखता है और हर output को उस log से एक अकेले stream processing job के साथ निकालता है। जब तर्क बदलता है, तो आप एक अलग batch सिस्टम नहीं चलाते: आप उसी job का एक नया version log की शुरुआत से शुरू करते हैं, उसे पकड़ने देते हैं, और पाठकों को उसके output पर स्विच करते हैं। एक codebase, एक संसाधन मॉडल, और इतिहास बस एक stream है जिसे आप एक पहले के offset से पढ़ते हैं।

## अन्य नाम

लॉग-केंद्रित आर्किटेक्चर (log-centric architecture)। Jay Kreps ने 2014 में [लैम्ब्डा आर्किटेक्चर](../लैम्ब्डा-आर्किटेक्चर/) से जान-बूझकर विपरीतता के रूप में “Kappa” नाम गढ़ा, और लोग अक्सर विचार को बस “log से पुनः संसाधन” के रूप में वर्णित करते हैं।

## उद्देश्य

एक संसाधन पथ से कम-latency परिणाम और सही, पुनः गणना योग्य इतिहास दोनों पाएँ, ताकि आप अपने व्यावसायिक तर्क का एक अकेला कार्यान्वयन बनाए रखें, दो के बजाय जो अलग भटकते हैं।

## समस्या

मान लीजिए आप एक ऑनलाइन marketplace चलाते हैं और एक विक्रेता dashboard चाहिए जो प्रति विक्रेता प्रति घंटे राजस्व दिखाए, सेकंडों में अपडेट होता हुआ। आपको उन संख्याओं का सही होना भी चाहिए: refunds देर से आते हैं, मुद्रा रूपांतरण में एक bug ठीक होता है, और finance चाहता है कि पिछली तिमाही सुधारे नियम के साथ फिर से गणना हो।

क्लासिक उत्तर, Lambda आर्किटेक्चर, दो सिस्टम साथ-साथ चलाता है। एक batch परत (मान लीजिए, data lake पर रात्रि Spark jobs) कच्चे डेटा से सब कुछ फिर से गणना करती है और सत्य मानी जाती है। एक speed परत (एक streaming job) batch के पकड़ने तक अनुमानित, हाल की संख्याएँ उत्पन्न करती है। एक serving परत दोनों को मिलाती है।

एक वर्ष बाद, टीम के पास दो frameworks में दो test suites के साथ “प्रति विक्रेता प्रति घंटे राजस्व” के दो कार्यान्वयन हैं। streaming version refunds को एक तरह संभालता है और batch version दूसरी तरह। हर बदलाव दो बार ship होता है, और dashboard कभी-कभी उछलता है जब batch view speed view को बदलता है। एक विसंगति debug करने का मतलब दोनों codebases पढ़ना और पूछना है कि कौन ग़लत है। batch परत मुख्य रूप से इसलिए मौजूद है क्योंकि किसी को streaming job के पुनः संसाधित करने योग्य होने पर भरोसा नहीं था।

Kappa जो प्रश्न पूछता है वह सरल है: अगर आपका stream processor पूरा इतिहास पढ़ सकता है और सही परिणाम उत्पन्न कर सकता है, तो batch परत रखें ही क्यों?

## संदर्भ और प्रभावी कारक

- **एक तर्क, एक जगह।** batch और streaming कोड में दोहराया व्यावसायिक तर्क भटकता है, और विचलन असहमत संख्याओं के रूप में दिखता है।
- **कम latency मायने रखती है।** उपयोगकर्ता सेकंडों की अपेक्षा करते हैं, कल सुबह की नहीं।
- **तर्क बदलता है।** bugs ठीक होते हैं और परिभाषाएँ बदलती हैं, इसलिए आपको नए कोड के साथ इतिहास फिर से गणना करने में सक्षम होना चाहिए।
- **भंडारण सस्ता है; replay समय पर compute मुफ़्त नहीं।** एक log में महीनों या वर्षों के कच्चे इवेंट्स रखना वहनीय है, लेकिन उन्हें फिर से चलाने में समय और क्षमता लगती है।
- **क्रम और देर से आया डेटा वास्तविक हैं।** इवेंट्स क्रम से बाहर आते हैं, और एक सही streaming job को event time, windows, और watermarks के साथ उसे संभालना होगा।
- **परिचालन सरलता बनाम विशेषज्ञ उपकरण।** एक stack चलाना आसान है, लेकिन कुछ कार्यभार (बड़े ad hoc joins, मॉडल प्रशिक्षण) batch engines में अधिक स्वाभाविक हैं।

## समाधान

एक अपरिवर्तनीय, विभाजित, फिर से चलाने योग्य log को सत्य का स्रोत बनाएँ, और हर व्युत्पन्न dataset को एक stream processor द्वारा गणना किए उस log के एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) के रूप में मानें।

प्रतिभागी हैं:

- **इवेंट log**: एक टिकाऊ, क्रमित, append-only log (उदाहरण के लिए Apache Kafka या Apache Pulsar) जिसका retention इतना लंबा हो कि आपकी परवाह की हर चीज़ फिर से बनाई जा सके, या तो इवेंट्स को अनिश्चित काल तक रखकर या keyed डेटा के लिए log compaction उपयोग करके।
- **Producers**: सेवाएँ जो log में तथ्य जोड़ती हैं, अक्सर [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) या [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के ज़रिए।
- **Stream processing job**: व्यावसायिक तर्क का एक versioned कार्यान्वयन, log से पढ़ता और परिणाम लिखता हुआ। यह event time में काम करता है और नियतात्मक है, इसलिए उसी इनपुट को फिर से चलाना वही output देता है।
- **Serving भंडार**: एक डेटाबेस, search index, या cache जो पाठकों के लिए job की output tables रखता है।
- **Version switch**: वह तंत्र (एक config मान, एक डेटाबेस view, एक alias) जो पाठकों को बताता है कि कौन सी output table वर्तमान है।

पुनः संसाधन इस तरह काम करता है। तर्क बदलने के लिए, आप version 1 के साथ job version 2 deploy करते हैं। version 2 offset शून्य (या आपको चाहिए सबसे पुराने offset) पर शुरू होता है और एक नई output table में लिखता है। जब यह log के head तक पकड़ लेता है, तो आप पाठकों को नई table की ओर इंगित करते हैं, फिर version 1 रोकते हैं और उसका output गिराते हैं। कुछ भी जगह पर उत्परिवर्तित नहीं होता, इसलिए rollback का मतलब पाठकों को वापस इंगित करना है।

## संरचना

```mermaid
flowchart LR
    P1[Order service] --> L[(Immutable event log)]
    P2[Refund service] --> L
    L --> J1[Job v1: live]
    L --> J2[Job v2: replaying from offset 0]
    J1 --> T1[(revenue_v1)]
    J2 --> T2[(revenue_v2)]
    T1 --> A{Current alias}
    T2 -.after catch-up.-> A
    A --> D[Seller dashboard]
```

producers log में तथ्य जोड़ते हैं और उन्हें कभी अपडेट नहीं करते। Job v1 वर्तमान traffic की सेवा करता है। जब तर्क बदलता है, Job v2 उसी log को एक ताज़ा table में फिर से चलाता है। v2 के पकड़ने पर alias पलटता है, और पाठक कभी आधी-बनी table नहीं देखते। बिंदीदार किनारा पूरे डिज़ाइन में एकमात्र समन्वय चरण है।

## उदाहरण

नीचे का application-पक्ष TypeScript एक नियतात्मक, versioned stream job है। यह ऑर्डर और refund इवेंट्स उपभोग करता है, event time में प्रति विक्रेता प्रति घंटे राजस्व aggregate करता है, और एक versioned output table में idempotent upserts लिखता है। वही कोड लाइव traffic और पूर्ण replays की सेवा करता है; केवल प्रारंभिक offset और output table भिन्न हैं।

```typescript
type MarketplaceEvent =
  | { type: "OrderPaid"; eventId: string; sellerId: string; amountCents: number; currency: string; occurredAt: string }
  | { type: "OrderRefunded"; eventId: string; sellerId: string; amountCents: number; currency: string; occurredAt: string };

interface LogRecord {
  partition: number;
  offset: bigint;
  value: MarketplaceEvent;
}

interface EventLog {
  read(topic: string, fromOffset: "earliest" | "committed", groupId: string): AsyncIterable<LogRecord>;
  commit(groupId: string, partition: number, offset: bigint): Promise<void>;
}

interface RevenueStore {
  upsertHourly(table: string, sellerId: string, hourStart: string, deltaCents: number, eventId: string): Promise<void>;
  setCurrentTable(alias: string, table: string): Promise<void>;
  lagBehindHead(groupId: string): Promise<number>;
}

interface FxRates {
  toUsdCents(amountCents: number, currency: string, at: Date): number;
}

const JOB_VERSION = 2; // bump when the logic changes; v2 fixed refund currency conversion

function hourBucket(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString();
}

// Pure and deterministic: same event in, same delta out, live or during replay.
export function revenueDelta(event: MarketplaceEvent, fx: FxRates): { sellerId: string; hour: string; cents: number } {
  const at = new Date(event.occurredAt); // event time, never wall-clock time
  const usd = fx.toUsdCents(event.amountCents, event.currency, at);
  const sign = event.type === "OrderRefunded" ? -1 : 1;
  return { sellerId: event.sellerId, hour: hourBucket(event.occurredAt), cents: sign * usd };
}

export async function runRevenueJob(log: EventLog, store: RevenueStore, fx: FxRates, replay: boolean): Promise<void> {
  const groupId = `seller-revenue-v${JOB_VERSION}`;
  const table = `seller_revenue_hourly_v${JOB_VERSION}`;
  let processed = 0;

  for await (const record of log.read("marketplace-events", replay ? "earliest" : "committed", groupId)) {
    const delta = revenueDelta(record.value, fx);
    // The store deduplicates on eventId, so a redelivered event is a no-op.
    await store.upsertHourly(table, delta.sellerId, delta.hour, delta.cents, record.value.eventId);

    if (++processed % 1_000 === 0) {
      await log.commit(groupId, record.partition, record.offset + 1n);
      if (replay && (await store.lagBehindHead(groupId)) < 100) {
        await store.setCurrentTable("seller_revenue_hourly", table); // cut readers over once caught up
        replay = false;
      }
    }
  }
}
```

कुछ विवरण पैटर्न ले जाते हैं। `revenueDelta` `occurredAt` उपयोग करता है, `Date.now()` नहीं, इसलिए महीनों बाद एक replay हर इवेंट को उसी घंटे bucket में रखता है। विनिमय दर इवेंट समय के अनुसार खोजी जाती है, यही कारण है कि v2 में रूपांतरण bug ठीक करना सुधारा इतिहास उत्पन्न करता है। writes [idempotent](https://en.wikipedia.org/wiki/Idempotence) हैं, `eventId` पर keyed ([आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) देखें), इसलिए replay के दौरान at-least-once वितरण दोहरी गिनती नहीं कर सकता। और cut-over एक alias के ज़रिए होता है, कभी v1 की table फिर से लिखकर नहीं।

infrastructure के संदर्भ में, topic `marketplace-events` को ऐसा retention चाहिए जो आपके पूर्ण पुनः गणना horizon को कवर करे, समानांतर में replay करने के लिए पर्याप्त partitions, और प्रति job version एक consumer group ताकि v1 और v2 स्वतंत्र offsets रखें।

## कब उपयोग करें

- आपका व्युत्पन्न डेटा एक क्रमित इवेंट इतिहास के एक फ़ंक्शन के रूप में व्यक्त किया जा सकता है, और वही तर्क “अभी” और “सब कुछ फिर से गणना करें” दोनों की सेवा करता है।
- आप पहले से मूल infrastructure के रूप में लंबे retention वाला एक टिकाऊ log चलाते हैं, या चलाने को तैयार हैं।
- आपके पास एक Lambda आर्किटेक्चर है जिसकी batch और speed परतें असहमत होती रहती हैं और आप एक कार्यान्वयन चाहते हैं।
- latency आवश्यकताएँ सेकंड से मिनट हैं, और सहीपन आवश्यकताओं में तर्क बदलावों के बाद इतिहास फिर से गणना करना शामिल है।
- आपके outputs ऐसे views हैं जो साथ-साथ फिर से बनाए और बदले जा सकते हैं, जैसे dashboards, search indexes, feature tables, या read मॉडल।

## कब उपयोग न करें

- आपका अधिकांश कार्यभार बड़े ऐतिहासिक datasets पर ad hoc विश्लेषण है (जटिल joins, खोजपूर्ण SQL)। एक warehouse या [डेटा लेकहाउस](../डेटा-लेकहाउस/) बेहतर फिट है।
- पूरा इतिहास फिर से चलाने में दिन लगेंगे और आप दो job versions के लिए समानांतर क्षमता वहन नहीं कर सकते; snapshots साथ में आंशिक replay पर विचार करें, या एक batch पथ रखें।
- सत्य का स्रोत एक परिवर्तनशील relational डेटाबेस है जिसे कोई इवेंट stream में नहीं बदलेगा, और दैनिक ताज़गी पर्याप्त है। एक निर्धारित [एक्सट्रैक्ट, ट्रांसफ़ॉर्म, लोड](../एक्सट्रैक्ट-ट्रांसफ़ॉर्म-लोड/) job सरल है।
- आपका तर्क बाहरी स्थिति पर निर्भर करता है जो replay समय पर पुनः उत्पन्न नहीं की जा सकती (उदाहरण के लिए, एक लाइव मूल्य निर्धारण API कॉल करना), इसलिए एक replay वही उत्तर नहीं देगा।
- नियम इतिहास से व्यक्तिगत डेटा हटाने की माँग करते हैं, और आपके पास एक अपरिवर्तनीय log में उसका सम्मान करने के लिए crypto-shredding या compaction की कोई योजना नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| दो के बजाय व्यावसायिक तर्क का एक कार्यान्वयन | लंबा log retention और जल्दी replay करने के लिए पर्याप्त throughput चाहिए |
| उसी कोड से कम-latency outputs और सही इतिहास | replays लाइव traffic से प्रतिस्पर्धा करते हैं जब तक आप अतिरिक्त क्षमता प्रावधान न करें |
| तर्क बदलाव “v2 deploy करें, replay करें, alias पलटें” बनते हैं, आसान rollback के साथ | stream jobs को नियतात्मक और event-time जागरूक होना होगा, जिसमें अनुशासन लगता है |
| व्युत्पन्न भंडार फेंकने योग्य हैं, इसलिए आप नए views सस्ते में जोड़ सकते हैं | कुछ batch-आकार के कार्यभार streams के रूप में भद्दे हैं |
| स्पष्ट lineage: हर output log का एक फ़ंक्शन है | एक अपरिवर्तनीय log से डेटा हटाना कठिन है |

केंद्रीय तनाव कोड की सरलता और पुनः संसाधन की लागत के बीच है। Kappa दूसरा codebase हटाता है, लेकिन यह बोझ log और stream processor पर डालता है: log को पर्याप्त इतिहास रखना होगा, और processor को उसे इतनी तेज़ी से फिर से चलाना होगा कि एक तर्क बदलाव एक नियमित दोपहर हो, सप्ताह भर का project नहीं। अपना replay throughput जल्दी मापें। अगर एक पूर्ण replay तेज़ है, तो Kappa आमतौर पर एक स्पष्ट जीत है; अगर यह दर्दनाक रूप से धीमा है, तो batch परत हटाने से पहले snapshots, compaction, और समानांतरता में निवेश करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर जगह event time उपयोग करें।** processing time द्वारा bucketing replays को अलग परिणाम देने पर मजबूर करती है। देर से आगमन संभालने के लिए event time को [विंडोइंग](../विंडोइंग/) और [वॉटरमार्क](../वॉटरमार्क/) के साथ जोड़ें।
- **jobs, consumer groups, और output tables को साथ version करें।** एक साझा नाम साथ-साथ replay को असंभव बनाता है।
- **बाहरी lookups को पुनः उत्पन्न करने योग्य रखें।** अगर संवर्धन डेटा समय के साथ बदलता है (विनिमय दरें, उत्पाद catalogs), तो उसे भी log में रखें, या इवेंट समय के अनुसार उसे खोजें।
- **retention को स्पष्ट रूप से नियोजित करें।** या तो कच्चे इवेंट्स को tiered storage में हमेशा के लिए रखें, या entity-keyed topics के लिए log compaction उपयोग करें और स्वीकार करें कि आप केवल नवीनतम स्थिति फिर से बना सकते हैं, हर मध्यवर्ती मान नहीं।
- **replays को throttle करें।** एक replay पूरी गति से पढ़ता है और लाइव उपभोक्ताओं को broker bandwidth से वंचित कर सकता है। ऐतिहासिक reads के लिए quotas या एक अलग cluster उपयोग करें।
- **दर्ज streams के साथ परीक्षण करें।** शुद्ध transformation को इवेंट्स का एक निश्चित अनुक्रम दें और outputs का दावा करें। फिर क्रम-असंवेदनशीलता सिद्ध करने के लिए उसी अनुक्रम को अपनी अनुमत देरी के भीतर फेंटकर फिर से चलाएँ।
- **व्यक्तिगत डेटा संभालें।** प्रति-विषय keys के साथ व्यक्तिगत fields को encrypt करें ताकि आप key हटाकर एक व्यक्ति को “भूल” सकें, एक तकनीक जिसे अक्सर crypto-shredding कहा जाता है।

## ज्ञात उपयोग

- लिंक्डइन, जहाँ Jay Kreps और सहकर्मियों ने एक एकीकृत अमूर्तता के रूप में log के विचार के इर्द-गिर्द Apache Kafka और Apache Samza बनाए।
- अपाचे Kafka Streams और ksqlDB, जो tables को changelog topics के materializations के रूप में मानते हैं जिन्हें उन्हें फिर से चलाकर फिर से बनाया जा सकता है।
- अपाचे Flink, जिसका दस्तावेज़ीकरण इसे एक API के साथ असीमित और सीमित दोनों streams के लिए स्थापित करता है, वह संसाधन मॉडल जिस पर Kappa निर्भर करता है।
- उबर ने अपने इंजीनियरिंग blog पर streaming pipelines के लिए Kappa-शैली backfills का वर्णन किया है, अलग batch कोड बनाए रखने के बजाय ऐतिहासिक डेटा पर streaming jobs का पुनः उपयोग करते हुए।

## संबंधित पैटर्न

- [लैम्ब्डा आर्किटेक्चर](../लैम्ब्डा-आर्किटेक्चर/): दो-पथ डिज़ाइन जिसे Kappa एक अकेले streaming पथ से बदलता है।
- [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/): वह संसाधन मॉडल जिस पर Kappa बना है; Kappa इसे एकमात्र पथ बनाने के बारे में एक आर्किटेक्चर निर्णय है।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): वही “log सत्य है, स्थिति व्युत्पन्न है” विचार एक analytics platform में नहीं बल्कि एक सर्विस के अंदर लागू।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): मौजूदा डेटाबेस को उस इवेंट log में बदलने का सामान्य तरीक़ा जिसकी Kappa को ज़रूरत है।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): हर Kappa output एक है, log फिर से चलाकर फिर से बनाया।
- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): CQRS में read मॉडल अक्सर Kappa-शैली में बनाए रखे जाते हैं।
- [विंडोइंग](../विंडोइंग/) और [वॉटरमार्क](../वॉटरमार्क/): वे उपकरण जो लाइव संसाधन और replay दोनों के दौरान event-time aggregation को सही बनाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Jay Kreps, “Questioning the Lambda Architecture”, O'Reilly Radar, 2014। वह लेख जिसने Kappa को नाम दिया। <https://www.oreilly.com/radar/questioning-the-lambda-architecture/>
- Jay Kreps, “The Log: What every software engineer should know about real-time data's unifying abstraction”, LinkedIn Engineering blog, 2013।
- Jay Kreps, *I Heart Logs: Event Data, Stream Processing, and Data Integration*, O'Reilly Media, 2014। <https://www.oreilly.com/library/view/i-heart-logs/9781491909379/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 11, “Stream Processing”। <https://dataintensive.net/>
- Tyler Akidau, Slava Chernyak, और Reuven Lax, *Streaming Systems*, O'Reilly Media, 2018। <https://www.oreilly.com/library/view/streaming-systems/9781491983867/>
- Nathan Marz और James Warren, *Big Data: Principles and best practices of scalable realtime data systems*, Manning, 2015। Lambda आर्किटेक्चर का स्रोत, विरोधाभास के लिए उपयोगी। <https://www.manning.com/books/big-data>
- Microsoft, “Big data architectures”, Azure Architecture Center, जो Lambda और Kappa दोनों का वर्णन करता है। <https://learn.microsoft.com/en-us/azure/architecture/databases/guide/big-data-architectures>
- Apache Kafka दस्तावेज़ीकरण, “Kafka Streams”। <https://kafka.apache.org/documentation/streams/>
- Wikipedia, “Lambda architecture”, जो Kappa विकल्प को भी कवर करता है। <https://en.wikipedia.org/wiki/Lambda_architecture>
