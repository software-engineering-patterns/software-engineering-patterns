---
title: लेयर सुपरटाइप
slug: लेयर-सुपरटाइप
category: enterprise-application
kind: pattern
summary: एक परत की हर क्लास को एक आम आधार टाइप दें जो वह व्यवहार रखे जो वे सब साझा करती हैं, जैसे पहचान, वर्ज़निंग, या इवेंट संग्रह।
aliases:
  - लेयर सुपरटाइप
  - परत आधार क्लास
  - Layer Base Class
tags:
  - poeaa
  - inheritance
  - domain-model
  - reuse
related:
  - डोमेन-मॉडल
  - डेटा-मैपर
  - आइडेंटिटी-फ़ील्ड
  - एक्टिव-रिकॉर्ड
  - सुपरक्लास-निकालें
  - टेम्पलेट-मेथड
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - लेयर्ड-आर्किटेक्चर
---
# लेयर सुपरटाइप

## सारांश

एक Layer Supertype एक abstract क्लास है जिसे एक परत की हर क्लास बढ़ाती है, ताकि पूरी परत को जिस व्यवहार की ज़रूरत है वह एक बार लिखा जाए। डोमेन ऑब्जेक्ट सभी एक `Entity` आधार से पहचान और समानता विरासत में ले सकते हैं; data mappers सभी एक `AbstractMapper` से लोड और सहेजने का वर्कफ़्लो विरासत में ले सकते हैं। पैटर्न छोटा और लगभग स्पष्ट है, यही कारण है कि इसे नाम देना सार्थक है: यह inheritance के एक जानबूझकर, सीमित उपयोग को चिह्नित करता है न कि एक आकस्मिक को।

## अन्य नाम

परत आधार क्लास (Layer Base Class)। Martin Fowler आधार क्लास और इंटरफ़ेस के उस छोटे समूह के लिए “seedwork” शब्द भी उपयोग करते हैं जिसे एक टीम प्रोजेक्ट से प्रोजेक्ट कॉपी करती है, और एक Layer Supertype आमतौर पर उसका हृदय है।

## उद्देश्य

एक परत में हर टाइप द्वारा साझा दोहराव को एक supertype में ले जाकर हटाएँ, और बाकी सिस्टम को एक अकेला टाइप दें जिस पर वह “कोई भी डोमेन ऑब्जेक्ट” या “कोई भी mapper” संभालते समय निर्भर हो सके।

## समस्या

एक [डोमेन मॉडल](../डोमेन-मॉडल/) और [डेटा मैपर](../डेटा-मैपर/) के साथ बने एक ऑर्डरिंग सिस्टम की डोमेन परत की कल्पना करें। एक दर्जन एंटिटी क्लास हैं: `Order`, `Customer`, `Product`, `Shipment`, `Invoice`, इत्यादि। हर एक को वही कुछ चीज़ें चाहिए:

- एक आइडेंटिफ़ायर, निर्माण पर सौंपा गया और बाद में कभी नहीं बदला (एक [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/))।
- उस आइडेंटिफ़ायर पर आधारित समानता, ताकि एक ही पंक्ति से लोड किए दो ऑब्जेक्ट समान तुलना करें।
- optimistic locking के लिए एक वर्ज़न संख्या, हर सफल लेखन के बाद persistence कोड द्वारा बढ़ाई जाती है।
- एक बिज़नेस ऑपरेशन के दौरान उठाए गए डोमेन इवेंट की एक सूची, ट्रांज़ैक्शन commit होने के बाद ख़ाली की जाती है।

पहली दो एंटिटी इन्हें हाथ से लागू करती हैं। तीसरी पहली से कॉपी करती है। दसवीं तक, तीन थोड़ी अलग `equals` मेथड हैं (एक `constructor.name` की तुलना करती है, एक टाइप की तुलना करना ही भूल जाती है), दो एंटिटी जो कभी अपनी इवेंट सूचियाँ साफ़ नहीं करतीं, और कुछ क्लास में `version` और दूसरों में `rowVersion` नाम का एक वर्ज़न फ़ील्ड।

mapper परत को वही बीमारी है। हर mapper एक `INSERT` या एक `UPDATE` बनाता है, वर्ज़न जाँचता है, उसे बढ़ाता है, और इवेंट प्रकाशित करता है। हर एक इसे थोड़े अलग क्रम में करता है, और उनमें से एक लेखन सफल होने से पहले इवेंट प्रकाशित करता है।

यहाँ कुछ भी कठिन नहीं। यह बस दोहराया गया है, और दोहराया कोड बहता है। आपके पास कोई टाइप भी नहीं जिसका अर्थ “एक एंटिटी” हो, इसलिए सामान्य इन्फ़्रास्ट्रक्चर (एक unit of work, एक ऑडिट लॉग, एक कैश) को `unknown` स्वीकार करना और उम्मीद करनी होगी।

## संदर्भ और प्रभावी कारक

- **परत में हर टाइप वास्तव में कुछ व्यवहार साझा करता है।** पहचान, वर्ज़निंग, ऑडिटिंग टाइमस्टैम्प, और इवेंट संग्रह सामान्य संदिग्ध हैं।
- **दोहराव बहता है।** एक समानता मेथड की दस कॉपियाँ दस सूक्ष्म रूप से अलग समानता मेथड बन जाती हैं।
- **इन्फ़्रास्ट्रक्चर एक आम टाइप चाहता है।** एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) या एक सामान्य mapper कहीं सरल है जब वह `T extends Entity` कह सके।
- **inheritance एक मज़बूत coupling है।** हर subclass अपने parent के हर विवरण पर निर्भर है, और आधार में एक बदलाव पूरी परत को छूता है।
- **एकल inheritance दुर्लभ है।** TypeScript, Java, और C# में, एक क्लास केवल एक parent बढ़ा सकती है, इसलिए उस slot को एक परत आधार पर ख़र्च करना दूसरे पदानुक्रमों को बाहर करता है।
- **आधार क्लास अव्यवस्था आकर्षित करती हैं।** एक बार एक साझा parent मौजूद हो, तो उसमें वह सब रखना लुभावना है जिसकी दो subclasses को ज़रूरत है।

## समाधान

हर परत के लिए एक abstract क्लास बनाएँ और उस परत की हर क्लास को उसे बढ़ाने दें। उसमें केवल वह रखें जो परत के हर सदस्य के लिए सच है, और उसे छोटा रखें। *Patterns of Enterprise Application Architecture* (PoEAA) में Fowler का अपना विवरण छोटा है: जब एक परत के सभी ऑब्जेक्ट में ऐसी मेथड हों जिन्हें आप डुप्लिकेट नहीं करना चाहते, तो उस व्यवहार को एक आम supertype में ले जाएँ।

प्रतिभागी हैं:

- **Layer Supertype**: abstract आधार क्लास, जैसे डोमेन परत के लिए `Entity` या डेटा सोर्स परत के लिए `Mapper`। यह साझा स्टेट और व्यवहार रखती है और अक्सर subclasses के लिए abstract या protected hooks परिभाषित करती है।
- **परत सदस्य**: परत की ठोस क्लास, जैसे `Order` या `OrderMapper`। वे साझा व्यवहार विरासत में लेती हैं और अपना जोड़ती हैं।
- **क्लाइंट और इन्फ़्रास्ट्रक्चर**: कोड जो सदस्यों को supertype के ज़रिए संभालता है, उदाहरण के लिए एक mapper आधार जो कोई भी `Entity` स्वीकार करता है।

एक परत के एक से अधिक supertype हो सकते हैं जब उसमें एक से अधिक प्रकार के ऑब्जेक्ट हों। एक डोमेन परत में अक्सर एक `Entity` आधार और [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) के लिए एक अलग आधार होता है, क्योंकि दोनों प्रकारों के समानता नियम विपरीत हैं। पैटर्न जो हतोत्साहित करता है वह है परतों में एक सार्वभौमिक आधार क्लास: एक `BaseObject` जिसे डोमेन ऑब्जेक्ट, controllers, और mappers सभी बढ़ाते हैं, उसके पास रखने को कुछ अर्थपूर्ण आम नहीं।

Layer Supertype [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) का एक संकीर्ण, जानबूझकर उपयोग है। इसे अक्सर [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) के साथ जोड़ा जाता है: supertype निश्चित वर्कफ़्लो लागू करता है और abstract क़दमों को कॉल करता है जिन्हें हर subclass भरती है, जैसा नीचे उदाहरण में mapper करता है।

## संरचना

```mermaid
classDiagram
    class Entity~TId~ {
        <<abstract>>
        +id: TId
        +version: number
        +equals(other) boolean
        #record(event)
        +pullEvents() DomainEvent[]
    }
    class Order
    class Customer
    class Mapper~T~ {
        <<abstract>>
        +findById(id) Promise~T~
        +save(entity) Promise~void~
        #toRow(entity)*
        #fromRow(row)*
    }
    class OrderMapper
    class CustomerMapper
    Entity <|-- Order
    Entity <|-- Customer
    Mapper <|-- OrderMapper
    Mapper <|-- CustomerMapper
    Mapper ..> Entity : works with any
```

दो परतें, दो supertypes। डोमेन परत में, `Entity` हर एंटिटी को पहचान, समानता, वर्ज़निंग, और इवेंट संग्रह देता है। डेटा सोर्स परत में, `Mapper` लोड और सहेजने का वर्कफ़्लो देता है, optimistic वर्ज़न जाँच और इवेंट प्रकाशन सहित, और हर ठोस mapper से केवल यह पूछता है कि उसकी एंटिटी और एक डेटाबेस पंक्ति के बीच कैसे बदलें। क्योंकि `Mapper` `Entity` के विरुद्ध लिखा गया है, यह किसी भी एंटिटी से उसकी ठोस क्लास जाने बिना `id` और `version` पढ़ सकता है।

## उदाहरण

पहले डोमेन supertype। यह जानबूझकर पतला है: पहचान, समानता, एक वर्ज़न, और लंबित इवेंट।

```typescript
export interface DomainEvent {
  readonly type: string;
  readonly entityId: string;
  readonly occurredAt: Date;
}

export abstract class Entity<TId extends string = string> {
  private pendingEvents: DomainEvent[] = [];
  private currentVersion: number;

  protected constructor(readonly id: TId, version = 0) {
    this.currentVersion = version;
  }

  get version(): number {
    return this.currentVersion;
  }

  get isNew(): boolean {
    return this.currentVersion === 0;
  }

  equals(other: Entity<TId> | null | undefined): boolean {
    if (!other) return false;
    if (other === this) return true;
    return other.constructor === this.constructor && other.id === this.id;
  }

  protected record(type: string, occurredAt = new Date()): void {
    this.pendingEvents.push({ type, entityId: this.id, occurredAt });
  }

  pullEvents(): DomainEvent[] {
    const events = this.pendingEvents;
    this.pendingEvents = [];
    return events;
  }

  // Called by the persistence layer after a successful write.
  markPersisted(version: number): void {
    this.currentVersion = version;
  }
}
```

एक ठोस एंटिटी में अब केवल बिज़नेस व्यवहार है:

```typescript
export type OrderStatus = "draft" | "placed" | "canceled";
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order extends Entity {
  private lineItems: OrderLine[] = [];
  private orderStatus: OrderStatus = "draft";

  constructor(id: string, readonly customerId: string, version = 0) {
    super(id, version);
  }

  static restore(id: string, customerId: string, status: OrderStatus, lines: OrderLine[], version: number): Order {
    const order = new Order(id, customerId, version);
    order.orderStatus = status;
    order.lineItems = lines;
    return order;
  }

  get status(): OrderStatus { return this.orderStatus; }
  get lines(): readonly OrderLine[] { return this.lineItems; }
  get totalCents(): number {
    return this.lineItems.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  addLine(line: OrderLine): void {
    if (this.orderStatus !== "draft") throw new Error(`Order ${this.id} is already ${this.orderStatus}`);
    this.lineItems.push(line);
  }

  place(): void {
    if (this.lineItems.length === 0) throw new Error("Cannot place an empty order");
    this.orderStatus = "placed";
    this.record("OrderPlaced");
  }
}
```

डेटा सोर्स परत को अपना supertype मिलता है। यह वर्कफ़्लो का मालिक है (insert या वर्ज़न किया update, फिर persisted चिह्नित करो, फिर इवेंट प्रकाशित करो) और केवल पंक्ति रूपांतरण subclasses पर छोड़ता है, जो एक Template Method है।

```typescript
export interface Db {
  query<R>(sql: string, params: readonly unknown[]): Promise<R[]>;
  execute(sql: string, params: readonly unknown[]): Promise<number>; // rows affected
}
export interface EventPublisher { publish(events: readonly DomainEvent[]): Promise<void> }

export class ConcurrencyError extends Error {
  constructor(table: string, id: string) {
    super(`${table} ${id} was changed by someone else`);
    this.name = "ConcurrencyError";
  }
}

type PersistedRow = { id: string; version: number };

export abstract class Mapper<T extends Entity, Row extends Record<string, unknown>> {
  protected constructor(
    protected readonly db: Db,
    private readonly events: EventPublisher,
    private readonly table: string, // a constant from code, never user input
  ) {}

  protected abstract toRow(entity: T): Row;
  protected abstract fromRow(row: Row & PersistedRow): T;

  async findById(id: string): Promise<T | undefined> {
    const [row] = await this.db.query<Row & PersistedRow>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    return row ? this.fromRow(row) : undefined;
  }

  async save(entity: T): Promise<void> {
    const row = this.toRow(entity);
    const columns = Object.keys(row);
    const values = Object.values(row);
    const next = entity.version + 1;

    if (entity.isNew) {
      const slots = columns.map((_, i) => `$${i + 3}`).join(", ");
      await this.db.execute(
        `INSERT INTO ${this.table} (id, version, ${columns.join(", ")}) VALUES ($1, $2, ${slots})`,
        [entity.id, next, ...values],
      );
    } else {
      const sets = columns.map((c, i) => `${c} = $${i + 4}`).join(", ");
      const affected = await this.db.execute(
        `UPDATE ${this.table} SET version = $1, ${sets} WHERE id = $2 AND version = $3`,
        [next, entity.id, entity.version, ...values],
      );
      if (affected === 0) throw new ConcurrencyError(this.table, entity.id);
    }

    entity.markPersisted(next);
    await this.events.publish(entity.pullEvents());
  }
}
```

हर ठोस mapper अब अनुवाद की कुछ पंक्तियाँ है:

```typescript
type OrderRow = { customer_id: string; status: string; lines: string };

export class OrderMapper extends Mapper<Order, OrderRow> {
  constructor(db: Db, events: EventPublisher) {
    super(db, events, "orders");
  }

  protected toRow(order: Order): OrderRow {
    return { customer_id: order.customerId, status: order.status, lines: JSON.stringify(order.lines) };
  }

  protected fromRow(row: OrderRow & PersistedRow): Order {
    const lines = JSON.parse(row.lines) as OrderLine[];
    return Order.restore(row.id, row.customer_id, row.status as OrderStatus, lines, row.version);
  }
}

// Usage
declare const db: Db;
declare const publisher: EventPublisher;

const orders = new OrderMapper(db, publisher);
const order = new Order(crypto.randomUUID(), "cust-42");
order.addLine({ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 });
order.place();

await orders.save(order); // INSERT with version 1, then publishes OrderPlaced
const reloaded = await orders.findById(order.id);
console.log(reloaded?.equals(order), reloaded?.version); // true 1
```

एक `Customer` जोड़ने का मतलब अब ग्राहक के बिज़नेस नियम और एक दस-पंक्ति mapper लिखना है। पहचान, समानता, optimistic locking, और इवेंट प्रकाशन मुफ़्त आते हैं और हर जगह एक जैसा व्यवहार करते हैं।

## कब उपयोग करें

- एक परत की हर क्लास को वही मुट्ठी भर व्यवहार चाहिए, और आपने पहले ही उस व्यवहार की कॉपियों को अलग बहते देखा है।
- इन्फ़्रास्ट्रक्चर कोड (mappers, एक unit of work, एक ऑडिट ट्रेल, एक कैश) को विरुद्ध काम करने के लिए एक आम टाइप चाहिए, जैसे “कोई भी एंटिटी”।
- साझा व्यवहार स्थिर और परत के भीतर वास्तव में सार्वभौमिक है: पहचान, वर्ज़न, टाइमस्टैम्प, इवेंट संग्रह।
- आप परत के हर सदस्य के लिए कुछ बदलते क़दमों के साथ एक निश्चित वर्कफ़्लो चाहते हैं, जिसे template methods वाला एक supertype अच्छी तरह व्यक्त करता है।
- एक फ़्रेमवर्क पहले से एक आधार क्लास की अपेक्षा करता है (एक ORM model आधार, एक controller आधार) और आप फ़्रेमवर्क और अपनी क्लास के बीच अपनी एक जगह चाहते हैं।

## कब उपयोग न करें

- “साझा” व्यवहार परत के केवल कुछ सदस्यों पर लागू होता है। इसे सब पर थोपने के बजाय एक [मिक्सिन](../मिक्सिन/), एक सहायक, या एक सहयोगी ऑब्जेक्ट में रखें।
- क्लास को एक वास्तविक डोमेन पदानुक्रम के लिए अपना एकल inheritance slot चाहिए, और supertype उस पदानुक्रम को अटपटे आकारों में धकेल देगा।
- आधार क्लास परतों में फैलेगी (controllers, entities, और mappers के लिए एक समान `BaseObject`)। साझा करने को कुछ अर्थपूर्ण नहीं, और coupling शुद्ध लागत है।
- व्यवहार बस कुछ पंक्तियाँ है जो एक सादा फ़ंक्शन दे सकता है। एक फ़ंक्शन टेस्ट करने और बाद में हटाने में आसान है।
- आप अनुमान से बना रहे हैं, एक दूसरी या तीसरी क्लास मौजूद होने से पहले। [तीन का नियम](../तीन-का-नियम/) की प्रतीक्षा करें और फिर [सुपरक्लास निकालें](../सुपरक्लास-निकालें/) करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| साझा व्यवहार ठीक एक जगह रहता है | हर subclass आधार क्लास के हर विवरण से जुड़ी है |
| पूरी परत में सुसंगत पहचान, समानता, और persistence व्यवहार | आधार क्लास बदलना एक साथ पूरी परत को छूता है |
| सामान्य इन्फ़्रास्ट्रक्चर supertype के विरुद्ध टाइप्ड हो सकता है | अधिकांश भाषाओं में एकल inheritance slot ख़र्च करता है |
| परत में नई क्लास छोटी हैं और अपने नियमों पर केंद्रित हैं | आधार क्लास कूड़ेदान बनने की प्रवृत्ति रखती हैं |
| परत-व्यापी वर्कफ़्लो तय करने वाली template methods के लिए एक स्वाभाविक घर | पाठकों को एक subclass समझने के लिए दो जगह देखना होगा |

केंद्रीय तनाव दोहराव हटाने और inheritance द्वारा लाई coupling से बचने के बीच है। तीन या चार ठोस ज़िम्मेदारियों वाला एक छोटा supertype जल्दी अपनी क़ीमत चुका देता है और लगभग कभी नहीं बदलता। एक बड़ा कोडबेस की सबसे अधिक संपादित, सबसे अधिक डरी फ़ाइल बन जाता है, जहाँ ऑडिटिंग में एक “छोटा” बदलाव चालीस subclasses तोड़ता है। पैटर्न को स्वस्थ रखने वाला अनुशासन एक सख़्त सदस्यता परीक्षण है: एक सदस्य supertype में केवल तब आता है जब वह परत की हर क्लास के लिए सच हो, आज, बिना अपवादों या फ़्लैग के।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे पतला रखें।** एक अच्छा `Entity` आधार एक स्क्रीन पर फ़िट होता है। अगर आप ख़ुद को एक boolean फ़ील्ड जोड़ते पाते हैं जिसे केवल कुछ subclasses सेट करती हैं, तो व्यवहार कहीं और का है।
- **हर प्रकार के ऑब्जेक्ट के लिए एक supertype, हर प्रोजेक्ट के लिए नहीं।** entities और value objects के समानता अर्थ विपरीत हैं; हर एक को अपना आधार दें।
- **सार्वजनिक setters के बजाय protected hooks उपयोग करें।** उदाहरण में, `record` protected है ताकि केवल एंटिटी स्वयं इवेंट उठाए, और `markPersisted` वह अकेला, प्रलेखित दरवाज़ा है जिसे persistence परत उपयोग करती है।
- **पहचान टाइप के लिए generics उपयोग करें।** `Entity<TId>` एक एंटिटी को UUID strings और दूसरी को एक [ब्रांडेड टाइप](../ब्रांडेड-टाइप/) बिना casts के उपयोग करने देता है।
- **subclasses में समानता का ध्यान रखें।** `equals` में `constructor` की तुलना एक `Order` और एक `Invoice` को, जो एक id साझा करते हैं, समान तुलना करने से रोकती है, लेकिन यह ORM-जनरेटेड proxy subclasses के लिए समानता भी तोड़ती है। तय करें कि आपके stack में क्या मायने रखता है।
- **orthogonal सुविधाओं के लिए composition को प्राथमिकता दें।** ऑडिटिंग, soft deletion, और multitenancy फ़िल्टर परत को असमान रूप से काटते हैं। वे आधार में और फ़ील्ड के बजाय सहयोगियों या [मिक्सिन](../मिक्सिन/) के रूप में बेहतर हैं। यह पैटर्न के अंदर लागू [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) है।
- **supertype को एक बार, एक छोटी टेस्ट subclass के ज़रिए टेस्ट करें।** फिर subclass टेस्ट उस पर भरोसा कर सकते हैं और बिज़नेस नियमों पर ध्यान दे सकते हैं।
- **पदानुक्रम की गहराई पर नज़र रखें।** एक layer supertype और ठोस क्लास का एक स्तर अनुसरण करने में आसान है। कई मध्यवर्ती abstract क्लास [यो-यो समस्या](../यो-यो-समस्या/) की ओर ले जाती हैं।
- **इसे [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) से भ्रमित न करें।** एक Active Record आधार क्लास भी एक layer supertype है, लेकिन ऐसा जो persistence को डोमेन ऑब्जेक्ट में मिलाता है; यहाँ का पैटर्न उन डोमेन ऑब्जेक्ट के साथ भी उतना ही अच्छा काम करता है जो डेटाबेस के बारे में कुछ नहीं जानते।

## ज्ञात उपयोग

- Ruby on Rails एक `ApplicationRecord` क्लास जनरेट करता है जिसे सभी एप्लिकेशन models बढ़ाते हैं और एक `ApplicationController` जिसे सभी controllers बढ़ाते हैं, जो हर परत को फ़्रेमवर्क आधार और एप्लिकेशन क्लास के बीच साझा व्यवहार के लिए एक जगह देता है।
- Django abstract आधार models (`class Meta: abstract = True`) को सपोर्ट करता है ताकि एक प्रोजेक्ट टाइमस्टैम्प जैसे आम फ़ील्ड हर model के लिए एक बार परिभाषित कर सके।
- Microsoft का .NET microservices आर्किटेक्चर मार्गदर्शन (eShopOnContainers संदर्भ एप्लिकेशन) `Entity` और `ValueObject` जैसी “seedwork” आधार क्लास वर्णित करता है जिन्हें एक सर्विस की हर डोमेन क्लास बढ़ाती है।
- Spring Data JPA entities के लिए `AbstractPersistable` और `AbstractAuditable` आधार क्लास देता है।

## संबंधित पैटर्न

- [डोमेन मॉडल](../डोमेन-मॉडल/): वह परत जिसकी entities सबसे अधिक एक `Entity` supertype साझा करती हैं।
- [डेटा मैपर](../डेटा-मैपर/): mappers आमतौर पर एक abstract mapper supertype साझा करते हैं जो लोड और सहेजने का वर्कफ़्लो रखता है।
- [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/): वह पहचान जिसका एक एंटिटी supertype आमतौर पर मालिक होता है।
- [टेम्पलेट मेथड](../टेम्पलेट-मेथड/): supertype अक्सर वर्कफ़्लो तय करता है और क़दम abstract छोड़ता है; Layer Supertype बताता है कि आधार क्लास कहाँ बैठती है, Template Method बताता है कि वह subclasses को कैसे कॉल करती है।
- [सुपरक्लास निकालें](../सुपरक्लास-निकालें/): वह refactoring जो आमतौर पर दोहराव दिखने पर एक layer supertype लाती है।
- [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/): Active Record के लिए फ़्रेमवर्क आधार क्लास layer supertype का एक परिचित, भारी रूप हैं।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): वह प्रतिभार जो एक supertype को उस व्यवहार को निगलने से रोकता है जिसकी केवल कुछ subclasses को ज़रूरत है।
- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/): उन परतों को परिभाषित करता है जिनमें से हर एक को अपना supertype मिलता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। मूल कैटलॉग प्रविष्टि, “Layer Supertype”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Layer Supertype”, martinfowler.com पर कैटलॉग सारांश। <https://martinfowler.com/eaaCatalog/layerSupertype.html>
- Martin Fowler, “Seedwork”, martinfowler.com bliki। <https://martinfowler.com/bliki/Seedwork.html>
- Microsoft, “Seedwork (reusable base classes and interfaces for your domain model)”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/seedwork-domain-model-base-classes-interfaces>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Extract Superclass” और “Replace Superclass with Delegate” देखें। <https://martinfowler.com/books/refactoring.html>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। “Template Method” और क्लास inheritance बनाम ऑब्जेक्ट composition की चर्चा।
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। entities और value objects के बीच का अंतर जो अलग supertypes को प्रेरित करता है।
- Ruby on Rails Guides, “Active Record Basics”। <https://guides.rubyonrails.org/active_record_basics.html>
