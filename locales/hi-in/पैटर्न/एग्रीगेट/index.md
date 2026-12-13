---
title: एग्रीगेट
slug: एग्रीगेट
category: domain-driven-design
kind: pattern
summary: entities और value objects को एक समूह में रखें जिसकी एक root हो जो उसके अपरिवर्तनीयों की रक्षा करती है और जिसे एक अकेली इकाई के रूप में load, बदला, और सहेजा जाता है।
aliases:
  - एग्रीगेट
  - समुच्चय
  - एग्रीगेट रूट
  - संगति सीमा
  - Aggregate
  - Aggregate Root
  - Consistency Boundary
tags:
  - domain-modeling
  - tactical-design
  - consistency
  - transactions
related:
  - एंटिटी
  - वैल्यू-ऑब्जेक्ट
  - रिपॉज़िटरी
  - डोमेन-इवेंट
  - फ़ैक्टरी
  - ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल
  - सागा
  - ट्रांज़ैक्शनल-आउटबॉक्स
---
# एग्रीगेट

## सारांश

एक aggregate [एंटिटी](../एंटिटी/) और [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) का एक समूह है जिसे डेटा बदलावों के लिए एक इकाई माना जाता है। एक entity aggregate root है: बाहरी कोड केवल root के संदर्भ रख सकता है, और हर बदलाव उसके ज़रिए जाता है, ताकि root उन नियमों को लागू कर सके जो समूह में हमेशा सत्य होने चाहिए। हर transaction एक aggregate बदलता है, और aggregates एक-दूसरे को पहचान द्वारा संदर्भित करते हैं।

## अन्य नाम

एग्रीगेट रूट (Aggregate Root; सख़्ती से, root प्रवेश entity है, और aggregate पूरा समूह है)। संगति सीमा (Consistency Boundary), जो इसके उद्देश्य का वर्णन करती है। इसे [एग्रीगेटर](../एग्रीगेटर/) messaging पैटर्न से, जो संबंधित संदेशों को जोड़ता है, या SQL में `SUM` जैसे aggregate फ़ंक्शनों से भ्रमित न करें।

## उद्देश्य

उन objects के समूहों के चारों ओर स्पष्ट सीमाएँ परिभाषित करें जिन्हें साथ संगत होना चाहिए, ताकि [invariants](https://en.wikipedia.org/wiki/Class_invariant) एक जगह लागू हों, transactions छोटे रहें, और समवर्ती उपयोगकर्ता एक-दूसरे के बदलावों को दूषित न करें।

## समस्या

एक कंपनी का ख़रीद सिस्टम कई कर्मचारियों को एक ही purchase order संपादित करने देता है। हर ऑर्डर में पंक्तियाँ (एक part, एक मात्रा, एक मूल्य) और एक स्वीकृत ख़र्च सीमा है। नियम सरल है: पंक्तियों का कुल कभी भी स्वीकृत सीमा से अधिक नहीं होना चाहिए।

कोड `PurchaseOrder` और `OrderLine` को अलग objects के रूप में मॉडल करता है, हर एक अपने आप load और सहेजा जाता है, और सीमा जाँच उस controller में चलती है जो एक पंक्ति जोड़ता है। Alice ऑर्डर PO-881 खोलती है, सीमा $5,000, वर्तमान कुल $4,200, और एक $500 पंक्ति जोड़ती है। उसी क्षण, Bob वही ऑर्डर खोलता है और एक मौजूदा पंक्ति पर मात्रा बदलता है, $600 जोड़ते हुए। हर जाँच वही देखकर सफल होती है जो हर व्यक्ति ने देखा। दोनों saves सफल होते हैं, क्योंकि उन्होंने अलग पंक्तियाँ लिखीं। ऑर्डर का कुल अब $5,300 है और किसी ने अपने आप कोई नियम नहीं तोड़ा।

उसी codebase में एक दूसरी, विपरीत विफलता है। “सुरक्षित” होने के लिए, एक और टीम ने `Supplier` को उसके साथ कभी रखे गए हर purchase order की एक सूची रखवाई, सभी साथ load होते हुए। किसी भी ऑर्डर को सहेजना अब supplier पंक्ति lock करता है, और महीने के अंत में, ख़रीदार उन supplier records पर एक-दूसरे की प्रतीक्षा करते time out होते हैं जिन्हें वे कभी बदलना नहीं चाहते थे।

तो सिस्टम की सीमाएँ एक साथ बहुत छोटी (ऑर्डर और पंक्तियों में फैला एक अपरिवर्तनीय सुरक्षित नहीं) और बहुत बड़ी (असंबंधित ऑर्डर एक supplier पर विवाद करते हैं) हैं। इसमें जो कमी है वह एक जान-बूझकर निर्णय है कि किन objects को साथ बदलना चाहिए और किन्हें नहीं।

## संदर्भ और प्रभावी कारक

- **कुछ नियम कई objects में फैले होते हैं।** “पंक्तियों का कुल सीमा के भीतर” में ऑर्डर और उसकी सभी पंक्तियाँ शामिल हैं।
- **समवर्तिता वास्तविक है।** कई उपयोगकर्ता और प्रक्रियाएँ एक साथ डेटा बदलती हैं; बासी reads के विरुद्ध जाँचें झूठ बोलती हैं।
- **बड़े transactions चोट पहुँचाते हैं।** कई objects को साथ lock या version करना भार के तहत विवाद, deadlocks, और विफल saves का कारण बनता है।
- **object graphs भटकने को आमंत्रित करते हैं।** अगर हर object हर दूसरे तक navigate कर सकता है, तो कोई भी बदलाव कुछ भी छू सकता है, और किसी चीज़ का स्पष्ट स्वामी नहीं।
- **हर नियम का तुरंत सत्य होना ज़रूरी नहीं।** कई cross-object नियम उसी transaction के बजाय सेकंडों में संतुष्ट हो सकते हैं, और व्यवसाय अक्सर उससे ठीक है।
- **वितरण दाँव बढ़ाता है।** कई डेटाबेस या सर्विसों वाले एक सिस्टम में, हर चीज़ पर कोई सस्ता transaction नहीं; [Pat Helland का तर्क](https://www.cidrdb.org/cidr2007/papers/cidr07p15.pdf) देखें कि स्केलेबल सिस्टमों को ऐसी सीमाओं के भीतर काम करना होगा।

## समाधान

entities और value objects को aggregates में समूहित करें और हर एक के चारों ओर सीमाएँ परिभाषित करें। हर aggregate की root होने के लिए एक entity चुनें, और बाहरी objects को केवल root के संदर्भ रखने दें। सीमा के भीतर, हर operation के अंत में सभी अपरिवर्तनीय लागू करें। पूरे aggregates को persist और पुनः प्राप्त करें, प्रति aggregate root एक [रिपॉज़िटरी](../रिपॉज़िटरी/) के ज़रिए।

Vaughn Vernon के “Effective Aggregate Design” ने इसे चार व्यावहारिक नियमों में बदला:

1. **सच्चे अपरिवर्तनीयों को संगति सीमाओं में मॉडल करें।** सीमा उसके चारों ओर खींची जाती है जो हर transaction के अंत में संगत होना चाहिए, उसके चारों ओर नहीं जो अवधारणात्मक रूप से किसी चीज़ का “हिस्सा” है।
2. **छोटे aggregates डिज़ाइन करें।** अधिकांश aggregates एक root entity और कुछ value objects हैं। बड़े समूह विवाद करते हैं और धीरे load होते हैं।
3. **दूसरे aggregates को पहचान द्वारा संदर्भित करें।** एक `PurchaseOrder` एक `SupplierId` रखता है, एक `Supplier` object नहीं। यह सीमाओं को स्पष्ट रखता है और aggregates को अलग भंडारों में रहने देता है।
4. **सीमा के बाहर अंततः संगति उपयोग करें।** एक transaction एक aggregate संशोधित करता है। जब एक बदलाव को कहीं और बदलाव करवाने हों, तो एक [डोमेन इवेंट](../डोमेन-इवेंट/) प्रकाशित करें और दूसरे aggregate को एक अलग transaction में अपडेट करें।

प्रतिभागी हैं:

- **Aggregate root**: वैश्विक पहचान वाली एक entity, बदलावों के लिए एकमात्र प्रवेश बिंदु, और अपरिवर्तनीयों की संरक्षक।
- **आंतरिक entities**: aggregate के लिए स्थानीय पहचान रखती हैं (PO-881 की पंक्ति 3), और संशोधन के लिए कभी बाहर नहीं दी जातीं।
- **Value objects**: धन राशियों और मात्राओं जैसे अपरिवर्तनीय हिस्से।
- **Repository**: पूरे aggregate को परमाणु रूप से load और सहेजती है, आमतौर पर [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/) के लिए एक version संख्या के साथ।
- **Domain events**: उन बदलावों की घोषणा करते हैं जिन पर दूसरे aggregates या संदर्भ प्रतिक्रिया करते हैं।

## संरचना

```mermaid
classDiagram
    direction LR
    class PurchaseOrder {
        <<aggregate root>>
        +PurchaseOrderId id
        +SupplierId supplierId
        -Money approvedLimit
        -int version
        +addLine(partNumber, quantity, unitPrice)
        +changeQuantity(lineNo, quantity)
        +submit()
        -assertWithinLimit()
    }
    class OrderLine {
        <<entity>>
        +int lineNo
        +string partNumber
        +int quantity
        +Money unitPrice
    }
    class Money {
        <<value object>>
    }
    class Supplier {
        <<separate aggregate root>>
        +SupplierId id
    }
    PurchaseOrder "1" *-- "many" OrderLine
    OrderLine --> Money
    PurchaseOrder ..> Supplier : references by id only
```

`PurchaseOrder` अपनी पंक्तियों का स्वामी है; बाहर का कुछ भी root के अलावा एक `OrderLine` तक नहीं पहुँच सकता। कुल को प्रभावित कर सकने वाला हर operation root से चलता है, जो लौटने से पहले सीमा जाँचता है। supplier ID द्वारा संदर्भित एक अलग aggregate है, इसलिए एक ऑर्डर बदलना कभी supplier को load या lock नहीं करता। `version` field repository को उसी ऑर्डर के समवर्ती saves पहचानने देता है।

## उदाहरण

```typescript
export class Money {
  private constructor(readonly cents: number, readonly currency: string) {}
  static of(cents: number, currency = "USD"): Money {
    if (!Number.isInteger(cents)) throw new Error("Money must be whole cents");
    return new Money(cents, currency);
  }
  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }
  times(quantity: number): Money {
    return new Money(this.cents * quantity, this.currency);
  }
  greaterThan(other: Money): boolean {
    return this.cents > other.cents;
  }
}

class OrderLine {
  constructor(
    readonly lineNo: number,
    readonly partNumber: string,
    private _quantity: number,
    readonly unitPrice: Money,
  ) {}
  get quantity(): number { return this._quantity; }
  get subtotal(): Money { return this.unitPrice.times(this._quantity); }
  // Only the root calls this; the class is not exported.
  setQuantity(quantity: number): void { this._quantity = quantity; }
}

export class LimitExceededError extends Error {
  constructor(orderId: string, total: Money, limit: Money) {
    super(`Purchase order ${orderId} would total ${total.cents} cents, over its limit of ${limit.cents}`);
    this.name = "LimitExceededError";
  }
}

export type PurchaseOrderEvent =
  | { type: "PurchaseOrderSubmitted"; orderId: string; supplierId: string; totalCents: number };

type Status = "draft" | "submitted";

export interface PurchaseOrderView {
  id: string;
  supplierId: string;
  status: Status;
  totalCents: number;
  lines: ReadonlyArray<{ lineNo: number; partNumber: string; quantity: number; unitPriceCents: number }>;
}

export class PurchaseOrder {
  private readonly lines: OrderLine[] = [];
  private status: Status = "draft";
  private readonly events: PurchaseOrderEvent[] = [];

  constructor(
    readonly id: string,
    readonly supplierId: string, // a reference by identity, not a Supplier object
    private readonly approvedLimit: Money,
    public version = 0,
  ) {}

  addLine(partNumber: string, quantity: number, unitPrice: Money): void {
    this.ensureDraft();
    if (quantity <= 0) throw new Error("Quantity must be positive");
    const lineNo = this.lines.length + 1;
    this.lines.push(new OrderLine(lineNo, partNumber, quantity, unitPrice));
    this.assertWithinLimit(() => this.lines.pop());
  }

  changeQuantity(lineNo: number, quantity: number): void {
    this.ensureDraft();
    const line = this.lines.find((l) => l.lineNo === lineNo);
    if (!line) throw new Error(`No line ${lineNo} on ${this.id}`);
    if (quantity <= 0) throw new Error("Quantity must be positive");
    const previous = line.quantity;
    line.setQuantity(quantity);
    this.assertWithinLimit(() => line.setQuantity(previous));
  }

  submit(): void {
    this.ensureDraft();
    if (this.lines.length === 0) throw new Error("Cannot submit an empty purchase order");
    this.status = "submitted";
    this.events.push({ type: "PurchaseOrderSubmitted", orderId: this.id, supplierId: this.supplierId, totalCents: this.total.cents });
  }

  get total(): Money {
    return this.lines.reduce((sum, line) => sum.add(line.subtotal), Money.of(0, this.approvedLimit.currency));
  }

  // Outsiders get a read-only view, never the internal OrderLine objects.
  view(): PurchaseOrderView {
    return {
      id: this.id, supplierId: this.supplierId, status: this.status, totalCents: this.total.cents,
      lines: this.lines.map((l) => ({ lineNo: l.lineNo, partNumber: l.partNumber, quantity: l.quantity, unitPriceCents: l.unitPrice.cents })),
    };
  }

  pullEvents(): PurchaseOrderEvent[] {
    return this.events.splice(0, this.events.length);
  }

  private assertWithinLimit(undo: () => void): void {
    const total = this.total;
    if (total.greaterThan(this.approvedLimit)) {
      undo(); // leave the aggregate exactly as it was
      throw new LimitExceededError(this.id, total, this.approvedLimit);
    }
  }

  private ensureDraft(): void {
    if (this.status !== "draft") throw new Error(`Purchase order ${this.id} is ${this.status}`);
  }
}
```

repository पूरे aggregate को एक version जाँच के साथ सहेजती है। यही Alice और Bob की होड़ को एक मौन नियम उल्लंघन के बजाय एक साफ़ संघर्ष में बदलता है।

```typescript
export class ConcurrencyConflictError extends Error {}

export interface PurchaseOrderRepository {
  findById(id: string): Promise<PurchaseOrder | undefined>;
  // Saves root, lines, and pending events atomically if the stored version still equals order.version.
  save(order: PurchaseOrder): Promise<void>;
}

export class AddLineHandler {
  constructor(private readonly orders: PurchaseOrderRepository) {}

  async handle(cmd: { orderId: string; partNumber: string; quantity: number; unitPriceCents: number }): Promise<void> {
    const order = await this.orders.findById(cmd.orderId);
    if (!order) throw new Error(`Unknown purchase order ${cmd.orderId}`);
    order.addLine(cmd.partNumber, cmd.quantity, Money.of(cmd.unitPriceCents));
    await this.orders.save(order); // one aggregate per transaction
  }
}

// What happens to Alice and Bob now:
// 1. Both load PO-881 at version 7 (total $4,200, limit $5,000).
// 2. Alice adds a $500 line; the root checks $4,700 <= $5,000 and her save moves it to version 8.
// 3. Bob raises a quantity by $600; his in-memory check passes against version 7,
//    but save() finds version 8 in storage and throws ConcurrencyConflictError.
// 4. Bob's client reloads (total $4,700) and retries: the root now rejects $5,300 with LimitExceededError.
```

submission पर प्रतिक्रिया aggregate के बाहर होती है। `PurchaseOrderSubmitted` सुनने वाला एक handler supplier के खुले-प्रतिबद्धता आँकड़े को अपने transaction में अपडेट करता है। अगर supplier update विफल होता है, तो उसे पुनः प्रयास किया जाता है; purchase order उसकी प्रतीक्षा नहीं करता, और वह कभी supplier को lock नहीं करता।

```typescript
interface SupplierRepository {
  findById(id: string): Promise<{ recordCommitment(cents: number, orderId: string): void } | undefined>;
  save(supplier: unknown): Promise<void>;
}

export async function onPurchaseOrderSubmitted(
  event: Extract<PurchaseOrderEvent, { type: "PurchaseOrderSubmitted" }>,
  suppliers: SupplierRepository,
): Promise<void> {
  const supplier = await suppliers.findById(event.supplierId);
  if (!supplier) return;
  supplier.recordCommitment(event.totalCents, event.orderId); // idempotent per orderId
  await suppliers.save(supplier);
}
```

production में आप events को ऑर्डर के उसी transaction में संग्रहीत करेंगे, एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) का उपयोग करते हुए, ताकि अगर प्रक्रिया सहेजने और प्रकाशित करने के बीच crash हो तो एक event कभी न खोए।

## कब उपयोग करें

- आपके पास ऐसे अपरिवर्तनीयों के साथ एक [डोमेन मॉडल](../डोमेन-मॉडल/) है जो कई objects में फैले हैं और हर बदलाव के बाद सत्य होने चाहिए।
- कई उपयोगकर्ता या प्रक्रियाएँ एक ही व्यावसायिक objects को समवर्ती रूप से संशोधित करती हैं।
- आपको स्पष्ट नियम चाहिए कि एक transaction क्या छू सकता है, विशेष रूप से जैसे-जैसे सिस्टम बढ़ता है या वितरित होता है।
- आप चाहते हैं कि हर repository, event stream, या सर्विस डेटा की सुपरिभाषित इकाइयों की स्वामी हो। aggregates [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) streams के लिए स्वाभाविक इकाई हैं।
- object graphs इतने जुड़ गए हैं कि कोई भी बदलाव आधे डेटाबेस को load और lock करता प्रतीत होता है।

## कब उपयोग न करें

- बिना cross-object अपरिवर्तनीयों वाली सरल CRUD screens के लिए; एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) या [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) कम औपचारिकता है।
- read मॉडलों, रिपोर्टों, और search के लिए। उन्हें सीधे query करें, या [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) के साथ projections बनाएँ; सूचियाँ दिखाने के लिए aggregates load करना धीमा और व्यर्थ है।
- जब एक नियम को वास्तव में एक साथ कई instances पर सत्य होना है (उदाहरण के लिए, “usernames वैश्विक रूप से अद्वितीय हैं”) और आप उसे एक विशाल aggregate में बाध्य करने की कोशिश करते हैं। एक डेटाबेस बाधा, एक आरक्षण aggregate, या एक समर्पित जाँच के साथ एक [डोमेन सर्विस](../डोमेन-सर्विस/) उपयोग करें।
- जब व्यवसाय संबंधित बदलावों के बीच कोई देरी सहन नहीं कर सकता और वे बदलाव एक सीमा साझा नहीं कर सकते। मॉडल पर फिर से विचार करें या जानते हुए एक बड़ी सीमा स्वीकार करें, यह दिखावा करने के बजाय कि छोटे aggregates मुफ़्त हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अपरिवर्तनीय ठीक एक जगह लागू होते हैं | सीमाएँ चुनना कठिन है और ग़लतियाँ पूर्ववत करने में महँगी हैं |
| कम विवाद के साथ छोटे, पूर्वानुमेय transactions | cross-aggregate नियम अंततः संगत बनते हैं |
| persistence, caching, events, और sharding के लिए स्पष्ट इकाई | प्रबंधित करने के लिए अधिक events, handlers, और विफलता मोड |
| समवर्ती संपादन डेटा दूषित करने के बजाय ज़ोर से विफल होते हैं | कुछ queries को navigation के बजाय projections चाहिए |
| सीमाएँ सर्विसों और डेटाबेस पर अच्छी तरह map होती हैं | समृद्ध object graphs के अभ्यस्त developers ID संदर्भों को अटपटा पाते हैं |

केंद्रीय तनाव संगति और समवर्तिता के बीच है। एक बड़ा aggregate अधिक नियमों को परमाणु रूप से लागू कर सकता है, लेकिन यह अधिक बार load होता है, अधिक बार lock होता है, और अधिक बार संघर्ष करता है। एक छोटा aggregate स्केल होता है और तेज़ रहता है, लेकिन नियमों को events और क्षतिपूर्तियों के साथ अंततः संगति में धकेलता है। Vernon की सलाह है कि छोटे से शुरू करें और एक सीमा को केवल तब बढ़ाएँ जब एक सच्चा अपरिवर्तनीय इसकी माँग करे, और domain विशेषज्ञों से पूछें कि एक cross-aggregate नियम को वास्तव में कितनी जल्दी संतुष्ट होना है। उत्तर अक्सर “कुछ मिनटों के भीतर ठीक है” होता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले अपरिवर्तनीय खोजें।** पूछें “हर एक बदलाव के बाद क्या सत्य होना चाहिए?” वे नियम, और केवल वे, सीमा परिभाषित करते हैं।
- **आंतरिक को निजी रखें।** आंतरिक entity classes export न करें या परिवर्तनशील संग्रह न लौटाएँ। प्रतियाँ या read-only views लौटाएँ।
- **प्रति aggregate root एक repository।** कोई `OrderLineRepository` नहीं है।
- **root को version करें।** aggregate के किसी भी हिस्से के हर save पर एक version बढ़ाएँ, और उसे जाँचें, ताकि पंक्तियों के बदलाव भी सही ढंग से संघर्ष करें।
- **विफलता पर aggregate को मान्य छोड़ें।** उत्परिवर्तन से पहले मान्य करें, या उदाहरण की तरह पूर्ववत करें, ताकि एक thrown त्रुटि कभी memory में आधी-लागू स्थिति न छोड़े।
- **events के साथ aggregates में समन्वय करें।** सरल प्रतिक्रियाओं के लिए handlers और क्षतिपूर्ति के साथ बहु-चरण workflows के लिए एक [सागा](../सागा/) या [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) उपयोग करें।
- **आकार पर नज़र रखें।** हज़ारों बच्चों वाले aggregates (एक post पर सभी टिप्पणियाँ, एक खाते पर सभी लेनदेन) आमतौर पर एक अनुपस्थित aggregate का संकेत देते हैं। बच्चों को parent को ID द्वारा संदर्भित करने वाले अपने aggregates के रूप में मॉडल करें।
- **इसे [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) से भ्रमित न करें।** एक unit of work एक व्यावसायिक transaction के भीतर बदलाव ट्रैक करता है; aggregate परिभाषित करता है कि उस transaction को क्या बदलने की अनुमति होनी चाहिए।

## ज्ञात उपयोग

- एवन्स का *Domain-Driven Design* aggregate अपरिवर्तनीयों को दर्शाने के लिए एक स्वीकृत सीमा और line items वाला एक purchase order, और सीमाओं के लिए cargo shipping उदाहरण उपयोग करता है।
- वर्नन के “Effective Aggregate Design” निबंध और *Implementing Domain-Driven Design* यह दिखाने के लिए एक Scrum product backlog उपयोग करते हैं कि बड़े aggregates समवर्तिता के तहत क्यों विफल होते हैं।
- इवेंटस्टोरडीबी (अब KurrentDB) जैसे event-sourcing डेटाबेस प्रति aggregate instance streams व्यवस्थित करते हैं, और Axon Framework (Java) जैसे frameworks अपना command मॉडल aggregates के इर्द-गिर्द बनाते हैं।
- माइक्रोसॉफ़्ट का eShopOnContainers संदर्भ application अपनी ordering microservice में order items के साथ `Order` को एक aggregate root के रूप में मॉडल करता है।

## संबंधित पैटर्न

- [एंटिटी](../एंटिटी/): root और पहचान वाले कोई भी आंतरिक objects।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): अपरिवर्तनीय हिस्से जो aggregates को छोटा और सुरक्षित बनाते हैं।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): पूरे aggregates load और सहेजती है, प्रति root एक repository।
- [फ़ैक्टरी](../फ़ैक्टरी/): जटिल aggregates को एक मान्य प्रारंभिक स्थिति में बनाता है।
- [डोमेन इवेंट](../डोमेन-इवेंट/): aggregates उन बदलावों की घोषणा कैसे करते हैं जिन पर दूसरे प्रतिक्रिया करते हैं।
- [ऑप्टिमिस्टिक कॉनकरेंसी कंट्रोल](../ऑप्टिमिस्टिक-कॉनकरेंसी-कंट्रोल/): उसी aggregate के समवर्ती saves पहचानता है।
- [सागा](../सागा/): कई aggregates या सर्विसों में लंबे चलने वाले कार्य का समन्वय करता है।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): एक aggregate के events को उसके स्थिति बदलाव के साथ विश्वसनीय रूप से प्रकाशित करता है।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 6, “The Life Cycle of a Domain Object”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon, “Effective Aggregate Design”, भाग I से III, 2011। <https://www.dddcommunity.org/library/vernon_2011/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 10, “Aggregates”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler, “DDD_Aggregate”, martinfowler.com, 2013। <https://martinfowler.com/bliki/DDD_Aggregate.html>
- Pat Helland, “Life beyond Distributed Transactions: an Apostate's Opinion”, Conference on Innovative Data Systems Research (CIDR), 2007। <https://www.cidrdb.org/cidr2007/papers/cidr07p15.pdf>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Microsoft, “Design a microservice domain model”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft, “Using tactical DDD to design microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021।
