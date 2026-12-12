---
title: प्रोसेस मैनेजर
slug: प्रोसेस-मैनेजर
category: enterprise-integration
kind: pattern
summary: एक बहु-क़दम, संदेश-चालित प्रक्रिया का समन्वय एक stateful घटक से करें जो हर मध्यवर्ती परिणाम प्राप्त करता है और तय करता है कि अगला कौन सा संदेश भेजना है।
aliases:
  - प्रोसेस मैनेजर
  - प्रक्रिया प्रबंधक
  - Process Manager
  - Process coordinator
  - Workflow coordinator
tags:
  - messaging
  - workflow
  - orchestration
  - integration
  - state-machine
related:
  - रूटिंग-स्लिप
  - सागा
  - ऑर्केस्ट्रेशन
  - कोरियोग्राफ़ी
  - कोरिलेशन-आइडेंटिफ़ायर
  - एग्रीगेटर
  - मीडिएटर
  - मैसेज-स्टोर
---
# प्रोसेस मैनेजर

## सारांश

एक process manager एक घटक है जो कई संदेश आदान-प्रदानों से बनी एक बिज़नेस प्रक्रिया चलाता है। यह प्रति चल रहे प्रक्रिया इंस्टेंस एक स्टेट रिकॉर्ड रखता है, उस इंस्टेंस से संबंधित हर उत्तर और इवेंट प्राप्त करता है, और वर्तमान स्टेट और नए संदेश से तय करता है कि आगे क्या भेजना है। क़दम सरल सर्विस रहते हैं; process manager प्रवाह रखता है।

## अन्य नाम

प्रक्रिया समन्वयक (process coordinator), workflow समन्वयक। domain-driven design और CQRS मंडलियों में वही विचार अक्सर एक “saga” कहलाता है, जो वितरित transactions के [सागा](../सागा/) पैटर्न से अतिव्यापी है, लेकिन उसके समान नहीं।

## उद्देश्य

एक संदेश को कई प्रसंस्करण क़दमों से route करें जब क़दम डिज़ाइन समय पर ज्ञात नहीं और सख़्ती से क्रमिक नहीं: जब अगला क़दम मध्यवर्ती परिणामों पर निर्भर है, जब क़दम समानांतर में चलते हैं, और जब प्रक्रिया को प्रतीक्षा, time out, या क्षतिपूर्ति करनी हो।

## समस्या

एक ऑनलाइन दुकान में ऑर्डर पूर्ति पर विचार करें। जब एक ऑर्डर दिया जाता है:

1. inventory सर्विस को स्टॉक आरक्षित करना होगा, और भुगतान सर्विस को कार्ड प्राधिकृत करना होगा। ये एक ही समय चल सकते हैं।
2. अगर दोनों सफल होते हैं, तो शिपिंग सर्विस एक carrier बुक करती है।
3. अगर भुगतान अस्वीकृत होता है, तो स्टॉक आरक्षण मुक्त करना होगा और ग्राहक को बताना होगा।
4. अगर स्टॉक कम है, तो ऑर्डर विभाजित हो सकता है: जो अभी उपलब्ध है उसे ship करें, बाकी को back-order करें, और केवल ship होने वाले के लिए भुगतान capture करें।
5. अगर भुगतान सर्विस ने 15 मिनट के भीतर उत्तर नहीं दिया, तो ऑर्डर एक हाथ से समीक्षा queue में जाता है।

एक [रूटिंग स्लिप](../रूटिंग-स्लिप/) इसे व्यक्त नहीं कर सकता, क्योंकि वह शुरुआत में पूरे route की योजना बनाता है और क़दम 3 से 5 उन परिणामों पर निर्भर हैं जो अभी मौजूद नहीं। आप सर्विस को एक-दूसरे के इवेंट पर प्रतिक्रिया करने दे सकते हैं (inventory “reserved” प्रकाशित करता है, भुगतान सुनता है और प्राधिकृत करता है, शिपिंग “authorized” सुनता है), लेकिन तब प्रक्रिया के नियम चार codebases में पुते हैं। पूछें “जब स्टॉक आरक्षित होने के बाद भुगतान time out होता है तो क्या होता है?” और कोई उत्तर की ओर इशारा नहीं कर सकता।

प्रक्रिया के अपने नियम हैं, और उन्हें एक घर चाहिए।

## संदर्भ और प्रभावी कारक

- **अगला क़दम इस पर निर्भर है कि अभी क्या हुआ।** शाखाएँ, पुनःप्रयास, और वैकल्पिक पथ मध्यवर्ती परिणामों से चलते हैं।
- **कुछ क़दम समानांतर में चलते हैं और उन्हें जोड़ना होगा।** शिपिंग आरक्षण और प्राधिकरण दोनों की प्रतीक्षा करती है।
- **प्रक्रियाओं में समय लगता है।** क़दमों के बीच मिनट, दिन, या सप्ताह बीत सकते हैं, और प्रक्रिया को restarts और deployments से बचना होगा।
- **संदेश क्रम से बाहर और एक से अधिक बार आते हैं।** समन्वयक को डुप्लिकेट और देर से उत्तर संभालने होंगे।
- **सर्विस को प्रवाह से अनजान रहना चाहिए।** भुगतान सर्विस भुगतान प्राधिकृत करती है; उसे नहीं जानना चाहिए कि आगे शिपिंग आती है।
- **एक केंद्रीय समन्वयक एक निर्भरता है।** इसे उपलब्ध, scalable, और सही होना होगा, और अगर हर नियम वहाँ पहुँचे तो यह एक god object में बढ़ सकता है।

## समाधान

एक process manager लाएँ जो प्रवाह के केंद्र पर बैठे। एक trigger संदेश (यहाँ, `OrderPlaced`) अपने स्टेट रिकॉर्ड के साथ एक नया प्रक्रिया इंस्टेंस बनाता है। process manager सर्विस को command संदेश भेजता है और उनसे अपने इनपुट चैनल पर उत्तर देने को कहता है। हर उत्तर एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) ढोता है ताकि process manager सही इंस्टेंस load कर सके। हर आने वाले संदेश के लिए यह स्टेट load करता है, प्रक्रिया नियम लागू करता है, नई स्टेट save करता है, और अगले commands भेजता है।

प्रतिभागी हैं:

- **Trigger संदेश**: एक नया प्रक्रिया इंस्टेंस शुरू करता है।
- **Process manager**: stateless प्रसंस्करण लॉजिक और routing नियम। इसे अक्सर एक [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine) के रूप में मॉडल किया जाता है।
- **प्रक्रिया इंस्टेंस स्टेट**: प्रति चल रही प्रक्रिया एक टिकाऊ रिकॉर्ड, correlation ID से keyed, वर्तमान स्टेट और शेष क़दमों को चाहिए कोई भी डेटा रखते हुए।
- **प्रसंस्करण क़दम**: वास्तविक काम करने वाली सर्विस, हर एक एक अनुरोध चैनल और एक उत्तर चैनल के साथ।
- **Timers**: निर्धारित संदेश जो process manager को जगाते हैं जब एक अपेक्षित उत्तर समय पर नहीं आता।

process manager [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/) का messaging रूप है। इसका समकक्ष [कोरियोग्राफ़ी](../कोरियोग्राफ़ी/) है, जहाँ कोई केंद्र नहीं और हर सर्विस इवेंट पर प्रतिक्रिया करती है। यह एक orchestrated [सागा](../सागा/) लागू करने का सामान्य तरीक़ा भी है: saga वर्णन करता है कि क्षतिपूर्ति कार्यों के साथ सर्विस के पार डेटा को संगत कैसे रखें, और एक process manager वह घटक है जो उन कार्यों को चलाता है। एक [एग्रीगेटर](../एग्रीगेटर/) भी stateful और correlation-चालित है, लेकिन यह केवल संबंधित संदेशों को एक में इकट्ठा करता है; एक process manager तय करता है कि आगे क्या होता है।

## संरचना

```mermaid
sequenceDiagram
    participant Shop as Order service
    participant PM as Fulfillment process manager
    participant Store as Process state store
    participant Inv as Inventory
    participant Pay as Payments
    participant Ship as Shipping
    Shop->>PM: OrderPlaced(orderId)
    PM->>Store: create instance (Started)
    PM->>Inv: ReserveStock(orderId)
    PM->>Pay: AuthorizePayment(orderId)
    Inv-->>PM: StockReserved(orderId)
    PM->>Store: save (Reserved, awaiting payment)
    Pay-->>PM: PaymentAuthorized(orderId)
    PM->>Store: save (ReadyToShip)
    PM->>Ship: BookShipment(orderId)
    Ship-->>PM: ShipmentBooked(orderId)
    PM->>Store: save (Completed)
```

process manager में आने वाला हर तीर ऑर्डर ID से सहसंबंधित एक उत्तर है। हर उत्तर के बाद process manager इंस्टेंस load करता है, तय करता है, save करता है, और भेजता है। सर्विस कभी एक-दूसरे से बात नहीं करतीं। अगर इसके बजाय `PaymentDeclined` आया होता, तो process manager inventory को `ReleaseStock` और notification सर्विस को `NotifyCustomer` भेजता।

## उदाहरण

एक अच्छे process manager का मूल एक शुद्ध निर्णय फ़ंक्शन है: वर्तमान स्टेट और एक संदेश दिए जाने पर, नई स्टेट और भेजने वाले commands लौटाओ। इसे शुद्ध रखना नियमों को पढ़ना और टेस्ट करना आसान बनाता है। आसपास का handler loading, saving, और sending से निपटता है।

```typescript
type FulfillmentEvent =
  | { type: "OrderPlaced"; orderId: string; amountCents: number; skus: string[] }
  | { type: "StockReserved"; orderId: string }
  | { type: "StockUnavailable"; orderId: string; missingSkus: string[] }
  | { type: "PaymentAuthorized"; orderId: string; authorizationId: string }
  | { type: "PaymentDeclined"; orderId: string; reason: string }
  | { type: "PaymentTimedOut"; orderId: string }
  | { type: "ShipmentBooked"; orderId: string; trackingNumber: string };

type Command =
  | { to: "inventory"; type: "ReserveStock" | "ReleaseStock"; orderId: string; skus: string[] }
  | { to: "payments"; type: "AuthorizePayment"; orderId: string; amountCents: number }
  | { to: "payments"; type: "VoidAuthorization"; orderId: string; authorizationId: string }
  | { to: "shipping"; type: "BookShipment"; orderId: string }
  | { to: "notifications"; type: "NotifyCustomer"; orderId: string; template: string }
  | { to: "review"; type: "OpenManualReview"; orderId: string; reason: string }
  | { to: "timer"; type: "ScheduleTimeout"; orderId: string; event: "PaymentTimedOut"; afterMs: number };

type Status = "Started" | "ReadyToShip" | "Shipping" | "Completed" | "Canceled" | "InReview";

interface FulfillmentState {
  orderId: string;
  status: Status;
  skus: string[];
  stockReserved: boolean;
  authorizationId?: string;
  version: number;
}

interface Decision { state: FulfillmentState; commands: Command[] }

const PAYMENT_TIMEOUT_MS = 15 * 60_000;

function decide(state: FulfillmentState | undefined, event: FulfillmentEvent): Decision | undefined {
  if (event.type === "OrderPlaced") {
    if (state) return undefined; // duplicate trigger
    return {
      state: { orderId: event.orderId, status: "Started", skus: event.skus, stockReserved: false, version: 0 },
      commands: [
        { to: "inventory", type: "ReserveStock", orderId: event.orderId, skus: event.skus },
        { to: "payments", type: "AuthorizePayment", orderId: event.orderId, amountCents: event.amountCents },
        { to: "timer", type: "ScheduleTimeout", orderId: event.orderId, event: "PaymentTimedOut", afterMs: PAYMENT_TIMEOUT_MS },
      ],
    };
  }
  if (!state || state.status !== "Started") {
    return state?.status === "Shipping" && event.type === "ShipmentBooked"
      ? { state: { ...state, status: "Completed" }, commands: [{ to: "notifications", type: "NotifyCustomer", orderId: state.orderId, template: "order-shipped" }] }
      : undefined; // late or duplicate message for a finished step: ignore
  }

  switch (event.type) {
    case "StockReserved":
      return advance({ ...state, stockReserved: true });
    case "PaymentAuthorized":
      return advance({ ...state, authorizationId: event.authorizationId });
    case "PaymentDeclined":
      return cancel(state, "payment-declined");
    case "StockUnavailable":
      return cancel(state, "out-of-stock");
    case "PaymentTimedOut":
      return state.authorizationId
        ? undefined // already authorized; the timer fired late
        : { state: { ...state, status: "InReview" }, commands: [{ to: "review", type: "OpenManualReview", orderId: state.orderId, reason: "payment timeout" }] };
    default:
      return undefined;
  }
}

// Join point: ship only when both parallel branches have succeeded.
function advance(state: FulfillmentState): Decision {
  if (state.stockReserved && state.authorizationId) {
    return { state: { ...state, status: "Shipping" }, commands: [{ to: "shipping", type: "BookShipment", orderId: state.orderId }] };
  }
  return { state, commands: [] };
}

// Compensate whatever already succeeded.
function cancel(state: FulfillmentState, template: string): Decision {
  const commands: Command[] = [{ to: "notifications", type: "NotifyCustomer", orderId: state.orderId, template }];
  if (state.stockReserved) commands.push({ to: "inventory", type: "ReleaseStock", orderId: state.orderId, skus: state.skus });
  if (state.authorizationId) commands.push({ to: "payments", type: "VoidAuthorization", orderId: state.orderId, authorizationId: state.authorizationId });
  return { state: { ...state, status: "Canceled" }, commands };
}
```

handler निर्णय को यांत्रिकी में लपेटता है: correlation ID से load करें, तय करें, एक optimistic version जाँच के साथ save करें, फिर भेजें। save करना और भेजना atomic होना चाहिए; [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) वहाँ पहुँचने का सामान्य तरीक़ा है।

```typescript
class ConcurrencyError extends Error {}

interface ProcessStore {
  load(orderId: string): Promise<FulfillmentState | undefined>;
  // Writes the state and queues the commands in one transaction; throws ConcurrencyError on a stale version.
  saveAndQueue(state: FulfillmentState, expectedVersion: number | undefined, commands: Command[]): Promise<void>;
}

class FulfillmentProcessManager {
  constructor(private readonly store: ProcessStore) {}

  async handle(event: FulfillmentEvent): Promise<void> {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const current = await this.store.load(event.orderId);
      const decision = decide(current, event);
      if (!decision) return;
      const next = { ...decision.state, version: (current?.version ?? -1) + 1 };
      try {
        await this.store.saveAndQueue(next, current?.version, decision.commands);
        return;
      } catch (error) {
        if (!(error instanceof ConcurrencyError) || attempt === 3) throw error;
        // Another reply for the same order won the race; reload and decide again.
      }
    }
  }
}
```

नियमों को टेस्ट करने को कोई infrastructure नहीं चाहिए:

```typescript
const placed = decide(undefined, { type: "OrderPlaced", orderId: "o-1", amountCents: 12_500, skus: ["PUMP-7"] })!;
const reserved = decide(placed.state, { type: "StockReserved", orderId: "o-1" })!;
const declined = decide(reserved.state, { type: "PaymentDeclined", orderId: "o-1", reason: "insufficient funds" })!;
console.log(declined.state.status, declined.commands.map((c) => c.type));
// Canceled [ 'NotifyCustomer', 'ReleaseStock' ]
```

## कब उपयोग करें

- एक बिज़नेस प्रक्रिया कई सर्विस में फैली है, और अगला क़दम पहले वालों के परिणामों पर निर्भर है।
- क़दम समानांतर में चलते हैं और उन्हें जोड़ना होगा, या प्रक्रिया को timers, समय-सीमाओं, या मानव निर्णयों की प्रतीक्षा करनी होगी।
- बाद के क़दमों में विफलताओं के लिए पहले वालों की क्षतिपूर्ति चाहिए, और आप वे नियम एक जगह चाहते हैं।
- आपको एक अकेले रिकॉर्ड से उत्तर देना है “ऑर्डर 4711 अभी कहाँ है, और क्यों?”।
- प्रक्रिया काम करने वाली सर्विस से अधिक बार बदलती है।

## कब उपयोग न करें

- route शुरुआत में पूरी तरह तय किया जा सकता है और रैखिक है। एक [रूटिंग स्लिप](../रूटिंग-स्लिप/) हल्का है और उसे केंद्रीय स्टेट नहीं चाहिए।
- प्रवाह एक सरल प्रतिक्रिया है (एक ऑर्डर दिया गया, इसलिए एक पुष्टि ईमेल भेजो)। इवेंट के ज़रिए [कोरियोग्राफ़ी](../कोरियोग्राफ़ी/) पर्याप्त है, और एक समन्वयक केवल एक hop जोड़ता है।
- सारा काम एक सर्विस और एक डेटाबेस के अंदर होता है। एक स्थानीय transaction या एक in-process [मीडिएटर](../मीडिएटर/) सरल है।
- आप सर्विस के बिज़नेस लॉजिक को process manager में ले जाते जाएँगे। अगर यह स्वयं क़ीमतों की गणना करने लगे, तो उस लॉजिक को वापस सर्विस में धकेलें।
- आपकी टीम अपनी टिकाऊ timer, पुनःप्रयास, और versioning मशीनरी बनाने वाली है। पहले एक मौजूदा workflow engine पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रक्रिया नियम एक पठनीय, टेस्ट योग्य जगह में रहते हैं | एक stateful घटक जोड़ता है जिसे टिकाऊ और अत्यधिक उपलब्ध होना चाहिए |
| शाखाएँ, समानांतर क़दम, joins, timeouts, और क्षतिपूर्ति सपोर्ट करता है | हर क़दम केंद्र से एक अतिरिक्त hop की लागत लेता है |
| सर्विस केंद्रित और प्रवाह से अनजान रहती हैं | एक god object का जोखिम जो सर्विस से domain लॉजिक सोख लेता है |
| हर इंस्टेंस की स्टेट “यह कहाँ है और क्यों?” का उत्तर देती है | correlation, idempotency, और concurrency नियंत्रण चाहिए |
| प्रवाह बदलना एक घटक में बदलाव है | लंबे चलने वाले इंस्टेंस प्रक्रिया बदलावों को एक versioning समस्या बनाते हैं |

केंद्रीय तनाव दृश्यता और coupling के बीच है। प्रवाह को एक जगह रखना उसे समझना, निगरानी करना, और बदलना आसान बनाता है, यही कारण है कि बिज़नेस-महत्वपूर्ण प्रक्रियाएँ आमतौर पर एक समन्वयक के साथ समाप्त होती हैं। वही केंद्रीय जगह कुछ ऐसा बन जाती है जिस पर हर क़दम निर्भर है, और उस लॉजिक को डालने की एक सुविधाजनक जगह जो सर्विस में होना चाहिए। process manager को क्रम और निर्णयों के बारे में रखें, domain नियमों को सर्विस में रखें, और इसकी स्टेट को पहले दिन से टिकाऊ बनाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे एक state machine के रूप में मॉडल करें।** स्पष्ट स्टेट्स और संक्रमण यह स्पष्ट करते हैं कि कौन से संदेश कब मान्य हैं, और जो नहीं हैं उनके साथ क्या करें।
- **डुप्लिकेट और पिछड़ों की अपेक्षा करें।** messaging आमतौर पर कम-से-कम-एक-बार है। वर्तमान स्टेट पर लागू न होने वाले संदेशों पर विफल होने के बजाय उन्हें अनदेखा करें, और commands को idempotent बनाएँ ताकि फिर से भेजना सुरक्षित हो ([आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) देखें)।
- **optimistic concurrency उपयोग करें।** एक ही इंस्टेंस के दो उत्तर एक साथ आ सकते हैं। एक version जाँच और पुनःप्रयास, जैसा ऊपर, स्टेट को संगत रखता है।
- **save और send atomic रूप से करें।** अगर आप स्टेट save करते हैं और फिर भेजने से पहले crash होते हैं, तो प्रक्रिया रुक जाती है; अगर आप भेजते हैं और फिर save करने में विफल होते हैं, तो आप दो बार भेजते हैं। एक outbox टेबल दोनों ठीक करती है।
- **चल रही प्रक्रियाओं का वर्ज़न करें।** जब आप प्रवाह बदलते हैं, तो पुराने नियमों के तहत शुरू हुए इंस्टेंस दिनों तक चलते रह सकते हैं। स्टेट में एक प्रक्रिया version रखें और पुरानी शाखा तब तक रखें जब तक वे इंस्टेंस ख़त्म न हो जाएँ।
- **timeouts को संदेशों के रूप में रखें।** सामान्य चैनल से एक निर्धारित संदेश restarts से बचता है; एक in-memory timer नहीं।
- **जटिल प्रवाहों के लिए एक engine को प्राथमिकता दें।** Temporal, AWS Step Functions, Camunda, और NServiceBus और MassTransit में saga सपोर्ट आपको टिकाऊ स्टेट, timers, और पुनःप्रयास देते हैं। पैटर्न फिर भी मार्गदर्शन करता है कि आप उन पर चलने वाली चीज़ कैसे डिज़ाइन करें।

## ज्ञात उपयोग

- एनसर्विसबस sagas: स्थायी स्टेट, संदेश गुणों से correlation, और timeout अनुरोधों वाले message handlers।
- मासट्रांज़िट state machine sagas, जो उसकी Automatonymous state machine library से विकसित हुए।
- टेम्पोरल और उसका पूर्ववर्ती Cadence, जहाँ एक workflow फ़ंक्शन साधारण कोड के रूप में लिखा एक टिकाऊ process manager है।
- एडब्ल्यूएस Step Functions और एज़्योर Logic Apps, जो शाखाओं, समानांतर स्टेट्स, प्रतीक्षाओं, और पुनःप्रयासों के साथ प्रक्रिया परिभाषाएँ चलाते हैं।
- कामुंडा जैसे BPMN engines, जो मॉडल की गई बिज़नेस प्रक्रियाएँ निष्पादित करते हैं।

## संबंधित पैटर्न

- [रूटिंग स्लिप](../रूटिंग-स्लिप/): पहले से योजनाबद्ध हो सकने वाले routes के लिए विकेंद्रीकृत विकल्प।
- [सागा](../सागा/): वह संगति पैटर्न जिसे एक process manager अक्सर क्षतिपूर्ति कार्यों का उपयोग करके लागू करता है।
- [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/): व्यापक आर्किटेक्चरल शैली; एक process manager एक orchestrator का messaging रूप है।
- [कोरियोग्राफ़ी](../कोरियोग्राफ़ी/): केंद्र-रहित विकल्प, जहाँ सर्विस एक-दूसरे के इवेंट पर प्रतिक्रिया करती हैं।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): उत्तर सही प्रक्रिया इंस्टेंस कैसे ढूँढते हैं।
- [एग्रीगेटर](../एग्रीगेटर/): यह भी stateful और सहसंबंधित, लेकिन एक प्रक्रिया निर्देशित करने के बजाय केवल संदेश जोड़ता है।
- [मीडिएटर](../मीडिएटर/): in-process object-oriented चचेरा भाई जो सहयोगियों का समन्वय करता है बिना उनके एक-दूसरे को संदर्भित किए।
- [मैसेज स्टोर](../मैसेज-स्टोर/): एक इंस्टेंस द्वारा प्राप्त हर संदेश के ऑडिट के लिए एक process manager के साथ उपयोगी।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। Process Manager की मूल कैटलॉग प्रविष्टि। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Process Manager”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Gregor Hohpe, “Starbucks Does Not Use Two-Phase Commit”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018। अध्याय 4 orchestration-आधारित sagas कवर करता है। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Saga”, microservices.io। <https://microservices.io/patterns/data/saga.html>
- Microsoft, “Saga distributed transactions pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Particular Software, “Sagas”, NServiceBus दस्तावेज़ीकरण। <https://docs.particular.net/nservicebus/sagas/>
- Temporal दस्तावेज़ीकरण, “Workflows”। <https://docs.temporal.io/workflows>
- Hector Garcia-Molina और Kenneth Salem, “Sagas”, Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data, 1987। <https://doi.org/10.1145/38713.38742>
