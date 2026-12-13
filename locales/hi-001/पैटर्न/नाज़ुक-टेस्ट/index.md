---
title: नाज़ुक टेस्ट
slug: नाज़ुक-टेस्ट
category: anti-patterns
kind: anti-pattern
summary: एक परीक्षण जो तब टूटता है जब कोड ऐसे तरीकों से बदलता है जो उस व्यवहार को प्रभावित नहीं करते जिसे इसे जाँचना है, क्योंकि यह परिणामों के बजाय संरचना, data, या संदर्भ से coupled है।
aliases:
  - फ़्रैजाइल टेस्ट
  - नाज़ुक परीक्षण
  - भंगुर परीक्षण
  - अति-निर्दिष्ट परीक्षण
  - Fragile Test
  - Brittle Test
  - Overspecified Test
tags:
  - testing
  - test-design
  - coupling
  - refactoring
related:
  - फ़्लेकी-टेस्ट
  - आइसक्रीम-कोन
  - मॉक-ऑब्जेक्ट
  - फ़ेक-ऑब्जेक्ट
  - पेज-ऑब्जेक्ट
  - टेस्ट-डेटा-बिल्डर
  - कस्टम-असर्शन
  - शेयर्ड-फ़िक्स्चर
---
# नाज़ुक टेस्ट

## सारांश

एक fragile परीक्षण तब विफल होता है जब आप परीक्षणाधीन सिस्टम को एक ऐसे तरीके से बदलते हैं जो उसके लिए मायने नहीं रखना चाहिए। आप एक private method का नाम बदलते हैं, दो database calls को एक में batch करते हैं, एक record में एक field जोड़ते हैं, या एक log संदेश को फिर से शब्द देते हैं, और एक दर्जन परीक्षण लाल हो जाते हैं भले ही हर user-दृश्य व्यवहार अपरिवर्तित है। परीक्षण यह जाँच रहे हैं कि कोड अपना काम कैसे करता है बजाय इसके कि काम क्या है, इसलिए वे refactoring की रक्षा करने के बजाय उसे दंडित करते हैं।

## अन्य नाम

भंगुर परीक्षण (Brittle Test), अति-निर्दिष्ट परीक्षण (Overspecified Test)। Gerard Meszaros *xUnit Test Patterns* (2007) में Fragile Test को एक test smell के रूप में catalog करते हैं। Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns* (2020) में, विपरीत गुण को “refactoring के प्रति प्रतिरोध” के रूप में प्रस्तुत करते हैं, एक अच्छे unit परीक्षण के उनके चार स्तंभों में से एक, और fragile परीक्षणों द्वारा उत्पन्न विफलताओं को “false positives” कहते हैं।

fragile [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/) के समान नहीं है। एक flaky परीक्षण एक ही कोड पर अलग परिणाम देता है। एक fragile परीक्षण हर बार वही ग़लत परिणाम देता है, लेकिन केवल एक ऐसे बदलाव के बाद जो हानिरहित होना चाहिए था। दोनों भरोसे को कम करते हैं, और उन्हें अलग इलाज चाहिए।

## लक्षण

- **refactoring परीक्षण तोड़ती है।** एक शुद्ध पुनर्गठन जो कोई व्यवहार नहीं बदलता आपको एक घंटे के लिए परीक्षण files संपादित करते छोड़ देता है।
- **एक कारण से कई परीक्षण विफल होते हैं।** एक constructor signature, एक database column, एक CSS (Cascading Style Sheets) selector, या एक साझा fixture बदलना 30 परीक्षणों को एक साथ विफल करता है।
- **परीक्षण diffs production diffs को प्रतिबिंबित करते हैं।** हर pull request जो `OrderService` बदलता है `OrderService.test.ts` को पंक्ति दर पंक्ति भी बदलता है, भले ही कोई व्यवहार नहीं बदला।
- **हर जगह mock सत्यापन।** परीक्षण assert करते हैं कि सहयोगी A को ठीक इन arguments के साथ एक बार call किया गया, फिर B को call किया गया, फिर C को, आंतरिक सहयोगियों सहित जो किसी और का काम नहीं हैं।
- **पूरे objects की string और snapshot तुलना।** एक परीक्षण एक बड़े JSON string या एक बड़े snapshot की तुलना करता है, और कोई भी नया field, फिर से क्रमित key, या formatting बदलाव इसे विफल करता है।
- **private methods का परीक्षण।** परीक्षण casts, reflection, या “visible for testing” exports के साथ अंदर पहुँचते हैं।
- **“बस snapshot update करें।”** एक लाल snapshot परीक्षण पर सामान्य प्रतिक्रिया diff पढ़े बिना इसे फिर से बनाना है।

## कारण

Meszaros मूल कारणों को चार “संवेदनशीलताओं” में समूहित करते हैं, साथ में कुछ विशिष्ट coding आदतें:

- **Interface Sensitivity।** परीक्षण interface के कई भागों को सीधे call करते हैं, इसलिए कोई भी signature बदलाव उन्हें तोड़ता है। recorded clicks या कच्चे selectors के ज़रिए एक UI चलाने वाले परीक्षण क्लासिक मामला हैं, और यही कारण है कि [आइसक्रीम कोन](../आइसक्रीम-कोन/) बनाए रखने में इतना महँगा है।
- **Behavior Sensitivity।** एक व्यवहार में बदलाव उन परीक्षणों को तोड़ता है जो किसी और चीज़ के बारे में थे, क्योंकि उन परीक्षणों ने अपना fixture set up करने या अपने लक्ष्य तक अप्रत्यक्ष रूप से पहुँचने के लिए बदले व्यवहार का उपयोग किया।
- **Data Sensitivity।** परीक्षण एक [शेयर्ड फ़िक्स्चर](../शेयर्ड-फ़िक्स्चर/) या एक seeded database में पंक्तियों पर निर्भर करते हैं। कोई अपने नए परीक्षण के लिए एक product जोड़ता है और आपका “products की गिनती” assertion टूट जाता है।
- **Context Sensitivity।** परीक्षण कोड के बाहर किसी चीज़ पर निर्भर करते हैं: तिथि, locale, मशीन का समय क्षेत्र, एक feature flag।
- **Overspecified Software।** हर बाहर जाने वाली call को सत्यापित करने के लिए [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/) का भारी उपयोग, आंतरिक helpers को calls सहित। Fowler का “Mocks Aren't Stubs” “mockist” शैली की इस लागत पर चर्चा करता है: परीक्षण implementation से coupled हो जाते हैं।
- **Sensitive Equality।** objects की उनके string रूप के ज़रिए तुलना करना, इसलिए formatting बदलाव समानता तोड़ते हैं।
- **Fragile Fixture।** एक मानक fixture को एक नए परीक्षण के अनुकूल संशोधित किया जाता है, और अन्य परीक्षण जिन्होंने इसका उपयोग किया टूट जाते हैं।

इनमें से अधिकांश के नीचे वही चीज़ है: परीक्षण बहुत अधिक जानता है। यह उन implementation विवरणों पर निर्भर करता है जिन्हें कोड बदलने के लिए स्वतंत्र था, जो परीक्षण की तरफ़ से [information hiding](https://en.wikipedia.org/wiki/Information_hiding) का उल्लंघन करता है।

## परिणाम

- **refactoring रुक जाती है।** जब हर सफ़ाई की लागत परीक्षण मरम्मत की एक दोपहर है, लोग सफ़ाई करना बंद कर देते हैं। जो परीक्षण बदलाव को सुरक्षित बनाने वाले थे वे इसे महँगा बनाते हैं।
- **शोर लोगों को परीक्षणों को आँख मूँदकर संपादित करना सिखाता है।** अगर अधिकांश विफलताएँ झूठे alarms हैं, आदत “परीक्षण पास करवाएँ” बन जाती है। अंततः एक वास्तविक regression अपेक्षित मान बदलकर “ठीक” हो जाता है।
- **परीक्षण हटा दिए जाते हैं।** समय-सीमा के अंतर्गत टीमें उन परीक्षणों को हटाती या छोड़ती हैं जो सबसे अधिक टूटते हैं, जो अक्सर सबसे जटिल कोड को कवर करने वाले होते हैं।
- **उच्च रखरखाव लागत।** Meszaros नोट करते हैं कि fragile परीक्षण उन projects पर विशेष रूप से हानिकारक हैं जो क्रमिक रूप से deliver करते हैं, क्योंकि कोड लगातार बदलता है और परीक्षणों को इसके साथ बदलना होता है।
- **फिर भी कम आत्मविश्वास।** उस सारे प्रयास के बावजूद, एक suite जो call अनुक्रमों को सत्यापित करता है पास हो सकता है जबकि वास्तविक परिणाम ग़लत है, क्योंकि किसी ने परिणाम नहीं जाँचा।

## उदाहरण

एक order सर्विस पंक्तियों की कीमत लगाती है, order save करती है, और एक event प्रकाशित करती है। इसके परीक्षण हर सहयोगी को mock करते हैं और हर call को सत्यापित करते हैं।

```typescript
// order-service.ts
export interface OrderLine { sku: string; quantity: number }
export interface PlaceOrder { orderId: string; customerId: string; lines: OrderLine[] }
export interface SavedOrder { id: string; customerId: string; totalCents: number; status: "placed" }

export interface PricingClient { priceOf(sku: string): Promise<number> }
export interface OrderRepository { save(order: SavedOrder): Promise<void> }
export interface EventBus { publish(topic: string, payload: string): Promise<void> }

export class OrderService {
  constructor(
    private readonly pricing: PricingClient,
    private readonly orders: OrderRepository,
    private readonly bus: EventBus,
  ) {}

  async place(cmd: PlaceOrder): Promise<SavedOrder> {
    let totalCents = 0;
    for (const line of cmd.lines) {
      totalCents += (await this.pricing.priceOf(line.sku)) * line.quantity;
    }
    const order: SavedOrder = { id: cmd.orderId, customerId: cmd.customerId, totalCents, status: "placed" };
    await this.orders.save(order);
    await this.bus.publish("orders", JSON.stringify({ type: "OrderPlaced", orderId: order.id, totalCents }));
    return order;
  }
}
```

```typescript
// order-service.test.ts
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { OrderService } from "./order-service.js";

test("place order", async () => {
  const priceOf = mock.fn(async (sku: string) => (sku === "MUG-01" ? 1_500 : 4_000));
  const save = mock.fn(async () => {});
  const publish = mock.fn(async () => {});
  const service = new OrderService({ priceOf }, { save }, { publish });

  await service.place({ orderId: "o-1", customerId: "c-9", lines: [{ sku: "MUG-01", quantity: 2 }, { sku: "KETTLE-04", quantity: 1 }] });

  assert.equal(priceOf.mock.callCount(), 2);
  assert.deepEqual(priceOf.mock.calls.map((c) => c.arguments), [["MUG-01"], ["KETTLE-04"]]);
  assert.deepEqual(save.mock.calls[0].arguments, [{ id: "o-1", customerId: "c-9", totalCents: 7_000, status: "placed" }]);
  assert.deepEqual(publish.mock.calls[0].arguments, ["orders", '{"type":"OrderPlaced","orderId":"o-1","totalCents":7000}']);
});
```

अब तीन उचित बदलाव आते हैं, जिनमें से कोई भी नहीं बदलता कि ग्राहक क्या देखता है:

1. pricing टीम network round trips कम करने के लिए `priceAll(skus)` जोड़ती है। इस पर स्विच करना call-गिनती और call-क्रम assertions को तोड़ता है।
2. order record एक `currency` field प्राप्त करता है। सटीक `save` argument तुलना टूटती है।
3. event payload एक नए subscriber के लिए `customerId` जोड़ता है, या कोई keys को फिर से क्रमित करता है। string तुलना टूटती है।

हर विफलता एक false positive है। इस बीच, एक चीज़ जो मायने रखती है (एक 2-mug, 1-kettle order की कीमत $70.00 है और placed के रूप में दर्ज है) केवल अप्रत्यक्ष रूप से जाँची जाती है, एक संरचनात्मक तुलना में दबी।

## रीफ़ैक्टर किया गया समाधान

सार्वजनिक interface के ज़रिए अवलोकनीय व्यवहार का परीक्षण करें, और केवल परिणामों और उन अंतःक्रियाओं को सत्यापित करें जो अनुबंध का हिस्सा हैं। ठोस रूप से:

- उन सहयोगियों के लिए एक [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/) (एक काम करने वाला in-memory implementation) का उपयोग करें जिनके आप स्वामी हैं, और calls सत्यापित करने के बजाय उस स्थिति पर assert करें जिसमें वे समाप्त होते हैं।
- अंतःक्रिया जाँचों को उन संदेशों के लिए आरक्षित रखें जो आपके सिस्टम को छोड़ते हैं और जिन पर कोई और निर्भर है, जैसे प्रकाशित event। तब भी, अर्थ (type, मुख्य fields) जाँचें, सटीक bytes नहीं।
- एक [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/) के साथ inputs बनाएँ ताकि एक नया आवश्यक field एक builder बदले, पचास परीक्षण नहीं।
- अर्थपूर्ण तुलनाओं को एक [कस्टम असर्शन](../कस्टम-असर्शन/) में लपेटें ताकि “समतुल्य” की परिभाषा एक स्थान पर रहे।

```typescript
// order-service.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { OrderService, type EventBus, type OrderRepository, type PlaceOrder, type PricingClient, type SavedOrder } from "./order-service.js";

class InMemoryOrders implements OrderRepository {
  readonly byId = new Map<string, SavedOrder>();
  async save(order: SavedOrder): Promise<void> { this.byId.set(order.id, order); }
}

class PriceList implements PricingClient {
  constructor(private readonly cents: Record<string, number>) {}
  async priceOf(sku: string): Promise<number> {
    const price = this.cents[sku];
    if (price === undefined) throw new Error(`Unknown SKU ${sku}`);
    return price;
  }
}

class RecordingBus implements EventBus {
  readonly events: Array<{ topic: string; body: Record<string, unknown> }> = [];
  async publish(topic: string, payload: string): Promise<void> {
    this.events.push({ topic, body: JSON.parse(payload) as Record<string, unknown> });
  }
}

const anOrder = (overrides: Partial<PlaceOrder> = {}): PlaceOrder => ({
  orderId: "o-1",
  customerId: "c-9",
  lines: [{ sku: "MUG-01", quantity: 1 }],
  ...overrides,
});

function assertPublished(bus: RecordingBus, type: string, fields: Record<string, unknown>): void {
  const match = bus.events.find((e) => e.body.type === type);
  assert.ok(match, `expected a ${type} event`);
  for (const [k, v] of Object.entries(fields)) assert.equal(match.body[k], v, `${type}.${k}`);
}

function setup() {
  const orders = new InMemoryOrders();
  const bus = new RecordingBus();
  const service = new OrderService(new PriceList({ "MUG-01": 1_500, "KETTLE-04": 4_000 }), orders, bus);
  return { orders, bus, service };
}

test("an order is priced and recorded as placed", async () => {
  const { orders, service } = setup();
  await service.place(anOrder({ lines: [{ sku: "MUG-01", quantity: 2 }, { sku: "KETTLE-04", quantity: 1 }] }));

  const saved = orders.byId.get("o-1");
  assert.equal(saved?.totalCents, 7_000);
  assert.equal(saved?.status, "placed");
});

test("placing an order announces it to other services", async () => {
  const { bus, service } = setup();
  await service.place(anOrder({ orderId: "o-2" }));
  assertPublished(bus, "OrderPlaced", { orderId: "o-2", totalCents: 1_500 });
});
```

तीन बदलावों को फिर से चलाएँ। `priceAll` पर स्विच करने का मतलब `PriceList` में एक method जोड़ना है; कोई assertion नहीं बदलता। एक नया `currency` field उन परीक्षणों द्वारा अनदेखा किया जाता है जिन्हें इसकी परवाह नहीं, और अगर यह command पर आवश्यक हो जाता है, तो केवल `anOrder` बदलता है। event में `customerId` जोड़ना या इसकी keys को फिर से क्रमित करना कुछ नहीं बदलता। फिर भी एक वास्तविक bug, जैसे ग़लत मात्रा से गुणा करना या प्रकाशित करना भूलना, अभी भी एक स्पष्ट संदेश के साथ एक परीक्षण विफल करता है।

वही सोच अन्य स्तरों पर लागू होती है। UI परीक्षणों के लिए, एक [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/) selectors को एक स्थान पर रखता है और परीक्षणों को user शब्दों में बोलने देता है (“cart में जोड़ें”), और role- या label-आधारित locators CSS paths से बेहतर markup बदलावों से बचते हैं। snapshot परीक्षणों के लिए, snapshots को छोटा और केंद्रित रखें, और हर snapshot diff की समीक्षा वैसे करें जैसे आप कोड की करेंगे। data संवेदनशीलता के लिए, साझा seed पंक्तियों पर निर्भर होने के बजाय हर परीक्षण को अपना data दें।

## कब उपयोग करें

विवरणों से कुछ coupling परीक्षण का बिंदु है, और तब “नाज़ुकता” एक feature है:

- **प्रकाशित अनुबंध और वायर फ़ॉर्मेट।** अगर अन्य टीमें आपका जेसन पार्स करती हैं, तो एक परीक्षण जो सटीक स्कीमा या फ़ील्ड नामों को पिन करता है उन्हें बदलने पर टूटना चाहिए। यह अनुबंध परीक्षणों का उद्देश्य है।
- **प्रोटोकॉल जहाँ अंतःक्रिया ही व्यवहार है।** जब जिस परिणाम की आपको परवाह है वह “ठीक एक चार्ज अनुरोध भेजा जाता है” या “लॉक जारी होने के बाद पुनःप्रयास होता है” है, तो एक मॉक के साथ अंतःक्रिया सत्यापित करना सही जाँच है।
- **एक पुनर्लेखन के दौरान गोल्डन-मास्टर परीक्षण।** [अप्रूवल टेस्टिंग](../अप्रूवल-टेस्टिंग/) और [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) जानबूझकर वर्तमान आउटपुट को विस्तार से पिन करते हैं ताकि कोई भी अंतर देखा जाए। माइग्रेशन के जीवन के लिए नाज़ुकता स्वीकार करें, फिर उन्हें केंद्रित परीक्षणों से बदलें।
- **सुरक्षा और अनुपालन आउटपुट।** ऑडिट लॉग या नियामक रिपोर्टों के सटीक फ़ॉर्मेट क़ानूनी रूप से आवश्यक हो सकते हैं, इसलिए बाइट-स्तरीय जाँचें उचित हैं।

## कब उपयोग न करें

- **जब परीक्षण आंतरिक सहयोगियों को calls सत्यापित करते हैं।** जिन classes के आप स्वामी हैं और स्वतंत्र रूप से refactor कर सकते हैं उन्हें परिणाम द्वारा जाँचा जाना चाहिए, call अनुक्रम द्वारा नहीं।
- **जब बिना व्यवहार बदलाव वाली एक refactoring परीक्षण तोड़ती है।** यह smell की परिभाषा है; refactoring के हिस्से के रूप में परीक्षणों को ठीक करें।
- **जब परीक्षण पूरे objects की strings या बड़े snapshots के रूप में तुलना करते हैं।** उन fields की तुलना करें जो मायने रखते हैं, ज़रूरत हो तो एक custom assertion के साथ।
- **जब कई परीक्षण एक साझा fixture या seed data set पर निर्भर हैं।** हर परीक्षण को वह data दें जो उसे चाहिए।
- **जब परीक्षण private functions import करते हैं या आंतरिक भागों तक पहुँचने के लिए casts का उपयोग करते हैं।** सार्वजनिक interface के ज़रिए परीक्षण करें, या तर्क को अपनी सार्वजनिक unit में निकालें।

## संबंधित पैटर्न

- [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/): अपरिवर्तित कोड पर अनिश्चित विफलताएँ, जहाँ fragile परीक्षण हानिरहित बदलावों के बाद निश्चित रूप से विफल होते हैं।
- [आइसक्रीम कोन](../आइसक्रीम-कोन/): UI परीक्षणों से प्रभुत्व वाले एक suite की उच्च interface संवेदनशीलता है और यह निर्माण से fragile है।
- [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/): बाहर जाने वाले अनुबंधों के लिए शक्तिशाली, और जब सब कुछ के लिए उपयोग किया जाए तो अति-निर्दिष्ट परीक्षणों का मुख्य स्रोत।
- [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/): एक हल्का काम करने वाला implementation जो परीक्षणों को calls के बजाय स्थिति पर assert करने देता है।
- [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/): UI संरचना को अलग करता है ताकि परीक्षण markup बदलावों से बचें।
- [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/): constructor और schema बदलावों को एक स्थान पर सोखता है।
- [कस्टम असर्शन](../कस्टम-असर्शन/): “समतुल्य” को एक बार परिभाषित करता है, ताकि परीक्षण अति-तुलना न करें।
- [शेयर्ड फ़िक्स्चर](../शेयर्ड-फ़िक्स्चर/): data संवेदनशीलता और fragile fixtures का स्रोत।

## संदर्भ और आगे पढ़ने के लिए

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। Fragile Test smell और इसकी संवेदनशीलताएँ। <http://xunitpatterns.com/Fragile%20Test.html>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020। refactoring के प्रति प्रतिरोध और mocks का उपयोग कब करें। <https://www.manning.com/books/unit-testing>
- Martin Fowler, “Mocks Aren't Stubs”, martinfowler.com, 2007। <https://martinfowler.com/articles/mocksArentStubs.html>
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। roles को mock करने पर, objects को नहीं, और परीक्षण दर्द सुनने पर मार्गदर्शन।
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020। unit परीक्षण अध्याय भंगुर परीक्षणों और सार्वजनिक APIs के ज़रिए परीक्षण पर चर्चा करता है। <https://abseil.io/resources/swe-book>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। refactoring उन परीक्षणों पर निर्भर करती है जो व्यवहार जाँचते हैं, संरचना नहीं। <https://refactoring.com/>
- Ham Vocke, “The Practical Test Pyramid”, martinfowler.com, 2018। <https://martinfowler.com/articles/practical-test-pyramid.html>
- Martin Fowler, “Test Double”, martinfowler.com, 2006। <https://martinfowler.com/bliki/TestDouble.html>
