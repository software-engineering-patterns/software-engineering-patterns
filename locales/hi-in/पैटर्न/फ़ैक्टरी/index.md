---
title: फ़ैक्टरी
slug: फ़ैक्टरी
category: domain-driven-design
kind: pattern
summary: एक object या method जिसका एकमात्र काम एक जटिल domain object या पूरे aggregate को एक मान्य स्थिति में बनाना है, ताकि clients जो चाहिए वह माँगें बिना यह जाने कि वह कैसे जोड़ा जाता है।
aliases:
  - फ़ैक्टरी
  - कारख़ाना
  - डोमेन फ़ैक्टरी
  - एग्रीगेट फ़ैक्टरी
  - Factory
  - Domain Factory
  - Aggregate Factory
tags:
  - domain-driven-design
  - object-creation
  - invariants
  - aggregates
related:
  - एग्रीगेट
  - रिपॉज़िटरी
  - फ़ैक्टरी-मेथड
  - एब्स्ट्रैक्ट-फ़ैक्टरी
  - बिल्डर
  - स्मार्ट-कंस्ट्रक्टर
  - वैल्यू-ऑब्जेक्ट
  - कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें
---
# फ़ैक्टरी

## सारांश

domain-driven design में, एक Factory एक जटिल object या पूरे aggregate के निर्माण को समाहित करती है। client अपना इरादा बताता है (“इस ऑर्डर के लिए एक shipment बनाएँ”) और एक पूर्ण object प्राप्त करता है जो पहले से हर अपरिवर्तनीय को संतुष्ट करता है। जोड़ने के कदम, हिस्सों का चुनाव, और परिणाम को मान्य बनाने वाले नियम application कोड में रिसने के बजाय factory के अंदर रहते हैं।

## अन्य नाम

डोमेन फ़ैक्टरी (Domain Factory), एग्रीगेट फ़ैक्टरी (Aggregate Factory)। Eric Evans सादा नाम “Factory” उपयोग करते हैं और नोट करते हैं कि यह एक स्वतंत्र object, एक aggregate root पर एक factory method, या एक संबंधित object पर एक factory method का रूप ले सकती है।

## उद्देश्य

एक जटिल domain object बनाने की ज़िम्मेदारी को वह object होने की ज़िम्मेदारी से अलग करें, ताकि निर्माण परमाणु हो, परिणाम हमेशा मान्य हो, और clients इस पर निर्भर हों कि क्या बनाया गया है न कि कैसे।

## समस्या

एक गोदाम सिस्टम हर ऑर्डर के लिए एक `Shipment` बनाता है। एक shipment एक [एग्रीगेट](../एग्रीगेट/) है: यह parcels का स्वामी है, हर parcel की carrier द्वारा निर्धारित एक वज़न सीमा है, हर parcel को एक tracking संख्या मिलती है, और गंतव्य एक ऐसा क्षेत्र होना चाहिए जिसकी carrier सेवा करता है। पहला version application सर्विस में shipments बनाता है:

1. एक ख़ाली shipment बनाएँ।
2. ऑर्डर पंक्तियों पर loop करें, जब भी वज़न सीमा से अधिक होगा एक नया parcel शुरू करें।
3. tracking संख्याओं के लिए carrier gateway से पूछें।
4. गंतव्य जाँचें।
5. सहेजें।

वही कदम फिर returns प्रवाह में और shipments विभाजित करने के लिए एक back-office उपकरण में दिखते हैं। एक प्रति वज़न सीमा भूल जाती है। दूसरी tracking संख्याएँ होने से पहले shipment सहेजती है, इसलिए एक क्षण के लिए डेटाबेस एक ऐसा shipment रखता है जो व्यावसायिक नियमों का उल्लंघन करता है, और एक रिपोर्टिंग job उसे उठा लेता है। `Shipment` class parcels और tracking संख्याओं के लिए setters उजागर करती है, क्योंकि बाहरी कोड को उनकी ज़रूरत थी, इसलिए कुछ भी आगे के दुरुपयोग को नहीं रोकता।

aggregate का constructor इसे अपने आप ठीक नहीं कर सकता। पंक्तियों को parcels में विभाजित करने के लिए carrier नियम चाहिए, और tracking संख्याएँ एक gateway से आती हैं, इसलिए वह सब करने वाला एक constructor infrastructure और policy को entity में खींच लेगा।

## संदर्भ और प्रभावी कारक

- **aggregates को जन्म से मान्य होना चाहिए।** एक [invariant](https://en.wikipedia.org/wiki/Class_invariant) जो “इन पाँच methods को क्रम में बुलाने के बाद” सत्य होता है एक अपरिवर्तनीय नहीं है। निर्माण एक परमाणु कदम होना चाहिए जो या तो एक मान्य object उत्पन्न करे या विफल हो।
- **निर्माण तर्क object के व्यवहार से बड़ा हो सकता है।** हिस्से चुनना, policies लागू करना, और पहचानें उत्पन्न करना अपने आप में एक ज़िम्मेदारी है।
- **clients को internals नहीं जानने चाहिए।** अगर application कोड parcels जोड़ता है, तो वह aggregate की आंतरिक संरचना से जुड़ा है, जिसे aggregate को छिपाना है।
- **constructors सीमित हैं।** TypeScript में एक constructor async नहीं हो सकता, उसका एक वर्णनात्मक नाम नहीं हो सकता, और वह हमेशा अपनी class का एक instance लौटाता है।
- **पुनर्गठन निर्माण से भिन्न है।** एक संग्रहीत shipment load करना निर्माण नियमों को फिर से नहीं चलाना चाहिए या नई tracking संख्याएँ उत्पन्न नहीं करनी चाहिए।
- **अधिक types, अधिक अप्रत्यक्षता।** प्रति class एक factory files और नाम जोड़ती है जो सरल objects के लिए कुछ नहीं ख़रीद सकते।

## समाधान

निर्माण को एक समर्पित तत्व में ले जाएँ जिसका नाम और हस्ताक्षर सर्वव्यापी भाषा बोलते हैं। Evans तीन आकार देते हैं:

- **स्वतंत्र factory**: एक अलग object (अक्सर domain परत में, कभी-कभी infrastructure के ports के साथ) जो एक aggregate बनाता है। इसे तब उपयोग करें जब निर्माण को ऐसे सहयोगी या policy चाहिए जिनके बारे में aggregate को नहीं जानना चाहिए।
- **एक aggregate root पर factory method**: उदाहरण के लिए, एक static method के रूप में `Order.place(...)`, या `customer.openSupportTicket(...)` जैसा एक instance method जो एक मौजूदा से डेटा उपयोग करके एक नया aggregate बनाता है।
- **दूसरे object पर factory method**: जब एक aggregate दूसरे का स्वाभाविक उत्पादक है, जैसे एक `Calendar` एक `CalendarEntry` निर्धारित करता हुआ।

आकार जो भी हो, इन नियमों का पालन करें:

- निर्माण परमाणु है। factory या तो एक मान्य aggregate लौटाती है या throw करती है। यह कभी आधा-बना कुछ नहीं लौटाती।
- aggregate का अपना constructor निजी या आंतरिक बन जाता है, ताकि नए instances के लिए factory एकमात्र रास्ता हो।
- factory उन अपरिवर्तनीयों को लागू करती है जो पूरे aggregate में फैले हैं। हर हिस्सा (जैसे एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/)) अभी भी स्वयं को मान्य करता है।
- factory का interface client के इरादे का वर्णन करता है और domain types लेता है, डेटाबेस पंक्तियाँ नहीं।
- भंडारण से एक मौजूदा aggregate का पुनर्गठन एक अलग पथ है, आमतौर पर केवल [रिपॉज़िटरी](../रिपॉज़िटरी/) द्वारा उपयोग, और यह पहचान निर्माण जैसे निर्माण-समय नियमों को छोड़ता है।

प्रतिभागी हैं **client** (आमतौर पर एक application सर्विस), **factory**, **उत्पाद** (aggregate और उसके हिस्से), और कोई भी **policies या ports** जो factory को चाहिए, जैसे एक पहचान जनरेटर या एक carrier दर table।

## संरचना

```mermaid
classDiagram
    class ShipmentFactory {
        +createFor(order, destination) Promise~Shipment~
    }
    class Shipment {
        -constructor()
        +static create(...)
        +static reconstitute(snapshot)
        +markDispatched()
    }
    class Parcel
    class CarrierPolicy {
        +maxParcelWeightGrams
        +serves(region)
    }
    class TrackingNumbers {
        <<interface>>
        +next(count)
    }
    ApplicationService --> ShipmentFactory : asks to create
    ShipmentFactory --> CarrierPolicy : applies
    ShipmentFactory --> TrackingNumbers : reserves
    ShipmentFactory --> Shipment : creates
    Shipment "1" *-- "1..*" Parcel
    ShipmentRepository --> Shipment : reconstitutes
```

application सर्विस factory को एक ऑर्डर और एक गंतव्य सौंपती है। factory carrier policy लागू करती है, items को parcels में विभाजित करती है, tracking संख्याएँ आरक्षित करती है, और तैयार हिस्सों को `Shipment` पर एक निर्माण फ़ंक्शन को पास करती है जो aggregate-व्यापी अपरिवर्तनीय जाँचता है। repository संग्रहीत shipments को निर्माण तर्क फिर से चलाए बिना फिर से बनाने के लिए एक अलग प्रवेश बिंदु, `reconstitute`, उपयोग करती है।

## उदाहरण

```typescript
// ---- Value objects and parts ----
export class Weight {
  private constructor(readonly grams: number) {}
  static ofGrams(grams: number): Weight {
    if (!Number.isInteger(grams) || grams <= 0) throw new Error(`Invalid weight: ${grams}`);
    return new Weight(grams);
  }
}

export interface ShippableItem { sku: string; quantity: number; unitWeight: Weight }
export interface Parcel { trackingNumber: string; items: ShippableItem[]; totalGrams: number }
export interface Address { line1: string; city: string; postalCode: string; region: string }

// ---- The aggregate: private constructor, two explicit entry points ----
export class Shipment {
  private constructor(
    readonly id: string,
    readonly orderId: string,
    readonly destination: Address,
    private readonly parcels: readonly Parcel[],
    private status: "pending" | "dispatched",
  ) {}

  /** Creation: checks aggregate-wide invariants. Used by factories. */
  static create(id: string, orderId: string, destination: Address, parcels: Parcel[]): Shipment {
    if (parcels.length === 0) throw new Error("A shipment needs at least one parcel");
    const tracking = new Set(parcels.map((p) => p.trackingNumber));
    if (tracking.size !== parcels.length) throw new Error("Tracking numbers must be unique");
    return new Shipment(id, orderId, destination, parcels, "pending");
  }

  /** Reconstitution: trusts stored data. Used only by the repository. */
  static reconstitute(snapshot: ShipmentSnapshot): Shipment {
    return new Shipment(snapshot.id, snapshot.orderId, snapshot.destination, snapshot.parcels, snapshot.status);
  }

  get parcelCount(): number { return this.parcels.length; }
  get trackingNumbers(): string[] { return this.parcels.map((p) => p.trackingNumber); }

  markDispatched(): void {
    if (this.status === "dispatched") throw new Error(`Shipment ${this.id} already dispatched`);
    this.status = "dispatched";
  }
}

export interface ShipmentSnapshot {
  id: string; orderId: string; destination: Address; parcels: Parcel[]; status: "pending" | "dispatched";
}
```

स्वतंत्र factory निर्माण policy रखती है: कौन से carrier नियम लागू होते हैं, items parcels में कैसे विभाजित होते हैं, और पहचानें कहाँ से आती हैं।

```typescript
export interface CarrierPolicy {
  maxParcelGrams: number;
  servesRegion(region: string): boolean;
}
export interface TrackingNumberSource { reserve(count: number): Promise<string[]> }
export interface IdGenerator { next(): string }

export class UnserviceableDestinationError extends Error {}

export class ShipmentFactory {
  constructor(
    private readonly carrier: CarrierPolicy,
    private readonly tracking: TrackingNumberSource,
    private readonly ids: IdGenerator,
  ) {}

  async createFor(orderId: string, items: ShippableItem[], destination: Address): Promise<Shipment> {
    if (!this.carrier.servesRegion(destination.region)) {
      throw new UnserviceableDestinationError(`Carrier does not serve ${destination.region}`);
    }

    const groups = this.packIntoParcels(items);
    const numbers = await this.tracking.reserve(groups.length);
    const parcels = groups.map((group, i) => ({
      trackingNumber: numbers[i]!,
      items: group,
      totalGrams: group.reduce((sum, it) => sum + it.unitWeight.grams * it.quantity, 0),
    }));

    return Shipment.create(this.ids.next(), orderId, destination, parcels);
  }

  // First-fit packing, one unit at a time, so no parcel exceeds the carrier limit.
  private packIntoParcels(items: ShippableItem[]): ShippableItem[][] {
    const limit = this.carrier.maxParcelGrams;
    const parcels: { items: Map<string, ShippableItem>; grams: number }[] = [];

    for (const item of items) {
      if (item.unitWeight.grams > limit) throw new Error(`${item.sku} exceeds the parcel weight limit`);
      for (let unit = 0; unit < item.quantity; unit++) {
        let target = parcels.find((p) => p.grams + item.unitWeight.grams <= limit);
        if (!target) {
          target = { items: new Map(), grams: 0 };
          parcels.push(target);
        }
        const existing = target.items.get(item.sku);
        target.items.set(item.sku, { ...item, quantity: (existing?.quantity ?? 0) + 1 });
        target.grams += item.unitWeight.grams;
      }
    }
    return parcels.map((p) => [...p.items.values()]);
  }
}
```

application सर्विस अब अपना इरादा एक पंक्ति में बताती है और कभी parcels या tracking संख्याओं को नहीं छूती:

```typescript
declare const shipments: { save(shipment: Shipment): Promise<void> };

const factory = new ShipmentFactory(
  { maxParcelGrams: 20_000, servesRegion: (region) => ["US-CA", "US-OR", "US-WA"].includes(region) },
  { reserve: async (count) => Array.from({ length: count }, (_, i) => `1Z999AA1${String(i).padStart(8, "0")}`) },
  { next: () => crypto.randomUUID() },
);

const shipment = await factory.createFor(
  "order-7781",
  [
    { sku: "DESK-OAK", quantity: 1, unitWeight: Weight.ofGrams(18_000) },
    { sku: "LAMP-01", quantity: 2, unitWeight: Weight.ofGrams(1_500) },
  ],
  { line1: "100 Main St", city: "Portland", postalCode: "97201", region: "US-OR" },
);

await shipments.save(shipment);
console.log(shipment.parcelCount, shipment.trackingNumbers); // 2 parcels: the desk with one lamp, then the second lamp
```

packing नियम के एक test को केवल factory और दो तुच्छ fakes चाहिए। `Shipment.markDispatched` का एक test एक snapshot के साथ `Shipment.reconstitute` उपयोग करता है और कभी factory को नहीं छूता।

## कब उपयोग करें

- एक aggregate बनाने में कई हिस्से, policies, या उत्पन्न पहचानें शामिल हैं, और उनमें से किसी को भी ग़लत करना इसे अमान्य छोड़ देता है।
- वही निर्माण तर्क कई use cases या adapters को चाहिए।
- निर्माण को ऐसे सहयोगी (पहचान स्रोत, दर tables, संदर्भ डेटा) चाहिए जिन पर aggregate को स्वयं निर्भर नहीं होना चाहिए।
- एक aggregate स्वाभाविक रूप से दूसरे से बनाया जाता है, जैसे जब एक ग्राहक एक ticket खोलता है या एक calendar एक प्रविष्टि निर्धारित करता है। मौजूदा aggregate पर एक factory method उपयोग करें।
- निर्माण को asynchronous होना चाहिए या कई ठोस types में से चुनना चाहिए, जो एक TypeScript constructor नहीं कर सकता।

## कब उपयोग न करें

- सरल objects के लिए जिनका constructor (या एक static `create` फ़ंक्शन) अकेले arguments से सभी अपरिवर्तनीय मान्य कर सकता है। एक [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/) पर्याप्त है।
- जब एकमात्र प्रेरणा शैली कारणों से `new` से बचना है। एक factory जो अपने arguments एक constructor को आगे भेजती है शोर है।
- भंडारण से मौजूदा objects load करने के लिए। वह पुनर्गठन है, [रिपॉज़िटरी](../रिपॉज़िटरी/) का काम, और इसे निर्माण policy फिर से नहीं चलानी चाहिए।
- जब जटिलता कई वैकल्पिक हिस्सों को कदम-दर-कदम कॉन्फ़िगर करने में है, विशेष रूप से tests में। एक [बिल्डर](../बिल्डर/) या एक test डेटा builder बेहतर फिट है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| aggregates अपने अस्तित्व के क्षण से मान्य हैं | हर जटिल aggregate के लिए एक type और एक अप्रत्यक्षता जोड़ती है |
| निर्माण policy का एक घर है, domain भाषा में नामित | निर्माण नियम उस aggregate से दूर भटक सकते हैं जिसकी वे रक्षा करते हैं |
| clients aggregate की आंतरिक संरचना से अलग हैं | बायपास रोकने के लिए एक निजी constructor या module परंपराएँ चाहिए |
| निर्माण async हो सकता है और infrastructure ports उपयोग कर सकता है | एक सामान्य-उद्देश्य service locator में बढ़ने का प्रलोभन |
| निर्माण और पुनर्गठन स्पष्ट रूप से अलग हैं | aggregate के विकसित होने पर संगत रखने के लिए दो प्रवेश बिंदु |

केंद्रीय तनाव यह है कि एक अपरिवर्तनीय कहाँ रहता है। तैयार aggregate के बारे में नियम (अद्वितीय tracking संख्याएँ, कम से कम एक parcel) aggregate के हैं, ताकि वे सत्य रहें चाहे कोई भी इसे बनाए। हिस्से चुनने के बारे में नियम (carrier सीमाएँ, packing रणनीति) factory के हैं, क्योंकि वे पहचान के बजाय policy हैं। जब आप aggregate अपरिवर्तनीयों को केवल factory में रखते हैं, तो कोई भी दूसरा निर्माण पथ उन्हें बायपास कर सकता है; जब आप policy को aggregate में रखते हैं, तो यह ऐसी निर्भरताएँ जमा करता है जो उसकी नहीं होनी चाहिए। उदाहरण उन्हें तदनुसार विभाजित करता है: `Shipment.create` aggregate की रक्षा करता है, `ShipmentFactory` policy लागू करती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **DDD Factory बनाम Gang of Four factories।** [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/) और [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/) लचीलेपन और बहुरूपता के लिए subclasses या परिवारों को यह तय करने देने के बारे में हैं कि कौन सी ठोस class instantiate करनी है। DDD Factory जटिल निर्माण की अखंडता के बारे में है। एक DDD factory आंतरिक रूप से उन पैटर्नों का उपयोग कर सकती है, लेकिन इसका बिंदु मान्य aggregates है, बदलने योग्य उत्पाद नहीं।
- **Factory बनाम Builder।** एक [बिल्डर](../बिल्डर/) client नियंत्रण के तहत एक object को कदम-दर-कदम जोड़ता है, फिर उसे उत्पन्न करता है। एक DDD factory एक कॉल में client का इरादा लेती है और कदम स्वयं तय करती है।
- **Factory बनाम Smart Constructor।** एक [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/) अपने इनपुट से एक अकेले value को मान्य करता है। एक factory कई हिस्सों का समन्वय करती है और policies या ports से परामर्श कर सकती है।
- **constructor छिपाना।** TypeScript का `private constructor` तब काम करता है जब निर्माण फ़ंक्शन class पर एक static method है। स्वतंत्र factories के लिए, factory से एक static `create` method बुलवाएँ जो अपरिवर्तनीय जाँचता है, जैसा उदाहरण करता है, या constructor को एक module के लिए आंतरिक रखें और केवल factory export करें।
- **पहचान।** तय करें कि क्या factory पहचान सौंपती है (जैसा यहाँ) या client एक पास करता है। client-उत्पन्न पहचानें पुनः प्रयास किए commands के लिए idempotency में मदद करती हैं।
- **विफलता।** एक विशिष्ट domain त्रुटि throw करें या एक result type लौटाएँ। कभी `null` या एक आंशिक रूप से भरा object न लौटाएँ।
- **एक factory की ओर refactoring।** [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/) छोटा, यांत्रिक पहला कदम है; एक स्वतंत्र factory निकालना आमतौर पर तब आता है जब निर्माण सहयोगी इकट्ठा करता है।

## ज्ञात उपयोग

- वॉन Vernon का *Implementing Domain-Driven Design* अपने नमूना संदर्भों में aggregate roots पर factory methods दिखाता है, जैसे एक `Calendar` जो `CalendarEntry` instances निर्धारित करता है और एक `Forum` जो एक `Discussion` शुरू करता है; IDDD_Samples repository में कोड है।
- ऑब्जेक्ट-relational mappers निर्माण और पुनर्गठन के बीच विभाजन का समर्थन करते हैं: Entity Framework Core निजी constructors से bind हो सकता है, और Jakarta Persistence specification (Hibernate द्वारा लागू) एक protected बिना-argument constructor स्वीकार करता है, ताकि public निर्माण पथ एक factory रह सके।

## संबंधित पैटर्न

- [एग्रीगेट](../एग्रीगेट/): एक DDD factory का सामान्य उत्पाद; factory सुनिश्चित करती है कि यह संगत जीवन शुरू करे।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): जीवनचक्र का दूसरा आधा संभालती है, मौजूदा aggregates संग्रहीत और पुनर्गठित करती है।
- [फ़ैक्टरी मेथड](../फ़ैक्टरी-मेथड/): ठोस class के चुनाव को subclasses पर टालने के लिए Gang of Four पैटर्न।
- [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/): संबंधित objects के परिवार बनाने के लिए Gang of Four पैटर्न।
- [बिल्डर](../बिल्डर/): client नियंत्रण के तहत कदम-दर-कदम निर्माण।
- [स्मार्ट कंस्ट्रक्टर](../स्मार्ट-कंस्ट्रक्टर/): अकेले values के लिए निर्माण पर सत्यापन, अक्सर उन हिस्सों के लिए उपयोग जिन्हें एक factory जोड़ती है।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): अधिकांश aggregates के स्व-मान्य करने वाले हिस्से।
- [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/): वह refactoring जो एक नामित निर्माण फ़ंक्शन प्रस्तुत करती है।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 6, “The Life Cycle of a Domain Object”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 11, “Factories”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Factory Method, Abstract Factory, और Builder का स्रोत।
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। एक functional शैली में domain types का बाधित निर्माण दिखाती है। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, “Replace Constructor with Factory Function”।
- Wikipedia, “Factory (object-oriented programming)”। <https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
- Vaughn Vernon, IDDD_Samples, GitHub। <https://github.com/VaughnVernon/IDDD_Samples>
