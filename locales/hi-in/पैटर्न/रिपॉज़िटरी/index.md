---
title: रिपॉज़िटरी
slug: रिपॉज़िटरी
category: enterprise-application
kind: pattern
summary: डोमेन को aggregates खोजने और संग्रहीत करने के लिए एक संग्रह-जैसा इंटरफ़ेस दें, और मैपिंग और क्वेरी कोड को उसके पीछे छिपाएँ।
aliases:
  - रिपॉज़िटरी
  - भंडार
  - Repository
tags:
  - persistence
  - domain-driven-design
  - object-relational-mapping
  - testing
related:
  - डेटा-मैपर
  - क्वेरी-ऑब्जेक्ट
  - यूनिट-ऑफ़-वर्क
  - एग्रीगेट
  - स्पेसिफ़िकेशन
  - टेबल-डेटा-गेटवे
  - सर्विस-लेयर
  - आइडेंटिटी-मैप
---
# रिपॉज़िटरी

## सारांश

एक Repository डोमेन मॉडल और डेटा मैपिंग परत के बीच बैठती है और संग्रहीत ऑब्जेक्ट को ऐसे प्रस्तुत करती है जैसे वे एक इन-मेमोरी संग्रह हों। डोमेन और एप्लिकेशन कोड उससे पूरे डोमेन ऑब्जेक्ट को डोमेन की भाषा (“शिपमेंट की प्रतीक्षा में ऑर्डर”) में जोड़ने, खोजने, और हटाने को कहते हैं, और वह क्वेरी, मैपिंग, और भंडारण की देखभाल डोमेन के स्वामित्व वाले एक इंटरफ़ेस के पीछे करती है। [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design) में, हर aggregate root के लिए एक repository होती है।

## उद्देश्य

डोमेन मॉडल को persistence तकनीक से अलग करें, उसे डोमेन ऑब्जेक्ट के एक संग्रह के आकार का एक इंटरफ़ेस देकर, ताकि बिज़नेस कोड व्यक्त करे कि उसे क्या चाहिए और कभी नहीं कि वह कैसे लाया या सहेजा जाता है।

## समस्या

एक ऑर्डर fulfillment सर्विस पर विचार करें। `ShipOrder` use case एक ऑर्डर लोड करता है, जाँचता है कि उसका भुगतान हुआ है, उसे एक tracking नंबर के साथ shipped चिह्नित करता है, और उसे सहेजता है। एक दूसरा use case पुराने अवैतनिक ऑर्डर रद्द करता है। एक तीसरा एक ग्राहक का ऑर्डर इतिहास दिखाता है।

पहले संस्करण में, हर use case सीधे डेटाबेस से बात करता है। `ShipOrder` `SELECT * FROM orders WHERE id = $1` चलाता है, फिर `order_lines` के लिए एक दूसरी क्वेरी, फिर फ़ील्ड-दर-फ़ील्ड एक `Order` ऑब्जेक्ट बनाता है, और अंत में दो `UPDATE` स्टेटमेंट चलाता है। रद्दीकरण जॉब एक अलग `WHERE` clause के साथ वही लोडिंग करता है, और फ़ील्ड-दर-फ़ील्ड निर्माण कॉपी करता है, लेकिन पंक्तियाँ भूल जाता है। इतिहास स्क्रीन इसे तीसरे तरीके से करती है।

अब तीन समस्याएँ दिखती हैं। `ShipOrder` में बिज़नेस नियम SQL और पंक्ति हैंडलिंग में दबे हैं, इसलिए एक समीक्षक उन्हें एक नज़र में नहीं देख सकता। नियम “आप एक अवैतनिक ऑर्डर ship नहीं कर सकते” को टेस्ट करने के लिए एक डेटाबेस चाहिए, जो टेस्ट को धीमा और झंझट भरा बनाता है। और जब टीम एक छूट टेबल जोड़ती है जिसकी एक ऑर्डर को पूर्ण होने के लिए ज़रूरत है, तो ठीक करने की तीन जगहें हैं, और उनमें से एक छूट जाएगी। use cases वास्तव में जो चाहते हैं वह है “मुझे ऑर्डर 42 दो”, “मुझे सोमवार से अवैतनिक ऑर्डर दो”, और “इस ऑर्डर को रखो”, अपनी शब्दावली में, कैसे के विवरण एक जगह के साथ।

## संदर्भ और प्रभावी कारक

- **डोमेन कोड को बिज़नेस इरादा व्यक्त करना चाहिए।** persistence विवरण उन नियमों को धुंधला करते हैं जो मायने रखते हैं।
- **एक aggregate को सही ढंग से लोड करना सूक्ष्म है।** अपनी पंक्तियों के बिना, या पुरानी पंक्तियों के साथ, एक ऑर्डर एक टूटा ऑब्जेक्ट है। वह लॉजिक एक जगह का है।
- **बिज़नेस नियमों के टेस्ट को डेटाबेस नहीं चाहिए होना चाहिए।** एक नक़ली स्टोर नियम टेस्ट को मिलीसेकंड में चलने देता है।
- **क्वेरी लॉजिक दोहराने की प्रवृत्ति रखता है।** समान `WHERE` clauses कई use cases में दिखते हैं जब तक उनका कोई घर न हो।
- **अमूर्तता लागत छिपा सकती है।** एक संग्रह-जैसा इंटरफ़ेस loops में कॉल को आमंत्रित करता है जो हर एक डेटाबेस तक जाती है।
- **persistence तकनीक बदलती है।** ORMs, डेटाबेस, और कैशिंग रणनीतियाँ एक सिस्टम के जीवन में उसके बिज़नेस नियमों से अधिक बार बदलती हैं।

## समाधान

डोमेन परत में, एक इंटरफ़ेस परिभाषित करें जो एक प्रकार के डोमेन ऑब्जेक्ट के एक संग्रह जैसा दिखे: एक ऑब्जेक्ट जोड़ो, पहचान से एक लो, किसी criteria से मेल खाने वाले खोजो, और एक हटाओ। मेथड डोमेन शब्दों में बोलती हैं और पूरी तरह बने डोमेन ऑब्जेक्ट लौटाती हैं, कभी पंक्तियाँ नहीं। उस इंटरफ़ेस को इन्फ़्रास्ट्रक्चर परत में आपके पास जो भी persistence तंत्र है उससे लागू करें: एक [डेटा मैपर](../डेटा-मैपर/), एक ORM, एक दस्तावेज़ स्टोर, या एक दूरस्थ API।

domain-driven design का पालन करते हुए, केवल हर aggregate root के लिए एक repository बनाएँ (एक साथ बदलने वाले ऑब्जेक्ट के एक समूह का प्रवेश बिंदु, जैसे एक ऑर्डर और उसकी पंक्तियाँ)। कोड आंतरिक ऑब्जेक्ट तक root के ज़रिए पहुँचता है, कभी एक अलग repository के ज़रिए नहीं, जो हर [एग्रीगेट](../एग्रीगेट/) को सुसंगत रखता है।

दो प्रकार हैं, और Vaughn Vernon उन्हें अच्छे नाम देते हैं:

- **संग्रह-उन्मुख**: repository एक set की नक़ल करती है। आप नए ऑब्जेक्ट को एक बार `add` करते हैं; पहले से प्राप्त ऑब्जेक्ट में बदलाव ट्रैक और स्वचालित रूप से लिखे जाते हैं, आमतौर पर एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) द्वारा।
- **Persistence-उन्मुख**: आप एक ऑब्जेक्ट को बदलने के बाद उसे स्पष्ट रूप से `save` करते हैं। बदलाव ट्रैक करने वाले ORM के बिना इसे लागू करना सरल है, और नीचे का उदाहरण यही करता है।

प्रतिभागी हैं:

- **Repository इंटरफ़ेस**: डोमेन के स्वामित्व में, डोमेन भाषा में व्यक्त, हर aggregate root के लिए एक।
- **Repository कार्यान्वयन**: इन्फ़्रास्ट्रक्चर में, इंटरफ़ेस पूरा करने के लिए mappers, query objects, या एक ORM का उपयोग करता है।
- **Aggregate root**: वह डोमेन ऑब्जेक्ट जिसे repository संग्रहीत करती और लौटाती है, हमेशा पूर्ण।
- **Criteria**: नामित finder मेथड, एक [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/), या एक [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/) जो बताता है कि कौन से ऑब्जेक्ट लौटाने हैं।
- **क्लाइंट**: आमतौर पर एक [सर्विस लेयर](../सर्विस-लेयर/) में एक एप्लिकेशन सर्विस, जो एक या अधिक repositories का उपयोग करके एक use case का समन्वय करती है।

## संरचना

```mermaid
classDiagram
    direction LR
    class ShipOrderService {
        +ship(orderId, trackingNumber)
    }
    class OrderRepository {
        <<interface>>
        +nextId() OrderId
        +findById(id) Order
        +findUnpaidSince(cutoff) Order[]
        +save(order)
    }
    class PostgresOrderRepository {
        -db: Sql
    }
    class InMemoryOrderRepository {
        -orders: Map
    }
    class Order {
        +ship(trackingNumber)
        +cancel(reason)
    }
    ShipOrderService --> OrderRepository
    OrderRepository <|.. PostgresOrderRepository
    OrderRepository <|.. InMemoryOrderRepository
    OrderRepository ..> Order : stores and returns
```

एप्लिकेशन सर्विस केवल `OrderRepository` इंटरफ़ेस पर निर्भर है, जो डोमेन में `Order` के बगल में रहता है। production में, एक `PostgresOrderRepository` ऑर्डर को उनकी पंक्तियों के साथ लोड और सहेजती है। टेस्ट में, एक `InMemoryOrderRepository` ऑर्डर को एक `Map` में संग्रहीत करती है। न सर्विस और न `Order` बता सकते हैं कि उनके पास कौन सी है, और यही मुद्दा है। यह persistence सीमा पर [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) है।

## उदाहरण

डोमेन परत aggregate और repository इंटरफ़ेस रखती है:

```typescript
// domain/order.ts
export type OrderStatus = "pending_payment" | "paid" | "shipped" | "cancelled";

export interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class Order {
  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    private _status: OrderStatus,
    readonly placedAt: Date,
    private _trackingNumber: string | null = null,
    readonly version = 0,
  ) {}

  get status(): OrderStatus { return this._status; }
  get trackingNumber(): string | null { return this._trackingNumber; }
  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  markPaid(): void {
    if (this._status !== "pending_payment") throw new Error(`Order ${this.id} is ${this._status}`);
    this._status = "paid";
  }

  ship(trackingNumber: string): void {
    if (this._status !== "paid") throw new Error(`Order ${this.id} cannot ship while ${this._status}`);
    this._status = "shipped";
    this._trackingNumber = trackingNumber;
  }

  cancel(): void {
    if (this._status === "shipped") throw new Error(`Order ${this.id} has already shipped`);
    this._status = "cancelled";
  }
}

export class ConcurrentModificationError extends Error {}

// domain/order-repository.ts
export interface OrderRepository {
  nextId(): string;
  findById(id: string): Promise<Order | undefined>;
  findByCustomer(customerId: string): Promise<Order[]>;
  findUnpaidSince(cutoff: Date): Promise<Order[]>;
  save(order: Order): Promise<void>;
}
```

एप्लिकेशन सर्विस शुद्ध बिज़नेस समन्वय है। यह नहीं बता सकती कि ऑर्डर PostgreSQL में रहते हैं या एक `Map` में:

```typescript
// application/fulfillment.ts
export class FulfillmentService {
  constructor(private readonly orders: OrderRepository) {}

  async ship(orderId: string, trackingNumber: string): Promise<void> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    order.ship(trackingNumber);
    await this.orders.save(order);
  }

  async cancelStaleOrders(now: Date): Promise<number> {
    const cutoff = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
    const stale = await this.orders.findUnpaidSince(cutoff);
    for (const order of stale) {
      order.cancel();
      await this.orders.save(order);
    }
    return stale.length;
  }
}
```

production कार्यान्वयन पूरा aggregate (ऑर्डर और पंक्तियाँ) लोड करता है और उसे एक optimistic वर्ज़न जाँच के साथ एक ट्रांज़ैक्शन में सहेजता है, ताकि दो समवर्ती अपडेट चुपचाप एक-दूसरे को अधिलेखित न कर सकें:

```typescript
// infrastructure/postgres-order-repository.ts
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface OrderRow {
  id: string;
  customer_id: string;
  status: OrderStatus;
  placed_at: Date;
  tracking_number: string | null;
  version: number;
}
interface LineRow {
  order_id: string;
  sku: string;
  quantity: number;
  unit_price_cents: number;
}

export class PostgresOrderRepository implements OrderRepository {
  constructor(private readonly db: Sql) {}

  nextId(): string {
    return crypto.randomUUID();
  }

  async findById(id: string): Promise<Order | undefined> {
    const [order] = await this.loadWhere("id = $1", [id]);
    return order;
  }

  findByCustomer(customerId: string): Promise<Order[]> {
    return this.loadWhere("customer_id = $1 ORDER BY placed_at DESC", [customerId]);
  }

  findUnpaidSince(cutoff: Date): Promise<Order[]> {
    return this.loadWhere("status = 'pending_payment' AND placed_at < $1", [cutoff]);
  }

  async save(order: Order): Promise<void> {
    await this.db.transaction(async (tx) => {
      const updated = await tx.query<{ id: string }>(
        `INSERT INTO orders (id, customer_id, status, placed_at, tracking_number, version)
         VALUES ($1, $2, $3, $4, $5, $6 + 1)
         ON CONFLICT (id) DO UPDATE
           SET status = EXCLUDED.status, tracking_number = EXCLUDED.tracking_number,
               version = orders.version + 1
           WHERE orders.version = $6
         RETURNING id`,
        [order.id, order.customerId, order.status, order.placedAt, order.trackingNumber, order.version],
      );
      if (updated.length === 0) {
        throw new ConcurrentModificationError(`Order ${order.id} was changed by someone else`);
      }
      await tx.query("DELETE FROM order_lines WHERE order_id = $1", [order.id]);
      for (const line of order.lines) {
        await tx.query(
          "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
          [order.id, line.sku, line.quantity, line.unitPriceCents],
        );
      }
    });
  }

  // Two queries per call, regardless of how many orders match: no N+1.
  private async loadWhere(condition: string, params: unknown[]): Promise<Order[]> {
    const orderRows = await this.db.query<OrderRow>(`SELECT * FROM orders WHERE ${condition}`, params);
    if (orderRows.length === 0) return [];
    const lineRows = await this.db.query<LineRow>(
      "SELECT * FROM order_lines WHERE order_id = ANY($1)",
      [orderRows.map((r) => r.id)],
    );
    const linesByOrder = Map.groupBy(lineRows, (l) => l.order_id);
    return orderRows.map(
      (r) =>
        new Order(
          r.id,
          r.customer_id,
          (linesByOrder.get(r.id) ?? []).map((l) => ({
            sku: l.sku,
            quantity: l.quantity,
            unitPriceCents: l.unit_price_cents,
          })),
          r.status,
          r.placed_at,
          r.tracking_number,
          r.version,
        ),
    );
  }
}
```

`condition` strings repository के अंदर निजी constants हैं, कभी कॉलर इनपुट नहीं। `Order` ऑब्जेक्ट वह वर्ज़न रखता है जिसके साथ वह लोड हुआ था; repository हर सहेजने पर संग्रहीत वर्ज़न बढ़ाती है, इसलिए एक पुरानी कॉपी का अगला सहेजना विफल होता है। दो बार सहेजना चाहने वाला कॉलर पहले फिर से लोड करता है।

टेस्ट के लिए, एक इन-मेमोरी कार्यान्वयन उसी इंटरफ़ेस का सम्मान करता है। यह कॉपियाँ लौटाता है ताकि टेस्ट वास्तविक डेटाबेस की तरह व्यवहार करें, जहाँ एक लोड किए ऑब्जेक्ट को बदलना `save` तक कुछ नहीं करता:

```typescript
// test/in-memory-order-repository.ts
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();
  private seq = 0;

  nextId(): string { return `order-${++this.seq}`; }
  async findById(id: string) { const o = this.orders.get(id); return o && clone(o); }
  async findByCustomer(customerId: string) {
    return [...this.orders.values()].filter((o) => o.customerId === customerId).map(clone);
  }
  async findUnpaidSince(cutoff: Date) {
    return [...this.orders.values()]
      .filter((o) => o.status === "pending_payment" && o.placedAt < cutoff)
      .map(clone);
  }
  async save(order: Order) { this.orders.set(order.id, clone(order)); }
}

const clone = (o: Order) =>
  new Order(o.id, o.customerId, o.lines.map((l) => ({ ...l })), o.status, o.placedAt, o.trackingNumber, o.version);

// A fast rule test, no database:
const repo = new InMemoryOrderRepository();
const order = new Order(repo.nextId(), "cust-7", [{ sku: "MUG-BLUE-12", quantity: 2, unitPriceCents: 1_800 }],
  "pending_payment", new Date("2026-03-01"));
await repo.save(order);

const fulfillment = new FulfillmentService(repo);
await fulfillment.ship(order.id, "1Z999").catch((e: Error) => console.log(e.message));
// "Order order-1 cannot ship while pending_payment"
console.log(await fulfillment.cancelStaleOrders(new Date("2026-03-10"))); // 1
```

इन-मेमोरी संस्करण वर्ज़न नहीं जाँचता; एक छोटा integration test suite रखें जो वही परिदृश्य `PostgresOrderRepository` और एक वास्तविक डेटाबेस के विरुद्ध चलाए।

## कब उपयोग करें

- आपके पास aggregates वाला एक समृद्ध [डोमेन मॉडल](../डोमेन-मॉडल/) है जिनके लोडिंग और सहेजने के नियम एक जगह रहने चाहिए।
- बिज़नेस लॉजिक को उसी इंटरफ़ेस के एक इन-मेमोरी कार्यान्वयन के ज़रिए, बिना डेटाबेस के, टेस्ट योग्य होना चाहिए।
- एक aggregate का क्वेरी लॉजिक use cases में दोहराया जाता है और उसे एक अकेला, नामित घर चाहिए।
- आप चाहते हैं कि डोमेन persistence इंटरफ़ेस का मालिक हो ताकि इन्फ़्रास्ट्रक्चर बदल सके (ORM अपग्रेड, नया डेटाबेस, जोड़ा कैश) बिज़नेस कोड छुए बिना।
- कई भंडारण तंत्र एक ही ऑब्जेक्ट की सेवा करते हैं, जैसे एक कैश के साथ एक प्राथमिक डेटाबेस या एक दूरस्थ सर्विस, और कॉलर को परवाह नहीं होनी चाहिए कि कौन उत्तर देता है।

## कब उपयोग न करें

- एप्लिकेशन अधिकांशतः थोड़े डोमेन लॉजिक के साथ टेबल पर CRUD (create, read, update, delete) है। एक [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/) या [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) सरल है, और एक repository छिपाने को कुछ नहीं वाली एक परत जोड़ती है।
- आपके ORM का session या context पहले से एक repository और unit of work है, और उसे `getAll` और `update` वाले एक पतले generic `Repository<T>` में लपेटना केवल उपयोगी सुविधाएँ छिपाता है। इसे केवल तब लपेटें जब आपको एक डोमेन-आकार का इंटरफ़ेस मिले।
- पठन-भारी स्क्रीन को कई टेबल में लचीले projections, joins, और aggregates चाहिए। पूरे aggregates लोड करने के बजाय, [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) की भावना में, उन्हें एक समर्पित read model या सादे SQL से क्वेरी करें।
- आपको थोक ऑपरेशन चाहिए (“20 लाख प्रोडक्ट की फिर से क़ीमत लगाओ”)। एक संग्रह इंटरफ़ेस से aggregates को एक-एक करके लोड करना ग़लत टूल है; एक set-आधारित स्टेटमेंट लिखें।
- कोई aggregate सीमा नहीं। child एंटिटी सहित हर टेबल के लिए repositories उस संगति को कमज़ोर करती हैं जिसकी उन्हें रक्षा करनी है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डोमेन कोड इरादा व्यक्त करता है; persistence विवरण एक जगह रहते हैं | लिखने और बनाए रखने को एक और परत और इंटरफ़ेस |
| बिज़नेस नियम एक इन-मेमोरी कार्यान्वयन से टेस्ट योग्य हैं | इन-मेमोरी नक़लें डेटाबेस व्यवहार (ट्रांज़ैक्शन, वर्ज़न, क्रम) से भटक सकती हैं |
| aggregate लोडिंग और सहेजने के नियम केंद्रीकृत और सुसंगत हैं | एक संग्रह-जैसा इंटरफ़ेस लागत छिपाता है और N+1 क्वेरी को आमंत्रित करता है |
| persistence तकनीक एक स्थिर इंटरफ़ेस के पीछे बदल सकती है | केवल-पठन स्क्रीन के लिए जिन्हें कुछ फ़ील्ड चाहिए, पूरे aggregates लोड करना व्यर्थ है |
| क्वेरी लॉजिक को डोमेन भाषा में नामित, पुनः उपयोग योग्य मेथड मिलती हैं | finder मेथड गुणा होती हैं जब तक आप query objects या specifications न लाएँ |
| डोमेन इंटरफ़ेस का मालिक है, एक साफ़ निर्भरता दिशा लागू करते हुए | ORMs पर generic repositories अक्सर थोड़े लाभ के साथ औपचारिकता जोड़ती हैं |

केंद्रीय तनाव एक स्वच्छ डोमेन मॉडल और डेटाबेस के पूर्ण उपयोग के बीच है। एक Repository बिज़नेस कोड को दिखावा करने देती है कि aggregates मेमोरी में रहते हैं, जो नियमों को पढ़ना और टेस्ट करना आसान बनाता है। फिर भी डेटाबेस ग़ायब नहीं होता, और यह दिखावा करना कि हो गया, धीमा कोड पैदा कर सकता है, ख़ासकर पठन के लिए। repositories को एक समृद्ध डोमेन के लेखन पक्ष के लिए उपयोग करें, जहाँ एक पूर्ण, सुसंगत aggregate लोड करना ठीक वही है जो आपको चाहिए, और पठन-भारी स्क्रीन को स्क्रीन के आकार की क्वेरी से उन्हें बायपास करने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर aggregate root के लिए एक repository।** ऑर्डर पंक्तियाँ ऑर्डर के ज़रिए पहुँची जाती हैं, एक `OrderLineRepository` के ज़रिए नहीं।
- **finders को डोमेन भाषा में नाम दें।** `findUnpaidSince(cutoff)` `findByStatusAndPlacedAtLessThan` से बेहतर है। जब finders गुणा हों, तो एक अकेली `matching` मेथड में एक [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/) या [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/) स्वीकार करें।
- **पूर्ण aggregates लौटाएँ।** child ऑब्जेक्ट को क्वेरी की एक निश्चित संख्या में eagerly लोड करें, जैसा `loadWhere` करता है, या [लेज़ी लोड](../लेज़ी-लोड/) को उसकी लागतों को ध्यान में रखकर जानबूझकर उपयोग करें।
- **संग्रह-उन्मुख या persistence-उन्मुख तय करें।** बदलाव ट्रैक करने वाले ORM के साथ, एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) के साथ संग्रह-उन्मुख repositories स्वाभाविक लगती हैं। उसके बिना, एक स्पष्ट `save` सरल और अधिक ईमानदार है।
- **समवर्तिता संभालें।** एक optimistic वर्ज़न जाँच, जैसी ऊपर, या कोई दूसरी locking रणनीति उपयोग करें ताकि एक ही aggregate संपादित करने वाले दो उपयोगकर्ता एक-दूसरे के बदलाव न खोएँ।
- **जब एक use case कई aggregates में फैला हो तो ट्रांज़ैक्शन को एप्लिकेशन सर्विस में रखें।** repository एक aggregate सहेजती है; सर्विस ट्रांज़ैक्शन सीमा तय करती है। जहाँ कर सकें, हर ट्रांज़ैक्शन में एक aggregate बदलाव को प्राथमिकता दें।
- **अगर एक अनुरोध में ऑब्जेक्ट बार-बार लोड होते हैं तो एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) उपयोग करें**, ताकि एक ही पंक्ति एक ही ऑब्जेक्ट दे।
- **ORM को रिसने से बचाएँ।** एक repository से `IQueryable` या एक ORM क्वेरी बिल्डर लौटाना persistence को वापस डोमेन के हाथों में रख देता है।
- **हर कार्यान्वयन के विरुद्ध contract tests चलाएँ।** वही test suite, repository से parameterized, इन-मेमोरी नक़ल और वास्तविक स्टोर के बीच भटकाव पकड़ता है।

## ज्ञात उपयोग

- Spring Data `CrudRepository` जैसे इंटरफ़ेस से repository कार्यान्वयन जनरेट करता है और derived query मेथड, Query by Example, और specifications को सपोर्ट करता है।
- Microsoft की .NET microservices आर्किटेक्चर गाइड (eShopOnContainers) Entity Framework Core पर हर aggregate के लिए एक repository उपयोग करती है, एक unit of work के साथ मिलाकर।
- PHP के लिए Doctrine ORM एंटिटी खोजने के मानक तरीके के रूप में entity repositories देता है।
- TypeORM हर एंटिटी के लिए एक `Repository` उजागर करता है, और कई Node.js एप्लिकेशन उसे डोमेन-विशिष्ट repositories में लपेटते हैं।

## संबंधित पैटर्न

- [डेटा मैपर](../डेटा-मैपर/): वह परत जिसे एक repository आमतौर पर सौंपती है; mapper डेटा ले जाता है, repository डोमेन को एक संग्रह प्रस्तुत करती है।
- [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/): हर प्रश्न के लिए एक finder जोड़ने के बजाय एक repository को criteria पास करने का एक तरीका।
- [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/): ऑब्जेक्ट के रूप में बिज़नेस नियम जिन्हें एक repository चयन criteria के रूप में स्वीकार कर सकती है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): repositories से प्राप्त ऑब्जेक्ट में बदलाव ट्रैक करता है और उन्हें एक साथ commit करता है।
- [एग्रीगेट](../एग्रीगेट/): वह संगति सीमा जो तय करती है कि किन ऑब्जेक्ट को एक repository मिलती है।
- [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/): एक टेबल-आकार का डेटा एक्सेस ऑब्जेक्ट जो पंक्तियाँ लौटाता है; एक repository डोमेन ऑब्जेक्ट लौटाती है और डोमेन भाषा बोलती है।
- [सर्विस लेयर](../सर्विस-लेयर/): repositories का सामान्य क्लाइंट, use cases और ट्रांज़ैक्शन का समन्वय करता है।
- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): सुनिश्चित करता है कि हर रिकॉर्ड हर session में एक ऑब्जेक्ट में लोड हो, अक्सर repositories के अंदर उपयोग होता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। मूल कैटलॉग प्रविष्टि, Edward Hieatt और Rob Mee के साथ। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Repository”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/repository.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। अध्याय 6 aggregates और factories के साथ repositories का परिचय देता है। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। अध्याय 12 संग्रह-उन्मुख और persistence-उन्मुख repositories की तुलना करता है। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Jimmy Nilsson, *Applying Domain-Driven Design and Patterns: With Examples in C# and .NET*, Addison-Wesley, 2006।
- Microsoft, “Designing the infrastructure persistence layer”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- Spring Data Commons reference, repositories की “Core concepts”। <https://docs.spring.io/spring-data/commons/reference/repositories/core-concepts.html>
- Martin Fowler, “DDD_Aggregate”, martinfowler.com bliki। <https://martinfowler.com/bliki/DDD_Aggregate.html>
