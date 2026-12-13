---
title: कोरियोग्राफ़ी
slug: कोरियोग्राफ़ी
category: cloud
kind: pattern
summary: हर सर्विस को दूसरों के इवेंट पर प्रतिक्रिया करने और अपने प्रकाशित करने दें, ताकि एक बिज़नेस प्रक्रिया बिना किसी केंद्रीय समन्वयक के स्थानीय निर्णयों से उभरे।
aliases:
  - कोरियोग्राफ़ी
  - नृत्य-संयोजन
  - इवेंट कोरियोग्राफ़ी
  - Choreography
  - Event choreography
  - Service choreography
  - Choreography-based saga
tags:
  - microservices
  - event-driven
  - distributed-systems
  - messaging
related:
  - ऑर्केस्ट्रेशन
  - सागा
  - इवेंट-ड्रिवन-आर्किटेक्चर
  - पब्लिश-सब्सक्राइब-चैनल
  - प्रोसेस-मैनेजर
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - आइडेम्पोटेंट-रिसीवर
  - कोरिलेशन-आइडेंटिफ़ायर
---
# कोरियोग्राफ़ी

## सारांश

कोरियोग्राफ़ी में, एक बहु-चरणीय बिज़नेस प्रक्रिया का कोई संचालक नहीं होता। हर सर्विस उन इवेंट की सदस्यता लेती है जिनकी वह परवाह करती है, अपना काम का टुकड़ा करती है, और जो हुआ उसका वर्णन करने वाला एक इवेंट प्रकाशित करती है। कुल प्रवाह इन स्थानीय प्रतिक्रियाओं का योग है, और कोई अकेला component पूरी योजना नहीं रखता।

## अन्य नाम

इवेंट कोरियोग्राफ़ी (event choreography), सर्विस कोरियोग्राफ़ी (service choreography)। जब प्रक्रिया क्षतिपूर्तियों वाला एक वितरित ट्रांज़ैक्शन है, तो इसे अक्सर एक कोरियोग्राफ़ी-आधारित saga कहते हैं।

## उद्देश्य

एक केंद्रीय समन्वयक के बिना स्वतंत्र रूप से तैनात सर्विसों में काम का समन्वय करें, ताकि हर सर्विस स्वायत्त रहे, नए भागीदार सदस्यता लेकर जुड़ सकें, और कोई अकेला component प्रक्रिया के लिए एक bottleneck या विफलता का एकल बिंदु न बने।

## समस्या

एक online दुकान की कल्पना करें जो एक Order सर्विस, एक Inventory सर्विस, एक Payment सर्विस, और एक Shipping सर्विस में बँटी है। एक ऑर्डर देना चारों को छूता है: स्टॉक आरक्षित करना, card से शुल्क लेना, एक courier बुक करना, और ऑर्डर पुष्ट करना। अगर कुछ भी विफल होता है, तो पहले के चरणों को पलटना होगा: स्टॉक मुक्त करना, शुल्क लौटाना।

पहला वर्ज़न आमतौर पर synchronous कॉलों की एक श्रृंखला है। Order सर्विस Inventory, फिर Payment, फिर Shipping को कॉल करती है, और हर एक की प्रतीक्षा करती है। यह तब तक काम करता है जब तक Payment दस मिनट धीमा न हो और ऑर्डर देना पूरी तरह रुक जाए, क्योंकि हर request उसकी प्रतीक्षा में खड़ा है। इसका यह भी मतलब है कि Order सर्विस हर दूसरी सर्विस का API जानती है, इसलिए shipping अनुबंध में एक बदलाव को Order का एक समन्वित release चाहिए। और जब marketing एक loyalty-points सर्विस माँगता है जो भुगतान के बाद अंक देती है, तो किसी को फिर Order सर्विस संपादित करनी होगी, भले ही ऑर्डरों का loyalty अंकों से कोई लेना-देना नहीं।

टीम ऐसी सर्विसें चाहती है जिन्हें स्वतंत्र रूप से तैनात, scale, और बंद किया जा सके, और एक प्रक्रिया जो एक भागीदार के अस्थायी रूप से अनुपलब्ध होने को सह ले। वह मौजूदा बिज़नेस इवेंट में नई प्रतिक्रियाएँ उन्हें पैदा करने वाली सर्विसों को छुए बिना जोड़ना भी चाहती है।

## संदर्भ और प्रभावी कारक

- **स्वायत्तता।** हर टीम अपनी सर्विस की शुरू से अंत तक मालिक होना और उसे अपने schedule पर release करना चाहती है।
- **कालिक अलगाव।** कुछ मिनट बंद रहने वाले एक भागीदार को प्रक्रिया में देरी करनी चाहिए, उसे तोड़ना नहीं।
- **विस्तारशीलता।** एक बिज़नेस तथ्य (“payment captured”) के नए उपभोक्ता उत्पादक को बदले बिना जोड़े जा सकने चाहिए।
- **दृश्यता।** बिज़नेस को फिर भी उत्तर देना है “ऑर्डर 4711 कहाँ है, और यह क्यों अटका है?”
- **सुसंगतता।** कोई साझा डेटाबेस और कोई [टू-फ़ेज़ कमिट](../टू-फ़ेज़-कमिट/) नहीं, इसलिए प्रक्रिया को [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) के साथ जीना और क्षतिपूर्तियों के ज़रिए काम पलटना होगा।
- **जटिलता बजट।** तीन चरणों वाली एक प्रक्रिया किसी भी शैली में तर्क करने में आसान है; पंद्रह चरणों और कई शाखाओं वाली नहीं।

## समाधान

commands को इवेंट से बदलें। Order सर्विस द्वारा Payment से “इस card से शुल्क लो” कहने के बजाय, यह “ऑर्डर दिया गया” घोषित करती है और रुकती है। Payment सर्विस स्वयं तय करती है कि एक ऑर्डर दिए जाने का मतलब है कि उसे card से शुल्क लेना चाहिए, और जब यह पूरा होता है तो यह “payment captured” या “payment declined” घोषित करती है। हर दूसरा चरण उसी लय का पालन करता है: सुनो, स्थानीय रूप से कार्य करो, परिणाम प्रकाशित करो।

विफलता उसी तरह संभाली जाती है। जब Payment “payment declined” प्रकाशित करती है, तो Inventory सर्विस, जिसने पहले स्टॉक आरक्षित किया, आरक्षण मुक्त करके प्रतिक्रिया करती है, और Order सर्विस ऑर्डर को अस्वीकृत चिह्नित करके प्रतिक्रिया करती है। हर सर्विस जानती है कि अपने काम की क्षतिपूर्ति कैसे करनी है; कोई उसे नहीं बताता।

प्रतिभागी हैं:

- **इवेंट उत्पादक और उपभोक्ता**: सर्विसें। अधिकांश दोनों हैं। हर एक अपने डेटा और अपने स्थानीय ट्रांज़ैक्शन की मालिक है।
- **इवेंट चैनल**: एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) देने वाला एक broker या log, जैसे एक Kafka topic या एक cloud event bus। यह उत्पादकों को उपभोक्ताओं से समय और पहचान में अलग करता है।
- **इवेंट**: भूतकाल में अपरिवर्तनीय तथ्य (“OrderPlaced”, “StockReserved”), हर एक एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) ढोता है जो उसे एक बिज़नेस प्रक्रिया instance से बाँधता है।
- **स्थानीय स्टेट मशीनें**: हर सर्विस ट्रैक करती है कि हर प्रक्रिया का उसका हिस्सा कहाँ खड़ा है, ताकि वह दोहराव अनदेखा कर सके और जाने कि क्या क्षतिपूर्ति करनी है।

परिभाषित गुण यह है कि ज्ञान कहाँ रहता है। [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/) में, एक component प्रक्रिया परिभाषा रखता है और commands भेजता है। कोरियोग्राफ़ी में, प्रक्रिया परिभाषा हर भागीदार की सदस्यताओं और handlers में फैली है।

## संरचना

```mermaid
sequenceDiagram
    participant O as Order service
    participant B as Event channel
    participant I as Inventory service
    participant P as Payment service
    participant S as Shipping service
    O->>B: OrderPlaced
    B->>I: OrderPlaced
    I->>B: StockReserved
    B->>P: StockReserved
    P->>B: PaymentCaptured
    B->>S: PaymentCaptured
    B->>O: PaymentCaptured
    S->>B: ShipmentBooked
    B->>O: ShipmentBooked
    Note over P,I: On PaymentDeclined, Inventory releases stock and Order rejects the order
```

Order सर्विस एक तथ्य प्रकाशित करके प्रक्रिया शुरू करती है। Inventory उस तथ्य पर प्रतिक्रिया करती है, Payment Inventory के तथ्य पर, और Shipping Payment के पर। Order सर्विस ग्राहक को दिखाई जाने वाली स्थिति अपडेट करने के लिए बाद के इवेंट सुनती है। कोई किसी को कॉल नहीं करता; हर तीर चैनल से गुज़रता है। विफलता पथ बस और सदस्यताएँ हैं: पहले काम करने वाली सर्विसें उन इवेंट को सुनती हैं जिनका मतलब “पलटो” है।

## उदाहरण

उदाहरण एक छोटा event bus interface उपयोग करता है ताकि सर्विसें एक विशिष्ट broker के बिना दिखाई जा सकें। production में bus Kafka, RabbitMQ, या एक प्रबंधित event सर्विस होगा, और प्रकाशन एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) से होकर जाएगा ताकि एक स्टेट बदलाव और उसका इवेंट कभी बेमेल न हों।

```typescript
type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; lines: { sku: string; quantity: number }[]; totalCents: number }
  | { type: "StockReserved"; orderId: string; reservationId: string; totalCents: number; customerId: string }
  | { type: "StockUnavailable"; orderId: string; sku: string }
  | { type: "PaymentCaptured"; orderId: string; paymentId: string }
  | { type: "PaymentDeclined"; orderId: string; reason: string };

interface Envelope<E> {
  eventId: string;       // unique per event, used for deduplication
  correlationId: string; // the order id ties one process instance together
  occurredAt: string;
  payload: E;
}

type Handler = (event: Envelope<OrderEvent>) => Promise<void>;

interface EventBus {
  publish(event: OrderEvent): Promise<void>;
  subscribe<T extends OrderEvent["type"]>(
    type: T,
    consumer: string,
    handler: (event: Envelope<Extract<OrderEvent, { type: T }>>) => Promise<void>,
  ): void;
}

// In-memory bus for tests and local runs. Delivery is at-least-once in spirit:
// handlers must tolerate seeing the same event twice.
class InMemoryEventBus implements EventBus {
  private readonly handlers = new Map<string, Handler[]>();

  async publish(event: OrderEvent): Promise<void> {
    const envelope: Envelope<OrderEvent> = {
      eventId: crypto.randomUUID(),
      correlationId: event.orderId,
      occurredAt: new Date().toISOString(),
      payload: event,
    };
    for (const handler of this.handlers.get(event.type) ?? []) {
      queueMicrotask(() => void handler(envelope).catch((err) => console.error(event.type, err)));
    }
  }

  subscribe<T extends OrderEvent["type"]>(
    type: T,
    _consumer: string,
    handler: (event: Envelope<Extract<OrderEvent, { type: T }>>) => Promise<void>,
  ): void {
    const list = this.handlers.get(type) ?? [];
    list.push(handler as Handler);
    this.handlers.set(type, list);
  }
}

// Each service remembers which events it has processed (an idempotent receiver).
class ProcessedEvents {
  private readonly seen = new Set<string>();
  firstTime(eventId: string): boolean {
    if (this.seen.has(eventId)) return false;
    this.seen.add(eventId);
    return true;
  }
}
```

अब सर्विसें। ध्यान दें कि उनमें से कोई दूसरे को import या कॉल नहीं करती; हर एक केवल इवेंट जानती है।

```typescript
class InventoryService {
  private readonly reservations = new Map<string, string>(); // orderId -> reservationId
  private readonly processed = new ProcessedEvents();

  constructor(private readonly bus: EventBus, private readonly stock: Map<string, number>) {
    bus.subscribe("OrderPlaced", "inventory", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      const missing = payload.lines.find((l) => (this.stock.get(l.sku) ?? 0) < l.quantity);
      if (missing) {
        await bus.publish({ type: "StockUnavailable", orderId: payload.orderId, sku: missing.sku });
        return;
      }
      for (const l of payload.lines) this.stock.set(l.sku, this.stock.get(l.sku)! - l.quantity);
      const reservationId = `res-${payload.orderId}`;
      this.reservations.set(payload.orderId, reservationId);
      await bus.publish({
        type: "StockReserved",
        orderId: payload.orderId,
        reservationId,
        totalCents: payload.totalCents,
        customerId: payload.customerId,
      });
    });

    // Compensation: Inventory undoes its own work when it hears payment failed.
    bus.subscribe("PaymentDeclined", "inventory", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      if (this.reservations.delete(payload.orderId)) {
        console.log(`inventory: released reservation for ${payload.orderId}`);
        // Restoring quantities is omitted for brevity.
      }
    });
  }
}

class PaymentService {
  private readonly processed = new ProcessedEvents();

  constructor(private readonly bus: EventBus, private readonly charge: (customerId: string, cents: number) => Promise<string | null>) {
    bus.subscribe("StockReserved", "payment", async ({ eventId, payload }) => {
      if (!this.processed.firstTime(eventId)) return;
      const paymentId = await this.charge(payload.customerId, payload.totalCents);
      await bus.publish(
        paymentId
          ? { type: "PaymentCaptured", orderId: payload.orderId, paymentId }
          : { type: "PaymentDeclined", orderId: payload.orderId, reason: "card_declined" },
      );
    });
  }
}

type OrderStatus = "pending" | "confirmed" | "rejected";

class OrderService {
  readonly statuses = new Map<string, OrderStatus>();

  constructor(private readonly bus: EventBus) {
    bus.subscribe("PaymentCaptured", "orders", async ({ payload }) => this.setStatus(payload.orderId, "confirmed"));
    bus.subscribe("PaymentDeclined", "orders", async ({ payload }) => this.setStatus(payload.orderId, "rejected"));
    bus.subscribe("StockUnavailable", "orders", async ({ payload }) => this.setStatus(payload.orderId, "rejected"));
  }

  async placeOrder(orderId: string, customerId: string, lines: { sku: string; quantity: number }[], totalCents: number) {
    this.statuses.set(orderId, "pending");
    await this.bus.publish({ type: "OrderPlaced", orderId, customerId, lines, totalCents });
  }

  private setStatus(orderId: string, status: OrderStatus): void {
    // Only move forward from pending; late or duplicate events cannot flip a final status.
    if (this.statuses.get(orderId) === "pending") this.statuses.set(orderId, status);
  }
}

// Wiring it together.
const bus = new InMemoryEventBus();
const orders = new OrderService(bus);
new InventoryService(bus, new Map([["KB-101", 5]]));
new PaymentService(bus, async (_customer, cents) => (cents <= 50_000 ? `pay-${crypto.randomUUID()}` : null));

await orders.placeOrder("ord-4711", "cust-9", [{ sku: "KB-101", quantity: 1 }], 12_900);
await new Promise((resolve) => setTimeout(resolve, 10));
console.log(orders.statuses.get("ord-4711")); // "confirmed"
```

बाद में एक loyalty सर्विस जोड़ना `PaymentCaptured` का एक नया subscriber है। कोई मौजूदा सर्विस नहीं बदलती, और Order, Inventory, या Payment की कोई तैनाती ज़रूरी नहीं। यह कोरियोग्राफ़ी का मुख्य लाभ है।

उदाहरण मुख्य लागत भी दिखाता है। यह जानने के लिए कि एक ऑर्डर दिए जाने के बाद क्या होता है, आपको तीन classes पढ़नी होंगी और मन में उनकी सदस्यताओं को जोड़ना होगा। चार सर्विसों के साथ यह ठीक है। बारह के साथ, आपको tooling चाहिए।

## कब उपयोग करें

- प्रक्रिया छोटी और ज़्यादातर रैखिक है, कम शाखाओं के साथ, उदाहरण के लिए तीन से पाँच चरण।
- हर चरण एक बिज़नेस तथ्य पर एक स्वाभाविक प्रतिक्रिया है जिसकी संगठन के दूसरे हिस्से भी परवाह कर सकते हैं।
- टीमें अपनी सर्विसों की स्वतंत्र रूप से मालिक हैं और आप एक साझा component से बचना चाहते हैं जिसे सबको बदलना हो।
- मौजूदा इवेंट के नए उपभोक्ता नियमित रूप से आते हैं (analytics, सूचनाएँ, loyalty, धोखाधड़ी जाँच)।
- आप पहले से एक event broker चलाते हैं और आपके पास [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/), outboxes, और schema विकास की प्रथाएँ हैं।
- भागीदारों को काम करते रहना चाहिए जब उनमें से एक संक्षेप में अनुपलब्ध हो।

## कब उपयोग न करें

- प्रक्रिया में कई चरण, सशर्त शाखाएँ, timeouts, या मानव अनुमोदन हैं। इसके बजाय उस लॉजिक को एक [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/) में रखें, जहाँ उसे एक स्थान पर पढ़ा जा सके।
- बिज़नेस को हर प्रक्रिया instance के लिए एक सटीक, query योग्य स्थिति और चरणों का क्रम बदलने के लिए एक अकेला स्थान चाहिए।
- चरणों को एक सख़्त क्रम में चलना होगा जो अक्सर बदलता है। हर बदलाव कई सर्विसों की सदस्यताओं में लहर बनाएगा।
- आपके पास अभी विश्वसनीय messaging, सहसंबंध, और [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/) नहीं। अवलोकनीयता के बिना कोरियोग्राफ़ी अनुमान है।
- एक टीम के नियंत्रण में दो या तीन सर्विसें एक-दूसरे को synchronously कॉल करती हैं और ऐसा करने में ख़ुश हैं। एक broker जोड़ना स्वायत्तता ख़रीदे बिना चलते हिस्से जोड़ेगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बनाने, scale करने, या उपलब्ध रखने को कोई केंद्रीय समन्वयक नहीं | प्रक्रिया केवल निहित रूप से मौजूद है, कई handlers में फैली |
| सर्विसें ढीले रूप से जुड़ी रहती हैं; उत्पादक उपभोक्ताओं को नहीं जानते | अतिरिक्त tooling के बिना “यह ऑर्डर किस स्थिति में है?” का उत्तर देना कठिन |
| उत्पादकों को छुए बिना सदस्यता लेकर नया व्यवहार जोड़ा जा सकता है | इवेंट के बीच चक्रीय निर्भरताएँ बिना नोटिस दिख सकती हैं |
| भागीदारों की अस्थायी अनुपलब्धता सहता है | क्षतिपूर्ति लॉजिक बिखरा है और ग़लत करना आसान है |
| हर टीम अपने लॉजिक की मालिक है और उसे release करती है | चरणों का क्रम बदलने का मतलब कई सर्विसों में समन्वित बदलाव |
| broker के साथ स्वाभाविक रूप से scale होता है | शुरू से अंत तक प्रवाह टेस्ट करने को एकीकरण वातावरण या अनुबंध tests चाहिए |

केंद्रीय तनाव स्वायत्तता और पठनीयता के बीच है। कोरियोग्राफ़ी हर सर्विस की स्वतंत्रता अधिकतम करती है, और इसकी क़ीमत कुल प्रक्रिया को कोड में अदृश्य बनाकर चुकाती है। *Building Microservices* में Sam Newman का अंगूठा-नियम एक अच्छा प्रारंभिक बिंदु है: कोरियोग्राफ़ी कई टीमों के स्वामित्व वाली प्रक्रियाओं के अनुकूल होती है, जबकि orchestration अक्सर आसान है जब एक टीम पूरे प्रवाह की मालिक है। जब एक कोरियोग्राफ़ी उस बिंदु से आगे बढ़ती है जहाँ कोई इसे याद से समझा सके, तो और इवेंट ढेर करने के बजाय उस प्रक्रिया के लिए एक orchestrator लाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **तथ्य प्रकाशित करें, भेस में commands नहीं।** `ChargeCustomer` नामक एक इवेंट एक broker से route किया एक command है; यह उत्पादक को एक उपभोक्ता से जोड़ता है। इवेंट को जो हुआ उसके नाम पर रखें।
- **एक outbox उपयोग करें।** अपने डेटाबेस में लिखना और broker पर प्रकाशित करना दो ऑपरेशन हैं। एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करें ताकि कोई दूसरे के बिना सफल न हो।
- **दोहराव और पुनर्क्रम की अपेक्षा करें।** brokers कम से कम एक बार देते हैं, और अलग उत्पादकों के इवेंट किसी भी क्रम में आ सकते हैं। event id से दोहराव-निवारण करें और स्टेट संक्रमणों की रक्षा करें, जैसा `OrderService` अपने “केवल pending से” नियम के साथ करती है।
- **हर जगह एक correlation id ले जाएँ।** एक प्रक्रिया instance के हर इवेंट को उसे साझा करना चाहिए, और आपके logs और traces को उसे index करना चाहिए।
- **बाद में प्रवाह दिखाई देने योग्य बनाएँ।** एक read model बनाएँ जो सभी प्रक्रिया इवेंट सुने और प्रति correlation id समयरेखा रिकॉर्ड करे। कुछ टीमें इसे एक process monitor कहती हैं; यह देखता है और कभी command नहीं करता।
- **इवेंट चक्रों पर नज़र रखें।** अगर A B के इवेंट पर प्रतिक्रिया करता है और B A के पर, तो एक bug एक अनंत loop पैदा कर सकता है। repository में एक event-प्रवाह आरेख रखें और उसमें बदलावों की समीक्षा करें।
- **इवेंट schemas version करें।** ऐसे उपभोक्ता जिनसे आप कभी नहीं मिले आपके इवेंट आकार पर निर्भर हैं। फ़ील्ड जोड़ें; बिना migration योजना के rename या हटाएँ नहीं। उपभोक्ता पक्ष पर एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) मदद करता है।

## ज्ञात उपयोग

- कोरियोग्राफ़ी-आधारित sagas Chris Richardson की *Microservices Patterns* में वर्णित दो saga शैलियों में से एक हैं, उनके Eventuate Tram framework पर बने उदाहरणों के साथ।
- अमेज़न EventBridge, Azure Event Grid, और Google Cloud Eventarc प्रबंधित event routers हैं जो आमतौर पर serverless फ़ंक्शनों और सर्विसों के बीच कोरियोग्राफ़ किए workflows बनाने के लिए उपयोग होते हैं।
- अपाचे काफ़्का कोरियोग्राफ़ किए microservices के लिए event रीढ़ के रूप में व्यापक रूप से उपयोग होता है, हर सर्विस अपने consumer group में topics उपभोग करती है।
- माइक्रोसॉफ़्ट Azure Architecture Center कोरियोग्राफ़ी को एक cloud डिज़ाइन पैटर्न के रूप में दस्तावेज़ित करता है, एक drone-delivery संदर्भ परिदृश्य के साथ।

## संबंधित पैटर्न

- [ऑर्केस्ट्रेशन](../ऑर्केस्ट्रेशन/): विकल्प, एक केंद्रीय समन्वयक के साथ जो प्रक्रिया का मालिक है और commands जारी करता है।
- [सागा](../सागा/): क्षतिपूर्तियों के साथ स्थानीय ट्रांज़ैक्शनों का एक अनुक्रम; इसे कोरियोग्राफ़ी या orchestration से लागू किया जा सकता है।
- [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/): व्यापक वास्तुशिल्प शैली जिसमें कोरियोग्राफ़ी रहती है।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): वह messaging चैनल जो एक इवेंट को कई स्वतंत्र उपभोक्ताओं तक पहुँचने देता है।
- [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/): एक केंद्रीय समन्वयक का Enterprise Integration Patterns नाम, कोरियोग्राफ़ी का विपरीत।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): एक मध्य मार्ग जहाँ संदेश अपना यात्रा-कार्यक्रम ढोता है, इसलिए एक योजना है लेकिन कोई चलता समन्वयक नहीं।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): स्टेट बदलावों और इवेंट प्रकाशन को atomic बनाता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): handlers को brokers द्वारा पैदा दोहराए deliveries झेलने देता है।
- [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/): इवेंट को समृद्ध करता है ताकि उपभोक्ताओं को उत्पादक को वापस कॉल न करना पड़े।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Choreography pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/choreography>
- Microsoft, “Saga distributed transactions pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/saga>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 4, “Managing transactions with sagas”। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Saga”, microservices.io। <https://microservices.io/patterns/data/saga.html>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, दूसरा संस्करण, O'Reilly, 2021, अध्याय 6, “Workflow”।
- Martin Fowler, “What do you mean by ‘Event-Driven’?”, martinfowler.com, 2017। <https://martinfowler.com/articles/201701-event-driven.html>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। <https://www.enterpriseintegrationpatterns.com/>
- Gregor Hohpe, “Starbucks Does Not Use Two-Phase Commit”, 2004। <https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Bernd Ruecker, *Practical Process Automation*, O'Reilly, 2021।
- Wikipedia, “Service choreography”। <https://en.wikipedia.org/wiki/Service_choreography>
