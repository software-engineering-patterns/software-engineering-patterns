---
title: डोमेन सर्विस
slug: डोमेन-सर्विस
category: domain-driven-design
kind: pattern
summary: एक महत्वपूर्ण domain operation जो स्वाभाविक रूप से किसी entity या value object का नहीं है, उसे सर्वव्यापी भाषा में नामित एक स्थितिहीन सर्विस में रखें।
aliases:
  - डोमेन सर्विस
  - डोमेन सेवा
  - सर्विस (DDD)
  - Domain Service
  - Service (DDD)
tags:
  - domain-modeling
  - tactical-design
  - business-logic
related:
  - एप्लिकेशन-सर्विस
  - एग्रीगेट
  - एंटिटी
  - वैल्यू-ऑब्जेक्ट
  - एनीमिक-डोमेन-मॉडल
  - सर्विस-लेयर
  - स्पेसिफ़िकेशन
  - प्योर-फ़ैब्रिकेशन
---
# डोमेन सर्विस

## सारांश

एक domain सर्विस domain मॉडल में एक स्थितिहीन operation है जो एक व्यावसायिक अवधारणा को व्यक्त करता है जो किसी एक [एंटिटी](../एंटिटी/) या [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) की नहीं है। इसका नाम [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) से एक क्रिया या गतिविधि के साथ रखा जाता है, यह domain objects लेता और लौटाता है, और इसमें वास्तविक व्यावसायिक तर्क होता है। यह एक [एप्लिकेशन सर्विस](../एप्लिकेशन-सर्विस/) से भिन्न है, जो एक use case का संचालन करती है और कोई व्यावसायिक नियम नहीं रखती।

## अन्य नाम

सर्विस (Service), Evans की मूल शब्दावली में। क्योंकि “सर्विस” बुरी तरह अतिभारित है, अधिकांश टीमें इसे application सर्विसों, infrastructure सर्विसों, वेब सर्विसों, और microservices से अलग करने के लिए “domain सर्विस” कहती हैं।

## उद्देश्य

महत्वपूर्ण domain व्यवहार को जो कई objects में फैला है, या जो उनमें से किसी पर स्वाभाविक रूप से फिट नहीं होता, मॉडल में एक स्पष्ट घर दें, entities को उन ज़िम्मेदारियों से विकृत किए बिना जो उनकी नहीं होनी चाहिए और तर्क को application कोड में रिसाए बिना।

## समस्या

एक ऑनलाइन खुदरा विक्रेता चार क्षेत्रीय गोदामों से ship करता है। जब एक ऑर्डर दिया जाता है, तो सिस्टम को तय करना होता है कि कौन सा गोदाम या गोदाम उसे पूरा करते हैं। नियम operations टीम से आते हैं: एक अकेला गोदाम पसंद करें जो सब कुछ ship कर सके, क्योंकि विभाजित shipments की लागत अधिक है; उनमें से, ग्राहक के क्षेत्र तक सबसे कम shipping लागत वाला चुनें; अगर कोई सब कुछ ship नहीं कर सकता, तो ऑर्डर विभाजित करें, सबसे सस्ते गोदाम से पहले जितना हो सके भरते हुए; सुरक्षा स्तरों के लिए आरक्षित stock कभी आवंटित न करें।

वह तर्क कहाँ जाता है? टीम ने तीन जगहें आज़माईं, और हर एक ग़लत लगी।

उन्होंने पहले `allocate()` को `Order` पर रखा। लेकिन तब `Order` को हर गोदाम के stock और shipping-लागत table तक पहुँच चाहिए थी, जिसने inventory और logistics अवधारणाओं को ऑर्डर मॉडल में खींचा और आधे गोदाम नेटवर्क को load किए बिना एक ऑर्डर load करना असंभव बना दिया।

फिर उन्होंने इसे `Warehouse` पर रखा। लेकिन आवंटन एक गोदाम के बारे में नहीं है; यह उन सभी की तुलना करता है। एक `Warehouse.allocate(order, otherWarehouses)` method एक स्वीकारोक्ति थी कि method वहाँ का नहीं था।

अंत में उन्होंने इसे `PlaceOrderController` में रखा, HTTP parsing, transaction, और email भेजने के बगल में। वह काम किया, जब तक batch पुनः-आवंटन job और ग्राहक-सेवा उपकरण दोनों को उन्हीं नियमों की ज़रूरत नहीं पड़ी और उन्होंने उन्हें कॉपी किया। छह महीने बाद तीनों प्रतियाँ सुरक्षा stock के बारे में असहमत थीं।

आवंटन नियम एक वास्तविक domain अवधारणा हैं, जिसके बारे में operations टीम लगातार बात करती है। वे बस किसी एक चीज़ के नहीं हैं।

## संदर्भ और प्रभावी कारक

- **कुछ domain operations गतिविधियाँ हैं, चीज़ें नहीं।** “आवंटित करें,” “स्थानांतरित करें,” “मूल्य तय करें,” “route करें,” और “मिलान करें” कई objects वाली प्रक्रियाओं का वर्णन करते हैं।
- **व्यवहार को एक entity पर बाध्य करना उसे विकृत करता है।** एक entity जो असंबंधित objects तक पहुँचती है सामंजस्य खोती है और निर्भरताएँ पाती है।
- **domain परत के बाहर तर्क रिसता और दोहराया जाता है।** controllers या application सर्विसों में नियम प्रवेश बिंदुओं के बीच कॉपी होते हैं और भटक जाते हैं।
- **सर्विसों का अति-उपयोग आसान है।** हर method को एक सर्विस में ले जाया जा सकता है, जो सीधे एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) तक ले जाता है जहाँ entities डेटा थैले हैं।
- **domain तर्क infrastructure के बिना परखने योग्य होना चाहिए।** I/O भी करने वाले कोड में दबे नियम परखने में धीमे और अटपटे हैं।
- **भाषा दृश्यमान होनी चाहिए।** अगर विशेषज्ञों के पास operation का एक नाम है, तो मॉडल के पास भी होना चाहिए।

## समाधान

जब domain में एक महत्वपूर्ण प्रक्रिया या रूपांतरण एक entity या value object की स्वाभाविक ज़िम्मेदारी नहीं है, तो एक सर्विस के रूप में घोषित एक स्वतंत्र interface के रूप में मॉडल में एक operation जोड़ें। Evans एक अच्छी domain सर्विस की तीन विशेषताओं का वर्णन करते हैं:

1. operation एक domain अवधारणा से संबंधित है जो एक entity या value object का स्वाभाविक हिस्सा नहीं है।
2. interface domain मॉडल के दूसरे तत्वों के संदर्भ में परिभाषित है।
3. operation स्थितिहीन है: कोई भी client किसी भी instance का उपयोग कर सकता है, और सर्विस कॉलों के बीच कोई स्थिति नहीं रखती (यह, निश्चित रूप से, उसे पास किए domain objects की स्थिति बदल सकती है या नए उत्पन्न कर सकती है)।

सर्विस और उसके operation का नाम गतिविधि पर, domain की भाषा में रखें: `FulfillmentAllocator.allocate`, `FundsTransfer.transfer`, `PricingPolicy.priceFor`। इसके parameters और परिणामों को domain objects बनाएँ, डेटाबेस पंक्तियाँ या HTTP अनुरोध नहीं।

तीन प्रकार की सर्विसों को स्पष्ट रूप से रखना मदद करता है:

- **Domain सर्विस**: objects में फैले व्यावसायिक नियम। domain परत में रहती है। उदाहरण: आवंटन नियम।
- **[एप्लिकेशन सर्विस](../एप्लिकेशन-सर्विस/)**: एक use case का समन्वय करती है: repositories के ज़रिए aggregates load करती है, domain objects और domain सर्विसों को बुलाती है, transaction commit करती है, events प्रकाशित करती है। कोई व्यावसायिक नियम नहीं रखती। उदाहरण: `PlaceOrder`। एक [सर्विस लेयर](../सर्विस-लेयर/) ऐसी सर्विसों की एक परत के लिए Fowler का नाम है।
- **Infrastructure सर्विस**: email भेजने या एक payment gateway को बुलाने जैसी तकनीकी क्षमता। domain इसके लिए एक interface परिभाषित कर सकता है, लेकिन कार्यान्वयन domain के बाहर रहता है।

प्रतिभागी हैं domain सर्विस (स्थितिहीन, अक्सर एक सादा फ़ंक्शन या injected read-only policies वाली एक class), domain objects जो वह लेती और लौटाती है, और application सर्विस जो उसे बुलाती है।

## संरचना

```mermaid
flowchart LR
    API[HTTP controller] --> App[PlaceOrder application service]
    App -- "load" --> Repo[(Repositories)]
    App -- "allocate(order, stock, rates)" --> DS[FulfillmentAllocator domain service]
    DS -- "Allocation value" --> App
    App -- "order.assignFulfillment(allocation)" --> Order[Order aggregate]
    App -- "save, publish events" --> Repo
```

application सर्विस plumbing करती है: यह ऑर्डर, stock स्तरों का एक snapshot, और shipping दर table load करती है, फिर domain सर्विस से एक आवंटन माँगती है। domain सर्विस व्यावसायिक नियम लागू करती है और एक `Allocation` value object लौटाती है। application सर्विस वह value `Order` aggregate को सौंपती है, जो उसे मान्य और दर्ज करता है, और फिर सहेजती है। केवल domain सर्विस आवंटन नियम जानती है; केवल aggregate ऑर्डर के अपने अपरिवर्तनीयों की रक्षा करता है।

## उदाहरण

```typescript
// Domain values
export type WarehouseId = "east" | "central" | "west" | "south";
export type Region = "NE" | "SE" | "MW" | "SW" | "NW";

export interface OrderLineRequest {
  sku: string;
  quantity: number;
}

export interface StockLevel {
  warehouse: WarehouseId;
  sku: string;
  onHand: number;
  safetyStock: number;
}

export interface ShippingRates {
  costCents(from: WarehouseId, to: Region): number;
}

export interface Shipment {
  warehouse: WarehouseId;
  lines: OrderLineRequest[];
}

export class Allocation {
  constructor(readonly shipments: readonly Shipment[]) {
    if (shipments.length === 0) throw new Error("An allocation needs at least one shipment");
  }
  get isSplit(): boolean {
    return this.shipments.length > 1;
  }
}

export class InsufficientStockError extends Error {
  constructor(readonly shortages: OrderLineRequest[]) {
    super(`Cannot allocate: short on ${shortages.map((s) => `${s.quantity} x ${s.sku}`).join(", ")}`);
    this.name = "InsufficientStockError";
  }
}

// Domain service: stateless, named in the language of the operations team.
export class FulfillmentAllocator {
  constructor(private readonly rates: ShippingRates) {}

  allocate(lines: readonly OrderLineRequest[], destination: Region, stock: readonly StockLevel[]): Allocation {
    const available = this.availability(stock);
    const byCost = [...available.keys()].sort(
      (a, b) => this.rates.costCents(a, destination) - this.rates.costCents(b, destination),
    );

    // Rule 1: prefer the cheapest single warehouse that can ship everything.
    const single = byCost.find((w) => lines.every((l) => (available.get(w)?.get(l.sku) ?? 0) >= l.quantity));
    if (single) return new Allocation([{ warehouse: single, lines: lines.map((l) => ({ ...l })) }]);

    // Rule 2: otherwise split, filling from the cheapest warehouse first.
    const remaining = new Map(lines.map((l) => [l.sku, l.quantity]));
    const shipments: Shipment[] = [];
    for (const warehouse of byCost) {
      const shipmentLines: OrderLineRequest[] = [];
      for (const [sku, needed] of remaining) {
        const take = Math.min(needed, available.get(warehouse)?.get(sku) ?? 0);
        if (take > 0) {
          shipmentLines.push({ sku, quantity: take });
          remaining.set(sku, needed - take);
        }
      }
      if (shipmentLines.length > 0) shipments.push({ warehouse, lines: shipmentLines });
    }

    const shortages = [...remaining].filter(([, qty]) => qty > 0).map(([sku, quantity]) => ({ sku, quantity }));
    if (shortages.length > 0) throw new InsufficientStockError(shortages);
    return new Allocation(shipments);
  }

  // Rule 3: safety stock is never allocatable.
  private availability(stock: readonly StockLevel[]): Map<WarehouseId, Map<string, number>> {
    const result = new Map<WarehouseId, Map<string, number>>();
    for (const level of stock) {
      const free = Math.max(0, level.onHand - level.safetyStock);
      const skus = result.get(level.warehouse) ?? new Map<string, number>();
      skus.set(level.sku, free);
      result.set(level.warehouse, skus);
    }
    return result;
  }
}
```

`Order` aggregate नहीं जानता कि आवंटन कैसे काम करता है, लेकिन यह एक को स्वीकार करने के बारे में अपने नियमों की रक्षा करता है: इसे अभी भी पूर्ति की प्रतीक्षा में होना चाहिए, और आवंटन को ठीक वही कवर करना चाहिए जो ऑर्डर किया गया था।

```typescript
export class Order {
  private allocation: Allocation | null = null;

  constructor(
    readonly id: string,
    readonly destination: Region,
    readonly lines: readonly OrderLineRequest[],
  ) {}

  assignFulfillment(allocation: Allocation): void {
    if (this.allocation) throw new Error(`Order ${this.id} is already allocated`);
    const allocated = new Map<string, number>();
    for (const shipment of allocation.shipments) {
      for (const line of shipment.lines) allocated.set(line.sku, (allocated.get(line.sku) ?? 0) + line.quantity);
    }
    const matches = this.lines.length === allocated.size
      && this.lines.every((l) => allocated.get(l.sku) === l.quantity);
    if (!matches) throw new Error(`Allocation does not match order ${this.id}`);
    this.allocation = allocation;
  }
}
```

application सर्विस डिज़ाइन से पतली है। इसमें सब कुछ समन्वय है; इसमें कुछ भी एक व्यावसायिक नियम नहीं।

```typescript
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
interface StockQuery {
  levelsFor(skus: string[]): Promise<StockLevel[]>;
}

export class AllocateOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly stock: StockQuery,
    private readonly allocator: FulfillmentAllocator,
  ) {}

  async execute(orderId: string): Promise<Allocation> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Unknown order ${orderId}`);
    const levels = await this.stock.levelsFor(order.lines.map((l) => l.sku));
    const allocation = this.allocator.allocate(order.lines, order.destination, levels);
    order.assignFulfillment(allocation);
    await this.orders.save(order);
    return allocation;
  }
}
```

क्योंकि domain सर्विस अपनी injected दर table के अलावा शुद्ध है, इसके tests को कोई डेटाबेस, repositories के कोई mocks, और कोई घड़ी नहीं चाहिए:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const rates: ShippingRates = {
  costCents: (from, to) => ({ east: { NE: 500 }, central: { NE: 900 } } as Record<string, Record<string, number>>)[from]?.[to] ?? 1_500,
};
const allocator = new FulfillmentAllocator(rates);

test("prefers one warehouse that can ship everything, even if not the cheapest", () => {
  const allocation = allocator.allocate(
    [{ sku: "LAMP-01", quantity: 2 }, { sku: "SHADE-07", quantity: 1 }],
    "NE",
    [
      { warehouse: "east", sku: "LAMP-01", onHand: 5, safetyStock: 1 },
      { warehouse: "east", sku: "SHADE-07", onHand: 1, safetyStock: 1 }, // only safety stock left
      { warehouse: "central", sku: "LAMP-01", onHand: 8, safetyStock: 2 },
      { warehouse: "central", sku: "SHADE-07", onHand: 4, safetyStock: 1 },
    ],
  );
  assert.equal(allocation.isSplit, false);
  assert.equal(allocation.shipments[0]?.warehouse, "central");
});
```

परिणाम पर ध्यान दें: east सस्ता है, लेकिन उसका अंतिम shade सुरक्षा stock है, इसलिए allocator एक विभाजन से बचने के लिए central चुनता है। वह नियम अब ठीक एक जगह रहता है, और batch job और ग्राहक-सेवा उपकरण वही `FulfillmentAllocator` बुलाते हैं।

## कब उपयोग करें

- एक व्यावसायिक operation में कई entities या aggregates शामिल हैं और यह स्वाभाविक रूप से उनमें से किसी एक का नहीं है (आवंटन, मिलान, खातों के बीच स्थानांतरण, routing, एक basket में मूल्य निर्धारण)।
- domain विशेषज्ञ operation को अपने आप में एक गतिविधि के रूप में नाम देते हैं।
- व्यवहार को एक entity पर रखना उस entity को उसकी स्वाभाविक ज़िम्मेदारी के बाहर के objects पर निर्भर होने के लिए बाध्य करेगा।
- वही नियम कई प्रवेश बिंदुओं (API, batch job, admin उपकरण) से चाहिए और application कोड में भटक रहे हैं।
- एक गणना को read-only संदर्भ डेटा चाहिए, जैसे दर tables या policies, जो किसी entity की स्थिति का हिस्सा नहीं होना चाहिए।

## कब उपयोग न करें

- जब व्यवहार एक entity या value object का है। अगर एक method केवल एक object का डेटा पढ़ता और बदलता है, तो उसे वहाँ रखें, और उस object को समृद्ध रखें। पहले सर्विसों की ओर हाथ बढ़ाना एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) पैदा करता है।
- use-case संचालन, transactions, सुरक्षा, और I/O के लिए। वह एक [एप्लिकेशन सर्विस](../एप्लिकेशन-सर्विस/) है, भले ही उसे `OrderService` कहा जाए।
- तकनीकी क्षमताओं (email भेजना, एक payment provider को बुलाना) के लिए। वे interfaces के पीछे infrastructure सर्विसें हैं।
- बाहर से एक aggregate के internals बदलकर उसके अपरिवर्तनीयों को बायपास करने की जगह के रूप में। एक domain सर्विस aggregate methods बुलाती है; वह उनके पार नहीं पहुँचती।
- जब operation एक पुन: प्रयोज्य नियम है कि क्या कुछ योग्य है; एक [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/) इसे अधिक सटीक रूप से व्यक्त कर सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| cross-object व्यावसायिक नियमों को एक अकेला, नामित घर देती है | अति-उपयोग आसान, entities से व्यवहार निकालते हुए |
| entities को सुसंगत और असंबंधित निर्भरताओं से मुक्त रखती है | “सर्विस” नामकरण domain, application, और infrastructure भूमिकाओं को भ्रमित करता है |
| स्थितिहीन और शुद्ध, इसलिए परखने में तेज़ और सरल | सर्विसों और entities के बीच विभाजित तर्क खोजना कठिन हो सकता है |
| use cases और प्रवेश बिंदुओं में पुन: प्रयोज्य | “managers” में बढ़ने वाली सर्विसें प्रक्रियात्मक कोड बन जाती हैं |
| एक domain गतिविधि को भाषा में दृश्यमान बनाती है | I/O और संचालन को बाहर रखने के लिए अनुशासन चाहिए |

केंद्रीय तनाव एक समृद्ध मॉडल और एक सुविधाजनक मॉडल के बीच है। domain सर्विसें एक समृद्ध मॉडल का एक वैध हिस्सा हैं जब अवधारणा वास्तव में objects में फैली एक गतिविधि है। वे प्रक्रियात्मक कोड की ओर सबसे सामान्य बच निकलने का रास्ता भी हैं, क्योंकि कोई भी method एक में ले जाया जा सकता है। एक उपयोगी परीक्षण: अगर आप operation को एक domain विशेषज्ञ को “X, Y करता है” के रूप में समझा सकते हैं, तो वह X का है; अगर व्याख्या “हम इन X और Z को ध्यान में रखते हुए Y करते हैं” है, तो यह संभवतः एक domain सर्विस है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे स्थितिहीन रखें।** केवल policies और दर tables जैसे read-only सहयोगी inject करें। fields में प्रति-अनुरोध डेटा cache न करें।
- **जहाँ कर सकें शुद्ध फ़ंक्शन पसंद करें।** application सर्विस को डेटा load करने और पास करने दें, ताकि domain सर्विस कोई I/O न करे। अगर सर्विस को query करनी ही है (उदाहरण के लिए, विशिष्टता जाँचने के लिए), तो domain में परिभाषित एक interface पर निर्भर रहें।
- **values लौटाएँ, फिर aggregates को उन्हें लागू करने दें।** एक `Allocation` लौटाना जिसे `Order` स्वीकार करता है, हर aggregate को अपने अपरिवर्तनीयों का प्रभारी रखता है।
- **aggregate सीमाओं का सम्मान करें।** एक domain सर्विस जो एक transaction में दो aggregates संशोधित करती है [एग्रीगेट](../एग्रीगेट/) नियमों को कमज़ोर करती है। अगर दोनों को बदलना है, तो events और अंततः संगति पसंद करें, जब तक विशेषज्ञ परमाणुता पर ज़ोर न दें और aggregates एक भंडार साझा न करें।
- **इसका नाम गतिविधि पर रखें।** `FulfillmentAllocator`, `TransferFunds`, `PremiumCalculator`; `OrderManager` या `OrderHelper` नहीं।
- **फ़ंक्शन ठीक हैं।** TypeScript में, एक `allocate` फ़ंक्शन export करने वाला module एक पूरी तरह अच्छी domain सर्विस है; एक class मुख्य रूप से policies inject करने के लिए उपयोगी है।
- **GRASP से संबंध।** एक domain सर्विस अक्सर domain परत में एक [प्योर फ़ैब्रिकेशन](../प्योर-फ़ैब्रिकेशन/) है, उचित ठहराई गई क्योंकि विशेषज्ञ वास्तव में गतिविधि के बारे में बात करते हैं।

## ज्ञात उपयोग

- एवन्स का *Domain-Driven Design* domain सर्विसों के उदाहरणों के रूप में खातों के बीच एक धन स्थानांतरण और एक cargo routing सर्विस उपयोग करता है।
- वर्नन का *Implementing Domain-Driven Design* सर्विसों को एक अध्याय समर्पित करता है और प्रमाणीकरण और गणनाओं के लिए domain सर्विसें दिखाता है, उन्हें application सर्विसों से अलग करते हुए।
- माइक्रोसॉफ़्ट का .NET microservices मार्गदर्शन अपने परतदार DDD microservice डिज़ाइन में domain सर्विसों को application सर्विसों से अलग करता है।

## संबंधित पैटर्न

- [एप्लिकेशन सर्विस](../एप्लिकेशन-सर्विस/): use cases का संचालन करती है और domain सर्विसों को बुलाती है; कोई व्यावसायिक नियम नहीं रखती।
- [सर्विस लेयर](../सर्विस-लेयर/): Fowler की application-सीमा परत, जो domain सर्विसों के बजाय application सर्विसों से मेल खाती है।
- [एग्रीगेट](../एग्रीगेट/): domain सर्विसें aggregates के साथ उनके public methods के ज़रिए काम करती हैं और उनकी सीमाओं का सम्मान करती हैं।
- [एंटिटी](../एंटिटी/) और [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): व्यवहार के डिफ़ॉल्ट घर; एक सर्विस केवल तब उपयोग करें जब कोई फिट न हो।
- [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/): सारे व्यवहार को सर्विसों में ले जाने से होने वाला anti-pattern।
- [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/): एक पुन: प्रयोज्य व्यावसायिक नियम या चयन मानदंड को समाहित करने का एक विकल्प।
- [प्योर फ़ैब्रिकेशन](../प्योर-फ़ैब्रिकेशन/): एक ऐसी class गढ़ने का GRASP सिद्धांत जो एक domain अवधारणा नहीं है; एक domain सर्विस domain-भाषा version है।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 5, “A Model Expressed in Software”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 7, “Services”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler, “AnemicDomainModel”, martinfowler.com, 2003। <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002 (Service Layer)।
- Microsoft, “Design a microservice domain model”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft, “Using tactical DDD to design microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Scott Millett और Nick Tune, *Patterns, Principles, and Practices of Domain-Driven Design*, Wrox, 2015। <https://www.wiley.com/en-us/Patterns%2C+Principles%2C+and+Practices+of+Domain+Driven+Design-p-9781118714706>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021।
