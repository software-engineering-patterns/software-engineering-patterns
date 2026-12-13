---
title: सीम
slug: सीम
category: testing
kind: pattern
summary: एक प्रोग्राम में एक ऐसी जगह जहाँ आप कोड के एक टुकड़े का व्यवहार उस जगह के कोड को संपादित किए बिना बदल सकते हैं, legacy कोड को परीक्षण के तहत लाने के लिए उपयोग।
aliases:
  - सीम
  - जोड़
  - टेस्ट सीम
  - लेगेसी सीम
  - Seam
  - Test Seam
  - Legacy Seam
tags:
  - legacy-code
  - testability
  - dependency-breaking
  - unit-testing
related:
  - टेस्ट-डबल
  - डिपेंडेंसी-इंजेक्शन
  - स्प्राउट-मेथड
  - रैप-मेथड
  - कैरेक्टराइज़ेशन-टेस्ट
  - ब्रांच-बाय-एब्स्ट्रैक्शन
  - हम्बल-ऑब्जेक्ट
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
---
# सीम

## सारांश

एक seam एक प्रोग्राम में एक बिंदु है जहाँ आप उस बिंदु के कोड को संपादित किए बिना एक व्यवहार को दूसरे से बदल सकते हैं। Michael Feathers ने *Working Effectively with Legacy Code* में यह विचार अपरीक्षित कोड को एक test harness में लाने की कुंजी के रूप में प्रस्तुत किया: हर अटपटी निर्भरता (डेटाबेस, clock, भुगतान gateway) के बगल में एक seam खोजें या बनाएँ, और आपका test वहाँ कुछ हानिरहित प्रतिस्थापित कर सकता है। हर seam के साथ एक enabling point आता है, वह जगह जहाँ आप तय करते हैं कि कौन सा व्यवहार उपयोग होगा।

## अन्य नाम

टेस्ट सीम (Test Seam)। Martin Fowler “Legacy Seam” उपयोग करते हैं जब वे आधुनिकीकरण के दौरान एक पुराने सिस्टम के हिस्सों को देखने और बदलने के एक उपकरण के रूप में seams की बात करते हैं।

## उद्देश्य

मौजूदा कोड के एक टुकड़े को अलगाव में चलाना, यह क्या करता है उसे महसूस करना, और धीमे, अनियतात्मक, या ख़तरनाक हिस्सों को बदलना संभव बनाएँ, production कोड को जितना कम और सुरक्षित रूप से संभव हो बदलते हुए।

## समस्या

आप एक मासिक billing job विरासत में पाते हैं। इसे चलाने वाली class 400 पंक्तियों की है और इसके कोई tests नहीं। इसका `run()` method `new Date()` से वर्तमान समय पढ़ता है, एक module-स्तरीय singleton के ज़रिए एक डेटाबेस connection खोलता है, environment से एक key के साथ भुगतान gateway के लिए एक HTTP client बनाता है, और जब एक शुल्क अस्वीकृत होता है तो एक import किया `sendEmail` फ़ंक्शन बुलाता है। finance एक बदलाव चाहता है: जिन ग्राहकों का card लगातार तीन महीने विफल होता है उन्हें फिर से प्रयास करने के बजाय निलंबित किया जाना चाहिए।

आप पहले एक test लिखना चाहेंगे। आप नहीं लिख सकते। class का instance बनाना कुछ दिलचस्प नहीं करता, और `run()` बुलाना वास्तविक डेटा का उपयोग करते हुए, test जिस भी दिन चले, एक वास्तविक gateway के विरुद्ध वास्तविक cards से शुल्क लेगा। आप पूरी class को interfaces के इर्द-गिर्द पुनर्संरचित करने की कोशिश कर सकते हैं, लेकिन वह बिना सुरक्षा जाल वाले कोड में एक बड़ा संपादन है, जो ठीक वह जोखिम है जिसे आप tests से हटाना चाहते थे।

यह [legacy code](https://en.wikipedia.org/wiki/Legacy_code) दुविधा है जैसा Feathers इसे प्रस्तुत करते हैं: कोड को सुरक्षित रूप से बदलने के लिए आपको tests चाहिए, और tests लगाने के लिए आपको अक्सर कोड बदलना पड़ता है। seams वह तरीक़ा हैं जिससे आप सबसे छोटे, सबसे यांत्रिक संभव संपादनों के साथ उस चक्र को तोड़ते हैं।

## संदर्भ और प्रभावी कारक

- **tests को नियंत्रण चाहिए।** एक उपयोगी test इनपुट (समय और यादृच्छिकता सहित) तय करता है और outputs (emails और शुल्क जैसे दुष्प्रभावों सहित) देखता है।
- **legacy कोड अपने सहयोगियों को hard-wire करता है।** objects methods के अंदर `new` से बनते हैं, globals सीधे पढ़े जाते हैं, और modules निश्चित path द्वारा import होते हैं।
- **tests के बिना संपादन जोखिम भरे हैं।** tests लगाने के लिए आप जो हर बदलाव करते हैं वह स्वयं असुरक्षित है, इसलिए वे बदलाव छोटे और लगभग यांत्रिक होने चाहिए।
- **production व्यवहार नहीं हिलना चाहिए।** seam जोड़ने के बाद production में कोड को समान व्यवहार करना चाहिए।
- **seams स्पष्टता की लागत लेते हैं।** हर जोड़ा parameter, override hook, या module अप्रत्यक्षता कुछ ऐसा है जिसे अगले पाठक को समझना है।
- **कुछ seams दूसरों से सस्ते हैं।** एक भाषा और toolchain हस्तक्षेप करने के लिए अलग जगहें देते हैं, और वे इसमें भिन्न हैं कि कितने स्पष्ट और कितने नाज़ुक हैं।

## समाधान

एक ऐसी जगह खोजें जहाँ व्यवहार प्रतिस्थापित किया जा सके, और उसका enabling point। Feathers परिभाषा को सीधे रखते हैं: “एक seam आपके प्रोग्राम में एक जगह है जहाँ आप उस जगह संपादन किए बिना व्यवहार बदल सकते हैं।” वे तीन प्रकारों का वर्णन करते हैं, और हर एक का एक सीधा TypeScript समकक्ष है।

- **Object seam।** एक कॉल एक reference से होकर जाती है जिसका ठोस type बदल सकता है। enabling point वह है जहाँ object बनता या पास होता है। TypeScript में इसका मतलब constructor या फ़ंक्शन parameters (सादा [dependency injection](https://en.wikipedia.org/wiki/Dependency_injection)), या एक protected method है जिसे एक test subclass override करती है। object seams सबसे स्पष्ट हैं और आमतौर पर सबसे अच्छा विकल्प।
- **Link seam।** कॉल link या load समय पर हल होती है, इसलिए आप बदलते हैं कि क्या link होता है। Feathers के उदाहरण C और Java class paths हैं; TypeScript समकक्ष module सिस्टम है। Vitest और Jest जैसे test runners अपनी registry में एक module बदल सकते हैं (`vi.mock`, `jest.mock`), इसलिए एक `import { sendEmail }` एक fake पर हल होता है। enabling point test configuration है, कोड के बाहर।
- **Preprocessing seam।** एक preprocessor या build चरण कोड को चलने से पहले फिर से लिखता है। C में यह एक macro है; एक TypeScript build में यह एक bundler `define` या build समय पर बदला एक environment flag है। ये सबसे कम दृश्यमान seams हैं और उन मामलों के लिए रखना सबसे अच्छा है जिन तक दूसरे दो नहीं पहुँच सकते।

प्रतिभागी हैं:

- **परीक्षण के तहत कोड**: वह legacy method जिसका आप अभ्यास करना चाहते हैं।
- **निर्भरता**: वह सहयोगी जो कोड को परखना कठिन बनाता है (clock, डेटाबेस, gateway, mailer)।
- **Seam**: वह कॉल स्थल जहाँ निर्भरता तक कुछ बदलने योग्य के ज़रिए पहुँचा जाता है।
- **Enabling point**: जहाँ व्यवहार का चुनाव होता है (एक constructor argument, एक subclass, एक module mock, एक build flag)।
- **Substitute**: वह [टेस्ट डबल](../टेस्ट-डबल/) जो tests के दौरान स्थान लेता है।

Feathers के catalog में कई निर्भरता-तोड़ने वाली तकनीकें मुख्य रूप से object seams बनाने के लिए मौजूद हैं: Parameterize Constructor, Extract and Override Call, Extract and Override Factory Method, Extract Interface। हर एक एक छोटा, लगभग यांत्रिक संपादन है जो production व्यवहार को वही रखता है।

## संरचना

```mermaid
flowchart LR
    Caller["Code under test"] --> Seam{{"Seam: call through a replaceable reference"}}
    Seam -->|"production wiring"| Real["Real dependency (gateway, clock, mailer)"]
    Seam -->|"test wiring"| Double["Test double"]
    Enabling["Enabling point (constructor, subclass, module mock)"] -.decides.-> Seam
```

परीक्षण के तहत कोड production और test runs के बीच कभी नहीं बदलता। यह हमेशा seam से होकर बुलाता है। जो भिन्न है वह enabling point पर लिया निर्णय है: production wiring वास्तविक सहयोगी पास करती है, जबकि एक test एक double पास करता है। अगर आप enabling point का नाम नहीं दे सकते, तो आपने एक seam नहीं, केवल एक कॉल खोजी है।

## उदाहरण

यहाँ billing job है जैसा आपने पाया, उन हिस्सों तक घटाया जो मायने रखते हैं।

```typescript
// monthly-billing-run.ts (before)
import { sendEmail } from "./mailer.js";
import { PaymentGatewayClient } from "./payment-gateway.js";
import { subscriptions } from "./db.js";

export class MonthlyBillingRun {
  async run(): Promise<number> {
    const today = new Date();
    const gateway = new PaymentGatewayClient(process.env.GATEWAY_KEY ?? "");
    const due = await subscriptions.findDue(today);
    let charged = 0;
    for (const sub of due) {
      const result = await gateway.charge(sub.customerId, sub.priceCents, `${sub.id}:${today.toISOString().slice(0, 7)}`);
      if (result.ok) {
        await subscriptions.markBilled(sub.id, today);
        charged++;
      } else {
        await sendEmail(sub.email, "Payment declined", `We could not charge your card (${result.declineCode}).`);
      }
    }
    return charged;
  }
}
```

तीन संपादन व्यवहार बदले बिना object seams बनाते हैं। Parameterize Constructor hard-wired सहयोगियों को constructor parameters में ले जाता है जिनके defaults ठीक पुराने मान हैं, इसलिए हर मौजूदा caller काम करता रहता है। mailer एक import के रूप में रहता है; आप इसके बजाय एक link seam के ज़रिए इस तक पहुँचेंगे।

```typescript
// monthly-billing-run.ts (after)
import { sendEmail } from "./mailer.js";
import { PaymentGatewayClient } from "./payment-gateway.js";
import { subscriptions } from "./db.js";

export interface Subscription { id: string; customerId: string; email: string; priceCents: number }
export interface ChargeResult { ok: boolean; declineCode?: string }
export interface ChargeGateway {
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<ChargeResult>;
}
export interface SubscriptionStore {
  findDue(asOf: Date): Promise<Subscription[]>;
  markBilled(id: string, billedAt: Date): Promise<void>;
}
export interface Clock { now(): Date }

const systemClock: Clock = { now: () => new Date() };

export class MonthlyBillingRun {
  constructor(
    private readonly store: SubscriptionStore = subscriptions,
    private readonly gateway: ChargeGateway = new PaymentGatewayClient(process.env.GATEWAY_KEY ?? ""),
    private readonly clock: Clock = systemClock,
  ) {}

  async run(): Promise<number> {
    const today = this.clock.now();
    const due = await this.store.findDue(today);
    let charged = 0;
    for (const sub of due) {
      const period = today.toISOString().slice(0, 7);
      const result = await this.gateway.charge(sub.customerId, sub.priceCents, `${sub.id}:${period}`);
      if (result.ok) {
        await this.store.markBilled(sub.id, today);
        charged++;
      } else {
        await sendEmail(sub.email, "Payment declined", `We could not charge your card (${result.declineCode}).`);
      }
    }
    return charged;
  }
}
```

अब एक test clock को स्थिर कर सकता है, object seams के ज़रिए store और gateway को नक़ली बना सकता है, और link seam के ज़रिए mailer बदल सकता है। Vitest `vi.mock` को imports के ऊपर hoist करता है, इसलिए `monthly-billing-run.ts` को नक़ली `sendEmail` मिलता है।

```typescript
// monthly-billing-run.test.ts
import { describe, it, expect, vi } from "vitest";
import { sendEmail } from "./mailer.js";
import { MonthlyBillingRun, type ChargeGateway, type Subscription, type SubscriptionStore } from "./monthly-billing-run.js";

vi.mock("./mailer.js", () => ({ sendEmail: vi.fn(async () => undefined) }));
vi.mock("./db.js", () => ({ subscriptions: {} })); // keep the real database out of the test process

const alice: Subscription = { id: "sub_1", customerId: "cus_1", email: "alice@example.com", priceCents: 1_900 };
const bob: Subscription = { id: "sub_2", customerId: "cus_2", email: "bob@example.com", priceCents: 4_900 };

describe("MonthlyBillingRun", () => {
  it("charges due subscriptions and emails customers whose card is declined", async () => {
    const billed: string[] = [];
    const store: SubscriptionStore = {
      findDue: async () => [alice, bob],
      markBilled: async (id) => { billed.push(id); },
    };
    const gateway: ChargeGateway = {
      charge: async (customerId) => (customerId === "cus_1" ? { ok: true } : { ok: false, declineCode: "insufficient_funds" }),
    };
    const clock = { now: () => new Date("2026-03-01T06:00:00Z") };

    const charged = await new MonthlyBillingRun(store, gateway, clock).run();

    expect(charged).toBe(1);
    expect(billed).toEqual(["sub_1"]);
    expect(sendEmail).toHaveBeenCalledWith("bob@example.com", "Payment declined", expect.stringContaining("insufficient_funds"));
  });
});
```

इस test के हरे होने के साथ, आप निलंबन नियम उसके अपने test के साथ जोड़ सकते हैं। आपने जो सौदा किया उस पर ध्यान दें: object seams अब class के सार्वजनिक आकार का हिस्सा हैं, जो एक स्थायी डिज़ाइन सुधार है, जबकि module mock एक केवल-test चाल है जो test को एक file path से जोड़ती है।

## कब उपयोग करें

- आपको ऐसा कोड बदलना है जिसके कोई tests नहीं और जिसका जैसा है वैसे instance नहीं बनाया जा सकता या एक test harness में नहीं चलाया जा सकता।
- एक method सीधे एक धीमी, अनियतात्मक, या ख़तरनाक निर्भरता तक पहुँचता है: system clock, यादृच्छिक संख्याएँ, network कॉलें, file system, एक production डेटाबेस।
- आप एक दुष्प्रभाव (एक भेजा email, एक किया शुल्क) देखना चाहते हैं जिसे कोड कभी अपने caller को नहीं लौटाता।
- आप एक बड़ी पुनर्संरचना की तैयारी कर रहे हैं, जैसे [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/) या एक [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/), और कॉलों को पुनर्निर्देशित करने के लिए एक जगह चाहिए।
- आपको संपादन छोटा रखना है क्योंकि कोड जोखिम भरा है और बदलाव खिड़की छोटी है।

## कब उपयोग न करें

- नए कोड में जिसे आप अभी डिज़ाइन कर रहे हैं। शुरू से [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) के साथ निर्भरताएँ स्पष्ट रूप से पास करें; एक seam एक retrofit है।
- जब जिस तर्क की आपको परवाह है उसे बिना किसी निर्भरता के एक शुद्ध फ़ंक्शन में निकाला जा सकता है। फ़ंक्शन को सीधे परखें और प्रतिस्थापन छोड़ दें।
- जब एक module mock एकमात्र seam होगा और इसे आधे प्रोग्राम को नक़ली बनाना होगा। यह संकेत है कि test ग़लत स्तर पर है; एक वास्तविक लेकिन स्थानीय निर्भरता के विरुद्ध एक integration test पर विचार करें।
- preprocessing seams या global mocks के स्थायी घर के रूप में जिन्हें कोई याद नहीं रखता। छिपे enabling points production व्यवहार के बारे में तर्क करना कठिन बनाते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| छोटे, कम-जोखिम संपादनों के साथ अपरीक्षणीय कोड को परीक्षण के तहत लाता है | parameters, override hooks, या अप्रत्यक्षता जोड़ता है जिन्हें पाठकों को समझना होगा |
| जब defaults पुरानी wiring से मेल खाते हैं तो production व्यवहार वही रहता है | default parameters छिपा सकते हैं कि एक class वास्तव में किन सहयोगियों का उपयोग करती है |
| object seams आमतौर पर डिज़ाइन को पहले से बेहतर छोड़ते हैं | link seams (module mocks) tests को file paths और load क्रम से जोड़ते हैं |
| tests को समय, यादृच्छिकता, और दुष्प्रभावों को नियंत्रित करने देता है | बहुत अधिक doubles ऐसे tests उत्पन्न करते हैं जो कोड के बजाय mocks सत्यापित करते हैं |
| बाद की refactorings को व्यवहार पुनर्निर्देशित करने की एक जगह देता है | subclass-और-override seams टूटते हैं अगर override किया method नाम बदलता है या inline होता है |

केंद्रीय तनाव जल्दी tests लगाने और डिज़ाइन को ईमानदार रखने के बीच है। सबसे तेज़ seam (एक module mock या एक override किया protected method) production कोड से लगभग कुछ नहीं माँगता, लेकिन वास्तविक निर्भरता संरचना को छिपा छोड़ता है। सबसे स्वच्छ seam (एक छोटे interface द्वारा typed एक स्पष्ट constructor parameter) थोड़ा अधिक संपादन लेता है और निर्भरताओं को दृश्यमान बनाता है। object seams को प्राथमिकता दें, पैर जमाने के लिए link seams उपयोग करें, और हर link seam को एक नोट के रूप में मानें कि tests आपकी रक्षा करने लगें तो वापस आकर निर्भरता को स्पष्ट बनाना है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **defaults को पुरानी wiring के समान रखें।** Parameterize Constructor केवल तब सुरक्षित है जब default मान ठीक वह हो जो कोड पहले बनाता था। इस पंक्ति की सावधानी से समीक्षा करें: यह संपादन का सबसे जोखिम भरा हिस्सा है।
- **Extract and Override एक अच्छा पहला कदम है।** जब आप constructor नहीं बदल सकते (क्योंकि एक framework object बनाता है), तो निर्भरता कॉल को एक `protected` method में ले जाएँ और इसे एक test subclass में override करें।
- **छोटे interfaces लाएँ।** ऊपर `ChargeGateway` केवल वह एक method घोषित करता है जिसकी billing run को ज़रूरत है। एक संकीर्ण interface double को लिखना तुच्छ बनाता है और [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/) का अनुसरण करता है।
- **import दुष्प्रभावों पर नज़र रखें।** एक ऐसे module को import करना जो load समय पर एक connection खोलता है एक object seam को विफल करता है; आपको उस module के लिए भी एक link seam चाहिए हो सकता है, जैसा उदाहरण `db.js` के लिए करता है।
- **seams production के लिए भी काम करते हैं।** Fowler नोट करते हैं कि वही जगहें आपको अवलोकनीयता के लिए probes डालने और legacy विस्थापन के दौरान प्रोग्राम प्रवाह पुनर्निर्देशित करने देती हैं।
- **एक बार seam मौजूद हो, अगले कदम आसान हो जाते हैं।** [स्प्राउट मेथड](../स्प्राउट-मेथड/) और [रैप मेथड](../रैप-मेथड/) पुराने कोड के बगल में नया व्यवहार जोड़ते हैं; [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) आपके बनाए seams के ज़रिए दर्ज करता है कि पुराना कोड क्या करता है।

## ज्ञात उपयोग

- वाइटेस्ट का `vi.mock` और जेस्ट का `jest.mock` runner की registry में modules बदलते हैं, जो JavaScript और TypeScript के लिए एक link seam है।
- पाइथन का `unittest.mock.patch` run समय पर attributes प्रतिस्थापित करता है, [monkey patching](https://en.wikipedia.org/wiki/Monkey_patch) पर बना एक seam।
- सी और सी++ test suites आमतौर पर production libraries के स्थान पर test objects link करके link seams उपयोग करते हैं।
- फ़ाउलर का “Legacy Seam” नोट seams को legacy आधुनिकीकरण कार्य में एक मानक तकनीक के रूप में वर्णित करता है।

## संबंधित पैटर्न

- [टेस्ट डबल](../टेस्ट-डबल/): वह substitute जिसे एक seam आपको डालने देता है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): वह डिज़ाइन जो object seams को एक retrofit के बजाय डिफ़ॉल्ट बनाता है।
- [स्प्राउट मेथड](../स्प्राउट-मेथड/) और [रैप मेथड](../रैप-मेथड/): legacy कोड में व्यवहार जोड़ने के तरीक़े, आमतौर पर एक seam खोलने के ठीक बाद।
- [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/): वे tests जो आप आमतौर पर लिखते हैं एक बार एक seam कोड को एक harness में चलने देता है।
- [हम्बल ऑब्जेक्ट](../हम्बल-ऑब्जेक्ट/): तर्क को एक परखने-में-कठिन सीमा से दूर ले जाता है, ताकि वहाँ कम seams चाहिए।
- [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/): एक seam को एक पूर्ण अमूर्तता में बढ़ाता है जो आपको एक कार्यान्वयन धीरे-धीरे बदलने देती है।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): एक सिस्टम को टुकड़ा-दर-टुकड़ा बदलता है, अक्सर seams के ज़रिए कॉलों को route करके।

## संदर्भ और आगे पढ़ने के लिए

- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। अध्याय 4, “The Seam Model”, और निर्भरता-तोड़ने वाली तकनीकों का catalog। <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Martin Fowler, “Legacy Seam”, martinfowler.com, 2024। <https://martinfowler.com/bliki/LegacySeam.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। <http://xunitpatterns.com/>
- Martin Fowler, “Mocks Aren't Stubs”, martinfowler.com, 2007। <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। <https://martinfowler.com/books/refactoring.html>
- Vitest दस्तावेज़ीकरण, “Mocking”। <https://vitest.dev/guide/mocking>
- Wikipedia, “Legacy code”। <https://en.wikipedia.org/wiki/Legacy_code>
