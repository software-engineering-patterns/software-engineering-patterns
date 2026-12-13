---
title: फ़ेक ऑब्जेक्ट
slug: फ़ेक-ऑब्जेक्ट
category: testing
kind: pattern
summary: tests में एक भारी निर्भरता को उसी interface के एक छोटे, काम करने वाले कार्यान्वयन से बदलें, जैसे एक in-memory repository, जो वास्तविक चीज़ की लागत या दुष्प्रभावों के बिना सुसंगत व्यवहार करता है।
aliases:
  - फ़ेक ऑब्जेक्ट
  - नक़ली ऑब्जेक्ट
  - फ़ेक
  - इन-मेमोरी फ़ेक
  - Fake Object
  - Fake
  - In-memory fake
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - test-isolation
related:
  - टेस्ट-डबल
  - टेस्ट-स्टब
  - मॉक-ऑब्जेक्ट
  - टेस्ट-स्पाई
  - डमी-ऑब्जेक्ट
  - रिपॉज़िटरी
  - हर्मेटिक-टेस्ट
  - सर्विस-वर्चुअलाइज़ेशन
---
# फ़ेक ऑब्जेक्ट

## सारांश

एक fake object एक निर्भरता के interface का एक वास्तविक, काम करने वाला कार्यान्वयन है जो एक ऐसा शॉर्टकट लेता है जो production संस्करण नहीं ले सकता: यह डेटा को एक डेटाबेस के बजाय एक map में रखता है, “email” को एक array में भेजता है, या system clock के बजाय एक variable से समय पढ़ता है। परीक्षण के तहत कोड इससे ठीक वैसे ही बात करता है जैसे वास्तविक चीज़ से करता, और fake सुसंगत उत्तर देता है, इसलिए एक कॉल में लिखा मान अगली में वापस आता है। आपको तेज़, नियतात्मक tests मिलते हैं जो फिर भी व्यवहार के यथार्थवादी अनुक्रमों का अभ्यास करते हैं।

## अन्य नाम

फ़ेक (fake), इन-मेमोरी फ़ेक (in-memory fake)। Gerard Meszaros इसे [test double](https://en.wikipedia.org/wiki/Test_double) के पाँच प्रकारों में से एक के रूप में सूचीबद्ध करते हैं, [डमी ऑब्जेक्ट](../डमी-ऑब्जेक्ट/), [टेस्ट स्टब](../टेस्ट-स्टब/), [टेस्ट स्पाई](../टेस्ट-स्पाई/), और [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/) के साथ। विशिष्ट fakes को अक्सर उसके नाम पर रखा जाता है जिसे वे बदलते हैं: नक़ली डेटाबेस, in-memory डेटाबेस, नक़ली web सर्विस, नक़ली clock।

## उद्देश्य

tests को system under test (SUT) का अभ्यास एक ऐसी निर्भरता के विरुद्ध करने दें जो वास्तविक की तरह व्यवहार करती है, वास्तविक कार्यान्वयन की धीमी गति, लागत, अनियतता, या दुष्प्रभावों के बिना।

## समस्या

एक order सर्विस पर विचार करें। एक ऑर्डर देना stock आरक्षित करता है, ऑर्डर सहेजता है, और बाद में एक ग्राहक को इसे रद्द करने देता है, जो आरक्षण छोड़ता है। उनमें से हर चरण PostgreSQL समर्थित एक `OrderRepository` और एक warehouse API बुलाने वाले `InventoryGateway` से होकर जाता है।

आप इसे वास्तविक डेटाबेस के विरुद्ध परख सकते हैं, लेकिन तब हर test को एक चलता server, schema migrations, और सफ़ाई चाहिए, और suite मिनट लेता है। आप repository को एक stub से बदल सकते हैं जो तैयार मान लौटाता है, लेकिन रद्दीकरण test में एक समस्या है: इसे वह ऑर्डर खोजना है जो “ऑर्डर दें” चरण ने अभी सहेजा, उस चरण द्वारा सेट status के साथ। `findById.mockResolvedValue(someOrder)` से configured एक stub वह लौटाता है जो आपने उसे बताया, इसकी परवाह किए बिना कि SUT ने क्या लिखा। test अब SUT के वास्तविक writes के बजाय SUT के writes के बारे में test लेखक के अनुमान को encode करता है, और एक bug जहाँ सर्विस status बदलाव सहेजना भूल जाती है निकल जाता है।

परिदृश्य बढ़ने के साथ mocking frameworks इसे बदतर बनाते हैं। “ऑर्डर दें, फिर आंशिक रूप से ship करें, फिर शेष रद्द करें” का एक test एक दर्जन `when(...).thenReturn(...)` पंक्तियों के साथ समाप्त होता है जो कार्यान्वयन को चरण-दर-चरण दर्पण करती हैं। सर्विस को `save` दो बार के बजाय एक बार बुलाने के लिए refactor करें और test विफल होता है भले ही व्यवहार समान है। वह [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/) गंध है, और यह एक scripted double से एक stateful भूमिका निभाने को कहने से आती है।

## संदर्भ और प्रभावी कारक

- **वास्तविक निर्भरताएँ धीमी या अनुपलब्ध हैं।** डेटाबेस, message brokers, भुगतान gateways, और third-party APIs प्रति test सेकंड जोड़ते हैं, credentials चाहते हैं, या प्रति कॉल पैसा लेते हैं।
- **वास्तविक निर्भरताएँ अनियतात्मक हैं।** घड़ियाँ आगे बढ़ती हैं, IDs यादृच्छिक हैं, networks packets गिराते हैं।
- **SUT निर्भरता के साथ एक वार्तालाप करता है।** यह लिखता है, वापस पढ़ता है, अद्यतन करता है, और पूछता है। जो मान यह पहले पास करता है वे बाद में वापस आने चाहिए।
- **scripted doubles tests को कॉल अनुक्रमों से जोड़ते हैं।** हर stubbed लौटाया मान इस बारे में एक कथन है कि SUT कैसे लागू है।
- **एक fake कोड है, और कोड ग़लत हो सकता है।** अगर fake वास्तविक चीज़ से अलग व्यवहार करता है, तो tests पास होते हैं और production विफल होता है।
- **किसी को इसका अनुरक्षण करना होगा।** एक fake उस interface के साथ बढ़ता है जिसे यह लागू करता है।

## समाधान

निर्भरता के interface का एक हल्का कार्यान्वयन लिखें जो आपके कोड द्वारा उपयोग किए operations के लिए वही देखने योग्य व्यवहार देता है, जबकि उन गुणों को छोड़ता है जिनकी tests को ज़रूरत नहीं: स्थायित्व, scalability, सुरक्षा, network परिवहन। इसे SUT में उसी seam के ज़रिए स्थापित करें जो वास्तविक कार्यान्वयन उपयोग करता है, आमतौर पर constructor [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/)।

एक stub या mock के विपरीत, एक fake प्रति test अपेक्षित कॉलों या लौटाए मानों के साथ configured नहीं होता। tests इसे एक आरंभिक state में रखते हैं (अक्सर `seed` जैसे एक केवल-test “पिछले दरवाज़े” method के ज़रिए), SUT चलाते हैं, और फिर SUT के परिणामों या fake की परिणामी state का निरीक्षण करते हैं।

प्रतिभागी हैं:

- **System under test**: परखा जा रहा कोड, उदाहरण के लिए `OrderService`।
- **Depended-on component (DOC)**: वह interface जिसकी SUT को ज़रूरत है, उदाहरण के लिए `OrderRepository`।
- **वास्तविक कार्यान्वयन**: production class, उदाहरण के लिए `PostgresOrderRepository`।
- **Fake object**: उसी interface का हल्का कार्यान्वयन, उदाहरण के लिए `InMemoryOrderRepository`।
- **Contract tests**: एक साझा test suite जो वास्तविक कार्यान्वयन और fake दोनों के विरुद्ध चलता है, जो fake को ईमानदार रखता है।

## संरचना

```mermaid
classDiagram
    class OrderService {
        +placeOrder(cmd)
        +cancelOrder(id)
    }
    class OrderRepository {
        <<interface>>
        +save(order)
        +findById(id)
    }
    class PostgresOrderRepository {
        +save(order)
        +findById(id)
    }
    class InMemoryOrderRepository {
        -orders: Map
        +save(order)
        +findById(id)
        +seed(orders)
    }
    OrderService --> OrderRepository
    OrderRepository <|.. PostgresOrderRepository
    OrderRepository <|.. InMemoryOrderRepository
```

`OrderService` केवल `OrderRepository` interface पर निर्भर है। production wiring `PostgresOrderRepository` पास करती है; tests `InMemoryOrderRepository` पास करते हैं। fake का `seed` method interface का हिस्सा नहीं है, इसलिए production कोड इसे नहीं बुला सकता; यह केवल tests को जल्दी state व्यवस्थित करने देने के लिए मौजूद है। एक साझा contract suite दोनों कार्यान्वयनों का अभ्यास करता है ताकि उनका देखने योग्य व्यवहार वही रहे।

## उदाहरण

domain types और वह interface जिस पर सर्विस निर्भर है:

```typescript
export type OrderStatus = "placed" | "canceled";

export interface Order {
  readonly id: string;
  readonly customerId: string;
  readonly lines: ReadonlyArray<{ sku: string; quantity: number }>;
  readonly status: OrderStatus;
  readonly placedAt: Date;
}

export interface OrderRepository {
  save(order: Order): Promise<void>;
  findById(id: string): Promise<Order | undefined>;
  findOpenByCustomer(customerId: string): Promise<Order[]>;
}

export interface Clock {
  now(): Date;
}
```

नक़ली repository। यह objects को अंदर और बाहर जाते समय copy करता है ताकि tests साझा references के ज़रिए संयोग से पास न हो सकें, fakes के एक डेटाबेस से अधिक क्षमाशील होने का एक क्लासिक तरीक़ा।

```typescript
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();

  async save(order: Order): Promise<void> {
    this.orders.set(order.id, structuredClone(order));
  }

  async findById(id: string): Promise<Order | undefined> {
    const found = this.orders.get(id);
    return found ? structuredClone(found) : undefined;
  }

  async findOpenByCustomer(customerId: string): Promise<Order[]> {
    return [...this.orders.values()]
      .filter((o) => o.customerId === customerId && o.status === "placed")
      .sort((a, b) => a.placedAt.getTime() - b.placedAt.getTime())
      .map((o) => structuredClone(o));
  }

  // Test-only back door: arrange state without going through the SUT.
  seed(...orders: Order[]): void {
    for (const order of orders) this.orders.set(order.id, structuredClone(order));
  }
}

export class FakeClock implements Clock {
  constructor(private current: Date) {}
  now(): Date {
    return new Date(this.current);
  }
  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
```

परीक्षण के तहत सर्विस एक व्यावसायिक नियम लागू करती है: एक ऑर्डर केवल दिए जाने के 30 मिनट के भीतर रद्द किया जा सकता है।

```typescript
export class CancellationWindowClosedError extends Error {
  constructor(orderId: string) {
    super(`Order ${orderId} can no longer be canceled`);
    this.name = "CancellationWindowClosedError";
  }
}

const CANCELLATION_WINDOW_MS = 30 * 60 * 1000;

export class OrderService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly clock: Clock,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  async placeOrder(customerId: string, lines: Order["lines"]): Promise<Order> {
    const order: Order = { id: this.newId(), customerId, lines, status: "placed", placedAt: this.clock.now() };
    await this.orders.save(order);
    return order;
  }

  async cancelOrder(orderId: string): Promise<void> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Unknown order ${orderId}`);
    if (this.clock.now().getTime() - order.placedAt.getTime() > CANCELLATION_WINDOW_MS) {
      throw new CancellationWindowClosedError(orderId);
    }
    await this.orders.save({ ...order, status: "canceled" });
  }
}
```

tests Node का अंतर्निहित test runner उपयोग करते हैं। ध्यान दें कि यहाँ कुछ भी `findById` को script नहीं करता: सर्विस एक ऑर्डर लिखती है, और fake ठीक वह लौटाता है जो लिखा गया।

```typescript
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

let repo: InMemoryOrderRepository;
let clock: FakeClock;
let service: OrderService;

beforeEach(() => {
  repo = new InMemoryOrderRepository();
  clock = new FakeClock(new Date("2026-03-02T10:00:00Z"));
  service = new OrderService(repo, clock);
});

test("a customer can cancel an order within the window", async () => {
  const order = await service.placeOrder("cus_42", [{ sku: "MUG-01", quantity: 2 }]);
  clock.advance(10 * 60 * 1000);

  await service.cancelOrder(order.id);

  assert.equal((await repo.findById(order.id))?.status, "canceled");
  assert.deepEqual(await repo.findOpenByCustomer("cus_42"), []);
});

test("cancellation is refused after 30 minutes", async () => {
  const order = await service.placeOrder("cus_42", [{ sku: "MUG-01", quantity: 1 }]);
  clock.advance(31 * 60 * 1000);

  await assert.rejects(service.cancelOrder(order.id), CancellationWindowClosedError);
  assert.equal((await repo.findById(order.id))?.status, "placed");
});
```

अंत में, वह contract suite जो fake को ईमानदार रखता है। वही फ़ंक्शन हर build में fake के विरुद्ध और एक धीमे integration चरण में PostgreSQL repository के विरुद्ध चलता है।

```typescript
export function orderRepositoryContract(name: string, makeRepo: () => Promise<OrderRepository>): void {
  test(`${name}: findOpenByCustomer excludes canceled orders and sorts by placement`, async () => {
    const repo = await makeRepo();
    const base = { customerId: "cus_7", lines: [{ sku: "TEA-02", quantity: 1 }] };
    await repo.save({ ...base, id: "o2", status: "placed", placedAt: new Date("2026-01-02T00:00:00Z") });
    await repo.save({ ...base, id: "o1", status: "placed", placedAt: new Date("2026-01-01T00:00:00Z") });
    await repo.save({ ...base, id: "o3", status: "canceled", placedAt: new Date("2026-01-03T00:00:00Z") });

    const open = await repo.findOpenByCustomer("cus_7");
    assert.deepEqual(open.map((o) => o.id), ["o1", "o2"]);
  });
}

orderRepositoryContract("InMemoryOrderRepository", async () => new InMemoryOrderRepository());
// In the integration suite:
// orderRepositoryContract("PostgresOrderRepository", () => makePostgresRepoWithCleanSchema());
```

## कब उपयोग करें

- निर्भरता test वातावरण में धीमी, महँगी, flaky, या अनुपलब्ध है: एक डेटाबेस, एक भुगतान gateway, एक cloud storage bucket, एक email provider।
- SUT का निर्भरता के साथ एक बहु-चरण वार्तालाप है, जहाँ पहले लिखे मान बाद में वापस पढ़े जाने चाहिए।
- आप पाते हैं कि आप stubbed लौटाए मानों की लंबी श्रृंखलाएँ लिख रहे हैं जो कार्यान्वयन को दर्पण करती हैं।
- codebase के पार कई tests वही निर्भरता उपयोग करते हैं, इसलिए एक अच्छी तरह बना fake कई गुना अपनी क़ीमत चुकाता है।
- आपको समय, यादृच्छिकता, या ID निर्माण का नियतात्मक नियंत्रण चाहिए (नक़ली clocks और नक़ली ID generators मौजूद सबसे मूल्यवान fakes में से हैं)।
- आप application को बाहरी सर्विसों के बिना स्थानीय रूप से या demos में चलाना चाहते हैं।

## कब उपयोग न करें

- test को केवल एक query का एक तैयार उत्तर चाहिए। एक [टेस्ट स्टब](../टेस्ट-स्टब/) सस्ता है और अपना इरादा अधिक स्पष्ट रूप से बताता है।
- test का उद्देश्य यह जाँचना है कि एक विशिष्ट कॉल की गई, जैसे “एक audit घटना प्रकाशित हुई”। एक [टेस्ट स्पाई](../टेस्ट-स्पाई/) या [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/) उपयोग करें।
- परीक्षण के तहत पथ द्वारा निर्भरता वास्तव में कभी उपयोग नहीं होती। एक [डमी ऑब्जेक्ट](../डमी-ऑब्जेक्ट/) पास करें।
- जिस व्यवहार को आपको सत्यापित करना है वह स्वयं वास्तविक निर्भरता में रहता है: SQL query अर्थ, लेनदेन अलगाव, अद्वितीय बाधाएँ, full-text ranking। वास्तविक चीज़ के विरुद्ध परखें, उदाहरण के लिए एक container में।
- एक विश्वसनीय fake लिखना वास्तविक चीज़ चलाने से कठिन है। एक container में एक हल्का वास्तविक डेटाबेस अक्सर एक query भाषा को फिर से लागू करने से सरल है।
- interface विशाल है और कोड इसका एक छोटा टुकड़ा उपयोग करता है। पहले interface को संकीर्ण करें (एक adapter जिसके आप स्वामी हैं), फिर उसे fake करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| तेज़ और नियतात्मक: tests बिना network के मिलीसेकंड में चलते हैं | fake वास्तविक व्यवहार से भटक सकता है, झूठा आत्मविश्वास उत्पन्न करते हुए |
| प्रति-test scripting के बिना यथार्थवादी, stateful परिदृश्यों का समर्थन करता है | बनाने और अनुरक्षित करने में वास्तविक engineering प्रयास लगता है |
| tests परिणामों पर assert करते हैं, इसलिए वे कॉल अनुक्रमों की refactoring से बचते हैं | वह व्यवहार छिपाता है जिसे fake मॉडल नहीं करता (बाधाएँ, अलगाव, विलंबता) |
| एक fake सैकड़ों tests और स्थानीय विकास की सेवा करता है | fake में एक bug SUT में एक bug को छिपा सकता है |
| निर्भरता के इर्द-गिर्द एक स्वच्छ interface को प्रोत्साहित करता है | केवल-test सुविधाएँ जोड़ना लुभावना है जो interface में लीक होती हैं |

केंद्रीय तनाव विश्वसनीयता बनाम लागत है। एक fake वास्तविक निर्भरता से सस्ता होकर अपनी क़ीमत कमाता है, और यह केवल तब तक भरोसेमंद रहता है जब तक यह वास्तविक निर्भरता की तरह व्यवहार करता है। इसे हल करें एक vendor के फैले हुए interface के बजाय अपने स्वामित्व वाले एक संकीर्ण interface को fake करके, fake और वास्तविक कार्यान्वयन दोनों के विरुद्ध एक साझा contract test suite चलाकर, और उस व्यवहार के लिए वास्तविक चीज़ उपयोग करने वाले integration tests का एक छोटा समूह रखकर जिसे fake जान-बूझकर छोड़ता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जिस interface को आप fake करते हैं उसके स्वामी बनें।** अपने `OrderRepository` को fake करें, डेटाबेस driver को नहीं। एक driver या ORM को fake करना आपको SQL को फिर से लागू करने में खींचता है।
- **अंदर और बाहर जाते समय copy करें।** in-memory fakes जो वही object reference वापस देते हैं एक test को पास होने देते हैं जब SUT एक entity को बदलता है और इसे सहेजना भूल जाता है। वास्तविक storage वह बदलाव खो देता।
- **उन विफलताओं को मॉडल करें जो मायने रखती हैं।** अगर वास्तविक repository एक दोहरी key पर throw करता है, तो fake को भी करना चाहिए। fake को माँग पर विफल करने के लिए एक switch पर विचार करें ताकि त्रुटि पथ परखने योग्य हों।
- **पिछले दरवाज़ों को interface से बाहर रखें।** `seed` और `clear` जैसे methods केवल fake class पर होते हैं।
- **fakes को वास्तविक कार्यान्वयन के साथ भेजें।** जब एक client library की स्वामी टीम इसका fake भी प्रकाशित करती है, तो fake के सही रहने की संभावना कहीं अधिक है। Google testing पुस्तक ठीक इसी के लिए तर्क देती है।
- **रूपांतर।** Meszaros नक़ली डेटाबेस, in-memory डेटाबेस, नक़ली web सर्विसें, और नक़ली सर्विस परतों के नाम देते हैं। replay के लिए वास्तविक प्रतिक्रियाएँ पकड़ने वाले recording proxies (Martin Fowler का “self-initializing fake”) एक fake और [सर्विस वर्चुअलाइज़ेशन](../सर्विस-वर्चुअलाइज़ेशन/) के बीच बैठते हैं।
- **“fake” को “कोई भी double” से भ्रमित न करें।** कुछ libraries हर double को एक fake कहती हैं। इस catalog में, एक fake का काम करने वाला व्यवहार है; एक stub के तैयार उत्तर हैं।

## ज्ञात उपयोग

- स्प्रिंग बूट परियोजनाएँ अक्सर repository tests को production डेटाबेस के बजाय एक embedded H2 डेटाबेस के विरुद्ध चलाती हैं, डेटाबेस स्तर पर एक fake; आधुनिक मार्गदर्शन डेटाबेस-विशिष्ट व्यवहार के लिए तेज़ी से containers को पसंद करता है।
- गो मानक library का `net/http/httptest` package एक in-process HTTP server देता है जिसे tests एक नक़ली web सर्विस के रूप में उपयोग करते हैं।
- लोकलस्टैक विकास और परीक्षण के लिए कई अमेज़न वेब सर्विसेज़ APIs का स्थानीय रूप से अनुकरण करता है।
- माइक्रोसॉफ़्ट का Entity Framework Core परीक्षण के लिए एक in-memory provider का दस्तावेज़ीकरण करता है और एक relational डेटाबेस से इसके अंतरों के बारे में स्पष्ट रूप से चेतावनी देता है।
- समय-यात्रा fakes जैसे साइनन के नक़ली timers और जेस्ट और वाइटेस्ट के नक़ली timers system clock को बदलते हैं।

## संबंधित पैटर्न

- [टेस्ट डबल](../टेस्ट-डबल/): छत्र शब्द; एक fake काम करने वाले व्यवहार वाला double का प्रकार है।
- [टेस्ट स्टब](../टेस्ट-स्टब/): प्रति test configured तैयार अप्रत्यक्ष इनपुट लौटाता है; एक fake अपनी state से उत्तर गणना करता है।
- [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/): अपेक्षित कॉलें सत्यापित करता है; एक fake कुछ सत्यापित नहीं करता।
- [टेस्ट स्पाई](../टेस्ट-स्पाई/): बाद के assertions के लिए कॉलें दर्ज करता है; एक fake भी state दर्ज कर सकता है, लेकिन इसका उद्देश्य व्यवहार करना है, देखना नहीं।
- [डमी ऑब्जेक्ट](../डमी-ऑब्जेक्ट/): एक parameter भरता है जो कभी उपयोग नहीं होता; एक fake भारी रूप से उपयोग होता है।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): fake करने का सबसे आम interface; एक in-memory repository मानक उदाहरण है।
- [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/): fakes एक test से बाहरी निर्भरताएँ हटाने का एक मुख्य उपकरण हैं।
- [सर्विस वर्चुअलाइज़ेशन](../सर्विस-वर्चुअलाइज़ेशन/): एक भारी, process-बाहर चचेरा भाई जो पूरी network सर्विसों का अनुकरण करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। पैटर्न नाम और test double वर्गीकरण का स्रोत। <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros, “Fake Object”, xunitpatterns.com। <http://xunitpatterns.com/Fake%20Object.html>
- Martin Fowler, “Mocks Aren't Stubs”, martinfowler.com, 2007। <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, “TestDouble”, martinfowler.com, 2006। <https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler, “InMemoryTestDatabase”, martinfowler.com। <https://martinfowler.com/bliki/InMemoryTestDatabase.html>
- Martin Fowler, “SelfInitializingFake”, martinfowler.com। <https://martinfowler.com/bliki/SelfInitializingFake.html>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google*, O'Reilly, 2020, अध्याय 13, “Test Doubles”। <https://abseil.io/resources/swe-book/html/ch13.html>
- Google Testing Blog, “Testing on the Toilet: Know Your Test Doubles”, 2013। <https://testing.googleblog.com/2013/07/testing-on-toilet-know-your-test-doubles.html>
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। <http://www.growing-object-oriented-software.com/>
