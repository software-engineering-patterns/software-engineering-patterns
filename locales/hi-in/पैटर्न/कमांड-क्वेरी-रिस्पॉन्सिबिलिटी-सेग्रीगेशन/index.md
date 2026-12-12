---
title: कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन
slug: कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन
category: architecture
kind: pattern
summary: स्टेट बदलने के लिए एक मॉडल और उसे पढ़ने के लिए एक अलग, उद्देश्य-निर्मित मॉडल उपयोग करें, ताकि हर पक्ष अपने काम के लिए डिज़ाइन, संग्रहीत और स्केल किया जा सके।
aliases:
  - कमांड क्वेरी उत्तरदायित्व पृथक्करण
  - CQRS
tags:
  - data
  - domain-driven-design
  - scalability
  - read-models
related:
  - कमांड-क्वेरी-पृथक्करण
  - इवेंट-सोर्सिंग
  - मटीरियलाइज़्ड-व्यू
  - डोमेन-इवेंट
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - एग्रीगेट
  - बाउंडेड-कॉन्टेक्स्ट
  - इवेंट-ड्रिवन-आर्किटेक्चर
---
# कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन

## सारांश

Command Query Responsibility Segregation (CQRS) एक एप्लिकेशन के मॉडल को दो में बाँटता है: एक *write model* जो कमांड सत्यापित और लागू करता है, और एक या अधिक *read models* जो उन क्वेरी के लिए आकार दिए गए हैं जो स्क्रीन और रिपोर्ट वास्तव में चलाती हैं। दोनों पक्ष तालमेल में रखे जाते हैं, अक्सर इवेंट के ज़रिए एसिंक्रोनस रूप से। आपको सरल, तेज़ पठन और रिपोर्टिंग चिंताओं से मुक्त एक write model मिलता है, और आप दोहराए गए डेटा और [eventual consistency](https://en.wikipedia.org/wiki/Eventual_consistency) से भुगतान करते हैं।

## अन्य नाम

CQRS।

## उद्देश्य

एक डेटा मॉडल को दो बहुत अलग काम करने के लिए मजबूर करना बंद करें। बिज़नेस नियम लागू करने वाले पक्ष को संगति और invariants के आसपास डिज़ाइन होने दें, और प्रश्नों का उत्तर देने वाले पक्ष को उत्तरों के आकार के आसपास डिज़ाइन होने दें।

## समस्या

एक थोक ऑर्डरिंग सिस्टम में एक normalized रिलेशनल स्कीमा है: `orders`, `order_lines`, `customers`, `products`, `shipments`। डोमेन परत में `Order` क्लास नियमों की रक्षा करती है: आप एक रद्द किया गया ऑर्डर शिप नहीं कर सकते, और शिप होने के बाद पंक्तियाँ नहीं जोड़ सकते।

परेशानी पठन पक्ष पर शुरू होती है। ग्राहक पोर्टल के “My orders” पेज को ऑर्डर नंबर, ग्राहक का प्रदर्शन नाम, आइटम की संख्या, कुल, शिपिंग स्थिति, और ट्रैकिंग लिंक चाहिए, एक बार में 50 ऑर्डर के लिए, क्रमबद्ध और फ़िल्टर किए। इसे डोमेन मॉडल से बनाने का मतलब उनकी सभी पंक्तियों के साथ पूरे `Order` aggregates लोड करना, फिर ग्राहकों और शिपमेंट को join करना है। क्वेरी सात joins लेती है, object-relational mapper दर्जनों अतिरिक्त क्वेरी जारी करता है, और पेज धीमा है। इस बीच सेल्स डैशबोर्ड क्षेत्र और दिन के अनुसार कुल चाहता है, और गोदाम bin के अनुसार समूहित एक pick list चाहता है।

टीम यह सब एक मॉडल से परोसने की कोशिश करती है। वे पोर्टल के लिए `orders` में denormalized कॉलम जोड़ते हैं, जिन्हें लेखन कोड को अब अपडेट करना याद रखना होगा। वे `Order` में lazy-loaded प्रॉपर्टी जोड़ते हैं जिनका केवल डैशबोर्ड उपयोग करता है। पठन लेखन से 50 गुना अधिक बार होते हैं, लेकिन दोनों एक डेटाबेस साझा करते हैं, इसलिए एक भारी रिपोर्ट ऑर्डर देने को धीमा करती है। एक स्क्रीन में हर बदलाव एक बिज़नेस नियम तोड़ने का जोखिम रखता है, और एक बिज़नेस नियम में हर बदलाव एक स्क्रीन तोड़ने का जोखिम रखता है।

## संदर्भ और प्रभावी कारक

- **पठन और लेखन के अलग आकार हैं।** लेखन एक aggregate को छूते हैं और invariants लागू करने चाहिए। पठन कई एंटिटी में फैलते हैं और सपाट, पूर्व-गणित पंक्तियाँ चाहते हैं।
- **पठन और लेखन की अलग मात्रा है।** कई सिस्टम लिखने से कहीं अधिक पढ़ते हैं, और दोनों को स्वतंत्र रूप से स्केल करना चाहते हैं।
- **दोनों की सेवा करने वाला एक मॉडल फूल जाता है।** यह ऐसे फ़ील्ड और मेथड जमा करता है जो केवल एक पक्ष के लिए मायने रखते हैं।
- **संगति की लागत है।** एक अलग read model को तालमेल में रखना देरी लाता है, जिसे उपयोगकर्ताओं और कोड को सहना होगा।
- **जटिलता की लागत है।** दो मॉडल, एक सिंक्रोनाइज़ेशन तंत्र, और उनके विफलता तरीके बनाने, संचालित करने और समझाने के लिए अधिक हैं।
- **एक सिस्टम का अधिकांश हिस्सा सरल है।** बिना वास्तविक बिज़नेस नियमों वाली CRUD स्क्रीन विभाजन से कुछ नहीं पातीं।

## समाधान

एप्लिकेशन को एक कमांड पक्ष और एक क्वेरी पक्ष में बाँटें, हर एक अपने मॉडल के साथ।

- एक **कमांड** स्टेट बदलने का इरादा व्यक्त करता है: `PlaceOrder`, `ShipOrder`। कमांड सत्यापित किए जाते हैं, write model पर लागू होते हैं, और सफलता या विफलता के अलावा बहुत कम या कुछ नहीं लौटाते।
- एक **क्वेरी** एक प्रश्न पूछती है और कभी स्टेट नहीं बदलती: `ListOrdersForCustomer`। क्वेरी एक read model से पढ़ती हैं और write model के डोमेन ऑब्जेक्ट को बिल्कुल नहीं छूतीं।

प्रतिभागी ये हैं:

- **कमांड हैंडलर** write store से एक [एग्रीगेट](../एग्रीगेट/) लोड करते हैं, उस पर व्यवहार बुलाते हैं, और उसे सहेजते हैं।
- **Write model**: डोमेन ऑब्जेक्ट और सुसंगत अपडेट के लिए अनुकूलित स्टोर, अक्सर normalized।
- **सिंक्रोनाइज़ेशन तंत्र**: आमतौर पर विश्वसनीय रूप से प्रकाशित [डोमेन इवेंट](../डोमेन-इवेंट/) (उदाहरण के लिए एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के साथ), कभी डेटाबेस triggers या change data capture, और सबसे सरल रूप में उसी ट्रांज़ैक्शन में एक सिंक्रोनस अपडेट।
- **प्रोजेक्शन** (projectors या denormalizers भी कहलाते हैं) बदलावों का उपभोग करते हैं और read models अपडेट करते हैं।
- **Read models**: denormalized टेबल, दस्तावेज़, या सर्च इंडेक्स, हर एक एक स्क्रीन या एक API प्रतिक्रिया के आकार का। हर एक एक प्रकार का [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) है।
- **क्वेरी हैंडलर** read models से पढ़ते हैं और सीधे data transfer objects लौटाते हैं।

नाम Greg Young से आता है, जिन्होंने Bertrand Meyer के [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/) सिद्धांत को अलग-अलग मेथड से एक सिस्टम के आर्किटेक्चर तक सामान्यीकृत किया। Command-Query Separation कहता है कि एक अकेली मेथड को या तो स्टेट बदलनी चाहिए या एक मान लौटाना चाहिए, दोनों नहीं। CQRS कहता है कि स्टेट बदलने और प्रश्नों का उत्तर देने वाले *मॉडल* अलग होने चाहिए। CQRS को अक्सर [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) के साथ भी जोड़ा जाता है, जहाँ write model इवेंट के एक क्रम के रूप में संग्रहीत होता है, लेकिन दोनों स्वतंत्र हैं: नीचे का उदाहरण वर्तमान स्टेट को सामान्य तरीके से संग्रहीत करता है और इवेंट का उपयोग केवल पठन पक्ष अपडेट करने के लिए करता है।

Martin Fowler का 2011 का विवरण एक चेतावनी के साथ आता है जो यहाँ भी लागू होती है: अधिकांश सिस्टम के लिए, CQRS जोखिम भरी जटिलता जोड़ता है। इसे विशिष्ट [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) पर लागू करें जहाँ पठन और लेखन ज़रूरतें वास्तव में अलग होती हैं, पूरे सिस्टम के लिए कभी डिफ़ॉल्ट के रूप में नहीं।

## संरचना

```mermaid
flowchart LR
    UI[Client] -->|command| CH[Command handler]
    CH --> WM[Write model / aggregate]
    WM --> WS[(Write store + outbox)]
    WS -->|domain events| PR[Projection]
    PR --> RS[(Read store)]
    UI -->|query| QH[Query handler]
    QH --> RS
```

एक कमांड एक हैंडलर के ज़रिए write model में जाता है, जो नियम लागू करता है और नई स्टेट को बदलाव का वर्णन करने वाले इवेंट के साथ सहेजता है। एक प्रोजेक्शन उन इवेंट का उपभोग करता है और एक या अधिक read stores अपडेट करता है। क्वेरी सीधे एक read store तक जाती हैं और कभी एक डोमेन ऑब्जेक्ट लोड नहीं करतीं। सहेजने और प्रोजेक्ट करने के बीच का अंतर वह जगह है जहाँ eventual consistency रहती है: एक कमांड के कुछ मिलीसेकंड बाद जारी एक क्वेरी शायद अभी उसका प्रभाव न देखे।

## उदाहरण

लेखन पक्ष एक छोटा `Order` aggregate और एक कमांड हैंडलर है। aggregate सहेजना एक ट्रांज़ैक्शन में एक outbox में इवेंट भी दर्ज करता है, ताकि कोई बदलाव उसके इवेंट के बिना सहेजा न जा सके।

```typescript
type OrderStatus = "placed" | "shipped" | "canceled";

interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

type OrderEvent =
  | { type: "OrderPlaced"; orderId: string; customerId: string; itemCount: number; totalCents: number; at: string }
  | { type: "OrderShipped"; orderId: string; trackingNumber: string; at: string };

class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly lines: readonly OrderLine[],
    private status: OrderStatus,
  ) {}

  static place(id: string, customerId: string, lines: OrderLine[], at: Date): [Order, OrderEvent] {
    if (lines.length === 0) throw new Error("An order needs at least one line");
    if (lines.some((l) => l.quantity <= 0)) throw new Error("Quantities must be positive");
    const order = new Order(id, customerId, lines, "placed");
    return [order, {
      type: "OrderPlaced", orderId: id, customerId,
      itemCount: lines.reduce((n, l) => n + l.quantity, 0),
      totalCents: lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0),
      at: at.toISOString(),
    }];
  }

  ship(trackingNumber: string, at: Date): OrderEvent {
    if (this.status !== "placed") throw new Error(`Cannot ship an order that is ${this.status}`);
    this.status = "shipped";
    return { type: "OrderShipped", orderId: this.id, trackingNumber, at: at.toISOString() };
  }
}

interface OrderWriteStore {
  load(orderId: string): Promise<Order | undefined>;
  saveWithEvents(order: Order, events: OrderEvent[]): Promise<void>; // one transaction: state + outbox
}

class OrderCommandHandler {
  constructor(private readonly store: OrderWriteStore, private readonly now: () => Date = () => new Date()) {}

  async placeOrder(cmd: { orderId: string; customerId: string; lines: OrderLine[] }): Promise<void> {
    if (await this.store.load(cmd.orderId)) return; // retried command: already placed
    const [order, event] = Order.place(cmd.orderId, cmd.customerId, cmd.lines, this.now());
    await this.store.saveWithEvents(order, [event]);
  }

  async shipOrder(cmd: { orderId: string; trackingNumber: string }): Promise<void> {
    const order = await this.store.load(cmd.orderId);
    if (!order) throw new Error(`Unknown order ${cmd.orderId}`);
    const event = order.ship(cmd.trackingNumber, this.now());
    await this.store.saveWithEvents(order, [event]);
  }
}
```

पठन पक्ष `Order` के बारे में कुछ नहीं जानता। एक प्रोजेक्शन इवेंट को ठीक “My orders” पेज के आकार की सपाट पंक्तियों में बदलता है, और क्वेरी हैंडलर उन्हें joins या डोमेन लॉजिक के बिना लौटाता है।

```typescript
interface OrderSummaryRow {
  orderId: string;
  customerId: string;
  customerName: string;
  itemCount: number;
  totalCents: number;
  status: "placed" | "shipped";
  trackingNumber?: string;
  placedAt: string;
}

interface OrderSummaryStore {
  get(orderId: string): Promise<OrderSummaryRow | undefined>;
  upsert(row: OrderSummaryRow): Promise<void>;
  listByCustomer(customerId: string, limit: number): Promise<OrderSummaryRow[]>;
}

class OrderSummaryProjection {
  constructor(
    private readonly rows: OrderSummaryStore,
    private readonly customerNames: (customerId: string) => Promise<string>,
  ) {}

  // Called by the outbox relay or message consumer, possibly more than once per event.
  async handle(event: OrderEvent): Promise<void> {
    switch (event.type) {
      case "OrderPlaced":
        await this.rows.upsert({
          orderId: event.orderId,
          customerId: event.customerId,
          customerName: await this.customerNames(event.customerId),
          itemCount: event.itemCount,
          totalCents: event.totalCents,
          status: "placed",
          placedAt: event.at,
        });
        break;
      case "OrderShipped": {
        const row = await this.rows.get(event.orderId);
        if (!row) throw new Error(`OrderShipped before OrderPlaced for ${event.orderId}; retry later`);
        await this.rows.upsert({ ...row, status: "shipped", trackingNumber: event.trackingNumber });
        break;
      }
    }
  }
}

class OrderQueries {
  constructor(private readonly rows: OrderSummaryStore) {}

  listForCustomer(customerId: string, limit = 50): Promise<OrderSummaryRow[]> {
    return this.rows.listByCustomer(customerId, Math.min(limit, 200));
  }
}

// Wiring, with stores provided by your infrastructure.
declare const writeStore: OrderWriteStore;
declare const summaryStore: OrderSummaryStore;
declare function lookupCustomerName(customerId: string): Promise<string>;

const commands = new OrderCommandHandler(writeStore);
const projection = new OrderSummaryProjection(summaryStore, lookupCustomerName);
const queries = new OrderQueries(summaryStore);

await commands.placeOrder({
  orderId: "ord-1042",
  customerId: "cust-77",
  lines: [{ sku: "BOLT-M8", quantity: 500, unitPriceCents: 12 }],
});
// The outbox relay delivers OrderPlaced to projection.handle(...) shortly afterward.
const page = await queries.listForCustomer("cust-77");
```

देखें कि विभाजन आपको क्या ख़रीदता है। `Order` क्लास में कोई प्रदर्शन फ़ील्ड, कोई lazy loading, और कोई रिपोर्टिंग मेथड नहीं। पठन पंक्तियाँ एक denormalized ग्राहक नाम ले जाती हैं, इसलिए पोर्टल कभी join नहीं करता। आप लेखन पक्ष को बिल्कुल छुए बिना एक दूसरा प्रोजेक्शन जोड़ सकते हैं जो एक सर्च इंडेक्स या एक दैनिक बिक्री टेबल को भरे। यह भी देखें कि इसकी क्या लागत है: प्रोजेक्शन को [idempotent](https://en.wikipedia.org/wiki/Idempotence) होना चाहिए क्योंकि संदेश दो बार डिलीवर हो सकते हैं, उसे क्रम से बाहर आने वाले इवेंट से निपटना होगा, और `page` में शायद अभी `ord-1042` शामिल न हो।

## कब उपयोग करें

- पठन और लेखन वर्कलोड आकार, मात्रा, या स्केलिंग ज़रूरतों में तेज़ी से भिन्न हैं, और एक मॉडल दोनों में से किसी की अच्छी सेवा नहीं करता।
- लेखन पक्ष पर वास्तविक बिज़नेस नियमों वाला एक सहयोगी डोमेन, जहाँ आप प्रदर्शन और रिपोर्टिंग चिंताओं से मुक्त aggregates चाहते हैं।
- कई उपभोक्ताओं को एक ही डेटा के अलग दृश्य चाहिए: एक पोर्टल सूची, एक सर्च इंडेक्स, एक एनालिटिक्स टेबल।
- आप पहले से डोमेन इवेंट प्रकाशित करते हैं, या Event Sourcing का उपयोग करते हैं, इसलिए प्रोजेक्शन एक स्वाभाविक अगला क़दम हैं।
- उपयोगकर्ता एक बदलाव करने और उसे हर जगह देखने के बीच एक छोटी देरी सह सकते हैं, या UI उस देरी को छिपा सकता है।

## कब उपयोग न करें

- सरल CRUD स्क्रीन जहाँ पठन आकार लेखन आकार से मेल खाता है। कुछ अच्छी तरह चुनी क्वेरी के साथ एक अकेला मॉडल कहीं सस्ता है।
- डिफ़ॉल्ट रूप से पूरा सिस्टम। CQRS को उन bounded contexts पर लागू करें जिन्हें इसकी ज़रूरत है और बाकी को छोड़ दें।
- उपयोगकर्ता या डाउनस्ट्रीम प्रक्रियाएँ माँगती हैं कि हर पठन नवीनतम लेखन को दर्शाए, और आप देरी के इर्द-गिर्द डिज़ाइन नहीं कर सकते।
- मैसेजिंग, idempotency, और eventual consistency में नई एक टीम, एक समय सीमा पर। विफलता तरीके सूक्ष्म हैं और डीबगिंग कठिन है।
- जब एक read replica या उसी डेटाबेस में एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) अपने आप प्रदर्शन समस्या हल कर दे।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर मॉडल सरल है और एक काम पर केंद्रित है | बनाने और बनाए रखने के लिए दो मॉडल, और सिंक्रोनाइज़ेशन कोड |
| read models हर स्क्रीन के अनुसार आकार दिए गए हैं, इसलिए क्वेरी तेज़ और तुच्छ हैं | eventual consistency “मैंने सहेजा लेकिन दिखता नहीं” के रूप में सामने आती है |
| पठन और लेखन स्वतंत्र रूप से स्केल करते हैं, अलग स्टोर पर भी | प्रोजेक्शन को डुप्लिकेट, पुनर्क्रमण, और पुनर्निर्माण संभालने होंगे |
| बिज़नेस लॉजिक छुए बिना नए दृश्य जोड़े जा सकते हैं | अधिक इन्फ्रास्ट्रक्चर: क्यू, relays, प्रोजेक्शन देरी की निगरानी |
| write model रिपोर्टिंग और प्रदर्शन चिंताओं से मुक्त रहता है | अति-लागू करना आसान, सरल फ़ीचर को वितरित सिस्टम में बदलते हुए |

केंद्रीय तनाव मॉडल स्पष्टता और सिस्टम सरलता के बीच है। विभाजन हर आधे को समझना नाटकीय रूप से आसान बनाता है, लेकिन पूरा एक छोटा वितरित सिस्टम बन जाता है, देरी, डिलीवरी गारंटी, और पुनर्निर्माण प्रक्रियाओं के साथ। वह सौदा तब सार्थक है जब पठन और लेखन ज़रूरतें वास्तव में अलग हों, और जब न हों तब ख़राब। एक उपयोगी मध्यवर्ती क़दम पहले एक डेटाबेस पर अलग कमांड और क्वेरी कोड रास्ते रखना है; आपको अधिकांश कोड स्पष्टता मिलती है और अगर लोड माँगे तो बाद में अलग स्टोर पर जा सकते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक डेटाबेस में शुरू करें।** उसी डेटाबेस में अलग कोड रास्ते और पठन टेबल, उसी ट्रांज़ैक्शन में अपडेट, आपको eventual consistency के बिना CQRS देते हैं। एसिंक्रोनस प्रोजेक्शन पर तभी जाएँ जब ज़रूरत हो।
- **इवेंट विश्वसनीय रूप से प्रकाशित करें।** स्टेट लिखना और फिर दो चरणों में एक ब्रोकर को प्रकाशित करना क्रैश पर इवेंट खो देता है। एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) या change data capture उपयोग करें।
- **प्रोजेक्शन को idempotent और पुनर्निर्माण योग्य बनाएँ।** हर प्रोजेक्शन के लिए अंतिम प्रोसेस किए गए इवेंट की स्थिति ट्रैक करें, और इतिहास को एक ताज़ा read model में रीप्ले करने का एक तरीका रखें।
- **UI में read-your-writes संभालें।** कमांड से नया आइडेंटिफ़ायर और वर्ज़न लौटाएँ, फिर या तो एक आशावादी परिणाम दिखाएँ या read model को तब तक पोल करें जब तक वह उस वर्ज़न तक न पहुँचे।
- **कमांड को छोटा और इरादा-प्रकट रखें।** `ShipOrder` एक स्थिति फ़ील्ड वाले `UpdateOrder` से बेहतर है, क्योंकि यह write model को बताता है कि कौन सा नियम लागू करना है।
- **प्रोजेक्शन देरी की निगरानी करें** एक प्रथम-श्रेणी मेट्रिक के रूप में। पुराने read models एक आउटेज हैं जिसे कोई त्रुटि लॉग रिपोर्ट नहीं करता।

## ज्ञात उपयोग

- Greg Young और Udi Dahan ने 2009 और 2010 के आसपास .NET समुदाय में पैटर्न को लोकप्रिय बनाया।
- Java के लिए Axon Framework CQRS के आसपास बने कमांड बस, इवेंट हैंडलर, और क्वेरी हैंडलर देता है।
- Microsoft का eShopOnContainers संदर्भ एप्लिकेशन अपनी ऑर्डरिंग माइक्रोसर्विस में एक सरलीकृत CQRS दृष्टिकोण का उपयोग करता है, Microsoft की .NET माइक्रोसर्विस आर्किटेक्चर गाइड में प्रलेखित।
- EventStoreDB (अब KurrentDB) को event-sourced सिस्टम में आमतौर पर CQRS प्रोजेक्शन के साथ जोड़ा जाता है।

## संबंधित पैटर्न

- [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/): मेथड-स्तर का सिद्धांत जिसे CQRS पूरे मॉडल तक बढ़ाता है।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): एक आम साथी जो write model को इवेंट के रूप में संग्रहीत करता है; CQRS से स्वतंत्र।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): CQRS में read models लेखन पक्ष से बनाए रखे गए materialized views हैं।
- [डोमेन इवेंट](../डोमेन-इवेंट/): सामान्य संदेश जो write model से प्रोजेक्शन तक बदलाव ले जाते हैं।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): उन इवेंट को स्टेट बदलाव के साथ विश्वसनीय रूप से प्रकाशित करता है।
- [एग्रीगेट](../एग्रीगेट/): संगति सीमा जिसे कमांड हैंडलर लोड करते और सहेजते हैं।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): वह दायरा जिस पर तय करना है कि CQRS सार्थक है या नहीं।
- [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/): व्यापक शैली जिससे एसिंक्रोनस प्रोजेक्शन संबंधित हैं।

## संदर्भ और आगे पढ़ने के लिए

- Greg Young, “CQRS Documents”, 2010। <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler, “CQRS”, martinfowler.com, 2011। <https://martinfowler.com/bliki/CQRS.html>
- Udi Dahan, “Clarified CQRS”, 2009। <https://udidahan.com/2009/12/09/clarified-cqrs/>
- Microsoft, “CQRS pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/cqrs>
- Chris Richardson, “Pattern: Command Query Responsibility Segregation (CQRS)”, microservices.io। <https://microservices.io/patterns/data/cqrs.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, दूसरा संस्करण, Prentice Hall, 1997। Command-Query Separation का स्रोत।
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। अध्याय 4 CQRS को एक आर्किटेक्चरल विकल्प के रूप में कवर करता है।
- Wikipedia, “Command Query Responsibility Segregation”। <https://en.wikipedia.org/wiki/Command_Query_Responsibility_Segregation>
