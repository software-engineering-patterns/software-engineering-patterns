---
title: यूनिट ऑफ़ वर्क
slug: यूनिट-ऑफ़-वर्क
category: enterprise-application
kind: pattern
summary: उन ऑब्जेक्ट की एक सूची रखें जिन्हें एक बिज़नेस ट्रांज़ैक्शन बनाता, बदलता और डिलीट करता है, फिर उन सभी बदलावों को एक साथ एक बार में डेटाबेस में लिखें।
aliases:
  - यूनिट ऑफ़ वर्क
  - कार्य की इकाई
  - Unit of Work
tags:
  - persistence
  - transactions
  - object-relational-mapping
  - databases
  - orm
related:
  - आइडेंटिटी-मैप
  - डेटा-मैपर
  - रिपॉज़िटरी
  - ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - एक्टिव-रिकॉर्ड
  - सर्विस-लेयर
---
# यूनिट ऑफ़ वर्क

## सारांश

एक Unit of Work हर उस ऑब्जेक्ट को ट्रैक करता है जिसे एक बिज़नेस ऑपरेशन लोड, बनाता, संशोधित, या हटाता है। हर बार कुछ बदलने पर डेटाबेस में लिखने के बजाय, कोड मेमोरी में ऑब्जेक्ट पर काम करता है और, अंत में, unit of work से commit करने को कहता है। unit of work फिर एक [database transaction](https://en.wikipedia.org/wiki/Database_transaction) खोलता है, inserts, updates, और deletes एक समझदार क्रम में जारी करता है, और commit करता है, ताकि ऑपरेशन या तो पूरी तरह उतरे या बिल्कुल नहीं।

## उद्देश्य

एक बिज़नेस ट्रांज़ैक्शन के दौरान किए गए सभी बदलावों के लेखन का समन्वय करें, ताकि वे परमाणु रूप से, सही क्रम में, यथासंभव कम round trips के साथ, और हर डोमेन ऑब्जेक्ट या सर्विस को ख़ुद persistence प्रबंधित किए बिना डेटाबेस तक पहुँचें।

## समस्या

एक ग्राहक तीन आइटम वाले एक कार्ट के साथ चेकआउट करता है। हर आइटम के लिए, इन्वेंटरी सर्विस को निकटतम गोदाम में स्टॉक रिकॉर्ड खोजना, मात्रा आरक्षित करना, और ऑर्डर से जुड़ा एक आरक्षण रिकॉर्ड बनाना होगा। तीसरे आइटम का स्टॉक कम निकलता है।

अगर हर चरण चलते-चलते डेटाबेस में लिखता है, तो तीसरे के विफल होने तक दो आरक्षण पहले से सहेजे जा चुके हैं। अब आपको उन्हें पलटने के लिए सफ़ाई कोड चाहिए, और लेखन और सफ़ाई के बीच एक और चेकआउट ऐसा स्टॉक देख सकता है जो वास्तव में उपलब्ध नहीं। आप शुरू से पूरी मेथड को एक डेटाबेस ट्रांज़ैक्शन में लपेट सकते हैं, लेकिन तब ट्रांज़ैक्शन तब तक खुला रहता है जब तक कोड निर्णय लेता है, एक मूल्य निर्धारण सर्विस को कॉल करता है, और लॉग करता है, जो लॉक को ज़रूरत से कहीं अधिक देर तक रखता है।

सही करने के लिए हिसाब-किताब भी है। कौन से ऑब्जेक्ट बदले? एक ऑब्जेक्ट जो लोड हुआ लेकिन कभी संशोधित नहीं हुआ, लिखा नहीं जाना चाहिए। एक ही ऑपरेशन के भीतर बनाया और फिर हटाया गया एक ऑब्जेक्ट कभी डेटाबेस तक नहीं पहुँचना चाहिए। [referential integrity](https://en.wikipedia.org/wiki/Referential_integrity) को संतुष्ट करने के लिए child पंक्तियाँ अपने parents के बाद डाली जानी चाहिए और उनसे पहले डिलीट होनी चाहिए। उस लॉजिक को सर्विस में बिखेरने का मतलब है कि हर एक इसे थोड़ा ग़लत करती है।

## संदर्भ और प्रभावी कारक

- **बिज़नेस ट्रांज़ैक्शन अकेले कथनों से बड़े हैं।** एक उपयोगकर्ता क्रिया अक्सर कई टेबल में कई ऑब्जेक्ट बदलती है।
- **परमाणुता अपेक्षित है।** उपयोगकर्ता और दूसरे सिस्टम मानते हैं कि एक क्रिया या तो हुई या नहीं।
- **छोटे डेटाबेस ट्रांज़ैक्शन स्वस्थ हैं।** बिज़नेस लॉजिक या दूरस्थ कॉल चलाते समय लॉक रखना थ्रूपुट को नुक़सान पहुँचाता है और deadlocks को आमंत्रित करता है।
- **round trips समय लेते हैं।** हर फ़ील्ड बदलाव तुरंत लिखना नेटवर्क बातचीत को गुणा करता है।
- **डोमेन ऑब्जेक्ट को persistence प्रबंधित नहीं करना चाहिए।** ख़ासकर एक [डेटा मैपर](../डेटा-मैपर/) के साथ, ऑब्जेक्ट ख़ुद को सहेजना नहीं जानते, इसलिए किसी और को उन्हें सहेजना याद रखना होगा।
- **क्रम मायने रखता है।** foreign keys और unique constraints को inserts, updates, और deletes एक विशेष क्रम में चाहिए।

## समाधान

एक ऐसा ऑब्जेक्ट बनाएँ जो एक बिज़नेस ट्रांज़ैक्शन (आमतौर पर एक रिक्वेस्ट या एक कमांड) की अवधि तक जीवित रहे और बदलावों को तीन सूचियों में दर्ज करे:

- **नए ऑब्जेक्ट**, बनाए जाने पर पंजीकृत, insert किए जाने के लिए।
- **Dirty ऑब्जेक्ट**, बदले जाने पर पंजीकृत, update किए जाने के लिए।
- **हटाए गए ऑब्जेक्ट**, डिलीट होने पर पंजीकृत, delete किए जाने के लिए।

जब बिज़नेस लॉजिक पूरा हो जाता है, तो कॉलर `commit` बुलाता है। unit of work एक डेटाबेस ट्रांज़ैक्शन खोलता है, हर पंजीकृत ऑब्जेक्ट को एक सुरक्षित क्रम में insert, update, या delete करने के लिए उपयुक्त mapper से कहता है, और ट्रांज़ैक्शन commit करता है। अगर कुछ भी विफल होता है, तो यह रोलबैक करता है और कुछ नहीं लिखा जाता। अगर बिज़नेस लॉजिक commit से पहले throw करता है, तो कभी कुछ लिखा ही नहीं गया।

unit of work के बदलावों के बारे में जानने के तीन तरीके हैं:

- **कॉलर पंजीकरण**: वह कोड जो एक ऑब्जेक्ट बदलता है `registerDirty` भी कॉल करता है। स्पष्ट, भूलना आसान।
- **ऑब्जेक्ट पंजीकरण**: डोमेन ऑब्जेक्ट अपने setters या मेथड के अंदर से ख़ुद को पंजीकृत करता है। विश्वसनीय, लेकिन डोमेन को unit of work से जोड़ता है।
- **स्नैपशॉट तुलना**: unit of work हर लोड किए ऑब्जेक्ट की मूल स्टेट की एक कॉपी रखता है और commit समय पर अंतर निकालता है। यही अधिकांश आधुनिक object-relational mappers (ORMs) करते हैं; इसे कोई पंजीकरण कॉल नहीं चाहिए और commit पर मेमोरी और CPU लेता है।

प्रतिभागी ये हैं:

- **Unit of Work**: बदलाव सूचियाँ, commit लॉजिक, और ट्रांज़ैक्शन सीमा।
- **Mappers**: हर-टाइप ऑब्जेक्ट जो insert, update, और delete करना जानते हैं।
- **डोमेन ऑब्जेक्ट**: बदली जा रही चीज़ें।
- **एप्लिकेशन कोड**: एक [सर्विस लेयर](../सर्विस-लेयर/) या कमांड हैंडलर जो परिभाषित करता है कि बिज़नेस ट्रांज़ैक्शन कहाँ शुरू और ख़त्म होता है।

Unit of Work को अक्सर दो पड़ोसियों से भ्रमित किया जाता है। एक डेटाबेस ट्रांज़ैक्शन वह निम्न-स्तरीय परमाणु सीमा है जिसका unit of work commit समय पर उपयोग करता है; unit of work स्वयं ऑपरेशन के इन-मेमोरी हिस्से में भी फैला है। एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) सुनिश्चित करता है कि हर पंक्ति एक ऑब्जेक्ट के रूप में लोड हो; यह “क्या मेरे पास यह पहले से है?” का उत्तर देता है, जबकि unit of work “मुझे क्या लिखना है?” का उत्तर देता है। दोनों आमतौर पर एक ही सत्र ऑब्जेक्ट में रहते हैं, लेकिन वे अलग समस्याएँ हल करते हैं।

## संरचना

```mermaid
sequenceDiagram
    participant S as Service
    participant U as UnitOfWork
    participant M as Mappers
    participant D as Database
    S->>M: find stock items
    M->>D: SELECT
    S->>S: item.reserve(qty)
    S->>U: registerDirty(item)
    S->>U: registerNew(reservation)
    S->>U: commit()
    U->>D: BEGIN
    U->>M: insert new, update dirty, delete removed
    M->>D: INSERT, UPDATE, DELETE
    U->>D: COMMIT
```

सर्विस जो चाहिए पढ़ती है और मेमोरी में ऑब्जेक्ट को मुक्त रूप से बदलती है, unit of work को बताते हुए कि क्या हुआ। `commit` तक कोई लेखन नहीं होता। फिर, एक छोटे डेटाबेस ट्रांज़ैक्शन के अंदर, unit of work हर बदलाव को सही mapper को भेजता है और commit करता है। अगर सर्विस commit से पहले throw करती है, तो unit of work फेंक दिया जाता है और डेटाबेस को कभी पता नहीं चला।

## उदाहरण

नीचे का unit of work कॉलर पंजीकरण का उपयोग करता है, SQL को हर-टाइप mappers को सौंपता है, और केवल commit समय पर एक डेटाबेस ट्रांज़ैक्शन खोलता है।

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Database) => Promise<T>): Promise<T>;
}

export interface Entity {
  readonly id: string;
}

export interface Mapper<T extends Entity> {
  insert(entity: T, tx: Database): Promise<void>;
  update(entity: T, tx: Database): Promise<void>;
  delete(entity: T, tx: Database): Promise<void>;
}

type EntityClass<T extends Entity> = abstract new (...args: never[]) => T;

export class UnitOfWork {
  private readonly newObjects = new Set<Entity>();
  private readonly dirtyObjects = new Set<Entity>();
  private readonly removedObjects = new Set<Entity>();
  private readonly mappers = new Map<object, Mapper<Entity>>();
  // Insert parents before children; delete in reverse.
  private readonly order: object[] = [];

  constructor(private readonly db: Database) {}

  registerMapper<T extends Entity>(type: EntityClass<T>, mapper: Mapper<T>): this {
    this.mappers.set(type, mapper as Mapper<Entity>);
    this.order.push(type);
    return this;
  }

  registerNew(entity: Entity): void {
    if (this.dirtyObjects.has(entity) || this.removedObjects.has(entity)) {
      throw new Error(`Entity ${entity.id} is already tracked`);
    }
    this.newObjects.add(entity);
  }

  registerDirty(entity: Entity): void {
    if (this.removedObjects.has(entity)) throw new Error(`Entity ${entity.id} was removed`);
    if (!this.newObjects.has(entity)) this.dirtyObjects.add(entity);
  }

  registerRemoved(entity: Entity): void {
    if (this.newObjects.delete(entity)) return; // never persisted, nothing to delete
    this.dirtyObjects.delete(entity);
    this.removedObjects.add(entity);
  }

  async commit(): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const e of this.sorted(this.newObjects)) await this.mapperFor(e).insert(e, tx);
      for (const e of this.sorted(this.dirtyObjects)) await this.mapperFor(e).update(e, tx);
      for (const e of this.sorted(this.removedObjects).reverse()) await this.mapperFor(e).delete(e, tx);
    });
    this.newObjects.clear();
    this.dirtyObjects.clear();
    this.removedObjects.clear();
  }

  private sorted(entities: Set<Entity>): Entity[] {
    return [...entities].sort(
      (a, b) => this.order.indexOf(a.constructor) - this.order.indexOf(b.constructor),
    );
  }

  private mapperFor(entity: Entity): Mapper<Entity> {
    const mapper = this.mappers.get(entity.constructor);
    if (!mapper) throw new Error(`No mapper for ${entity.constructor.name}`);
    return mapper;
  }
}
```

इन्वेंटरी डोमेन और उसके mappers। स्टॉक mapper एक वर्ज़न कॉलम का उपयोग करता है, इसलिए एक समवर्ती चेकआउट जिसने वही पंक्ति बदली, पूरे commit को रोलबैक कराता है ([ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) देखें)।

```typescript
export class StockItem implements Entity {
  constructor(
    readonly id: string,
    readonly sku: string,
    public onHand: number,
    public reserved: number,
    public version: number,
  ) {}

  get available(): number {
    return this.onHand - this.reserved;
  }

  reserve(quantity: number): void {
    if (quantity > this.available) {
      throw new Error(`Insufficient stock for ${this.sku}: wanted ${quantity}, have ${this.available}`);
    }
    this.reserved += quantity;
  }
}

export class Reservation implements Entity {
  readonly id = crypto.randomUUID();
  constructor(readonly orderId: string, readonly stockItemId: string, readonly quantity: number) {}
}

export class StockItemMapper implements Mapper<StockItem> {
  constructor(private readonly db: Database) {}

  async findBySku(sku: string): Promise<StockItem> {
    const [row] = await this.db.query<{ id: string; on_hand: number; reserved: number; version: number }>(
      "SELECT id, on_hand, reserved, version FROM stock_items WHERE sku = $1",
      [sku],
    );
    if (!row) throw new Error(`Unknown SKU ${sku}`);
    return new StockItem(row.id, sku, row.on_hand, row.reserved, row.version);
  }

  async insert(item: StockItem, tx: Database): Promise<void> {
    await tx.query(
      "INSERT INTO stock_items (id, sku, on_hand, reserved, version) VALUES ($1, $2, $3, $4, 1)",
      [item.id, item.sku, item.onHand, item.reserved],
    );
  }

  async update(item: StockItem, tx: Database): Promise<void> {
    const rows = await tx.query(
      "UPDATE stock_items SET on_hand = $2, reserved = $3, version = version + 1 " +
        "WHERE id = $1 AND version = $4 RETURNING id",
      [item.id, item.onHand, item.reserved, item.version],
    );
    if (rows.length === 0) throw new Error(`Stock item ${item.sku} was changed concurrently`);
    item.version += 1;
  }

  async delete(item: StockItem, tx: Database): Promise<void> {
    await tx.query("DELETE FROM stock_items WHERE id = $1", [item.id]);
  }
}

export const reservationMapper: Mapper<Reservation> = {
  async insert(r, tx) {
    await tx.query(
      "INSERT INTO reservations (id, order_id, stock_item_id, quantity) VALUES ($1, $2, $3, $4)",
      [r.id, r.orderId, r.stockItemId, r.quantity],
    );
  },
  async update() {
    throw new Error("Reservations are immutable");
  },
  async delete(r, tx) {
    await tx.query("DELETE FROM reservations WHERE id = $1", [r.id]);
  },
};
```

चेकआउट सर्विस कभी सीधे नहीं लिखती। अगर तीसरा आइटम कम है, तो `reserve` throw करता है, `commit` कभी कॉल नहीं होता, और कोई आरक्षण मौजूद नहीं।

```typescript
async function reserveForOrder(
  db: Database,
  orderId: string,
  lines: { sku: string; quantity: number }[],
): Promise<void> {
  const stockItems = new StockItemMapper(db);
  const uow = new UnitOfWork(db)
    .registerMapper(StockItem, stockItems)
    .registerMapper(Reservation, reservationMapper);

  for (const line of lines) {
    const item = await stockItems.findBySku(line.sku);
    item.reserve(line.quantity); // may throw: nothing has been written yet
    uow.registerDirty(item);
    uow.registerNew(new Reservation(orderId, item.id, line.quantity));
  }

  await uow.commit(); // one short transaction: updates and inserts together
}
```

mapper पंजीकरण क्रम निर्भरता क्रम के रूप में भी काम करता है: स्टॉक आइटम उन्हें रेफ़र करने वाले आरक्षणों से पहले लिखे जाते हैं, और deletes उल्टे क्रम में चलते हैं।

## कब उपयोग करें

- एक अकेला बिज़नेस ऑपरेशन कई ऑब्जेक्ट या टेबल बदलता है और परमाणु होना चाहिए।
- आप एक [डेटा मैपर](../डेटा-मैपर/) या [रिपॉज़िटरी](../रिपॉज़िटरी/) का उपयोग करते हैं, इसलिए डोमेन ऑब्जेक्ट ख़ुद को सहेज नहीं सकते और किसी को याद रखना होगा कि क्या लिखना है।
- आप चाहते हैं कि डेटाबेस ट्रांज़ैक्शन छोटे हों, केवल निर्णय होने के बाद खोले जाएँ।
- आप round trips घटाने के लिए लेखन को बैच करना, या foreign keys को संतुष्ट करने के लिए उन्हें क्रमित करना चाहते हैं।
- आपको क्रॉस-कटिंग commit व्यवहार जोड़ने के लिए एक जगह चाहिए: आशावादी लॉक जाँचें, ऑडिट रिकॉर्ड, या outbox संदेश।

## कब उपयोग न करें

- हर ऑपरेशन एक पंक्ति बदलता है। एक सीधा अपडेट, या एक [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) `save`, स्पष्ट है।
- काम कई सर्विस या डेटाबेस में फैला है। एक unit of work उन्हें परमाणु नहीं बना सकता; इसके बजाय एक [सागा](../सागा/) या एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करें।
- लंबी चलने वाली बातचीत जहाँ उपयोगकर्ता मिनटों या घंटों तक संपादित करते हैं। रिक्वेस्ट के पार एक unit of work खुला रखना पुराने ऑब्जेक्ट रखता है; [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) और हर रिक्वेस्ट के लिए एक ताज़ा unit of work उपयोग करें।
- हज़ारों पंक्तियों पर थोक डेटा ऑपरेशन। हर ऑब्जेक्ट को मेमोरी में ट्रैक करना बर्बादी है; set-आधारित SQL उपयोग करें।
- आपका ORM पहले से एक देता है (अधिकांश देते हैं)। अपना ख़ुद का केवल तब लिखें जब आप persistence परत ख़ुद बना रहे हों।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बिज़नेस ऑपरेशन एक छोटे ट्रांज़ैक्शन के साथ परमाणु रूप से commit होते हैं | सर्विस में पिरोने, या हर रिक्वेस्ट के लिए सीमित करने के लिए एक और ऑब्जेक्ट |
| डोमेन और सर्विस कोड persistence कॉल से मुक्त रहते हैं | commit तक बदलाव डेटाबेस को अदृश्य हैं, जो लोगों को चौंकाता है |
| लेखन बैच और constraints के लिए क्रमित किए जा सकते हैं | कॉलर पंजीकरण भूलना आसान है; स्नैपशॉट अंतर मेमोरी और CPU लेता है |
| लॉकिंग, ऑडिटिंग, और इवेंट के लिए एक अकेला hook बिंदु | लंबे समय तक जीवित units of work पुराने ऑब्जेक्ट और मेमोरी जमा करते हैं |
| अगर बिज़नेस लॉजिक बीच में विफल हो तो कुछ नहीं लिखा जाता | त्रुटियाँ commit पर सामने आती हैं, उन्हें पैदा करने वाले कोड से दूर |

केंद्रीय तनाव टाले गए लेखन और तात्कालिकता के बीच है। सभी लेखन को एक commit तक टालना परमाणुता, छोटे ट्रांज़ैक्शन, और स्वच्छ डोमेन कोड देता है। वही टालना का मतलब है कि एक constraint उल्लंघन या समवर्तिता टकराव commit समय पर दिखता है, उसे पैदा करने वाली पंक्ति से दूर, और commit से पहले चलने वाली क्वेरी लंबित बदलाव नहीं देखतीं जब तक unit of work पहले flush न करे। अधिकांश टीमें वह सौदा स्वीकार करती हैं: हर रिक्वेस्ट या कमांड के लिए एक unit of work सीमित करें, अंत में एक बार commit करें, और commit विफलताओं को एक सामान्य परिणाम मानें जिसे कॉलर संभालता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे एक बिज़नेस ट्रांज़ैक्शन तक सीमित करें।** हर HTTP रिक्वेस्ट, संदेश, या कमांड हैंडलर के लिए एक। एक को थ्रेड में साझा न करें या एक global में न रखें।
- **इसे एक identity map के साथ जोड़ें।** अगर एक ही पंक्ति दो ऑब्जेक्ट के रूप में लोड हो सकती है, तो unit of work परस्पर विरोधी अपडेट लिख सकता है। अधिकांश ORMs दोनों को एक “session” या “context” में मिलाते हैं।
- **लेखन क्रमित करें।** children से पहले parents डालें, parents से पहले children डिलीट करें। वास्तविक ORMs इसे मैपिंग की foreign keys से गणित करते हैं।
- **ज़रूरत हो तो क्वेरी से पहले flush करें।** अगर कोड ऑब्जेक्ट बदलने के बाद डेटाबेस क्वेरी करता है, तो ORM पहले खुले ट्रांज़ैक्शन के अंदर लंबित बदलावों को “auto-flush” कर सकता है। जानें कि आपका करता है या नहीं।
- **commit को साइड इफ़ेक्ट की जगह बनाएँ।** डोमेन इवेंट या outbox पंक्तियाँ उसी ट्रांज़ैक्शन में दर्ज करें ([ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) देखें), और commit सफल होने के बाद ही प्रकाशित करें।
- **एक नकली से टेस्ट करें।** पंजीकरण दर्ज करने वाला एक नकली unit of work सर्विस टेस्ट को तेज़ और डेटाबेस से मुक्त रखता है।

## ज्ञात उपयोग

- Hibernate का `Session` और JPA का `EntityManager` units of work के रूप में काम करते हैं: प्रबंधित एंटिटी dirty-checked होती हैं और commit पर flush होती हैं।
- Entity Framework Core का `DbContext` बदलाव ट्रैक करता है और उन्हें `SaveChanges` पर लिखता है।
- SQLAlchemy का `Session` स्पष्ट रूप से एक unit of work के रूप में प्रलेखित है, `flush` और `commit` के साथ।
- Doctrine ORM का `EntityManager` शाब्दिक रूप से `UnitOfWork` नाम की एक क्लास से समर्थित है।
- TypeScript के लिए MikroORM पैटर्न लागू करता है और उसे उसी नाम से प्रलेखित करता है।

## संबंधित पैटर्न

- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): हर पंक्ति के लिए एक ऑब्जेक्ट की गारंटी देता है; unit of work परस्पर विरोधी लेखन से बचने के लिए इस पर निर्भर है।
- [डेटा मैपर](../डेटा-मैपर/): commit समय पर हर ऑब्जेक्ट के लिए वास्तविक SQL करता है।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): aggregates लोड करने और जोड़ने के लिए एक संग्रह-जैसा इंटरफ़ेस; repositories अक्सर अपने ऑब्जेक्ट को एक unit of work के साथ पंजीकृत करती हैं।
- [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/): वर्ज़न जाँचें जिन्हें unit of work समवर्ती संपादन पहचानने के लिए commit पर चलाता है।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): बाहर जाने वाले संदेशों को उसी commit में लिखता है ताकि इवेंट और स्टेट कभी असहमत न हों।
- [सर्विस लेयर](../सर्विस-लेयर/): परिभाषित करती है कि हर unit of work कहाँ शुरू और ख़त्म होता है।
- [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/): विकल्प जहाँ हर ऑब्जेक्ट ख़ुद को सहेजता है, बिना केंद्रीय ट्रैकिंग के।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 11 Unit of Work को परिभाषित करता है, कॉलर और ऑब्जेक्ट पंजीकरण सहित। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Unit of Work”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/unitOfWork.html>
- Harry Percival और Bob Gregory, *Architecture Patterns with Python*, O'Reilly Media, 2020। अध्याय 6, “Unit of Work Pattern”। <https://www.cosmicpython.com/book/chapter_06_uow.html>
- SQLAlchemy दस्तावेज़ीकरण, “Session Basics”। <https://docs.sqlalchemy.org/en/20/orm/session_basics.html>
- Microsoft, “Change Tracking in EF Core”। <https://learn.microsoft.com/en-us/ef/core/change-tracking/>
- Doctrine ORM दस्तावेज़ीकरण, “Doctrine Internals explained”, इसके UnitOfWork को कवर करते हुए। <https://www.doctrine-project.org/projects/doctrine-orm/en/latest/reference/unitofwork.html>
- MikroORM दस्तावेज़ीकरण, “Unit of Work”। <https://mikro-orm.io/docs/unit-of-work>
- Microsoft, “Design the infrastructure persistence layer”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- Wikipedia, “Unit of work”। <https://en.wikipedia.org/wiki/Unit_of_work>
