---
title: कोर्स-ग्रेन्ड लॉक
slug: कोर्स-ग्रेन्ड-लॉक
category: enterprise-application
kind: pattern
summary: संबंधित ऑब्जेक्ट के एक पूरे समूह को एक अकेले lock से lock करें, ताकि समूह के किसी भी सदस्य को बदलने का मतलब उस एक lock को प्राप्त करना या जाँचना हो।
aliases:
  - कोर्स-ग्रेन्ड लॉक
  - एग्रीगेट lock
  - root lock
  - साझा वर्ज़न
  - Coarse-Grained Lock
  - Aggregate Lock
  - Root Lock
  - Shared Version
tags:
  - concurrency
  - transactions
  - persistence
  - locking
  - domain-driven-design
related:
  - ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक
  - पेसिमिस्टिक-ऑफ़लाइन-लॉक
  - इम्प्लिसिट-लॉक
  - एग्रीगेट
  - यूनिट-ऑफ़-वर्क
  - डिपेंडेंट-मैपिंग
  - आइडेंटिटी-मैप
---
# कोर्स-ग्रेन्ड लॉक

## सारांश

एक Coarse-Grained Lock एक साथ बदलने वाले ऑब्जेक्ट के एक समूह को एक lock योग्य इकाई मानता है। हर पंक्ति पर एक वर्ज़न या एक lock के बजाय, समूह एक अकेला वर्ज़न (आशावादी locking के लिए) या अपने root पर एक अकेला lock (pessimistic locking के लिए) साझा करता है। समूह के किसी भी हिस्से को बदलना, चाहे ऑर्डर header हो या उसकी पचास पंक्तियों में से एक, उस एक lock से होकर जाता है, जो locking को सरल, सस्ता, और समूह में फैले invariants के लिए सही बनाता है।

## अन्य नाम

एग्रीगेट lock, root lock, साझा वर्ज़न (आशावादी रूप), साझा lock (pessimistic रूप)। डेटाबेस इंजन एक संबंधित विचार को [multiple granularity locking](https://en.wikipedia.org/wiki/Multiple_granularity_locking) नाम से लागू करते हैं।

## उद्देश्य

संबंधित ऑब्जेक्ट के एक सेट को एक अकेली इकाई के रूप में lock करें, ताकि एक बिज़नेस ट्रांज़ैक्शन हर ऑब्जेक्ट के लिए एक के बजाय पूरे सेट के लिए एक lock प्राप्त या जाँचे, और ताकि समवर्तिता नियंत्रण बिज़नेस invariants की सीमाओं से मेल खाए।

## समस्या

एक B2B ऑर्डरिंग सिस्टम एक ख़रीद ऑर्डर को कई `order_lines` और एक `shipping_addresses` पंक्ति वाली एक `orders` पंक्ति के रूप में संग्रहीत करता है। बिज़नेस नियम यह है कि एक ऑर्डर का योग उस ऑर्डर के लिए ग्राहक के स्वीकृत क्रेडिट से अधिक नहीं हो सकता। हर पंक्ति का अपना वर्ज़न कॉलम है, जैसा [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) सुझाता है।

ग्राहक की कंपनी में दो ख़रीदार एक ही मसौदा ऑर्डर संपादित करते हैं। Lin पंक्ति 3 पर मात्रा बढ़ाती है। Sam एक नई पंक्ति 12 जोड़ता है। हर बदलाव, लोड होने के समय ऑर्डर के योग के विरुद्ध जाँचा गया, क्रेडिट सीमा में फ़िट होता है। हर बदलाव अलग पंक्तियाँ छूता है, इसलिए दोनों वर्ज़न जाँचें सफल होती हैं। एक साथ वे ऑर्डर को सीमा से ऊपर धकेल देते हैं, और कुछ भी इसे नहीं पकड़ता।

छोटी समस्याएँ भी हैं। pessimistic locking के साथ संपादन के लिए ऑर्डर लोड करने के लिए, आपको header, पते, और हर पंक्ति पर एक lock चाहिए, जो कई lock पंक्तियाँ हैं और एक deadlock जोखिम अगर दो sessions उन्हें अलग क्रमों में lock करें। आशावादी locking के साथ, आपको हर पढ़ी पंक्ति का वर्ज़न जाँचना याद रखना होगा, उनका भी जिन्हें आपने नहीं बदला, वरना असंगत पठन मिलते हैं। और जब एक नई पंक्ति insert होती है, तो lock करने को कोई मौजूदा पंक्ति ही नहीं।

यहाँ संगति की वास्तविक इकाई ऑर्डर है, पंक्ति नहीं। locking को यही कहना चाहिए।

## संदर्भ और प्रभावी कारक

- **invariants ऑब्जेक्ट में फैलते हैं।** “योग क्रेडिट के भीतर” जैसे नियम एक साथ कई पंक्तियों पर निर्भर हैं।
- **ऑब्जेक्ट एक साथ संपादित होते हैं।** उपयोगकर्ता एक पूरे ऑर्डर को लोड, बदलते, और सहेजते हैं, एक अकेली पंक्ति को नहीं।
- **कई सूक्ष्म locks महँगे हैं।** हर lock एक पंक्ति, एक जाँच, और एक भूलने का मौक़ा है।
- **lock क्रम deadlocks पैदा करता है।** कई आइटम को एक-एक करके lock करना sessions को टकराने का न्योता देता है।
- **inserts के पास lock करने को कुछ नहीं।** एक नई बच्चा पंक्ति के पास जाँचने को कोई वर्ज़न नहीं।
- **मोटे locks समवर्तिता घटाते हैं।** एक पूरे समूह को lock करना असंबंधित सदस्यों को छूने वाले संपादनों को रोकता या विफल करता है।

## समाधान

ऑब्जेक्ट का एक समूह चुनें जिसे एक साथ lock किया जाना चाहिए, और समूह को नियंत्रण का एक अकेला बिंदु दें। PoEAA दो क्रियाविधियाँ वर्णित करता है।

**साझा वर्ज़न (आशावादी)।** समूह का हर ऑब्जेक्ट एक वर्ज़न मान को संदर्भित करता है, आमतौर पर समूह के root पर वर्ज़न कॉलम। किसी भी सदस्य में कोई भी बदलाव, एक बच्चे को insert या डिलीट करने सहित, root का वर्ज़न इस जाँच के साथ बढ़ाता है कि वह अभी भी पढ़े गए वर्ज़न के बराबर है। अगर दो sessions अलग पंक्तियाँ बदलते हैं, तो दोनों एक ही वर्ज़न बढ़ाने की कोशिश करते हैं, और दूसरा विफल होता है। समूह के भीतर असंगत पठन भी ग़ायब हो जाते हैं, क्योंकि समूह को पढ़ने का मतलब उसका एक वर्ज़न पढ़ना है।

**साझा lock (pessimistic)।** समूह का एक lock है, आमतौर पर उसके root ऑब्जेक्ट पर। किसी भी सदस्य को संपादित करना चाहने वाला session सदस्य को उसके root तक हल करता है और root को lock करता है। Fowler इसे root lock कहते हैं और नोट करते हैं कि इसे किसी भी सदस्य से root तक नेविगेशन चाहिए, जो सस्ता है अगर बच्चे अपने root का एक संदर्भ या foreign key रखते हैं।

समूह का स्वाभाविक चुनाव domain-driven design से एक [एग्रीगेट](../एग्रीगेट/) है: एक root entity, एक संगति सीमा, और एक नियम वाला समूह कि बाहरी लोग केवल root को संदर्भित करें। Eric Evans का मार्गदर्शन कि invariants एक aggregate के भीतर लागू होते हैं और हर ट्रांज़ैक्शन एक aggregate संशोधित करता है, coarse-grained locking से ठीक मेल खाता है।

प्रतिभागी:

- **समूह (aggregate)**: एक के रूप में lock किए ऑब्जेक्ट का सेट।
- **Root**: वह सदस्य जो साझा वर्ज़न या lock का मालिक है।
- **सदस्य**: बच्चे जो बदले जाने से पहले root तक हल होते हैं।
- **Lock या वर्ज़न संग्रहण**: root का वर्ज़न कॉलम, या root ID से keyed ऑफ़लाइन lock टेबल।
- **Mapper या repository**: जब भी कोई सदस्य लिखा जाता है तो root का वर्ज़न बढ़ाता या जाँचता है।

## संरचना

```mermaid
classDiagram
    class PurchaseOrder {
        +id
        +version
        +customerId
        +creditLimitCents
        +lines
        +addLine()
        +changeQuantity()
        +totalCents()
    }
    class OrderLine {
        +id
        +orderId
        +sku
        +quantity
        +unitPriceCents
    }
    class ShippingAddress {
        +orderId
        +street
        +city
    }
    class PurchaseOrderRepository {
        +load(orderId)
        +save(order)
    }
    PurchaseOrder "1" *-- "many" OrderLine
    PurchaseOrder "1" *-- "1" ShippingAddress
    PurchaseOrderRepository ..> PurchaseOrder : checks and bumps root version
```

`PurchaseOrder` root है और एकमात्र वर्ज़न का मालिक है। `OrderLine` और `ShippingAddress` के अपने कोई वर्ज़न नहीं। repository पूरे समूह को एक ट्रांज़ैक्शन में सहेजता है, root के एक वर्ज़न-जाँचे update से शुरू करते हुए, इसलिए ऑर्डर के किसी भी हिस्से में कोई भी समवर्ती बदलाव save को विफल कर देता है।

## उदाहरण

एक साझा वर्ज़न के साथ सहेजा गया एक ऑर्डर aggregate। repository पहले root वर्ज़न बढ़ाता है, जो बाकी ट्रांज़ैक्शन के लिए root पर एक डेटाबेस पंक्ति lock भी लेता है, फिर पंक्तियाँ लिखता है।

```typescript
// purchase-order.ts
export interface OrderLine {
  id: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export class CreditLimitExceeded extends Error {}

export class PurchaseOrder {
  private constructor(
    readonly id: string,
    readonly version: number,
    readonly creditLimitCents: number,
    private lines: OrderLine[],
  ) {}

  static rehydrate(id: string, version: number, creditLimitCents: number, lines: OrderLine[]): PurchaseOrder {
    return new PurchaseOrder(id, version, creditLimitCents, lines.map((l) => ({ ...l })));
  }

  get orderLines(): readonly OrderLine[] {
    return this.lines;
  }

  totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  addLine(line: OrderLine): void {
    this.lines = [...this.lines, line];
    this.assertWithinCredit();
  }

  changeQuantity(lineId: string, quantity: number): void {
    if (quantity <= 0) throw new Error("quantity must be positive");
    this.lines = this.lines.map((l) => (l.id === lineId ? { ...l, quantity } : l));
    this.assertWithinCredit();
  }

  removeLine(lineId: string): void {
    this.lines = this.lines.filter((l) => l.id !== lineId);
  }

  private assertWithinCredit(): void {
    if (this.totalCents() > this.creditLimitCents) {
      throw new CreditLimitExceeded(`order ${this.id} would exceed its credit limit`);
    }
  }
}
```

```typescript
// purchase-order-repository.ts
import { PurchaseOrder, OrderLine } from "./purchase-order.js";

export interface Tx {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}
export interface Db extends Tx {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export class ConcurrencyConflict extends Error {}

export class PurchaseOrderRepository {
  constructor(private readonly db: Db) {}

  async load(orderId: string): Promise<PurchaseOrder> {
    const head = await this.db.query<{ version: number; creditLimitCents: number }>(
      `SELECT version, credit_limit_cents AS "creditLimitCents" FROM orders WHERE id = $1`,
      [orderId],
    );
    if (!head.rows[0]) throw new Error(`order ${orderId} not found`);
    const lines = await this.db.query<OrderLine>(
      `SELECT id, sku, quantity, unit_price_cents AS "unitPriceCents"
         FROM order_lines WHERE order_id = $1 ORDER BY id`,
      [orderId],
    );
    return PurchaseOrder.rehydrate(orderId, head.rows[0].version, head.rows[0].creditLimitCents, lines.rows);
  }

  /** Saves the whole aggregate. One version guards the header and every line. */
  async save(order: PurchaseOrder): Promise<number> {
    return this.db.transaction(async (tx) => {
      // 1. Check and bump the shared version. This also row-locks the root until commit.
      const bumped = await tx.query<{ version: number }>(
        "UPDATE orders SET version = version + 1, updated_at = now() WHERE id = $1 AND version = $2 RETURNING version",
        [order.id, order.version],
      );
      if (bumped.rowCount !== 1) {
        throw new ConcurrencyConflict(`order ${order.id} changed since version ${order.version}`);
      }

      // 2. Members have no versions of their own: replace the line set wholesale.
      const ids = order.orderLines.map((l) => l.id);
      await tx.query("DELETE FROM order_lines WHERE order_id = $1 AND NOT (id = ANY($2::text[]))", [order.id, ids]);
      for (const l of order.orderLines) {
        await tx.query(
          `INSERT INTO order_lines (id, order_id, sku, quantity, unit_price_cents)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (id) DO UPDATE SET quantity = EXCLUDED.quantity, unit_price_cents = EXCLUDED.unit_price_cents`,
          [l.id, order.id, l.sku, l.quantity, l.unitPriceCents],
        );
      }
      return bumped.rows[0]!.version;
    });
  }
}
```

समस्या खंड के परिदृश्य में उपयोग:

```typescript
// two buyers editing draft order PO-1001 (credit limit $10,000, current total $9,200)
import { ConcurrencyConflict, Db, PurchaseOrderRepository } from "./purchase-order-repository.js";

declare const db: Db; // your connection pool wrapper
const repo = new PurchaseOrderRepository(db);

const linsCopy = await repo.load("PO-1001"); // version 14
const samsCopy = await repo.load("PO-1001"); // version 14

linsCopy.changeQuantity("line-3", 12); // +$500, total $9,700: fine on its own
samsCopy.addLine({ id: "line-12", sku: "TONER-XL", quantity: 1, unitPriceCents: 60_000 }); // +$600, total $9,800

await repo.save(linsCopy); // version 14 -> 15
try {
  await repo.save(samsCopy); // expects 14, finds 15
} catch (err) {
  if (!(err instanceof ConcurrencyConflict)) throw err;
  const fresh = await repo.load("PO-1001"); // total $9,700
  // Reapplying Sam's line now throws CreditLimitExceeded, which is the correct outcome.
}
```

प्रति-पंक्ति वर्ज़न के साथ, दोनों saves सफल हो जाते और ऑर्डर $10,300 पर खड़ा होता। एक साझा वर्ज़न के साथ, दूसरा save विफल होता है, और invariant को वास्तविक वर्तमान स्टेट के विरुद्ध फिर से जाँचा जाता है।

pessimistic रूप के लिए, किसी भी सदस्य को उसके root तक हल करें और root को अपने [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/) manager के ज़रिए lock करें:

```typescript
import type { Tx } from "./purchase-order-repository.js";

async function lockOrderForLine(db: Tx, locks: { acquire(type: string, id: string, owner: string, name: string): Promise<void> }, lineId: string, user: { sessionId: string; name: string }) {
  const { rows } = await db.query<{ orderId: string }>(`SELECT order_id AS "orderId" FROM order_lines WHERE id = $1`, [lineId]);
  if (!rows[0]) throw new Error(`line ${lineId} not found`);
  await locks.acquire("order", rows[0].orderId, user.sessionId, user.name); // one lock covers the whole order
  return rows[0].orderId;
}
```

## कब उपयोग करें

- ऑब्जेक्ट एक समूह बनाते हैं जो एक साथ लोड, संपादित, और सहेजा जाता है, जैसे एक ऑर्डर और उसकी पंक्तियाँ या एक पॉलिसी और उसकी coverages।
- बिज़नेस invariants समूह में कई ऑब्जेक्ट में फैले हैं और एक सुसंगत स्टेट के विरुद्ध जाँचे जाने चाहिए।
- आपको अन्यथा हर बिज़नेस ट्रांज़ैक्शन के लिए कई सूक्ष्म locks चाहिए होते, उनकी लागत और deadlock जोखिम के साथ।
- बच्चा ऑब्जेक्ट अक्सर बनाए और डिलीट किए जाते हैं, इसलिए पंक्ति स्तर पर lock करने को कुछ स्थिर नहीं।
- आपका डोमेन मॉडल पहले से स्पष्ट roots वाले [एग्रीगेट](../एग्रीगेट/) परिभाषित करता है।

## कब उपयोग न करें

- समूह के सदस्य नियमित रूप से अलग लोगों द्वारा स्वतंत्र रूप से संपादित होते हैं, और वे संपादन परस्पर क्रिया नहीं करते। एक मोटा lock हानिरहित समानांतर काम को टकरावों में बदल देता है।
- समूह बहुत बड़ा या खुला है (एक ग्राहक और उसके अब तक के सभी ऑर्डर)। lock एक hot spot बन जाता है जो असंबंधित काम को क्रमबद्ध करता है।
- कोई स्पष्ट root नहीं या ऑब्जेक्ट कई समूहों के हैं। एक अकेला मालिक थोपना मॉडल को विकृत करता है।
- हर ऑब्जेक्ट बिना साझा invariants के एक पूरी तरह स्वतंत्र रिकॉर्ड है। सादा प्रति-पंक्ति [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) सरल है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कई के बजाय प्रति बिज़नेस ट्रांज़ैक्शन एक lock या वर्ज़न। | कम समवर्तिता: एक समूह के भीतर असंबंधित संपादन अब टकराते हैं। |
| समूह में invariants संरक्षित हैं। | एक सदस्य में हर लेखन को root को छूना होगा, एक लेखन जोड़ते हुए। |
| समूह के भीतर कोई lock-क्रम deadlocks नहीं। | सदस्यों को अपना root खोजने का एक सस्ता तरीका चाहिए। |
| बच्चों के inserts और deletes कवर हैं। | समूह सीमाएँ चुनना एक डिज़ाइन निर्णय है जिसे ग़लत करना आसान है। |
| DDD aggregate सीमाओं से मेल खाता है। | एक बड़ा समूह एक प्रतिस्पर्धा hot spot बन जाता है। |

केंद्रीय तनाव सूक्ष्मता है। सूक्ष्म locks अधिकतम समवर्तिता देते हैं और उन टकरावों को चूकते हैं जो केवल ऑब्जेक्ट के पार दिखते हैं; मोटे locks उन टकरावों को पकड़ते हैं और उस काम को क्रमबद्ध करते हैं जिसे इसकी ज़रूरत नहीं थी। सही सूक्ष्मता बिज़नेस नियमों की संगति सीमा है। अगर एक invariant सीमा पार करता है, तो समूह बहुत छोटा है; अगर उपयोगकर्ता असंबंधित सदस्यों पर लगातार टकराते हैं, तो यह बहुत बड़ा है। aggregate डिज़ाइन और lock डिज़ाइन एक ही निर्णय हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर सदस्य बदलाव पर root बढ़ाएँ।** सबसे आम बग एक कोड रास्ता है जो root के वर्ज़न को छुए बिना सीधे एक पंक्ति अपडेट करता है। सभी लेखनों को aggregate के repository से route करें, या इसे एक [इम्प्लिसिट लॉक](../इम्प्लिसिट-लॉक/) में लागू करें।
- **साझा वर्ज़न ऑब्जेक्ट।** आशावादी रूप का PoEAA संस्करण हर सदस्य द्वारा संदर्भित एक साझा वर्ज़न ऑब्जेक्ट उपयोग करता है, एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) के ज़रिए प्रति session एक बार लोड। root पंक्ति पर एक वर्ज़न कॉलम सबसे सरल रिलेशनल समकक्ष है।
- **कुछ न बदलने पर भी वर्ज़न जाँचें?** अगर बिज़नेस ट्रांज़ैक्शन समूह के आधार पर उसे लिखे बिना एक निर्णय लेता है, तो फिर भी root वर्ज़न बढ़ाएँ (JPA इसे forced increment कहता है) या असंगत पठन पहचानने के लिए commit ट्रांज़ैक्शन में इसे फिर से पढ़ें।
- **समूह छोटे रखें।** Evans और Vernon दोनों छोटे aggregates की सलाह देते हैं। एक छोटा समूह invariants छोड़े बिना आपको सूक्ष्म locks देता है।
- **बच्चों को आश्रितों के रूप में मैप करें।** [डिपेंडेंट मैपिंग](../डिपेंडेंट-मैपिंग/) उन सदस्यों के लिए उपयुक्त है जिनकी समूह के बाहर कोई पहचान नहीं, और “save पर बच्चों को बदलो” को सीधा बनाता है।
- **टेस्टिंग।** एक ही aggregate की दो कॉपियों के साथ एक टेस्ट लिखें जो अलग सदस्य बदलती हैं, और assert करें कि दूसरा save विफल होता है।

## ज्ञात उपयोग

- Hibernate जैसे Jakarta Persistence (JPA) प्रदाता `OPTIMISTIC_FORCE_INCREMENT` lock मोड देते हैं, जो एक root entity का वर्ज़न बढ़ाने के लिए उपयोग होता है जब केवल उसके बच्चे बदले।
- domain-driven design कार्यान्वयन आमतौर पर aggregate root पर एक अकेला वर्ज़न रखते हैं और बच्चा entities को उससे कवर मानते हैं, जो इस पैटर्न का साझा-वर्ज़न रूप है।
- Azure Cosmos DB जैसे दस्तावेज़ डेटाबेस एक aggregate को एक `ETag` वाले एक दस्तावेज़ के रूप में संग्रहीत करते हैं, जो उसके किसी भी हिस्से में हर लेखन को एक coarse-grained आशावादी जाँच बनाता है।
- रिलेशनल डेटाबेस इंजन पंक्ति locks के ऊपर टेबल और पेजों पर intention locks उपयोग करते हैं, multiple-granularity locking का सिस्टम-ट्रांज़ैक्शन रूप।

## संबंधित पैटर्न

- [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/): प्रति-रिकॉर्ड क्रियाविधि; Coarse-Grained Lock इसे एक साझा वर्ज़न तक चौड़ा करता है।
- [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/): प्रति-रिकॉर्ड क्रियाविधि; Coarse-Grained Lock इसे एक root lock तक चौड़ा करता है।
- [इम्प्लिसिट लॉक](../इम्प्लिसिट-लॉक/): सुनिश्चित करता है कि हर सदस्य लेखन समूह के lock से होकर जाए।
- [एग्रीगेट](../एग्रीगेट/): domain-driven design अवधारणा जो स्वाभाविक lock समूह परिभाषित करती है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): पूरे समूह को एक ट्रांज़ैक्शन में commit करता है और root वर्ज़न जाँच चलाता है।
- [डिपेंडेंट मैपिंग](../डिपेंडेंट-मैपिंग/): उन बच्चों को मैप करता है जो अपने root के साथ जीते और मरते हैं।
- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): सुनिश्चित करता है कि हर सदस्य वही साझा वर्ज़न ऑब्जेक्ट देखे।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 16, “Offline Concurrency Patterns”, जहाँ David Rice और Matt Foemmel Coarse-Grained Lock का वर्णन करते हैं। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Coarse Grained Lock”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/coarseGrainedLock.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। अध्याय 6 Aggregates और उनकी संगति सीमाएँ प्रस्तुत करता है।
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। अध्याय 10, “Aggregates”, छोटे aggregates और समवर्तिता कवर करता है।
- Jim Gray, Raymond A. Lorie, Gianfranco R. Putzolu और Irving L. Traiger, “Granularity of Locks and Degrees of Consistency in a Shared Data Base”, 1976। multiple-granularity locking का उद्गम।
- Hibernate ORM User Guide, “Locking”। <https://docs.jboss.org/hibernate/orm/6.4/userguide/html_single/Hibernate_User_Guide.html>
- Microsoft, “Handling Concurrency Conflicts”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- Wikipedia, “Multiple granularity locking”। <https://en.wikipedia.org/wiki/Multiple_granularity_locking>
