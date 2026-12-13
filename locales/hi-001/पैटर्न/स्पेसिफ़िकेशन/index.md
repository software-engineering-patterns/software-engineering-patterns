---
title: स्पेसिफ़िकेशन
slug: स्पेसिफ़िकेशन
category: object-oriented-design
kind: pattern
summary: “क्या यह ऑब्जेक्ट योग्य है?” का उत्तर देने वाले एक बिज़नेस नियम को उसके अपने ऑब्जेक्ट में लपेटें, ताकि नियम को नाम दिया जा सके, and, or और not से जोड़ा जा सके, और जाँचने, क्वेरी करने और बनाने के लिए पुनः उपयोग किया जा सके।
aliases:
  - स्पेसिफ़िकेशन ऑब्जेक्ट
  - क्राइटेरिया
  - Specification object
  - Criteria
tags:
  - domain-driven-design
  - business-rules
  - predicates
  - composition
related:
  - कंपोज़िट
  - इंटरप्रेटर
  - क्वेरी-ऑब्जेक्ट
  - रिपॉज़िटरी
  - स्ट्रैटेजी
  - वैल्यू-ऑब्जेक्ट
  - रूल्स-इंजन
  - विज़िटर
---
# स्पेसिफ़िकेशन

## सारांश

एक स्पेसिफ़िकेशन एक छोटा ऑब्जेक्ट है जिसे एक प्रश्न का उत्तर देना है: क्या यह उम्मीदवार नियम को संतुष्ट करता है? यह “उसी दिन भेजने के योग्य ऑर्डर” जैसे एक बिज़नेस नियम को सर्विस, क्वेरी और स्क्रीन में कॉपी किए गए एक बूलियन एक्सप्रेशन के बजाय एक नामित, टेस्ट योग्य चीज़ में बदल देता है। स्पेसिफ़िकेशन `and`, `or` और `not` से जुड़ते हैं, इसलिए जटिल नियम सरल नियमों से बनते हैं, और वही नियम मेमोरी में एक ऑब्जेक्ट को सत्यापित कर सकता है, भंडारण से मेल खाने वाले ऑब्जेक्ट चुन सकता है, या वर्णन कर सकता है कि एक नया ऑब्जेक्ट कैसा दिखना चाहिए।

## अन्य नाम

स्पेसिफ़िकेशन ऑब्जेक्ट (Specification object)। कई लाइब्रेरी और क्वेरी API इसी विचार को क्राइटेरिया (Criteria) कहते हैं (उदाहरण के लिए Hibernate का Criteria API और Doctrine की `Criteria` क्लास), हालाँकि वे आमतौर पर [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/) के क़रीब हैं क्योंकि वे डोमेन नियमों के बजाय डेटाबेस क्वेरी का वर्णन करते हैं।

## उद्देश्य

किसी उम्मीदवार से मेल खाने के तरीके के कथन को स्वयं उम्मीदवार से और मेल का उपयोग करने वाले कोड से अलग करना। हर बिज़नेस नियम को डोमेन से एक नाम देना, उसे एक प्रथम-श्रेणी वैल्यू बनाना जिसे इधर-उधर पास और जोड़ा जा सके, और नियम की एक परिभाषा का हर उस जगह उपयोग करना जहाँ वह लागू होता है।

## समस्या

एक ऑनलाइन रिटेलर के लिए एक वेयरहाउस प्रबंधन सिस्टम की कल्पना करें। व्यवसाय उन ऑर्डर के लिए उसी दिन भेजने का वादा करता है जिनका भुगतान हो चुका है, जो दोपहर 2 बजे की समय-सीमा से पहले दिए गए, जो संयुक्त राज्य अमेरिका या कनाडा भेजे जा रहे हैं, और जिनमें ख़तरनाक आइटम नहीं हैं (जिन्हें विशेष संचालन चाहिए और जो एक अलग ट्रक पर जाते हैं)।

वह नियम कम से कम चार जगहों पर दिखता है। चेकआउट पेज एक “आज भेजा जाएगा” बैज दिखाता है। एक शेड्यूल किया गया जॉब दोपहर 2:05 बजे डेटाबेस से सभी योग्य ऑर्डर खींचता है और उन्हें पिकिंग टीम को सौंपता है। पैकिंग स्टेशन लेबल प्रिंट करने से पहले एक ऑर्डर की दोबारा जाँच करता है, क्योंकि एक ऑर्डर पिक होने के बाद रद्द या संपादित हो सकता है। और ग्राहक सपोर्ट डैशबोर्ड ऑर्डर को उसी तरह फ़िल्टर करता है ताकि एजेंट “मेरा आज क्यों नहीं भेजा गया?” का उत्तर दे सकें।

पहले संस्करण में, हर जगह की अपनी कॉपी है:

```typescript
// checkout badge
const shipsToday = order.status === "paid" && order.placedAt < cutoff && ["US", "CA"].includes(order.shippingCountry) && !order.hasHazardousItems;

// nightly job
const rows = await db.query("SELECT * FROM orders WHERE status = 'paid' AND placed_at < ? AND shipping_country IN ('US','CA')", [cutoff]);
```

बग पकड़ें: SQL संस्करण ख़तरनाक-आइटम शर्त भूल गया। किसी ने ध्यान नहीं दिया जब तक लिथियम बैटरी का एक पैलेट गलत ट्रक पर नहीं दिखा। फिर मार्केटिंग एक नियम जोड़ती है कि गोल्ड-स्तर के ग्राहकों को शाम 4 बजे तक उसी दिन भेजना मिलता है, और बदलाव तीन टीमों द्वारा लिखी चार फ़ाइलों में करना पड़ता है, SQL कॉपी बाकी से अलग भाषा में। नियम व्यवसाय में मौजूद है, हर कोई उसके बारे में नाम से बात करता है, और फिर भी कोड में कोई एक जगह नहीं जो बताए कि वह क्या है।

## संदर्भ और प्रभावी कारक

- **डोमेन में नियमों के नाम हैं।** लोग “उसी दिन योग्य”, “अतिदेय इनवॉइस” या “उच्च-जोखिम भुगतान” कहते हैं। केवल अनाम बूलियन एक्सप्रेशन वाला कोड वह शब्दावली खो देता है, जिसे [डोमेन-ड्रिवन डिज़ाइन](https://en.wikipedia.org/wiki/Domain-driven_design) सर्वव्यापी भाषा कहता है।
- **नियम अलग भूमिकाओं में पुनः उपयोग होते हैं।** वही नियम एक ऑब्जेक्ट को सत्यापित करता है, भंडारण से कई ऑब्जेक्ट चुनता है, और कभी-कभी एक नए ऑब्जेक्ट के निर्माण का मार्गदर्शन करता है।
- **नियम उन एंटिटी से स्वतंत्र रूप से बदलते हैं जिनका वे मूल्यांकन करते हैं।** हर बार जब कोई ऑर्डर वर्गीकृत करने का नया तरीका ईजाद करे तो `Order` क्लास में एक नया मेथड नहीं बढ़ना चाहिए।
- **नियम छोटे नियमों से बनते हैं।** “उसी दिन योग्य” चार सरल शर्तों का एक संयोजन है, हर एक अपने आप में उपयोगी।
- **भंडारण को मेमोरी से अलग रूप चाहिए।** एक डेटाबेस आपका TypeScript प्रेडिकेट नहीं चला सकता; मेमोरी में फ़िल्टर करने के लिए हर पंक्ति लोड करना नहीं बढ़ता।
- **अप्रत्यक्षता पठनीयता पर भारी पड़ती है।** दो फ़ील्ड पर एक बार का `if` एक क्लास पदानुक्रम से अधिक स्पष्ट है, और कई शर्तें कभी पुनः उपयोग नहीं होतीं।

## समाधान

हर नियम के लिए एक ऑब्जेक्ट बनाएँ जिसमें एक अकेला प्रेडिकेट मेथड हो, परंपरागत रूप से `isSatisfiedBy(candidate)`, जो `true` या `false` लौटाता है। मेथड तर्कशास्त्री के अर्थ में एक [प्रेडिकेट](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic)) है: एक उम्मीदवार के बारे में एक कथन जो या तो सच है या झूठ। हर स्पेसिफ़िकेशन को डोमेन से एक नाम दें। [बूलियन बीजगणित](https://en.wikipedia.org/wiki/Boolean_algebra) के नियमों का पालन करते हुए, सरल स्पेसिफ़िकेशन से समग्र स्पेसिफ़िकेशन बनाने वाले कॉम्बिनेटर (`and`, `or`, `not`) जोड़ें।

Eric Evans और Martin Fowler, जिन्होंने पहली बार पैटर्न का वर्णन किया, तीन उपयोग पहचानते हैं:

1. **सत्यापन**: जाँचें कि एक अकेला ऑब्जेक्ट एक नियम पूरा करता है या नहीं (“क्या यह ऑर्डर अब भी योग्य है?”)।
2. **चयन**: एक कलेक्शन या स्टोर में एक नियम पूरा करने वाले सभी ऑब्जेक्ट खोजें (“मुझे हर योग्य ऑर्डर दो”)।
3. **ऑर्डर पर बनाना**: वर्णन करें कि एक नए ऑब्जेक्ट को क्या संतुष्ट करना चाहिए, और एक जेनरेटर या योजनाकार को एक उपयुक्त बनाने दें (“इन बाध्यताओं को संतुष्ट करने वाला एक शिपमेंट जोड़ो”)।

प्रतिभागी हैं:

- **स्पेसिफ़िकेशन**: `isSatisfiedBy` और कॉम्बिनेटर मेथड वाला इंटरफ़ेस।
- **लीफ़ स्पेसिफ़िकेशन**: `IsPaid` या `ShipsTo` जैसे कंक्रीट नियम, हर एक अपने पैरामीटर (समय-सीमा, अनुमत देश) रखता है।
- **समग्र स्पेसिफ़िकेशन**: `And`, `Or` और `Not`, जो दूसरे स्पेसिफ़िकेशन रखते हैं और उनके उत्तर जोड़ते हैं। यह नियमों पर लागू [कंपोज़िट](../कंपोज़िट/) पैटर्न है।
- **उम्मीदवार**: मूल्यांकन किया जा रहा डोमेन ऑब्जेक्ट, जो स्पेसिफ़िकेशन के बारे में कुछ नहीं जानता।
- **क्लाइंट**: सर्विस, [रिपॉज़िटरी](../रिपॉज़िटरी/) कार्यान्वयन और सत्यापनकर्ता जो एक स्पेसिफ़िकेशन पाते हैं और उससे प्रश्न पूछते हैं।

एक स्पेसिफ़िकेशन एक स्वाभाविक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) है: अपरिवर्तनीय, अपने पैरामीटर से परिभाषित, साझा करने के लिए सुरक्षित।

## संरचना

```mermaid
classDiagram
    class Specification~T~ {
        <<abstract>>
        +isSatisfiedBy(candidate) boolean
        +toSql() SqlFragment
        +and(other) Specification~T~
        +or(other) Specification~T~
        +not() Specification~T~
    }
    class IsPaid
    class PlacedBefore {
        -cutoff: Date
    }
    class ShipsTo {
        -countries: string[]
    }
    class AndSpecification {
        -left: Specification~T~
        -right: Specification~T~
    }
    class OrSpecification
    class NotSpecification {
        -inner: Specification~T~
    }
    Specification <|-- IsPaid
    Specification <|-- PlacedBefore
    Specification <|-- ShipsTo
    Specification <|-- AndSpecification
    Specification <|-- OrSpecification
    Specification <|-- NotSpecification
    AndSpecification o--> Specification : left, right
    OrSpecification o--> Specification : left, right
    NotSpecification o--> Specification : inner
    OrderRepository ..> Specification : findMatching(spec)
```

लीफ़ स्पेसिफ़िकेशन पैरामीटर रखते हैं और एक शर्त का मूल्यांकन करते हैं। समग्र स्पेसिफ़िकेशन दूसरे स्पेसिफ़िकेशन रखते हैं और उनके परिणाम जोड़ते हैं, इसलिए “भुगतान हुआ और समय-सीमा से पहले दिया गया और ख़तरनाक नहीं” जैसा नियम एक छोटा ट्री बन जाता है। हर नोड दो प्रश्नों का उत्तर दे सकता है: “क्या यह इन-मेमोरी ऑब्जेक्ट तुम्हें संतुष्ट करता है?” और “कौन-सी SQL शर्त तुम्हें व्यक्त करती है?” रिपॉज़िटरी कोई भी स्पेसिफ़िकेशन लेती है और उसे एक क्वेरी में बदलती है, इसलिए नियम ठीक एक जगह रहता है।

## उदाहरण

बेस क्लास कॉम्बिनेटर देती है। हर स्पेसिफ़िकेशन एक इन-मेमोरी जाँच और एक पैरामीटराइज़्ड SQL शर्त में अनुवाद लागू करता है, इसलिए एक ही ऑब्जेक्ट सत्यापन और चयन की सेवा करता है।

```typescript
export interface SqlFragment {
  text: string;
  params: readonly unknown[];
}

export abstract class Specification<T> {
  abstract isSatisfiedBy(candidate: T): boolean;
  abstract toSql(): SqlFragment;

  and(other: Specification<T>): Specification<T> {
    return new AndSpecification(this, other);
  }
  or(other: Specification<T>): Specification<T> {
    return new OrSpecification(this, other);
  }
  not(): Specification<T> {
    return new NotSpecification(this);
  }
}

class AndSpecification<T> extends Specification<T> {
  constructor(private readonly left: Specification<T>, private readonly right: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return this.left.isSatisfiedBy(candidate) && this.right.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const l = this.left.toSql();
    const r = this.right.toSql();
    return { text: `(${l.text} AND ${r.text})`, params: [...l.params, ...r.params] };
  }
}

class OrSpecification<T> extends Specification<T> {
  constructor(private readonly left: Specification<T>, private readonly right: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return this.left.isSatisfiedBy(candidate) || this.right.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const l = this.left.toSql();
    const r = this.right.toSql();
    return { text: `(${l.text} OR ${r.text})`, params: [...l.params, ...r.params] };
  }
}

class NotSpecification<T> extends Specification<T> {
  constructor(private readonly inner: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return !this.inner.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const i = this.inner.toSql();
    return { text: `(NOT ${i.text})`, params: i.params };
  }
}
```

डोमेन-विशिष्ट नियम छोटे, नामित और पैरामीटराइज़्ड हैं। हर एक अपना कॉलम जानता है, इसलिए SQL विवरण उनका उपयोग करने वाली सर्विस से बाहर रहते हैं।

```typescript
export type OrderStatus = "pending" | "paid" | "shipped" | "canceled";
export type CustomerTier = "standard" | "gold";

export interface Order {
  id: string;
  status: OrderStatus;
  placedAt: Date;
  shippingCountry: string;
  hasHazardousItems: boolean;
  customerTier: CustomerTier;
}

export class IsPaid extends Specification<Order> {
  isSatisfiedBy(order: Order): boolean {
    return order.status === "paid";
  }
  toSql(): SqlFragment {
    return { text: "status = ?", params: ["paid"] };
  }
}

export class PlacedBefore extends Specification<Order> {
  constructor(private readonly cutoff: Date) {
    super();
  }
  isSatisfiedBy(order: Order): boolean {
    return order.placedAt.getTime() < this.cutoff.getTime();
  }
  toSql(): SqlFragment {
    return { text: "placed_at < ?", params: [this.cutoff] };
  }
}

export class ShipsTo extends Specification<Order> {
  private readonly countries: ReadonlySet<string>;
  constructor(countries: readonly string[]) {
    super();
    if (countries.length === 0) throw new Error("ShipsTo needs at least one country");
    this.countries = new Set(countries);
  }
  isSatisfiedBy(order: Order): boolean {
    return this.countries.has(order.shippingCountry);
  }
  toSql(): SqlFragment {
    const list = [...this.countries];
    return { text: `shipping_country IN (${list.map(() => "?").join(", ")})`, params: list };
  }
}

export class ContainsHazardousItems extends Specification<Order> {
  isSatisfiedBy(order: Order): boolean {
    return order.hasHazardousItems;
  }
  toSql(): SqlFragment {
    return { text: "has_hazardous_items = TRUE", params: [] };
  }
}

export class IsTier extends Specification<Order> {
  constructor(private readonly tier: CustomerTier) {
    super();
  }
  isSatisfiedBy(order: Order): boolean {
    return order.customerTier === this.tier;
  }
  toSql(): SqlFragment {
    return { text: "customer_tier = ?", params: [this.tier] };
  }
}
```

बिज़नेस नियम अब लगभग उस वाक्य की तरह पढ़ा जाता है जिसका ऑपरेशंस टीम उपयोग करेगी। एक फ़ैक्टरी फ़ंक्शन इसे किसी दिए गए दिन के लिए बनाता है, जो घड़ी को स्वयं स्पेसिफ़िकेशन से बाहर रखता है:

```typescript
export function sameDayDispatch(day: { standardCutoff: Date; goldCutoff: Date }): Specification<Order> {
  const beforeCutoff = new PlacedBefore(day.standardCutoff).or(
    new IsTier("gold").and(new PlacedBefore(day.goldCutoff)),
  );
  return new IsPaid()
    .and(beforeCutoff)
    .and(new ShipsTo(["US", "CA"]))
    .and(new ContainsHazardousItems().not());
}
```

रिपॉज़िटरी कोई भी ऑर्डर स्पेसिफ़िकेशन स्वीकार करती है और उसे एक क्वेरी में बदलती है। उसे कभी `findPaidUnshippedNonHazardousOrdersBefore` जैसे नए मेथड की ज़रूरत नहीं होती:

```typescript
interface Database {
  query<R>(sql: string, params: readonly unknown[]): Promise<R[]>;
}

interface OrderRow {
  id: string;
  status: OrderStatus;
  placed_at: Date;
  shipping_country: string;
  has_hazardous_items: boolean;
  customer_tier: CustomerTier;
}

export class OrderRepository {
  constructor(private readonly db: Database) {}

  async findMatching(spec: Specification<Order>, limit = 500): Promise<Order[]> {
    const where = spec.toSql();
    const rows = await this.db.query<OrderRow>(
      `SELECT id, status, placed_at, shipping_country, has_hazardous_items, customer_tier
       FROM orders WHERE ${where.text} ORDER BY placed_at LIMIT ?`,
      [...where.params, limit],
    );
    return rows.map((r) => ({
      id: r.id,
      status: r.status,
      placedAt: r.placed_at,
      shippingCountry: r.shipping_country,
      hasHazardousItems: r.has_hazardous_items,
      customerTier: r.customer_tier,
    }));
  }
}
```

यह रहा वही स्पेसिफ़िकेशन, डिस्पैच जॉब द्वारा चयन के लिए और पैकिंग स्टेशन पर सत्यापन के लिए उपयोग किया गया:

```typescript
declare const db: Database;
declare function printLabel(order: Order): Promise<void>;
declare function moveToNextDayQueue(order: Order): Promise<void>;

const today = {
  standardCutoff: new Date("2026-12-11T14:00:00-05:00"),
  goldCutoff: new Date("2026-12-11T16:00:00-05:00"),
};
const eligible = sameDayDispatch(today);
const orders = new OrderRepository(db);

// Selection: the 2:05 p.m. job pulls every qualifying order in one query.
const batch = await orders.findMatching(eligible);

// Validation: the packing station rechecks each order, which may have changed since it was picked.
for (const order of batch) {
  if (eligible.isSatisfiedBy(order)) await printLabel(order);
  else await moveToNextDayQueue(order);
}
```

समस्या खंड वाला बग फिर से नहीं हो सकता: ख़तरनाक-आइटम शर्त एक बार मौजूद है, और SQL और इन-मेमोरी जाँच दोनों एक ही ट्री से आती हैं। टेस्टिंग भी सीधी है। हर लीफ़ को मुट्ठी भर टेबल-संचालित टेस्ट मिलते हैं, और `sameDayDispatch` को ऐसे टेस्ट मिलते हैं जो बिज़नेस नियम की तरह पढ़े जाते हैं (“दोपहर 3 बजे कनाडा के लिए दिया गया एक गोल्ड ऑर्डर योग्य है”), बिना किसी डेटाबेस के।

## कब उपयोग करें

- ऑब्जेक्ट वर्गीकृत करने वाले एक बिज़नेस नियम का डोमेन में एक नाम है और वह एक से अधिक जगह दिखता है, जैसे एक UI बैज, एक बैच जॉब और एक सत्यापनकर्ता।
- आपको एक ही नियम एक ऑब्जेक्ट जाँचने और भंडारण से कई चुनने दोनों के लिए चाहिए, और आप चाहते हैं कि एक परिभाषा दोनों को चलाए।
- नियम छोटी शर्तों से जोड़े जाते हैं जो अपने आप में उपयोगी हैं, और उपयोगकर्ता या कॉन्फ़िगरेशन उन्हें जोड़ते हैं (सहेजी गई खोजें, पात्रता नियम, प्रमोशन लक्ष्यीकरण)।
- एक [रिपॉज़िटरी](../रिपॉज़िटरी/) में शर्तों के हर संयोजन के लिए एक `findBy...` मेथड उग रहा है।
- आप स्टोरेज या एक सर्विस शुरू किए बिना पात्रता या सत्यापन नियमों को सादी इकाइयों के रूप में टेस्ट करना चाहते हैं।
- आपको एक नया ऑब्जेक्ट बनाने के लिए बाध्यताओं का वर्णन करना है, उदाहरण के लिए वे आवश्यकताएँ जो एक बनाए गए शिपमेंट, शेड्यूल या कंटेनर असाइनमेंट को पूरी करनी चाहिए।

## कब उपयोग न करें

- शर्त एक बार दिखती है और दो फ़ील्ड लंबी है। एक इनलाइन `if` या एंटिटी पर एक अच्छे नाम वाला मेथड अतिरिक्त टाइप के बिना वही बात कहता है।
- नियम स्वाभाविक रूप से एंटिटी का है और केवल उसकी अपनी स्टेट पर निर्भर है, जैसे `order.isCanceled()`। [डोमेन मॉडल](../डोमेन-मॉडल/) ऑब्जेक्ट पर एक मेथड सरल है और व्यवहार को डेटा के साथ रखता है।
- आपको अधिकतर लचीली तदर्थ डेटाबेस क्वेरी (सॉर्टिंग, जॉइन, प्रोजेक्शन, पेजिंग) चाहिए। एक [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/) या आपका क्वेरी बिल्डर बेहतर बैठता है; एक स्पेसिफ़िकेशन एक डोमेन नियम का वर्णन करता है, पूरी क्वेरी का नहीं।
- नियमों को रन टाइम पर गैर-प्रोग्रामर द्वारा संपादित किया जाना है या वे प्राथमिकताओं और टकराव समाधान के साथ सैकड़ों में हैं। वह एक [रूल्स इंजन](../रूल्स-इंजन/) की ओर इशारा करता है।
- एल्गोरिद्म हाँ या ना से अधिक समृद्ध कुछ लौटाता है (एक क़ीमत, एक रूट, एक स्कोर)। वह एक [स्ट्रैटेजी](../स्ट्रैटेजी/) है, स्पेसिफ़िकेशन नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बिज़नेस नियमों को नाम और एक अकेला घर मिलता है, डोमेन की भाषा से मेल खाते हुए | जो पहले एक बूलियन एक्सप्रेशन था उसके लिए अधिक क्लासें |
| नियम `and`, `or`, `not` से नए कोड रास्तों के बिना नए नियमों में जुड़ते हैं | इन-मेमोरी और भंडारण अनुवाद अलग हो सकते हैं जब तक दोनों टेस्ट न हों |
| एक परिभाषा सत्यापन, चयन और निर्माण की सेवा करती है | हर प्रेडिकेट SQL में अनुवादित नहीं होता; कुछ इन-मेमोरी फ़िल्टरिंग के लिए मजबूर करते हैं |
| रिपॉज़िटरी हर संयोजन के लिए एक मेथड के बजाय एक `findMatching` मेथड तक सिकुड़ जाती हैं | गहरे समग्र ट्री एक सपाट शर्त से डीबग करने में कठिन हैं |
| लीफ़ नियम यूनिट टेस्ट करने में तुच्छ और पुनः उपयोग में आसान हैं | स्पेसिफ़िकेशन को स्थायित्व परत में पास करना उसे डोमेन नियम टाइप से बाँधता है |

केंद्रीय तनाव अभिव्यक्ति और सीधेपन के बीच है। एक सपाट बूलियन एक्सप्रेशन एक बार पढ़ने में आसान और कोडबेस में सुसंगत रखने में कठिन है; एक स्पेसिफ़िकेशन ट्री निर्माण से सुसंगत है और डीबगर में पढ़ने में थोड़ा कठिन। पैटर्न तब अपना मूल्य कमाता है जब एक नियम नामित, पुनः उपयोग किया जाने वाला और बदलता हो। लीफ़ स्पेसिफ़िकेशन को छोटा और स्पष्ट रखें, `sameDayDispatch` जैसे फ़ैक्टरी फ़ंक्शन के ज़रिए समग्रों को नाम दें, और सुनिश्चित करें कि भंडारण में अनुवाद का दावा करने वाले हर स्पेसिफ़िकेशन के पास यह साबित करने वाला एक टेस्ट हो कि दोनों रूप सहमत हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्पेसिफ़िकेशन को शुद्ध रखें।** `isSatisfiedBy` को उम्मीदवार और अपने पैरामीटर पढ़ने चाहिए, और कुछ नहीं। घड़ी, समय-सीमा, या टेनेंट को कंस्ट्रक्टर या एक फ़ैक्टरी के ज़रिए पास करें ताकि परिणाम दोहराने योग्य हों और टेस्ट को मॉकिंग की ज़रूरत न हो।
- **अनुवादों को एक-दूसरे के विरुद्ध टेस्ट करें।** हर स्पेसिफ़िकेशन के लिए, फ़िक्सचर ऑब्जेक्ट के एक समूह को `isSatisfiedBy` से और एक असली टेस्ट डेटाबेस के विरुद्ध SQL से चलाएँ, और असर्ट करें कि दोनों एक ही समूह लौटाते हैं। यह टाइम ज़ोन या `NULL` संचालन अंतर जैसे भटकाव को पकड़ता है।
- **तय करें कि अनुवाद-अयोग्य नियमों के साथ क्या करना है।** कुछ नियम, जैसे “पता कैरियर के सत्यापन API से पास होता है”, SQL नहीं बन सकते। या तो स्पेसिफ़िकेशन को एक भंडारण भाग और एक इन-मेमोरी भाग में बाँटें, या `toSql` से एरर फिंकवाएँ ताकि कोई कॉलर चुपचाप गलत परिणाम न पाए।
- **हर क्लास पर `toSql` के बजाय एक विज़िटर पर विचार करें।** हर स्पेसिफ़िकेशन के भीतर SQL रखना डोमेन नियमों को एक भंडारण तकनीक से बाँधता है। ट्री को एक [विज़िटर](../विज़िटर/) को, या उस पर चलने वाले एक अनुवादक को उजागर करना आपको हर नियम संपादित किए बिना अनुवाद (SQL, एक सर्च इंडेक्स फ़िल्टर, एक REST क्वेरी स्ट्रिंग) जोड़ने देता है। Entity Framework उपयोगकर्ता अक्सर स्पेसिफ़िकेशन से LINQ एक्सप्रेशन ट्री उजागर करवाकर यह मुफ़्त में पाते हैं।
- **जब उपयोगकर्ता “क्यों नहीं?” पूछें तो विफलताएँ समझाएँ।** एक रूप एक नंगे बूलियन के बजाय असंतुष्ट लीफ़ नामों की एक सूची लौटाता है। इसे `And` में जोड़ना सस्ता है और सपोर्ट डैशबोर्ड और सत्यापन संदेशों के लिए अमूल्य।
- **हल्के रूप के लिए फ़ंक्शन का उपयोग करें।** TypeScript में, `type Spec<T> = (candidate: T) => boolean` और छोटे `and`/`or`/`not` हेल्पर आपको लगभग बिना औपचारिकता के जोड़ने योग्य इन-मेमोरी नियम देते हैं। जब आपको अनुवाद, लॉगिंग के लिए नाम, या ऐसे पैरामीटर चाहिए जिनका आप निरीक्षण कर सकें, तो ऑब्जेक्ट पर जाएँ।
- **समावेशन एक उन्नत विकल्प है।** Evans और Fowler यह पूछने का वर्णन करते हैं कि क्या एक स्पेसिफ़िकेशन दूसरे से अधिक सामान्य है (“क्या A को संतुष्ट करने वाला हर ऑर्डर B को भी संतुष्ट करता है?”)। यह कैशिंग और आवश्यकताओं की तुलना के लिए उपयोगी है, और असली कार्यान्वयन इसे सरल लीफ़ टाइप तक सीमित करते हैं क्योंकि सामान्य मामला कठिन है।
- **ट्री के आकार पर नज़र रखें।** एक स्पेसिफ़िकेशन ट्री एक बूलियन भाषा के लिए एक छोटा [इंटरप्रेटर](../इंटरप्रेटर/) है। अगर उपयोगकर्ता मनमाने ट्री बना सकते हैं, तो गहराई सीमित करें और क्वेरी में अनुवाद करने से पहले स्वीकार किए जाने वाले लीफ़ टाइप सत्यापित करें।

## ज्ञात उपयोग

- Spring Data JPA `and`, `or`, `not` और `where` कॉम्बिनेटर वाला एक `Specification<T>` इंटरफ़ेस देता है, जिसे रिपॉज़िटरी `JpaSpecificationExecutor` के ज़रिए स्वीकार करती हैं।
- Ardalis.Specification एक व्यापक रूप से उपयोग की जाने वाली .NET लाइब्रेरी है जो Entity Framework Core के ऊपर पैटर्न लागू करती है; Microsoft का eShopOnWeb संदर्भ एप्लिकेशन इसका उपयोग करता है।
- .NET माइक्रोसर्विस आर्किटेक्चर के लिए Microsoft की मार्गदर्शिका Entity Framework Core रिपॉज़िटरी के साथ Specification पैटर्न लागू करने का वर्णन करती है।
- Evans की *Domain-Driven Design* अपने मुख्य उदाहरणों को शिपिंग और कार्गो रूटिंग के आसपास बनाती है, जहाँ स्पेसिफ़िकेशन रूटिंग आवश्यकताओं का वर्णन करते हैं जिन्हें बनाए गए यात्रा-कार्यक्रमों को संतुष्ट करना चाहिए।

## संबंधित पैटर्न

- [कंपोज़िट](../कंपोज़िट/): `And`, `Or` और `Not` के पीछे की संरचना; एक स्पेसिफ़िकेशन ट्री प्रेडिकेट का एक कंपोज़िट है।
- [इंटरप्रेटर](../इंटरप्रेटर/): एक स्पेसिफ़िकेशन ट्री डोमेन ऑब्जेक्ट पर बूलियन एक्सप्रेशन के लिए एक छोटा इंटरप्रेटर है।
- [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/): एक डेटाबेस क्वेरी को एक ऑब्जेक्ट के रूप में दर्शाता है; एक स्पेसिफ़िकेशन एक डोमेन नियम दर्शाता है जिसे एक क्वेरी में अनुवादित किया जा सकता है।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): सबसे आम उपभोक्ता, फ़ाइंडर मेथड की बढ़ती सूची के बजाय एक स्पेसिफ़िकेशन स्वीकार करता है।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): यह भी व्यवहार रखने वाला एक ऑब्जेक्ट है, लेकिन यह परिणाम गणना करने वाले एल्गोरिद्म में से चुनता है; एक स्पेसिफ़िकेशन केवल हाँ या ना का उत्तर देता है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): स्पेसिफ़िकेशन अपने पैरामीटर से परिभाषित अपरिवर्तनीय वैल्यू होने चाहिए।
- [विज़िटर](../विज़िटर/): हर नियम में भंडारण कोड रखे बिना एक स्पेसिफ़िकेशन ट्री को SQL या दूसरी क्वेरी भाषाओं में अनुवाद करने का एक साफ़ तरीका।
- [रूल्स इंजन](../रूल्स-इंजन/): भारी विकल्प जब नियम बहुत हों, बाहरी रूप से संपादित हों, या टकराव समाधान चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans और Martin Fowler, “Specifications”, 1997। वह पेपर जिसने पहली बार पैटर्न का वर्णन किया, सत्यापन, चयन, ऑर्डर पर बनाना और समावेशन सहित। <https://martinfowler.com/apsupp/spec.pdf>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। “Making Implicit Concepts Explicit” अध्याय में Specification प्रस्तुत करती है और लचीले डिज़ाइन की चर्चा में जोड़ने योग्य स्पेसिफ़िकेशन विकसित करती है। <https://www.domainlanguage.com/ddd/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। “Query Object” और “Repository” देखें। <https://martinfowler.com/eaaCatalog/queryObject.html>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। “Composite” और “Interpreter” देखें।
- Microsoft, “Implement the infrastructure persistence layer with Entity Framework Core”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-implementation-entity-framework-core>
- Spring Data JPA संदर्भ दस्तावेज़, “Specifications”। <https://docs.spring.io/spring-data/jpa/reference/jpa/specifications.html>
- Steve Smith और योगदानकर्ता, Ardalis.Specification। <https://github.com/ardalis/Specification>
- Wikipedia, “Specification pattern”। <https://en.wikipedia.org/wiki/Specification_pattern>
