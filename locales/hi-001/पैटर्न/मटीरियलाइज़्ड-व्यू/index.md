---
title: मटीरियलाइज़्ड व्यू
slug: मटीरियलाइज़्ड-व्यू
category: cloud
kind: pattern
summary: एक query को जिस डेटा की ज़रूरत है उसे, उसी आकार में जिसकी उसे ज़रूरत है, पहले से गणना करके संग्रहित करें, ताकि reads तेज़ रहें तब भी जब स्रोत डेटा फैला हो या ऐसे प्रारूप में संग्रहित हो जिस पर query करना कठिन हो।
aliases:
  - भौतिकीकृत दृश्य
  - मटीरियलाइज़्ड व्यू
  - पठन मॉडल
  - प्रक्षेपण
  - Materialized View
  - Read Model
  - Projection
tags:
  - data
  - performance
  - cqrs
  - eventual-consistency
related:
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - इवेंट-सोर्सिंग
  - इंडेक्स-टेबल
  - कैश-असाइड
  - डीनॉर्मलाइज़ेशन
  - चेंज-डेटा-कैप्चर
  - इवेंट-कैरिड-स्टेट-ट्रांसफ़र
---
# मटीरियलाइज़्ड व्यू

## सारांश

एक भौतिकीकृत दृश्य डेटा की एक कॉपी है जिसे एक विशेष प्रकार की query के लिए पहले से फिर से आकार दिया गया है। read समय पर join, filter, और समुच्चय करने के बजाय, आप वह काम एक बार करते हैं जब स्रोत डेटा बदलता है और परिणाम संग्रहित करते हैं। reads सस्ते lookups बन जाते हैं; लागत write पथ पर और दृश्य को अद्यतन रखने पर चली जाती है।

## अन्य नाम

पठन मॉडल (read model) और प्रक्षेपण (projection), विशेष रूप से [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) या [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) से बने सिस्टमों में। डेटाबेस उत्पाद उसी विचार के एक अंतर्निहित, engine-प्रबंधित वर्ज़न के लिए “materialized view” उपयोग करते हैं; “indexed view” SQL Server का शब्द है।

## उद्देश्य

एक विशिष्ट, बार-बार, या महँगी query को ऐसे भंडारण से सेवा दें जिसमें पहले से उत्तर है, ताकि जिस डेटा मॉडल में आप लिखते हैं वह लिखने के लिए अनुकूलित रह सके, और query उस चुनाव की क़ीमत न चुकाए।

## समस्या

एक online दुकान की कल्पना करें जिसके ऑर्डर एक document डेटाबेस में रहते हैं। हर ऑर्डर document customer ID, line items, मूल्य, और स्थिति रखता है। वह मॉडल एक ऑर्डर देने और अपडेट करने के लिए बढ़िया है: एक document, एक write, कोई joins नहीं।

अब account page को हर ग्राहक को एक सारांश दिखाना है: उन्होंने कितने ऑर्डर दिए हैं, इस साल कितना ख़र्च किया है, उनका सबसे हालिया ऑर्डर क्या था, और कितने ऑर्डर अभी भी रास्ते में हैं। वर्तमान मॉडल के साथ, हर page दृश्य उस ग्राहक के हर ऑर्डर को load करता है और चीज़ें जोड़ता है। तीन ऑर्डर वाले एक ग्राहक के लिए यह ठीक है। 40,000 ऑर्डर वाले एक business खाते के लिए यह सेकंड लेता है, megabytes पढ़ता है, और हर एक page load पर चलता है। support dashboard की सभी ग्राहकों में वही समस्या है, और वित्त टीम प्रति उत्पाद प्रति दिन राजस्व चाहती है, जिसका मतलब है अब तक दिए हर ऑर्डर को scan करना।

आप उन queries के अनुकूल order schema बदल सकते हैं, लेकिन तब write पथ बदतर होता है, और अगली query वैसे भी एक अलग आकार चाहेगी। आप एक cache जोड़ सकते हैं, लेकिन एक cache धीमी query का परिणाम बाद में संग्रहित करता है; पहला read अभी भी धीमा है, और आपको अभी भी जानना है कि cached मान कब फेंकना है। मूल समस्या यह है कि डेटा उस आकार में संग्रहित है जो लेखक के अनुकूल है, और पाठक एक अलग आकार चाहता है।

## संदर्भ और प्रभावी कारक

- **write मॉडल और read मॉडल अलग आकार चाहते हैं।** सामान्यीकृत या aggregate-उन्मुख भंडारण अपडेट को सुरक्षित और सरल बनाता है; queries डेटा को पहले से joined, पहले से filtered, और पहले से समुच्चित चाहती हैं।
- **कुछ queries डेटा बदलने से कहीं अधिक बार चलती हैं।** जब उत्तर शायद ही बदलता है तो हर read पर पूरी लागत चुकाना व्यर्थ है।
- **स्रोत डेटा भंडारों या सर्विसों में फैला हो सकता है।** orders, customers, और shipping से डेटा चाहने वाली एक query तीन डेटाबेसों में सस्ते में, या बिल्कुल भी, join नहीं कर सकती।
- **कुछ भंडार query नहीं चला सकते।** key-value भंडार, blob storage, और कई NoSQL डेटाबेस सीमित query क्षमताएँ देते हैं।
- **ताज़गी मायने रखती है, लेकिन शायद ही millisecond तक।** कई read screens एक ऐसे दृश्य को सह लेती हैं जो स्रोत से एक सेकंड या एक मिनट पीछे है।
- **डेटा की हर कॉपी एक दायित्व है।** हर व्युत्पन्न कॉपी को सही रखना, bugs के बाद फिर से बनाना, और मूल की तरह सुरक्षित करना होगा।

## समाधान

स्रोत डेटा से एक अलग, query-आकार का डेटासेट बनाएँ और स्रोत बदलने पर उसे अद्यतन रखें। दृश्य कभी रिकॉर्ड की प्रणाली नहीं है: इसे हमेशा फेंका और स्रोत से फिर से बनाया जा सकता है। writes स्रोत पर जाते हैं; पहले से गणना किए आकार की ज़रूरत वाले reads दृश्य पर जाते हैं।

दृश्य को वर्तमान रखने के दो व्यापक तरीक़े हैं:

- **क्रमिक अपडेट।** स्रोत में हर बदलाव (एक domain इवेंट, एक [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) रिकॉर्ड, एक संदेश) होते ही दृश्य पर लागू होता है। यह विलंब कम और काम बदलाव के अनुपात में रखता है।
- **पूर्ण या आवधिक ताज़गी।** एक job एक schedule पर या माँग पर पूरे दृश्य की फिर से गणना करता है। यह सरल और स्व-सुधारक है, लेकिन दृश्य अंतिम ताज़गी के बाद के समय जितना बासी है, और ताज़गी लागत डेटा के साथ बढ़ती है।

कई सिस्टम दोनों उपयोग करते हैं: ताज़गी के लिए क्रमिक अपडेट, और भटकाव ठीक करने और दृश्य के अपने लॉजिक में बदलाव लागू करने के लिए कभी-कभार एक पूर्ण पुनर्निर्माण।

प्रतिभागी हैं:

- **स्रोत भंडार**: रिकॉर्ड की प्रणाली जिसमें commands लिखते हैं।
- **बदलाव feed**: स्रोत से बदलावों की धारा, जैसे domain इवेंट, एक outbox, या एक डेटाबेस का बदलाव log।
- **Projector** (जिसे view builder या denormalizer भी कहते हैं): बदलाव उपभोग करता है और दृश्य अपडेट करता है। इसे [idempotent](https://en.wikipedia.org/wiki/Idempotence) और क्रम-जागरूक होना चाहिए, क्योंकि feeds फिर से देते हैं और कभी-कभी क्रम बदलते हैं।
- **दृश्य भंडार**: पहले से गणना किया डेटा रखता है। यह उसी डेटाबेस में एक table, एक अलग डेटाबेस, एक खोज index, या एक cache हो सकता है।
- **Query पक्ष**: application कोड जो केवल दृश्य से पढ़ता है।

विचार पुराना और अच्छी तरह अध्ययन किया गया है: relational डेटाबेसों ने दशकों से एक [materialized view](https://en.wikipedia.org/wiki/Materialized_view) फ़ीचर दिया है। cloud पैटर्न इसे उन मामलों तक सामान्यीकृत करता है जहाँ स्रोत और दृश्य अलग भंडारों में रहते हैं, अक्सर अलग सर्विसों के स्वामित्व में, और जहाँ डेटाबेस engine के बजाय application दृश्य को वर्तमान रखता है।

## संरचना

```mermaid
flowchart LR
    Client[Client] -->|commands| Write[Order service]
    Write -->|writes| Source[(Order store)]
    Write -->|publishes| Feed[[Change feed]]
    Feed --> Projector[Projector]
    Projector -->|upserts| View[(Customer summary view)]
    Client -->|queries| Read[Account page API]
    Read -->|reads| View
    Rebuild[Rebuild job] -.->|replays source| Projector
```

commands order सर्विस पर जाते हैं, जो order भंडार में लिखती है और हर स्टेट संक्रमण के लिए एक बदलाव प्रकाशित करती है। projector उन बदलावों को उपभोग करता है और सारांश दृश्य में प्रति ग्राहक एक पंक्ति अपडेट करता है। account page केवल वह पंक्ति पढ़ता है। जब projector का लॉजिक बदलता है या एक bug दृश्य को दूषित करता है, तो एक पुनर्निर्माण job स्रोत डेटा को उसी projector से एक ताज़ा दृश्य में फिर से चलाता है, जो फिर पुराने को बदल देता है।

## उदाहरण

order सर्विस एक प्रति-ऑर्डर क्रम संख्या के साथ इवेंट प्रकाशित करती है। projector एक ग्राहक सारांश अद्यतन रखता है और, प्रति ऑर्डर, उसके द्वारा लागू अंतिम क्रम संख्या रिकॉर्ड करता है। वह रिकॉर्ड फिर से दिए इवेंट को हानिरहित बनाता है और projector को बासी वालों को अनदेखा करने देता है।

```typescript
type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; seq: number; totalCents: number; placedAt: string }
  | { type: "OrderShipped"; orderId: string; customerId: string; seq: number; shippedAt: string }
  | { type: "OrderDelivered"; orderId: string; customerId: string; seq: number; deliveredAt: string }
  | { type: "OrderCanceled"; orderId: string; customerId: string; seq: number; refundCents: number };

interface CustomerOrderSummary {
  customerId: string;
  orderCount: number;
  lifetimeSpendCents: number;
  inTransitCount: number;
  lastOrderId: string | null;
  lastOrderAt: string | null;
  version: number; // optimistic concurrency token for the view row
}

interface OrderProgress {
  lastSeq: number;
  status: "placed" | "shipped" | "delivered" | "canceled";
}

interface SummaryViewStore {
  getSummary(customerId: string): Promise<CustomerOrderSummary | undefined>;
  getProgress(orderId: string): Promise<OrderProgress | undefined>;
  // Writes both records atomically, failing if the summary version changed.
  save(summary: CustomerOrderSummary, orderId: string, progress: OrderProgress): Promise<boolean>;
}

export class CustomerSummaryProjector {
  constructor(private readonly store: SummaryViewStore) {}

  async apply(event: OrderEvent): Promise<void> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const progress = await this.store.getProgress(event.orderId);
      if (progress && event.seq <= progress.lastSeq) return; // duplicate or stale: already applied

      const current = (await this.store.getSummary(event.customerId)) ?? emptySummary(event.customerId);
      const { summary, status } = reduce(current, progress?.status, event);
      const saved = await this.store.save(
        { ...summary, version: current.version + 1 },
        event.orderId,
        { lastSeq: event.seq, status },
      );
      if (saved) return;
      // Another projector instance updated this customer first; reload and retry.
    }
    throw new Error(`Could not apply ${event.type} for order ${event.orderId}`);
  }
}

function emptySummary(customerId: string): CustomerOrderSummary {
  return { customerId, orderCount: 0, lifetimeSpendCents: 0, inTransitCount: 0, lastOrderId: null, lastOrderAt: null, version: 0 };
}

function reduce(
  s: CustomerOrderSummary,
  previous: OrderProgress["status"] | undefined,
  e: OrderEvent,
): { summary: CustomerOrderSummary; status: OrderProgress["status"] } {
  switch (e.type) {
    case "OrderPlaced": {
      const newer = !s.lastOrderAt || e.placedAt > s.lastOrderAt;
      return {
        summary: {
          ...s,
          orderCount: s.orderCount + 1,
          lifetimeSpendCents: s.lifetimeSpendCents + e.totalCents,
          lastOrderId: newer ? e.orderId : s.lastOrderId,
          lastOrderAt: newer ? e.placedAt : s.lastOrderAt,
        },
        status: "placed",
      };
    }
    case "OrderShipped":
      return { summary: { ...s, inTransitCount: s.inTransitCount + 1 }, status: "shipped" };
    case "OrderDelivered":
      return {
        summary: { ...s, inTransitCount: previous === "shipped" ? s.inTransitCount - 1 : s.inTransitCount },
        status: "delivered",
      };
    case "OrderCanceled":
      return {
        summary: {
          ...s,
          lifetimeSpendCents: s.lifetimeSpendCents - e.refundCents,
          inTransitCount: previous === "shipped" ? s.inTransitCount - 1 : s.inTransitCount,
        },
        status: "canceled",
      };
  }
}
```

query पक्ष अब मामूली है, और एक पुनर्निर्माण एक ख़ाली भंडार के विरुद्ध उसी projector का पुनः उपयोग करता है:

```typescript
export async function getAccountSummary(store: SummaryViewStore, customerId: string) {
  const summary = await store.getSummary(customerId);
  return summary ?? emptySummary(customerId); // a brand-new customer has no row yet
}

// Rebuild into a fresh store, then switch readers over once it has caught up.
export async function rebuildSummaries(
  history: AsyncIterable<OrderEvent>, // replayed from the order store or event log, in per-order sequence
  freshStore: SummaryViewStore,
): Promise<number> {
  const projector = new CustomerSummaryProjector(freshStore);
  let applied = 0;
  for await (const event of history) {
    await projector.apply(event);
    applied++;
  }
  return applied;
}
```

यहाँ तीन विवरण भार उठाते हैं। प्रति-ऑर्डर क्रम जाँच projector को कम-से-कम-एक-बार वितरण के विरुद्ध सुरक्षित बनाती है, जो लगभग हर message broker आपको देता है। सारांश पंक्ति पर वर्ज़न जाँच दो projector instances को एक-दूसरे का काम overwrite करने से रोकती है। और क्योंकि दृश्य व्युत्पन्न है, `reduce` में एक bug सुधार पुनर्निर्माण से तैनात होता है, एक-बार के डेटा migration लिखकर नहीं।

## कब उपयोग करें

- एक query स्रोत से गणना करने में महँगी है (joins, समुच्चय, scans) और अंतर्निहित डेटा बदलने से बहुत अधिक बार चलती है।
- स्रोत भंडार query बिल्कुल नहीं चला सकता, उदाहरण के लिए एक key-value भंडार या blob storage, या डेटा कई सर्विसों या डेटाबेसों में फैला है।
- आप [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) या [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) उपयोग करते हैं, जहाँ इवेंट log queries के लिए ख़राब आकार है और read मॉडल उन्हें सेवा देने का अपेक्षित तरीक़ा हैं।
- अलग उपभोक्ताओं को एक ही डेटा के अलग आकार चाहिए: एक खोज index, एक रिपोर्टिंग table, और एक प्रति-ग्राहक सारांश।
- आप पूरे स्रोत तक पहुँच दिए बिना एक उपभोक्ता को डेटा का एक उपसमूह उजागर करना चाहते हैं, उदाहरण के लिए एक रिपोर्टिंग दृश्य जो व्यक्तिगत डेटा छोड़ता है।

## कब उपयोग न करें

- स्रोत सरल है और query एक सामान्य index के साथ पहले से तेज़ है। पहले index जोड़ें; एक [इंडेक्स टेबल](../इंडेक्स-टेबल/) या एक डेटाबेस index चलाने में कहीं सस्ता है।
- पाठकों को एक write के तुरंत बाद सख़्ती से वर्तमान डेटा चाहिए, जैसे एक निकासी को अधिकृत करने के लिए उपयोग किया खाता शेष। एक पिछड़ता दृश्य सबसे बुरे क्षण में झूठ बोलेगा।
- डेटा पढ़े जाने से कहीं अधिक बार बदलता है। आप अपनी अधिकांश क्षमता एक ऐसे दृश्य को अपडेट करने में खर्च करेंगे जिसे कोई नहीं देखता।
- एक धीमी query का परिणाम बस कुछ समय के लिए फिर से उपयोग करना है। [कैश-असाइड](../कैश-असाइड/) सरल है: यह माँग पर गणना करता है और समाप्त होता है, संचालित करने को कोई बदलाव feed नहीं।
- आपके पास कोई विश्वसनीय बदलाव feed और फिर से बनाने का कोई तरीक़ा नहीं। एक दृश्य जिसे आप ठीक नहीं कर सकते चुपचाप भटकेगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| reads ठीक उसी आकार में सस्ते lookups बनते हैं जिसकी query को ज़रूरत है | writes अतिरिक्त काम करते हैं, या तो inline या एक projector में जिसे आपको संचालित करना है |
| write मॉडल सुसंगतता और सरलता के लिए अनुकूलित रहता है | दृश्य स्रोत से पीछे रहता है; पाठक [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) देखते हैं |
| उन भंडारों और सर्विसों पर काम करता है जिन्हें join नहीं किया जा सकता | अधिक भंडारण, सुरक्षित और शासित करने को डेटा की अधिक कॉपियाँ |
| हर उपभोक्ता को अपना अनुरूप दृश्य मिल सकता है | projectors को दोहराव, पुनर्क्रम, और schema बदलाव संभालने होंगे |
| दृश्य फेंकने योग्य हैं: लॉजिक ठीक करें और फिर से बनाएँ | बड़े दृश्यों के पुनर्निर्माण में समय और क्षमता लगती है, और एक cutover योजना चाहिए |

केंद्रीय तनाव read गति और ताज़गी के बीच है, जिसकी क़ीमत परिचालन जटिलता में चुकाई जाती है। एक भौतिकीकृत दृश्य काम जल्दी करके reads तेज़ बनाता है, और “जल्दी” का मतलब है उत्तर पुराना हो सकता है। प्रति screen तय करें कि कितना विलंब स्वीकार्य है, वास्तविक विलंब मापें (एक स्रोत बदलाव और दृश्य में उसके दिखने के बीच का समय), और उस पर alert करें। जब एक उपयोगकर्ता को अपना write तुरंत देखना हो, तो उस मामले को स्पष्ट रूप से संभालें, उदाहरण के लिए command से नई स्थिति लौटाकर या उस एक request के लिए स्रोत पढ़कर, सबके लिए दृश्य छोड़ने के बजाय।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **projector को idempotent और क्रम-जागरूक बनाएँ।** प्रति entity या प्रति partition अंतिम लागू स्थिति ट्रैक करें। उसके बिना, एक फिर से दिया “OrderPlaced” एक ग्राहक का ख़र्च दोगुना करता है।
- **बदलाव विश्वसनीय रूप से प्रकाशित करें।** अगर सर्विस ऑर्डर लिखती है और फिर एक अलग चरण में एक इवेंट प्रकाशित करती है, तो दोनों के बीच एक crash इवेंट को हमेशा के लिए खो देता है। एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) या [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) उपयोग करें ताकि बदलाव feed एक committed write न चूक सके।
- **पहले दिन से पुनर्निर्माण की योजना बनाएँ।** नया दृश्य पुराने के बगल में बनाएँ, उसे बराबरी पर आने दें, फिर पाठकों को बदलें और पुराना दृश्य हटाएँ। यह blue-green दृष्टिकोण दृश्य में schema बदलाव भी संभालता है।
- **वह संग्रहित करें जिसकी query को ज़रूरत है, और कुछ ख़ास नहीं।** पूरे स्रोत रिकॉर्ड कॉपी करने वाला दृश्य लोगों को उसे सत्य का एक दूसरा स्रोत मानने को आमंत्रित करता है।
- **बासीपन उजागर करें।** वह स्रोत स्थिति या timestamp संग्रहित करें जिसे हर पंक्ति दर्शाती है, ताकि UI “30 सेकंड पहले अपडेट किया” कह सके और operators विलंब माप सकें।
- **अपने engine के विकल्प जानें।** एक अकेले relational डेटाबेस में, एक मूल materialized view पर्याप्त हो सकता है। PostgreSQL अपने materialized views को `REFRESH MATERIALIZED VIEW` से माँग पर ताज़ा करता है, और `CONCURRENTLY` विकल्प ताज़गी के दौरान reads जारी रहने देता है। मूल दृश्य डेटाबेसों या सर्विसों में नहीं फैलते, जहाँ application-स्तर पैटर्न संभालता है।
- **reducer को एक शुद्ध फ़ंक्शन के रूप में टेस्ट करें।** इसे इवेंट का एक अनुक्रम दें और परिणामी सारांश पर assert करें। test डेटा में दोहराव और क्रम से बाहर इवेंट शामिल करें।

## ज्ञात उपयोग

- पोस्टग्रेएसक्यूएल, Oracle Database, और दूसरे relational डेटाबेस मूल materialized views देते हैं; SQL Server indexed views देता है, जिन्हें engine हर write पर बनाए रखता है।
- अपाचे काफ़्का Streams और ksqlDB इवेंट धाराओं से लगातार अपडेट होने वाली tables बनाए रखते हैं, जिन्हें applications materialized views के रूप में query करते हैं।
- एक्सॉन Framework या EventStoreDB जैसे frameworks पर बने event-sourced सिस्टम इवेंट log से read मॉडल बनाने के लिए projections उपयोग करते हैं।
- इलास्टिकसर्च या OpenSearch जैसे खोज indexes अक्सर एक प्राथमिक डेटाबेस से उसी डेटा के query-अनुकूलित दृश्यों के रूप में भरे जाते हैं।

## संबंधित पैटर्न

- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): write मॉडल को read मॉडलों से अलग करता है; भौतिकीकृत दृश्य सामान्य read मॉडल हैं।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): बदलावों को इवेंट के रूप में संग्रहित करता है, जो दृश्यों में projections को ज़रूरी और फिर से बनाने में आसान दोनों बनाता है।
- [इंडेक्स टेबल](../इंडेक्स-टेबल/): एक ऐसे भंडार पर एक संकीर्ण secondary index जिसमें एक नहीं है; एक भौतिकीकृत दृश्य एक पूरा फिर से आकार दिया परिणाम है, केवल एक lookup पथ नहीं।
- [कैश-असाइड](../कैश-असाइड/): माँग पर query परिणाम cache करता है और उन्हें समाप्त करता है; एक भौतिकीकृत दृश्य बदलावों से पहले से गणना किया जाता है।
- [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/): read गति के लिए एक schema के अंदर डेटा दोहराता है; एक भौतिकीकृत दृश्य एक अलग, फिर से बनाने योग्य कलाकृति के रूप में बनाए रखा denormalized डेटा है।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): projectors के लिए बदलाव इवेंट का एक विश्वसनीय स्रोत।
- [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/): एक दूसरी सर्विस को इवेंट में डेटा से अपना स्थानीय दृश्य बनाने देता है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Materialized View pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/materialized-view>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 3, 11, और 12 materialized views, व्युत्पन्न डेटा, और stream processing को कवर करते हैं। <https://dataintensive.net/>
- Martin Kleppmann, *Making Sense of Stream Processing*, O'Reilly Media, 2016। इसमें “Turning the database inside-out” शामिल है, जो application caches और indexes को एक log पर materialized views के रूप में रखता है।
- Ashish Gupta और Inderpal Singh Mumick (संपादक), *Materialized Views: Techniques, Implementations, and Applications*, MIT Press, 1999।
- Martin Fowler, “CQRS”, martinfowler.com, 2011। <https://martinfowler.com/bliki/CQRS.html>
- Microsoft, “CQRS pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs>
- PostgreSQL Global Development Group, “Materialized Views”, PostgreSQL दस्तावेज़ीकरण। <https://www.postgresql.org/docs/current/rules-materializedviews.html>
- Wikipedia, “Materialized view”। <https://en.wikipedia.org/wiki/Materialized_view>
