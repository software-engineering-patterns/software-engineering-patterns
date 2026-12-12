---
title: इवेंट सोर्सिंग
slug: इवेंट-सोर्सिंग
category: architecture
kind: pattern
summary: एक एंटिटी के हर बदलाव को एक append-only लॉग में एक अपरिवर्तनीय इवेंट के रूप में संग्रहीत करें, और उन इवेंट को रीप्ले करके वर्तमान स्टेट निकालें।
aliases:
  - इवेंट सोर्सिंग
  - Event Sourcing
tags:
  - data
  - audit
  - domain-driven-design
  - persistence
related:
  - कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
  - स्नैपशॉट
  - डोमेन-इवेंट
  - एग्रीगेट
  - इवेंट-ड्रिवन-आर्किटेक्चर
  - इवेंट-कैरिड-स्टेट-ट्रांसफ़र
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - मेमेंटो
---
# इवेंट सोर्सिंग

## सारांश

इवेंट सोर्सिंग एक एंटिटी की नवीनतम स्टेट के बजाय उसका इतिहास संग्रहीत करता है। हर बदलाव एक अपरिवर्तनीय इवेंट के रूप में दर्ज होता है, जैसे `StockReceived` या `StockReserved`, एक हर-एंटिटी स्ट्रीम में जोड़ा जाता है, और वर्तमान स्टेट स्ट्रीम को रीप्ले करके गणित की जाती है। आपको एक पूर्ण, विश्वसनीय इतिहास, यह पूछने की क्षमता कि किसी भी पिछले क्षण में स्टेट क्या थी, और सिस्टम के दूसरे हिस्सों के लिए इवेंट का एक स्वाभाविक स्रोत मिलता है। आप एक बहुत अलग persistence मॉडल से भुगतान करते हैं जिसे क्वेरी करना, विकसित करना और समझाना कठिन है।

## उद्देश्य

बिज़नेस तथ्यों के क्रम को system of record बनाएँ, ताकि स्टेट जो हुआ उसका एक व्युत्पन्न, पुनरुत्पादनीय दृश्य हो, न कि एक परिवर्तनशील मान जो भूल जाता है कि वह वहाँ कैसे पहुँचा।

## समस्या

एक वितरण कंपनी एक `stock` टेबल में हर गोदाम में हर प्रोडक्ट के स्टॉक स्तर ट्रैक करती है, हर आइटम के लिए एक पंक्ति और एक `on_hand` कॉलम के साथ। ऑर्डर स्टॉक आरक्षित करते हैं, प्राप्तियाँ उसमें जोड़ती हैं, और cycle counts उसे सुधारते हैं। हर ऑपरेशन पंक्ति पढ़ता है, एक नई संख्या गणित करता है, और उसे वापस लिखता है।

एक सोमवार, गोदाम रिपोर्ट करता है कि 240 ड्रिल का एक पैलेट भौतिक रूप से शेल्फ़ पर है जबकि सिस्टम 12 कहता है। वित्त जानना चाहता है कि संख्या कब ग़लत हुई और किस ऑपरेशन ने यह किया। टेबल नहीं बता सकती: यह केवल नवीनतम मान रखती है। टीम एक trigger द्वारा लिखी एक `audit` टेबल जोड़ती है, फिर पाती है कि कुछ कोड रास्ते trigger को बायपास करते हैं, कि audit पंक्तियाँ बिज़नेस इरादे के बजाय कॉलम बदलाव दर्ज करती हैं (“ऑर्डर 5531 के लिए आरक्षण पुष्ट” के बजाय “on_hand 252 से 12 में बदला”), और कि कोई audit टेबल पर मुख्य टेबल जितना भरोसा नहीं करता, क्योंकि यह एक साइड इफ़ेक्ट है।

दूसरी रिक्वेस्ट जमा होती हैं। विश्लेषक जानना चाहते हैं कि शिपिंग से पहले स्टॉक आमतौर पर कितनी देर आरक्षित रहता है। एक नई रिपोर्टिंग सर्विस को हर स्टॉक बदलाव का एक फ़ीड चाहिए। आरक्षण कोड में एक बग ने तीन दिनों तक स्टॉक को अधिक-आरक्षित किया, और टीम को फिर से गणना करनी है कि सही स्तर क्या होते। ये सभी इतिहास के बारे में प्रश्न हैं, और स्टेट को अधिलेखित करने वाले एक मॉडल ने वह इतिहास फेंक दिया है।

## संदर्भ और प्रभावी कारक

- **इतिहास का बिज़नेस मूल्य है।** ऑडिट, विवाद समाधान, एनालिटिक्स, और डीबगिंग सभी जानना चाहते हैं कि क्या हुआ, क्रम में, और क्यों।
- **एक अलग audit trail भटकता है।** जब लॉग स्टेट का एक उप-उत्पाद है, तो दोनों असहमत हो सकते हैं, और स्टेट डिफ़ॉल्ट रूप से जीतती है।
- **दूसरे सिस्टम को बदलाव सूचनाएँ चाहिए।** स्टेट अपडेट के साथ बदलावों को विश्वसनीय रूप से प्रकाशित करना कठिन है जब वे दो अलग लेखन हैं।
- **क्वेरी वर्तमान स्टेट चाहती हैं।** अधिकांश स्क्रीन पूछती हैं “अभी हाथ में कितने हैं?”, जिसका एक कच्चा इवेंट लॉग ख़राब उत्तर देता है।
- **इवेंट हमेशा के लिए हैं।** एक बार दर्ज होने के बाद, एक इवेंट का आकार पठनीय रहना चाहिए, भले ही डोमेन मॉडल वर्षों तक बदले।
- **समवर्तिता अब भी मायने रखती है।** दो आरक्षण स्टॉक में अंतिम इकाई के विरुद्ध दोनों सफल नहीं होने चाहिए।

## समाधान

इवेंट को सत्य का स्रोत मानें। हर एंटिटी (आमतौर पर एक [एग्रीगेट](../एग्रीगेट/)) के लिए इवेंट की एक append-only स्ट्रीम रखें। एक कमांड संभालने के लिए, स्ट्रीम लोड करें, इवेंट को वर्तमान स्टेट में fold करें, तय करें कि कमांड कौन से नए इवेंट पैदा करता है, और उन्हें जोड़ें। कभी एक इवेंट अपडेट या डिलीट न करें; सुधार नए इवेंट हैं, एक रबड़ के बजाय एक लेखाकार की समायोजन प्रविष्टि की तरह।

प्रतिभागी ये हैं:

- **इवेंट**: बिज़नेस तथ्यों के अपरिवर्तनीय रिकॉर्ड, भूतकाल में नामित, उन्हें लागू करने के लिए ज़रूरी डेटा ले जाते हुए।
- **इवेंट स्ट्रीम**: एक एंटिटी के लिए क्रमित इवेंट, `stock-WH1-DRILL-18V` जैसे एक स्ट्रीम id से पहचाने गए।
- **इवेंट स्टोर**: स्ट्रीम का एक [append-only](https://en.wikipedia.org/wiki/Append-only) डेटाबेस जो एक स्ट्रीम पढ़ने और एक अपेक्षित वर्ज़न के साथ जोड़ने को सपोर्ट करता है, जो आपको [optimistic concurrency control](https://en.wikipedia.org/wiki/Optimistic_concurrency_control) देता है।
- **Aggregate**: पिछले इवेंट से वर्तमान स्टेट तक एक शुद्ध फ़ंक्शन (अक्सर `evolve` या `apply` कहलाता है), साथ में निर्णय लॉजिक जो एक कमांड और वर्तमान स्टेट को नए इवेंट में बदलता है।
- **प्रोजेक्शन**: सब्सक्राइबर जो इवेंट पढ़ते हैं और क्वेरी-अनुकूल read models बनाते हैं, यही कारण है कि इवेंट सोर्सिंग इतनी बार [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) के साथ चलता है।
- **स्नैपशॉट** (वैकल्पिक): समय-समय पर सहेजी गई स्टेट जो लंबी स्ट्रीम को जल्दी लोड होने देती हैं; [स्नैपशॉट](../स्नैपशॉट/) देखें।

स्पष्ट रहें कि यह पड़ोसी विचारों से कैसे भिन्न है। [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/) कंपोनेंट के बीच *संवाद* के लिए इवेंट का उपयोग करता है; इवेंट सोर्सिंग उन्हें स्टेट *persist* करने के लिए उपयोग करता है, और एक सिस्टम दूसरे के बिना कोई भी कर सकता है। [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/) इंटीग्रेशन इवेंट में पर्याप्त डेटा रखने के बारे में है ताकि उपभोक्ताओं को वापस कॉल करने की ज़रूरत न हो। एक audit log स्टेट के बगल में बदलाव दर्ज करता है; इवेंट सोर्सिंग में, लॉग *ही* स्टेट है। Martin Fowler का 2005 का मूल विवरण भी लाभ पर ज़ोर देता है: पूरे लॉग के साथ आप स्टेट को शुरू से फिर से बना सकते हैं, समय के किसी भी बिंदु पर स्टेट क्वेरी कर सकते हैं, और सुधारे गए लॉजिक के साथ इवेंट रीप्ले कर सकते हैं।

## संरचना

```mermaid
sequenceDiagram
    participant C as Command handler
    participant S as Event store
    participant A as Aggregate (fold)
    participant P as Projection
    C->>S: read stream stock-WH1-DRILL-18V
    S-->>C: events 1..n (version n)
    C->>A: fold events, then decide(command)
    A-->>C: new events
    C->>S: append(new events, expectedVersion n)
    S-->>C: ok, or concurrency conflict
    S-->>P: new events (subscription)
    P->>P: update read model
```

कमांड हैंडलर स्ट्रीम पढ़ता है और उसका वर्ज़न नोट करता है। यह इवेंट को fold करके स्टेट फिर से बनाता है, aggregate से तय करने को कहता है, और परिणामी इवेंट तभी जोड़ता है जब स्ट्रीम अब भी उसी वर्ज़न पर हो जो उसने पढ़ा। अगर एक दूसरे लेखक ने पहले जोड़ा, तो स्टोर जोड़ना अस्वीकार करता है और हैंडलर फिर से लोड करता है और फिर से कोशिश करता है। प्रोजेक्शन स्टोर को सब्सक्राइब करते हैं और वे वर्तमान-स्टेट दृश्य बनाते हैं जिनका क्वेरी उपयोग करती हैं।

## उदाहरण

डोमेन एक गोदाम में एक प्रोडक्ट का स्टॉक है। इवेंट सादे, सीरियलाइज़ करने योग्य ऑब्जेक्ट हैं। स्टेट एक शुद्ध `evolve` फ़ंक्शन द्वारा व्युत्पन्न होती है, और निर्णय भी शुद्ध फ़ंक्शन हैं, जो मूल लॉजिक को टेस्ट करना तुच्छ बनाता है।

```typescript
type StockEvent =
  | { type: "StockReceived"; quantity: number; purchaseOrderId: string }
  | { type: "StockReserved"; quantity: number; orderId: string }
  | { type: "ReservationReleased"; orderId: string }
  | { type: "StockShipped"; orderId: string }
  | { type: "StockCounted"; countedOnHand: number; countedBy: string };

interface RecordedEvent {
  streamId: string;
  version: number;
  recordedAt: string;
  event: StockEvent;
}

interface StockState {
  onHand: number;
  reservations: Map<string, number>; // orderId -> quantity
}

const initialState = (): StockState => ({ onHand: 0, reservations: new Map() });

function evolve(state: StockState, event: StockEvent): StockState {
  const reservations = new Map(state.reservations);
  switch (event.type) {
    case "StockReceived":
      return { onHand: state.onHand + event.quantity, reservations };
    case "StockReserved":
      reservations.set(event.orderId, event.quantity);
      return { onHand: state.onHand, reservations };
    case "ReservationReleased":
      reservations.delete(event.orderId);
      return { onHand: state.onHand, reservations };
    case "StockShipped": {
      const quantity = reservations.get(event.orderId) ?? 0;
      reservations.delete(event.orderId);
      return { onHand: state.onHand - quantity, reservations };
    }
    case "StockCounted":
      return { onHand: event.countedOnHand, reservations };
  }
}

const available = (s: StockState): number =>
  s.onHand - [...s.reservations.values()].reduce((sum, q) => sum + q, 0);

function reserve(state: StockState, orderId: string, quantity: number): StockEvent[] {
  if (state.reservations.has(orderId)) return []; // already reserved: idempotent
  if (quantity <= 0) throw new Error("Quantity must be positive");
  if (available(state) < quantity) {
    throw new Error(`Only ${available(state)} available, ${quantity} requested`);
  }
  return [{ type: "StockReserved", quantity, orderId }];
}
```

इवेंट स्टोर को केवल दो ऑपरेशन चाहिए। यह इन-मेमोरी संस्करण आवश्यक अनुबंध दिखाता है, अपेक्षित-वर्ज़न जाँच सहित जो दो लेखकों को दोनों अंतिम इकाइयाँ आरक्षित करने से रोकती है।

```typescript
class ConcurrencyError extends Error {}

interface EventStore {
  read(streamId: string): Promise<RecordedEvent[]>;
  append(streamId: string, expectedVersion: number, events: StockEvent[]): Promise<number>;
}

class InMemoryEventStore implements EventStore {
  private readonly streams = new Map<string, RecordedEvent[]>();

  async read(streamId: string): Promise<RecordedEvent[]> {
    return [...(this.streams.get(streamId) ?? [])];
  }

  async append(streamId: string, expectedVersion: number, events: StockEvent[]): Promise<number> {
    const stream = this.streams.get(streamId) ?? [];
    if (stream.length !== expectedVersion) {
      throw new ConcurrencyError(`${streamId} is at ${stream.length}, expected ${expectedVersion}`);
    }
    const recordedAt = new Date().toISOString();
    for (const event of events) {
      stream.push({ streamId, version: stream.length + 1, recordedAt, event });
    }
    this.streams.set(streamId, stream);
    return stream.length;
  }
}

async function handle(
  store: EventStore,
  streamId: string,
  decide: (state: StockState) => StockEvent[],
  attempts = 3,
): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    const history = await store.read(streamId);
    const state = history.reduce((s, r) => evolve(s, r.event), initialState());
    const newEvents = decide(state);
    if (newEvents.length === 0) return;
    try {
      await store.append(streamId, history.length, newEvents);
      return;
    } catch (error) {
      if (!(error instanceof ConcurrencyError) || attempt >= attempts) throw error;
    }
  }
}

// Usage
const store = new InMemoryEventStore();
const drills = "stock-WH1-DRILL-18V";

await handle(store, drills, () => [{ type: "StockReceived", quantity: 252, purchaseOrderId: "po-311" }]);
await handle(store, drills, (s) => reserve(s, "ord-5531", 240));
await handle(store, drills, () => [{ type: "ReservationReleased", orderId: "ord-5531" }]);

// "When did the number change, and why?" is now a read, not an investigation.
for (const r of await store.read(drills)) {
  console.log(r.version, r.recordedAt, r.event.type);
}

// State as of any version: fold only the first n events.
const asOfVersion = (events: RecordedEvent[], n: number) =>
  events.slice(0, n).reduce((s, r) => evolve(s, r.event), initialState());
console.log(available(asOfVersion(await store.read(drills), 2))); // 12
```

समस्या अनुभाग के हर प्रश्न का अब एक सीधा उत्तर है। स्ट्रीम ठीक दिखाती है कि किन ऑपरेशन ने स्टॉक बदला और क्यों। स्टोर को सब्सक्राइब किया गया एक प्रोजेक्शन रिपोर्टिंग सर्विस को भर सकता है। और अगर आरक्षण कोड में एक बग था, तो आप `reserve` ठीक कर सकते हैं, ऐतिहासिक इवेंट रख सकते हैं, और उन्हें सुधारे गए read models में रीप्ले कर सकते हैं।

## कब उपयोग करें

- बदलावों का इतिहास बिज़नेस का हिस्सा है: लेजर, इन्वेंटरी, बुकिंग, दावे, ऑर्डर, कुछ भी जहाँ लोग पूछते हैं “हम यहाँ कैसे पहुँचे?”
- आपको एक विश्वसनीय [audit trail](https://en.wikipedia.org/wiki/Audit_trail) चाहिए जो उस डेटा से भटक न सके जिसका वह वर्णन करता है।
- कई डाउनस्ट्रीम उपभोक्ताओं को हर बदलाव चाहिए, और एक स्टेट-आधारित मॉडल से उन बदलावों को विश्वसनीय रूप से प्रकाशित करना कठिन साबित हो रहा है।
- आप कालिक प्रश्नों (“3 मार्च को हम क्या जानते थे?”) का उत्तर देना या सुधारे गए लॉजिक के साथ दृश्य फिर से बनाना चाहते हैं।
- डोमेन पहले से [डोमेन इवेंट](../डोमेन-इवेंट/) के आसपास मॉडल किया गया है, और टीम aggregates और eventual consistency समझती है।

## कब उपयोग न करें

- सरल CRUD डेटा जहाँ केवल वर्तमान मान मायने रखता है, जैसे उपयोगकर्ता प्राथमिकताएँ या संदर्भ डेटा।
- टीम को एंटिटी में तदर्थ क्वेरी चाहिए और प्रोजेक्शन बनाने और संचालित करने की कोई इच्छा नहीं।
- डेटा को रिक्वेस्ट पर वास्तव में मिटाना होगा (उदाहरण के लिए गोपनीयता क़ानून के तहत) और आपके पास इसके लिए कोई योजना नहीं। append-only लॉग और मिटाना टकराते हैं; crypto-shredding जैसी तकनीकें मौजूद हैं लेकिन काम जोड़ती हैं।
- बेहद लंबी, व्यस्त स्ट्रीम वाली एंटिटी जिन्हें बंद करने या स्नैपशॉट करने का कोई स्वाभाविक बिंदु नहीं।
- एक पूरे-सिस्टम डिफ़ॉल्ट के रूप में। [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) की तरह, यह विशिष्ट bounded contexts में फल देता है और बाकी हर जगह लागत लेता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| निर्माण से पूर्ण, विश्वसनीय इतिहास और audit trail | अधिकांश डेवलपर और टूल के लिए अपरिचित एक persistence मॉडल |
| समय के किसी भी बिंदु पर स्टेट फिर से बनाई जा सकती है | वर्तमान-स्टेट क्वेरी को प्रोजेक्शन चाहिए, इसलिए पठन अंततः सुसंगत हैं |
| इवेंट सीधे प्रोजेक्शन, इंटीग्रेशन, और एनालिटिक्स को भरते हैं | इवेंट स्कीमा स्थायी हैं और वर्ज़निंग और upcasting चाहिए |
| बग ठीक किए जा सकते हैं और रीप्ले से दृश्य फिर से बनाए जा सकते हैं | लंबी स्ट्रीम स्नैपशॉट के बिना धीरे लोड होती हैं |
| जोड़ना सरल है और विवाद वर्ज़न के ज़रिए दिखता है | व्यक्तिगत डेटा मिटाने, और ख़राब इवेंट ठीक करने के लिए विशेष तकनीकें चाहिए |

केंद्रीय तनाव इतिहास के मूल्य और उसके साथ जीने की लागत के बीच है। स्टेट अधिलेखित करना सरल है क्योंकि यह भूल जाता है; इवेंट सोर्सिंग सब कुछ याद रखता है, और इसलिए एक इवेंट के नाम और आकार के बारे में हर निर्णय एक दीर्घकालिक प्रतिबद्धता बन जाता है। इसके साथ सफल होने वाली टीमें इवेंट को छोटा, बिज़नेस की भाषा में नामित, और जानबूझकर वर्ज़न किया रखती हैं, और वे जल्दी प्रोजेक्शन टूलिंग में निवेश करती हैं। संघर्ष करने वाली टीमों ने आमतौर पर इसे उसकी सुंदरता के लिए हर जगह अपनाया, न कि वहाँ जहाँ इतिहास ने अपनी क़ीमत कमाई।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इवेंट को बिज़नेस भाषा और भूतकाल में नाम दें।** `ReservationReleased` एक कहानी बताता है; `StockRowUpdated` नहीं।
- **`evolve` को शुद्ध और पूर्ण रखें।** इसे पहले से स्वीकृत एक इवेंट के लिए कभी throw नहीं करना चाहिए, वरना आप स्ट्रीम लोड नहीं कर सकते।
- **इवेंट स्कीमा का वर्ज़न बनाएँ।** फ़ील्ड संगत रूप से जोड़ें, और इतिहास फिर से लिखने के बजाय upcasters का उपयोग करें जो पढ़ने पर पुराने इवेंट आकारों को नए में बदलते हैं।
- **स्नैपशॉट केवल माप कर उपयोग करें।** अधिकांश स्ट्रीम छोटी हैं। जब न हों, तो हर N इवेंट पर एक स्नैपशॉट संग्रहीत करें; [स्नैपशॉट](../स्नैपशॉट/) देखें।
- **स्टोर से प्रकाशित करें, उसके बगल से नहीं।** प्रोजेक्शन और इंटीग्रेशन को इवेंट स्टोर का सब्सक्रिप्शन या वैश्विक लॉग पढ़ना चाहिए, जो दोहरे लेखन से बचाता है। अगर आपको एक अलग ब्रोकर को प्रकाशित करना ही है, तो एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करें।
- **आंतरिक और इंटीग्रेशन इवेंट को अलग करें।** एक स्ट्रीम में डोमेन इवेंट aggregate के लिए निजी हैं; दूसरी सर्विस को एक स्थिर, जानबूझकर डिज़ाइन किया अनुबंध प्रकाशित करें।
- **given, when, then से टेस्ट करें।** इन पिछले इवेंट को देखते हुए, जब यह कमांड आए, तो इन नए इवेंट (या इस त्रुटि) की अपेक्षा करें। ऊपर के शुद्ध फ़ंक्शन ऐसे टेस्ट को एक-पंक्ति बनाते हैं।

## ज्ञात उपयोग

- लेखा लेजर और Git जैसे वर्ज़न कंट्रोल सिस्टम वही विचार लागू करते हैं: वर्तमान स्टेट बदलावों के एक अपरिवर्तनीय इतिहास से व्युत्पन्न होती है।
- EventStoreDB (अब KurrentDB), event-sourced स्ट्रीम के लिए डिज़ाइन किया गया एक डेटाबेस, Greg Young की कंपनी द्वारा बनाया गया।
- Axon Framework और Marten (.NET के लिए PostgreSQL पर एक इवेंट स्टोर) event-sourced aggregates और प्रोजेक्शन देते हैं।
- Microsoft का Azure Architecture Center संगति और इवेंट वर्ज़निंग पर मार्गदर्शन के साथ पैटर्न का दस्तावेज़ीकरण करता है।

## संबंधित पैटर्न

- [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/): एक event-sourced सिस्टम से वर्तमान-स्टेट क्वेरी परोसने का सामान्य तरीका।
- [स्नैपशॉट](../स्नैपशॉट/): समय-समय पर स्टेट सहेजकर लंबी स्ट्रीम लोड करना तेज़ करता है।
- [डोमेन इवेंट](../डोमेन-इवेंट/): वे बिज़नेस तथ्य जिन्हें इवेंट सोर्सिंग संग्रहीत करता है।
- [एग्रीगेट](../एग्रीगेट/): संगति सीमा जो हर इवेंट स्ट्रीम की मालिक है।
- [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/): संवाद के लिए इवेंट का उपयोग करता है; पूरक लेकिन उन्हें भंडारण के लिए उपयोग करने से अलग।
- [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/): इंटीग्रेशन इवेंट जो दूसरी सर्विस तक स्टेट ले जाते हैं।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): विश्वसनीय प्रकाशन जब इवेंट स्टोर और ब्रोकर अलग हों।
- [मेमेंटो](../मेमेंटो/): undo के लिए स्टेट स्नैपशॉट पकड़ता है; इवेंट सोर्सिंग इसके बजाय बदलाव पकड़ता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “Event Sourcing”, martinfowler.com, 2005। <https://martinfowler.com/eaaDev/EventSourcing.html>
- Greg Young, “CQRS Documents”, 2010। CQRS के पीछे भंडारण मॉडल के रूप में इवेंट सोर्सिंग को कवर करता है। <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Microsoft, “Event Sourcing pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing>
- Chris Richardson, “Pattern: Event sourcing”, microservices.io। <https://microservices.io/patterns/data/event-sourcing.html>
- Martin Fowler, “What do you mean by Event-Driven?”, martinfowler.com, 2017। <https://martinfowler.com/articles/201701-event-driven.html>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। परिशिष्ट A इवेंट सोर्सिंग के साथ aggregates को कवर करता है।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 11 इवेंट सोर्सिंग और change streams पर चर्चा करता है।
