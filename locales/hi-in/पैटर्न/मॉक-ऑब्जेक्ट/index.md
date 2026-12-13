---
title: मॉक ऑब्जेक्ट
slug: मॉक-ऑब्जेक्ट
category: testing
kind: pattern
summary: एक सहयोगी को एक ऐसे object से बदलें जिसे पहले से बताया जाता है कि किन कॉलों की अपेक्षा करनी है और जो test को विफल करता है जब परीक्षण के तहत कोड ठीक वे कॉलें नहीं करता।
aliases:
  - मॉक ऑब्जेक्ट
  - मॉक
  - अपेक्षा-आधारित टेस्ट डबल
  - Mock Object
  - Mock
  - Expectation-based test double
tags:
  - unit-testing
  - test-doubles
  - interaction-testing
  - tdd
related:
  - टेस्ट-डबल
  - टेस्ट-स्पाई
  - टेस्ट-स्टब
  - फ़ेक-ऑब्जेक्ट
  - डिपेंडेंसी-इंजेक्शन
  - बताएँ-पूछें-नहीं
  - नाज़ुक-टेस्ट
  - टेस्ट-ड्रिवन-डेवलपमेंट
---
# मॉक ऑब्जेक्ट

## सारांश

एक mock object एक [टेस्ट डबल](../टेस्ट-डबल/) है जो व्यवहार सत्यापित करता है। test के कोड का अभ्यास करने से पहले, आप mock को बताते हैं कि उसे कौन सी कॉलें किन arguments के साथ प्राप्त होनी चाहिए; test के दौरान mock हर कॉल को आते ही जाँचता है; अंत में आप mock से सत्यापित करने को कहते हैं कि कुछ भी अपेक्षित अनुपस्थित नहीं है। mocks एक object के *अप्रत्यक्ष outputs* परखते हैं, वे commands जो यह अपने पड़ोसियों को भेजता है, जो अक्सर उस कोड का एकमात्र देखने योग्य परिणाम होते हैं जिसे आप परख रहे हैं।

## अन्य नाम

मॉक (mock), अपेक्षा-आधारित टेस्ट डबल (expectation-based test double)। रोज़मर्रा के उपयोग में “mock” किसी भी test double का पर्याय बन गया है, और कई libraries अपने बनाए हर double को एक mock कहती हैं। यह प्रविष्टि Mackinnon, Freeman, और Craig से और Meszaros से संकीर्ण अर्थ उपयोग करती है: पहले से programmed अपेक्षाओं वाला एक double जो स्वयं को सत्यापित करता है।

## उद्देश्य

एक test को यह निर्दिष्ट और सत्यापित करने दें कि एक object अपने सहयोगियों से कैसे बात करता है, ताकि आप उन objects को परख सकें जिनका काम दूसरों का समन्वय करना है और जिनके पास निरीक्षण के लिए अपनी कम या कोई state नहीं है।

## समस्या

एक warehouse सिस्टम में एक fulfillment सर्विस है। जब एक ऑर्डर जारी होता है, तो सर्विस warehouses के पार stock स्तर जाँचती है, एक चुनती है जो पूरा ऑर्डर ship कर सके, और उस warehouse के scheduler को एक “shipment निर्धारित करें” command भेजती है। अगर कोई warehouse इसे ship नहीं कर सकता, तो सर्विस को कुछ भी निर्धारित नहीं करना चाहिए और इसके बजाय ग्राहक को एक backorder की सूचना देनी चाहिए।

उसमें से कुछ भी fulfillment सर्विस में state नहीं छोड़ता। यह `void` लौटाती है। इसका पूरा मूल्य इसमें है कि यह किसे कौन से commands भेजती है। एक test जो केवल लौटाया मान जाँचता है कुछ नहीं परखता। आप एक वास्तविक scheduler जोड़ सकते हैं और shipments के एक डेटाबेस का निरीक्षण कर सकते हैं, लेकिन तब test धीमा है, एक डेटाबेस चाहता है, और ऐसे कारणों से विफल होता है जिनका चयन तर्क से कोई लेना-देना नहीं। और जो मामले सबसे अधिक मायने रखते हैं वे इस बारे में हैं कि क्या *नहीं* होना चाहिए: एक backordered item कभी निर्धारित नहीं होना चाहिए, और एक shipment कभी दो बार निर्धारित नहीं होनी चाहिए, क्योंकि हर निर्धारित shipment एक picker को floor पर चलने भेजती है।

आपको scheduler और notifier के लिए एक स्थानापन्न चाहिए जो कह सके: “मैंने ठीक इस कॉल की अपेक्षा की थी, और मुझे कुछ और मिला।”

## संदर्भ और प्रभावी कारक

- **कुछ objects पूरी तरह अंतःक्रिया हैं।** coordinators, controllers, और [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/) का अनुसरण करने वाली सर्विसें पड़ोसियों में प्रभाव उत्पन्न करती हैं, मान नहीं।
- **ग़लत कॉलें महँगी हैं।** दोहरे भुगतान, दोहरी shipments, और ग़लत व्यक्ति को emails अंतःक्रिया की विफलताएँ हैं, गणना की नहीं।
- **“नहीं बुलाया जाना चाहिए” एक वास्तविक आवश्यकता है।** एक कॉल की अनुपस्थिति पर assert करने के लिए एक double चाहिए जो कॉलों को नोटिस करे।
- **अंतःक्रिया tests डिज़ाइन से जुड़ते हैं।** एक test जितनी अधिक कॉलें निर्दिष्ट करता है, उन कॉलों की एक हानिरहित refactoring उसे उतना अधिक तोड़ती है।
- **जल्दी विफलता निदान में मदद करती है।** एक mock जो अप्रत्याशित कॉल पर विफल होता है अपराधी कोड का stack trace दिखाता है; अंत में एक assertion केवल रिपोर्ट करता है कि योग ग़लत थे।
- **पाठकों को इरादा देखना है।** अपेक्षा configuration की एक दीवार दफ़न कर सकती है कि test किस बारे में है।

## समाधान

सहयोगी को एक interface के रूप में परिभाषित करें जिस पर system under test (SUT) निर्भर है, और test में एक mock पास करें जो इसे लागू करता है। mock को तीन चरणों में उपयोग करें जो एक [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/) के चरणों से मेल खाते हैं:

1. setup के दौरान **अपेक्षाएँ सेट करें**: वे कॉलें जो SUT को करनी चाहिए, उनके arguments के साथ, और वैकल्पिक रूप से उनका क्रम और गिनती। SUT को जिन लौटाए मानों की ज़रूरत है वे भी यहीं configured होते हैं।
2. SUT का **अभ्यास करें**। हर आने वाली कॉल अपेक्षाओं के विरुद्ध तुरंत जाँची जाती है। एक अप्रत्याशित कॉल तुरंत विफल होती है।
3. अभ्यास के बाद **सत्यापित करें**: mock पुष्टि करता है कि हर अपेक्षित कॉल हुई। अनुपस्थित कॉलें यहाँ विफल होती हैं।

प्रतिभागी हैं:

- **System under test**: वह object जिसकी बाहर जाने वाली कॉलें निर्दिष्ट की जा रही हैं।
- **सहयोगी interface**: वह भूमिका जिससे SUT बात करता है, जैसे `ShipmentScheduler`।
- **Mock object**: interface लागू करता है, अपेक्षाएँ रखता है, कॉलों को आते ही जाँचता है, और अंत में सत्यापित करता है।
- **Test**: अपेक्षाएँ सेट करता है, SUT का अभ्यास करता है, और verify बुलाता है (या library को स्वचालित रूप से ऐसा करने देता है)।

एक mock को उसके संबंधियों से जो अलग करता है वह यह है कि जाँच कहाँ होती है। एक [टेस्ट स्पाई](../टेस्ट-स्पाई/) कॉलें दर्ज करता है और जाँच को उन assertions पर छोड़ता है जो test बाद में लिखता है। एक [टेस्ट स्टब](../टेस्ट-स्टब/) केवल उत्तर देता है और कुछ नहीं जाँचता। एक [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/) एक काम करने वाला कार्यान्वयन है जिसकी state का आप निरीक्षण करते हैं। एक mock अपेक्षित व्यवहार को अपने अंदर रखता है।

mock objects पर मूल paper, Tim Mackinnon, Steve Freeman, और Philip Craig का “Endo-Testing”, ने उन्हें अंदर से परखने के एक तरीक़े के रूप में प्रस्तुत किया; बाद में, Freeman, Mackinnon, Nat Pryce, और Joe Walnes ने “Mock Roles, not Objects” में तर्क दिया कि उनका वास्तविक मूल्य डिज़ाइन है: पहले अपेक्षाएँ लिखना आपको उन भूमिकाओं को खोजने देता है जो एक object को अपने पड़ोसियों से चाहिए, उन पड़ोसियों के मौजूद होने से पहले।

## संरचना

```mermaid
sequenceDiagram
    participant Test
    participant Mock as Mock scheduler
    participant SUT as Fulfillment service
    Test->>Mock: expect schedule(order-7, warehouse-east)
    Test->>SUT: release(order-7)
    SUT->>Mock: schedule(order-7, warehouse-east)
    Mock-->>Mock: check against expectation (fail now if unexpected)
    Test->>Mock: verify()
    Mock-->>Test: pass, or fail listing missing calls
```

test mock से दो बार बात करता है, एक बार अभ्यास से पहले और एक बार बाद में। बीच में, mock नियंत्रण में है: यही तय करता है कि हर कॉल स्वीकार्य है या नहीं। यही कारण है कि mocks अच्छे विफलता स्थान देते हैं, और यही कारण भी है कि वे tests को objects के बीच सटीक वार्तालाप से जोड़ते हैं।

## उदाहरण

fulfillment सर्विस तीन भूमिकाओं पर निर्भर है: stock स्तरों के लिए एक query, एक scheduler जो commands स्वीकार करता है, और एक notifier।

```typescript
// fulfillment.ts
export interface OrderLine { sku: string; quantity: number }
export interface Order { id: string; customerId: string; lines: readonly OrderLine[] }
export interface ShipmentRequest { orderId: string; warehouseId: string; lines: readonly OrderLine[] }

export interface StockLevels {
  onHand(warehouseId: string, sku: string): Promise<number>;
}
export interface ShipmentScheduler {
  schedule(request: ShipmentRequest): Promise<void>;
}
export interface BackorderNotifier {
  notifyBackorder(customerId: string, orderId: string): Promise<void>;
}

export class FulfillmentService {
  constructor(
    private readonly warehousesByPreference: readonly string[],
    private readonly stock: StockLevels,
    private readonly scheduler: ShipmentScheduler,
    private readonly notifier: BackorderNotifier,
  ) {}

  async release(order: Order): Promise<void> {
    for (const warehouseId of this.warehousesByPreference) {
      if (await this.canShipAll(warehouseId, order)) {
        await this.scheduler.schedule({ orderId: order.id, warehouseId, lines: order.lines });
        return;
      }
    }
    await this.notifier.notifyBackorder(order.customerId, order.id);
  }

  private async canShipAll(warehouseId: string, order: Order): Promise<boolean> {
    for (const line of order.lines) {
      if ((await this.stock.onHand(warehouseId, line.sku)) < line.quantity) return false;
    }
    return true;
  }
}
```

यहाँ एक छोटा, हाथ से लिखा mock है। यह अप्रत्याशित कॉलों पर तेज़ी से विफल होता है, क्रम में arguments जाँचता है, और `verify` पर अनुपस्थित कॉलों की रिपोर्ट करता है। इस तरह के एक सख़्त mock को अक्सर एक “strict” या “ordered” mock कहा जाता है।

```typescript
// expectation-mock.ts
import assert from "node:assert/strict";

export class ExpectationMock<Args extends unknown[]> {
  private readonly expected: Args[] = [];
  private received = 0;

  constructor(private readonly name: string) {}

  expect(...args: Args): this {
    this.expected.push(args);
    return this;
  }

  // Called by the double's methods; throws immediately on a surprise.
  call(...args: Args): void {
    const next = this.expected[this.received];
    if (!next) assert.fail(`Unexpected call: ${this.name}(${JSON.stringify(args)})`);
    assert.deepEqual(args, next, `Wrong arguments in call #${this.received + 1} to ${this.name}`);
    this.received++;
  }

  verify(): void {
    const missing = this.expected.slice(this.received);
    assert.equal(missing.length, 0, `${this.name} never received: ${JSON.stringify(missing)}`);
  }
}
```

tests उन दो भूमिकाओं के लिए एक mock उपयोग करते हैं जिनकी कॉलें परिणाम हैं, और stock स्तरों के लिए एक सादा stub, जिसके उत्तर इनपुट हैं:

```typescript
// fulfillment.test.ts
import { test } from "node:test";
import {
  FulfillmentService, type BackorderNotifier, type Order, type ShipmentRequest,
  type ShipmentScheduler, type StockLevels,
} from "./fulfillment.js";
import { ExpectationMock } from "./expectation-mock.js";

const stockStub = (levels: Record<string, Record<string, number>>): StockLevels => ({
  onHand: async (warehouseId, sku) => levels[warehouseId]?.[sku] ?? 0,
});

function setup(levels: Record<string, Record<string, number>>) {
  const schedule = new ExpectationMock<[ShipmentRequest]>("schedule");
  const notify = new ExpectationMock<[string, string]>("notifyBackorder");
  const scheduler: ShipmentScheduler = { schedule: async (r) => schedule.call(r) };
  const notifier: BackorderNotifier = { notifyBackorder: async (c, o) => notify.call(c, o) };
  const service = new FulfillmentService(["east", "west"], stockStub(levels), scheduler, notifier);
  return { service, schedule, notify };
}

const order: Order = {
  id: "ord-7",
  customerId: "cus-3",
  lines: [{ sku: "KETTLE-01", quantity: 2 }, { sku: "TEAPOT-02", quantity: 1 }],
};

test("schedules from the first warehouse that can ship the whole order", async () => {
  const { service, schedule, notify } = setup({
    east: { "KETTLE-01": 5, "TEAPOT-02": 0 },
    west: { "KETTLE-01": 2, "TEAPOT-02": 4 },
  });
  schedule.expect({ orderId: "ord-7", warehouseId: "west", lines: order.lines });

  await service.release(order);

  schedule.verify();
  notify.verify(); // no expectations, so any call would already have failed
});

test("a backordered order is never scheduled and the customer is told", async () => {
  const { service, schedule, notify } = setup({ east: { "KETTLE-01": 1 }, west: {} });
  notify.expect("cus-3", "ord-7");

  await service.release(order);

  notify.verify();
  schedule.verify();
});
```

दूसरा test दिखाता है कि mocks किसमें सबसे अच्छे हैं। आवश्यकता “कभी एक backorder निर्धारित न करें” बिना अपेक्षाओं वाले एक scheduler mock द्वारा लागू होती है: अगर `release` कभी `schedule` बुलाता है, तो mock `release` के अंदर throw करता है, कॉल की ओर इशारा करने वाले एक stack trace के साथ।

तुलना के लिए, यहाँ पहला test एक spy के साथ लिखा है, Node के test runner से `mock.fn` helper उपयोग करते हुए। इसके नाम के बावजूद, यह कॉलें दर्ज करता है और जाँच को बाद में आप पर छोड़ता है:

```typescript
import { mock, test } from "node:test";
import assert from "node:assert/strict";

test("spy version: schedules from the west warehouse", async () => {
  const schedule = mock.fn(async (_request: ShipmentRequest) => {});
  const notifyBackorder = mock.fn(async (_customerId: string, _orderId: string) => {});
  const service = new FulfillmentService(
    ["east", "west"],
    stockStub({ east: { "KETTLE-01": 5 }, west: { "KETTLE-01": 2, "TEAPOT-02": 4 } }),
    { schedule },
    { notifyBackorder },
  );

  await service.release(order);

  assert.deepEqual(schedule.mock.calls.map((c) => c.arguments), [
    [{ orderId: "ord-7", warehouseId: "west", lines: order.lines }],
  ]);
  assert.equal(notifyBackorder.mock.callCount(), 0);
});
```

दोनों वैध हैं। spy संस्करण परिचित arrange-act-assert क्रम में पढ़ता है; mock संस्करण अपेक्षित वार्तालाप को पहले बताता है और एक ग़लत कॉल के सटीक बिंदु पर विफल होता है।

## कब उपयोग करें

- परीक्षण के तहत व्यवहार एक सहयोगी को भेजा एक command है: एक card से शुल्क लें, एक shipment निर्धारित करें, एक घटना प्रकाशित करें, एक email भेजें।
- एक आवश्यकता कहती है कि कुछ *नहीं* होना चाहिए, और एक भटकी कॉल महँगी होगी।
- आप [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/) के साथ बाहर-से-अंदर डिज़ाइन कर रहे हैं और उन interfaces को खोजना चाहते हैं जो एक object को उन पड़ोसियों से चाहिए जो अभी मौजूद नहीं हैं।
- सहयोगी के प्रभावों को किसी दूसरे तरीक़े से सस्ते में नहीं देखा जा सकता, और एक fake जितना मूल्यवान है उससे अधिक काम होगा।
- सटीक कॉल क्रम या गिनती अनुबंध का हिस्सा है, जैसे एक भुगतान जिसे capture होने से पहले अधिकृत होना चाहिए।

## कब उपयोग न करें

- queries के लिए। अगर एक सहयोगी केवल डेटा लौटाता है, तो एक [टेस्ट स्टब](../टेस्ट-स्टब/) उपयोग करें और SUT के परिणाम पर assert करें; एक query के बुलाए जाने की अपेक्षा test को एक कार्यान्वयन विवरण से जोड़ती है।
- जब एक [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/) एक स्पष्ट state-आधारित test देता है, उदाहरण के लिए एक in-memory repository जिससे आप act के बाद पूछ सकते हैं।
- उन types के लिए जिनके आप स्वामी नहीं, जैसे एक HTTP client या एक डेटाबेस driver। उनके methods को mock करना आपके अनुमान को encode करता है कि वे कैसे व्यवहार करते हैं; उन्हें अपने interface में लपेटें और उसे mock करें, या उन्हें वास्तव में परखें।
- value objects और शुद्ध फ़ंक्शनों के लिए। वास्तविक चीज़ उपयोग करें।
- जब एक test को कई mocks के पार कई अपेक्षाएँ चाहिए। वह SUT में एक डिज़ाइन गंध है (बहुत अधिक सहयोगी) या एक test जो कार्यान्वयन निर्दिष्ट करता है, और यह एक [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/) बन जाएगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उन objects को परखता है जिनकी अपनी कोई देखने योग्य state नहीं | tests को objects के बीच वार्तालाप से जोड़ता है, इसलिए refactoring उन्हें तोड़ती है |
| अप्रत्याशित कॉलें अपराधी पंक्ति पर तुरंत विफल होती हैं | act से पहले अपेक्षा setup tests को पढ़ने में कठिन बना सकता है |
| “नहीं बुलाया जाना चाहिए” को सीधे व्यक्त करता है | उन arguments, क्रम, और गिनतियों को अधिक-निर्दिष्ट करना आसान जो मायने नहीं रखते |
| बाहर-से-अंदर डिज़ाइन के दौरान संकीर्ण भूमिका interfaces की खोज चलाता है | mocks सहयोगियों के बारे में ग़लत धारणाएँ encode कर सकते हैं, इसलिए tests पास होते हैं जबकि integration विफल होता है |
| कोई infrastructure नहीं चाहिए, इसलिए tests तेज़ और नियतात्मक हैं | भारी mocking अक्सर बहुत अधिक सहयोगियों वाले डिज़ाइन का संकेत है |

केंद्रीय तनाव सटीकता और लचीलेपन के बीच है। एक mock जो हर argument और हर कॉल का क्रम निर्दिष्ट करता है व्यवहार में हर बदलाव पकड़ता है, उन बदलावों सहित जो आप करना चाहते थे। Fowler का “Mocks Aren't Stubs” इसे classical (state-आधारित) और mockist (अंतःक्रिया-आधारित) testing के बीच अंतर के रूप में प्रस्तुत करता है। एक व्यावहारिक रुख़ जो अधिकांश टीमों की सेवा करता है: केवल उन बाहर जाने वाले commands को mock करें जो test का मुद्दा हैं, अपने कोड की सीमाओं पर, और बाक़ी सब के लिए stubs, fakes, और वास्तविक objects उपयोग करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **भूमिकाओं को mock करें, objects को नहीं।** उन interfaces को mock करें जो SUT को चाहिए एक भूमिका का वर्णन करते हैं (`ShipmentScheduler`), कई असंबंधित methods वाली ठोस classes को नहीं।
- **केवल उन types को mock करें जिनके आप स्वामी हैं।** third-party APIs के इर्द-गिर्द एक adapter रखें और adapter को mock करें; adapter को स्वयं वास्तविक API के विरुद्ध परखें।
- **जितना कम हो सके निर्दिष्ट करें।** केवल उन arguments से मिलाएँ जो मायने रखते हैं (कई libraries “कोई भी string” या “object containing” जैसे matchers देती हैं)। क्रम पर assert न करें जब तक क्रम आवश्यकता न हो।
- **stubbed queries को सत्यापित न करें।** अगर एक method डेटा लौटाता है, तो उसका उत्तर configure करें और वहीं रुकें; यह assert करना कि इसे बुलाया गया परिणाम पर assert करने के साथ अनावश्यक है।
- **सत्यापित करना याद रखें।** हाथ से लिखे mocks को एक स्पष्ट `verify()` कॉल चाहिए; कई libraries हर test के अंत में स्वचालित रूप से सत्यापित करती हैं, या ऐसा करने के लिए एक hook देती हैं। एक भूला verify अनुपस्थित कॉलों को चुपचाप अनदेखा करता है।
- **lenient और strict मोड जान-बूझकर उपयोग करें।** एक strict mock किसी भी अप्रत्याशित कॉल पर विफल होता है; एक lenient उन्हें अनदेखा करता है। strict सही है जब भटकी कॉलें ख़तरनाक हों; lenient refactoring के प्रति दयालु है।
- **mocks को contract tests से समर्थन दें।** क्योंकि एक mock अपने सहयोगी के बारे में एक धारणा encode करता है, उस धारणा को अलग से जाँचें, integration tests या [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) के साथ।

## ज्ञात उपयोग

- मॉक ऑब्जेक्ट का दृष्टिकोण XP2000 सम्मेलन में टिम मैकिनन, स्टीव फ़्रीमैन, और फ़िलिप क्रेग के शोध-पत्र “Endo-Testing: Unit Testing with Mock Objects” में प्रस्तुत किया गया।
- जेमॉक (jMock), उस समूह के सदस्यों द्वारा बनाई गई, और EasyMock अपेक्षाओं और सत्यापन के इर्द-गिर्द बनी शुरुआती Java mocking libraries थीं।
- मॉकिटो ने Java में एक “बाद में verify” शैली को लोकप्रिय बनाया; Moq और NSubstitute .NET में वही करती हैं।
- पाइथन का `unittest.mock`, Jest और Vitest का `fn`, और Sinon.JS का `mock` और `spy` अपने पारिस्थितिक तंत्रों में mocks और spies देते हैं।
- स्टीव फ़्रीमैन और नैट प्राइस की *Growing Object-Oriented Software, Guided by Tests* mock-चालित, बाहर-से-अंदर डिज़ाइन का एक पुस्तक-लंबाई का काम किया उदाहरण है।

## संबंधित पैटर्न

- [टेस्ट डबल](../टेस्ट-डबल/): छत्र श्रेणी; एक mock वह प्रकार है जो अपनी कॉलें सत्यापित करता है।
- [टेस्ट स्पाई](../टेस्ट-स्पाई/): बाद के assertions के लिए कॉलें दर्ज करता है; outputs जाँचने के लिए एक mock का सबसे आम विकल्प।
- [टेस्ट स्टब](../टेस्ट-स्टब/): outputs जाँचने के बजाय इनपुट देता है; अक्सर उसी test में एक mock के साथ उपयोग होता है।
- [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/): एक काम करने वाला हल्का कार्यान्वयन, जब state-आधारित जाँचें संभव हों तो पसंदीदा।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): mock SUT तक कैसे पहुँचता है।
- [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/): वह डिज़ाइन शैली जो ऐसे objects उत्पन्न करती है जिनका व्यवहार mocks से सबसे अच्छा परखा जाता है।
- [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/): वह anti-pattern जो अधिक-निर्दिष्ट mocks पैदा करते हैं।
- [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/): वह अभ्यास जिसमें mocks का आविष्कार हुआ और mockist शैली विकसित हुई।

## संदर्भ और आगे पढ़ने के लिए

- Tim Mackinnon, Steve Freeman, और Philip Craig, “Endo-Testing: Unit Testing with Mock Objects”, XP2000 सम्मेलन, 2000।
- Steve Freeman, Tim Mackinnon, Nat Pryce, और Joe Walnes, “Mock Roles, not Objects”, OOPSLA 2004 companion। <https://www.jmock.org/oopsla2004.pdf>
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। <http://www.growing-object-oriented-software.com/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। “Mock Object” देखें। <http://xunitpatterns.com/Mock%20Object.html>
- Martin Fowler, “Mocks Aren't Stubs”, martinfowler.com। <https://martinfowler.com/articles/mocksArentStubs.html>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020। चर्चा करती है कि mocks कब मदद करते हैं और कब वे tests को नाज़ुक बनाते हैं। <https://www.manning.com/books/unit-testing>
- Node.js दस्तावेज़ीकरण, “Test runner: Mocking”। <https://nodejs.org/api/test.html>
- Wikipedia, “Mock object”। <https://en.wikipedia.org/wiki/Mock_object>
