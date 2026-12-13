---
title: गिवन-व्हेन-देन
slug: गिवन-व्हेन-देन
category: testing
kind: pattern
summary: हर व्यवहार को एक आरंभिक संदर्भ, एक घटना, और अपेक्षित परिणामों के एक परिदृश्य के रूप में वर्णित करें, व्यवसाय की भाषा में लिखा, ताकि वही वाक्य आवश्यकता, वार्तालाप, और test के रूप में काम करें।
aliases:
  - दिया-गया-जब-तब
  - गिवन-व्हेन-देन
  - जीडब्ल्यूटी
  - गर्किन परिदृश्य
  - Given-When-Then
  - GWT
  - Gherkin scenario
tags:
  - bdd
  - acceptance-testing
  - specification-by-example
  - test-structure
related:
  - बिहेवियर-ड्रिवन-डेवलपमेंट
  - अरेंज-एक्ट-असर्ट
  - चार-चरणीय-टेस्ट
  - टेस्ट-ड्रिवन-डेवलपमेंट
  - स्क्रीनप्ले-पैटर्न
  - पेज-ऑब्जेक्ट
  - पैरामीटराइज़्ड-टेस्ट
---
# गिवन-व्हेन-देन

## सारांश

Given-When-Then (GWT) सिस्टम व्यवहार का एक अकेला उदाहरण लिखने के लिए एक template है: **Given** कुछ संदर्भ, **When** एक घटना होती है, **Then** कुछ परिणाम होना चाहिए। यह [बिहेवियर-ड्रिवन डेवलपमेंट](../बिहेवियर-ड्रिवन-डेवलपमेंट/) से स्वीकृति मानदंडों को इस तरह व्यक्त करने के एक तरीक़े के रूप में निकला जिसे व्यावसायिक लोग पढ़ सकें और developers स्वचालित कर सकें। तीन clauses एक test के तीन भागों पर map होते हैं, इसलिए एक परिदृश्य एक साथ एक आवश्यकता, एक वार्तालाप आरंभक, और एक executable जाँच हो सकता है।

## अन्य नाम

जीडब्ल्यूटी (GWT)। Cucumber और समान उपकरण उपयोग करने वाली टीमें अक्सर बस “एक परिदृश्य” या “एक Gherkin परिदृश्य” कहती हैं, [Gherkin](https://cucumber.io/docs/gherkin/reference/) भाषा के नाम पर जो keywords को औपचारिक बनाती है।

## उद्देश्य

सिस्टम के हर नियम को एक ठोस उदाहरण के रूप में पकड़ें, domain शब्दावली में व्यक्त, एक निश्चित संरचना के साथ जो पूर्व-शर्तों को ट्रिगर करने वाली क्रिया से और देखने योग्य परिणाम से अलग करती है, ताकि उदाहरण पर कोड मौजूद होने से पहले चर्चा हो सके और बाद में स्वचालित रूप से सत्यापित किया जा सके।

## समस्या

एक subscription व्यवसाय “आनुपातिक upgrades” माँगता है। ticket कहता है: “जब एक ग्राहक चक्र के बीच upgrade करता है, तो उनसे आनुपातिक अंतर का शुल्क लें।” एक developer इसे लागू करता है। फिर बहसें शुरू होती हैं। product ने दिन के हिसाब से अनुपात की अपेक्षा की थी; developer ने सेकंड के हिसाब से किया। finance ने माना था कि downgrades एक credit जारी करेंगे; कोड कुछ जारी नहीं करता। support जानना चाहता है कि क्या होता है जब एक ग्राहक अवधि के अंतिम दिन upgrade करता है। ticket ने इनमें से किसी प्रश्न का उत्तर नहीं दिया, क्योंकि इसने नियम का वर्णन अमूर्त रूप में किया और किसी ने एक भी उदाहरण नहीं लिखा।

इस बीच unit tests मौजूद हैं, और वे पास होते हैं। उनके नाम `test_change_plan_2` और `handles upgrade` हैं, वे जादुई संख्याओं के साथ subscriptions बनाते हैं, और engineering के बाहर कोई उन्हें नहीं पढ़ सकता। इसलिए जब product manager पूछता है “क्या हम सही शुल्क लेते हैं अगर कोई 11 तारीख़ को upgrade करे?”, तो एकमात्र ईमानदार उत्तर है “मुझे जाँचने दीजिए”।

अंतराल उन लोगों के बीच है जो जानते हैं कि नियम क्या होना चाहिए और उन artifacts के बीच जो सिद्ध करते हैं कि यह क्या है। अमूर्त आवश्यकताएँ अस्पष्ट हैं, और तकनीकी tests उन लोगों के लिए अपठनीय हैं जो अस्पष्टता हल कर सकते थे।

## संदर्भ और प्रभावी कारक

- **उदाहरण अमूर्तताओं को हराते हैं।** “11 अप्रैल को $10 से $40 पर upgrade की लागत $20 है” उन प्रश्नों को निपटाता है जिन्हें गद्य का एक अनुच्छेद खुला छोड़ देता है।
- **कई दर्शकों को एक ही चीज़ पढ़नी है।** product owners, testers, और developers को एक साझा, स्पष्ट विवरण चाहिए।
- **आवश्यकताएँ कोड से भटकती हैं।** विकास से पहले लिखा एक दस्तावेज़ पहले बदलाव के बाद पुराना है; एक executable उदाहरण पुराना होने पर विफल होता है।
- **test कोड की अपनी संरचना है।** developers पहले से setup, action, और जाँचों को अलग करते हैं; व्यावसायिक शब्दों को उस पर map होना चाहिए, उससे लड़ना नहीं।
- **प्राकृतिक भाषा ढीली है।** मुक्त-रूप गद्य अस्पष्ट चरणों (“Then यह काम करता है”) को आमंत्रित करता है जिन्हें स्वचालित नहीं किया जा सकता या जो एक में कई व्यवहार छिपाते हैं।
- **tooling की एक लागत है।** tests के ऊपर एक प्राकृतिक-भाषा परत glue कोड जोड़ती है जिसका अनुरक्षण करना होगा।

## समाधान

हर व्यवहार को तीन clauses वाले एक परिदृश्य के रूप में लिखें:

- **Given** संदर्भ का वर्णन करता है: व्यवहार से पहले दुनिया की state। यह भूत या वर्तमान काल में लिखा जाता है (“basic plan पर एक ग्राहक”, “आज 11 अप्रैल है”)। यह उन उपयोगकर्ता क्रियाओं का वर्णन नहीं करता जो चर्चा के तहत व्यवहार का हिस्सा हैं।
- **When** उस अकेली घटना या क्रिया का वर्णन करता है जो व्यवहार को ट्रिगर करती है (“ग्राहक pro plan पर upgrade करता है”)।
- **Then** उन देखने योग्य परिणामों का वर्णन करता है जिनकी व्यवसाय को परवाह है (“उन्हें $20 का invoice मिलता है”, “उनका plan pro है”)। परिणाम ऐसी चीज़ें होनी चाहिए जिन्हें एक उपयोगकर्ता या दूसरा सिस्टम देख सके, आंतरिक fields नहीं।

अतिरिक्त पूर्व-शर्तें या परिणाम **And** (या **But**) से जुड़ते हैं। हर परिदृश्य एक When के साथ एक व्यवहार कवर करता है। परिदृश्य के ऊपर एक शीर्षक उस नियम को नाम देता है जिसे यह दर्शाता है।

प्रतिभागी हैं:

- **परिदृश्य**: Given-When-Then पाठ, सहयोगी रूप से लिखा, अक्सर product, testing, और development के बीच एक “three amigos” वार्तालाप में।
- **Step definitions** (या सादा test कोड): वह glue जो हर clause को सिस्टम के विरुद्ध कॉलों में बदलता है।
- **World** (या test संदर्भ): प्रति-परिदृश्य state जिसे Given चरण बनाते हैं, When चरण जिस पर कार्य करता है, और Then चरण जिसका निरीक्षण करते हैं।
- **System under test**: domain कोड, एक सर्विस API, एक [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/) जैसे एक UI driver, या एक [स्क्रीनप्ले पैटर्न](../स्क्रीनप्ले-पैटर्न/) actor के ज़रिए पहुँचा।

आप पैटर्न को एक समर्पित उपकरण के साथ या बिना उपयोग कर सकते हैं। सादे test कोड में, Given-When-Then बस व्यावसायिक नामों के साथ [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/) है। Cucumber, SpecFlow (अब Reqnroll), या Behave जैसे एक उपकरण के साथ, परिदृश्य एक सादे-पाठ feature file में रहता है और उपकरण हर पंक्ति को एक step definition से मिलाता है।

## संरचना

```mermaid
flowchart LR
    S["Scenario text: Given / When / Then"] --> G["Given steps build the World"]
    G --> W["When step triggers one behavior"]
    W --> T["Then steps check observable outcomes"]
    T --> R["Pass or fail, reported per scenario"]
```

एक परिदृश्य ऊपर से नीचे पढ़ा जाता है। Given चरण दुनिया को एक ज्ञात state में छोड़ते हैं, When चरण सिस्टम के विरुद्ध ठीक एक क्रिया करता है, और Then चरण जो बदला उस पर assert करते हैं। रिपोर्ट प्रति परिदृश्य है, इसलिए एक विफलता उस नियम का नाम देती है जो टूटा (“एक अवधि के बीच upgrade करना आनुपातिक है”) बजाय एक फ़ंक्शन के।

## उदाहरण

एक billing सर्विस एक ग्राहक का plan बदलती है और upgrades के लिए आनुपातिक मूल्य अंतर का शुल्क लेती है। यह एक clock और एक invoice sink लेती है ताकि tests दोनों को नियंत्रित कर सकें।

```typescript
export type PlanId = "basic" | "pro";

export const monthlyPriceCents: Record<PlanId, number> = { basic: 1_000, pro: 4_000 };

export interface Subscription {
  customerId: string;
  plan: PlanId;
  periodStart: Date;
  periodEnd: Date;
}

export interface Invoice {
  customerId: string;
  amountCents: number;
  description: string;
}

export class BillingService {
  constructor(
    private readonly now: () => Date,
    private readonly issueInvoice: (invoice: Invoice) => void,
  ) {}

  changePlan(subscription: Subscription, to: PlanId): Subscription {
    const difference = monthlyPriceCents[to] - monthlyPriceCents[subscription.plan];
    if (difference > 0) {
      const periodMs = subscription.periodEnd.getTime() - subscription.periodStart.getTime();
      const remainingMs = Math.max(0, subscription.periodEnd.getTime() - this.now().getTime());
      const amountCents = Math.round((difference * remainingMs) / periodMs);
      if (amountCents > 0) {
        this.issueInvoice({
          customerId: subscription.customerId,
          amountCents,
          description: `Prorated upgrade from ${subscription.plan} to ${to}`,
        });
      }
    }
    return { ...subscription, plan: to };
  }
}
```

पहले रूप को किसी उपकरण की ज़रूरत नहीं। test नाम और स्थानीय helpers Given-When-Then भाषा ले जाते हैं, और body परिदृश्य की तरह पढ़ती है:

```typescript
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { BillingService, type Invoice, type PlanId, type Subscription } from "./billing.js";

function givenCustomerOnPlanForApril(plan: PlanId): Subscription {
  return {
    customerId: "cus_42",
    plan,
    periodStart: new Date("2026-04-01T00:00:00Z"),
    periodEnd: new Date("2026-05-01T00:00:00Z"),
  };
}

function billingOn(isoDate: string) {
  const invoices: Invoice[] = [];
  const service = new BillingService(() => new Date(isoDate), (i) => invoices.push(i));
  return { service, invoices };
}

describe("Mid-cycle plan changes", () => {
  it("prorates an upgrade made part way through the period", () => {
    // Given a basic customer for April, and today is April 11
    const subscription = givenCustomerOnPlanForApril("basic");
    const { service, invoices } = billingOn("2026-04-11T00:00:00Z");

    // When they upgrade to pro
    const updated = service.changePlan(subscription, "pro");

    // Then they pay 20 of 30 days of the $30 difference, and are on pro
    assert.deepEqual(invoices.map((i) => i.amountCents), [2_000]);
    assert.equal(updated.plan, "pro");
  });

  it("issues no invoice for a downgrade", () => {
    // Given a pro customer for April, and today is April 11
    const subscription = givenCustomerOnPlanForApril("pro");
    const { service, invoices } = billingOn("2026-04-11T00:00:00Z");

    // When they downgrade to basic
    service.changePlan(subscription, "basic");

    // Then nothing is invoiced
    assert.equal(invoices.length, 0);
  });
});
```

दूसरा रूप परिदृश्यों को एक feature file में रखता है जिसे एक product owner पढ़ और संपादित कर सकता है। यह Gherkin है:

```gherkin
Feature: Mid-cycle plan changes

  Scenario: Upgrading part way through a period is prorated
    Given a customer on the "basic" plan for April 2026
    And today is "2026-04-11"
    When the customer changes to the "pro" plan
    Then they are invoiced 2000 cents
    And their plan is "pro"

  Scenario: Downgrading is never invoiced
    Given a customer on the "pro" plan for April 2026
    And today is "2026-04-11"
    When the customer changes to the "basic" plan
    Then no invoice is issued
```

step definitions हर पंक्ति को कोड से बाँधती हैं। JavaScript के लिए Cucumber के साथ, एक कस्टम World class प्रति-परिदृश्य state रखती है:

```typescript
import assert from "node:assert/strict";
import { Given, When, Then, World, setWorldConstructor } from "@cucumber/cucumber";
import { BillingService, monthlyPriceCents, type Invoice, type PlanId, type Subscription } from "../../src/billing.js";

class BillingWorld extends World {
  subscription?: Subscription;
  today = new Date();
  invoices: Invoice[] = [];
}
setWorldConstructor(BillingWorld);

function toPlan(name: string): PlanId {
  if (!(name in monthlyPriceCents)) throw new Error(`Unknown plan in scenario: ${name}`);
  return name as PlanId;
}

Given("a customer on the {string} plan for April 2026", function (this: BillingWorld, plan: string) {
  this.subscription = {
    customerId: "cus_42",
    plan: toPlan(plan),
    periodStart: new Date("2026-04-01T00:00:00Z"),
    periodEnd: new Date("2026-05-01T00:00:00Z"),
  };
});

Given("today is {string}", function (this: BillingWorld, isoDate: string) {
  this.today = new Date(`${isoDate}T00:00:00Z`);
});

When("the customer changes to the {string} plan", function (this: BillingWorld, plan: string) {
  if (!this.subscription) throw new Error("No subscription in context; missing a Given step?");
  const service = new BillingService(() => this.today, (i) => this.invoices.push(i));
  this.subscription = service.changePlan(this.subscription, toPlan(plan));
});

Then("they are invoiced {int} cents", function (this: BillingWorld, cents: number) {
  assert.deepEqual(this.invoices.map((i) => i.amountCents), [cents]);
});

Then("their plan is {string}", function (this: BillingWorld, plan: string) {
  assert.equal(this.subscription?.plan, plan);
});

Then("no invoice is issued", function (this: BillingWorld) {
  assert.equal(this.invoices.length, 0);
});
```

step definitions जान-बूझकर arrow फ़ंक्शनों के बजाय `function` उपयोग करती हैं: Cucumber `this` को World से बाँधता है, और एक arrow फ़ंक्शन इसे नहीं देखेगा। चरण परिदृश्यों के पार फिर से उपयोग योग्य हैं, इसलिए एक नया नियम (“अंतिम दिन upgrade करने की कोई लागत नहीं”) अक्सर बिना नए कोड के एक नया परिदृश्य है।

## कब उपयोग करें

- user stories के लिए स्वीकृति मानदंड, जहाँ product, testing, और development को काम शुरू होने से पहले ठोस उदाहरणों पर सहमत होना है।
- कई किनारे मामलों वाले व्यावसायिक नियम (pricing, billing, पात्रता, scheduling) जो नामित उदाहरणों के एक catalog से लाभान्वित होते हैं।
- जीवित दस्तावेज़ीकरण: जब आप चाहते हैं कि विनिर्देश और regression suite एक ही artifact हों।
- [बिहेवियर-ड्रिवन डेवलपमेंट](../बिहेवियर-ड्रिवन-डेवलपमेंट/) या उदाहरण द्वारा विनिर्देश का अभ्यास करने वाली टीमें।
- सादे unit tests, टिप्पणियों या test नामों के रूप में, जब आप बिना किसी उपकरण के domain शब्द चाहते हैं।

## कब उपयोग न करें

- तकनीकी कोड (parsers, caches, डेटा संरचनाएँ) के निम्न-स्तरीय unit tests जिन्हें कोई व्यावसायिक पाठक कभी नहीं देखेगा। [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/) छोटा है और कुछ नहीं खोता।
- जब development टीम के बाहर कोई feature files पढ़ेगा या लिखेगा नहीं। तब एक Gherkin परत glue कोड की लागत लेती है और कुछ नहीं ख़रीदती।
- कई क्रियाओं वाली लंबी user यात्राएँ। एक परिदृश्य में कई When चरणों का आमतौर पर मतलब कई व्यवहार है; उन्हें विभाजित करें, या यात्रा को दूसरे तरीक़े से परखें।
- परिदृश्य जिन्हें बड़ी डेटा tables या गणना किए इनपुट चाहिए। कोड में एक [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/), या एक छोटी Examples table के साथ एक Scenario Outline, दर्जनों लगभग-समान परिदृश्यों से स्पष्ट है।
- वार्तालाप के विकल्प के रूप में। कोड पूरा होने के बाद एक desk पर अकेले Gherkin लिखना अंग्रेज़ी में test scripts उत्पन्न करता है, साझा समझ नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| ठोस उदाहरण आवश्यकताओं से अस्पष्टता हटाते हैं | glue कोड (step definitions) लिखा और अनुरक्षित किया जाना चाहिए |
| गैर-developers द्वारा पठनीय, ताकि वे नियमों की समीक्षा और सुधार कर सकें | प्राकृतिक भाषा अस्पष्ट या UI-स्तरीय चरणों को आमंत्रित करती है जो नाज़ुक हैं |
| परिदृश्य regression tests और जीवित दस्तावेज़ीकरण दोनों का काम करते हैं | feature files और step definitions एक दूसरे, धीमे test suite में भटक सकते हैं |
| विफलताएँ प्रति व्यावसायिक नियम रिपोर्ट होती हैं | regular-expression या expression मिलान चरणों को refactor करना कोड को refactor करने से कठिन बनाता है |
| वही संरचना बिना किसी उपकरण के कोड में काम करती है | टीमें अक्सर उपकरण अपनाती हैं और वह सहयोग छोड़ देती हैं जो इसे मूल्य देता है |

केंद्रीय तनाव साझा भाषा और engineering लागत के बीच है। Gherkin व्यवहार को उन लोगों के लिए दृश्यमान बनाता है जो कोड नहीं पढ़ते, और वह दृश्यता बहुत मूल्यवान है जब व्यावसायिक नियम सूक्ष्म और विवादित हों। इसकी लागत एक अनुवाद परत है जिसका developers को अनुरक्षण करना होगा। अगर परिदृश्य व्यवसाय के साथ लिखे और व्यवसाय द्वारा पढ़े जाते हैं, तो लागत चुकाएँ। अगर वे developers द्वारा developers के लिए लिखे जाते हैं, तो Given-When-Then शब्दावली को test नामों और टिप्पणियों में रखें और उपकरण छोड़ दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **घोषणात्मक रूप से लिखें, आदेशात्मक रूप से नहीं।** “Given basic plan पर एक ग्राहक” एक UI पुनर्डिज़ाइन से बचता है; “Given मैं Plans पर click करता हूँ, And मैं Basic पर click करता हूँ, And मैं Save पर click करता हूँ” नहीं। UI यांत्रिकी को step definitions या एक [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/) के अंदर रखें।
- **प्रति परिदृश्य एक When।** अगर आपको दो चाहिए, तो आपके पास शायद दो व्यवहार हैं। एक Given पहले की क्रियाओं को पहले से की गई के रूप में वर्णित कर सकता है (“Given ग्राहक इस महीने एक बार upgrade कर चुका है”)।
- **Then चरण देखने योग्य परिणाम जाँचते हैं।** invoices, संदेशों, और दृश्यमान state पर assert करें, निजी fields या डेटाबेस columns पर नहीं जिनके बारे में व्यवसाय ने कभी नहीं सुना।
- **परिदृश्यों को स्वतंत्र रखें।** हर परिदृश्य अपने Given चरणों के ज़रिए अपनी दुनिया बनाता है। परिदृश्यों के बीच साझा state क्रम-निर्भर विफलताएँ पैदा करती है; [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/) देखें।
- **Background का कम उपयोग करें।** Gherkin का `Background` एक file में हर परिदृश्य से पहले सामान्य Given चरण चलाता है। एक लंबा background वह संदर्भ छिपाता है जिसकी पाठकों को ज़रूरत है।
- **छोटी tables के लिए Scenario Outlines।** एक `Examples` table के साथ `Scenario Outline` प्रति पंक्ति एक परिदृश्य चलाता है; इसे कुछ उदाहरणात्मक पंक्तियों के लिए उपयोग करें, संपूर्ण डेटा के लिए नहीं।
- **step definitions को पतला रखें।** उन्हें शब्दों को domain, test helpers, या एक [स्क्रीनप्ले पैटर्न](../स्क्रीनप्ले-पैटर्न/) परत पर कॉलों में अनुवाद करना चाहिए, अपना तर्क नहीं रखना चाहिए।
- **उन्हें तेज़ चलाएँ।** अधिकांश परिदृश्यों को browser के बजाय सर्विस परत से बाँधें, ताकि वे सेकंडों में चलें और मुख्य build में रहें।

## ज्ञात उपयोग

- डैन नॉर्थ (Dan North) ने Chris Matts के साथ विकसित Given-When-Then का वर्णन “Introducing BDD” में किया, जो पहली बार 2006 में *Better Software* पत्रिका में प्रकाशित हुआ।
- ककंबर (Ruby, Java, JavaScript, और दूसरी भाषाएँ) `Given`, `When`, `Then`, `And`, और `But` keywords के साथ Gherkin भाषा परिभाषित करता है, दर्जनों बोली जाने वाली भाषाओं में अनुवादित।
- पाइथन के लिए Behave, .NET के लिए Reqnroll (SpecFlow का उत्तराधिकारी), और PHP के लिए Behat सभी Gherkin परिदृश्य execute करते हैं।
- आरस्पेक और Jest-शैली `describe`/`it` blocks अक्सर context और example नामों में Given-When-Then शब्दों के साथ लिखे जाते हैं, बिना Gherkin परत के।

## संबंधित पैटर्न

- [बिहेवियर-ड्रिवन डेवलपमेंट](../बिहेवियर-ड्रिवन-डेवलपमेंट/): वह अभ्यास जिसने Given-When-Then को अपने परिदृश्य स्वरूप के रूप में प्रस्तुत किया।
- [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/): developer-सामने समकक्ष; Given arrange पर, When act पर, Then assert पर map होता है।
- [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/): xUnit सूत्रीकरण जो teardown जोड़ता है, जिसे step frameworks hooks के ज़रिए देते हैं।
- [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/): GWT परिदृश्य अक्सर बाहरी loop चलाते हैं, आंतरिक loop में unit tests के साथ।
- [स्क्रीनप्ले पैटर्न](../स्क्रीनप्ले-पैटर्न/): चरणों के पीछे के कोड को actors, tasks, और questions के इर्द-गिर्द संरचित करने का एक तरीक़ा।
- [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/): जब चरण एक browser चलाते हैं तो UI विवरणों को परिदृश्यों से बाहर रखता है।
- [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/): एक Scenario Outline का कोड-स्तरीय समकक्ष।

## संदर्भ और आगे पढ़ने के लिए

- Dan North, “Introducing BDD”, *Better Software*, मार्च 2006। <https://dannorth.net/introducing-bdd/>
- Martin Fowler, “GivenWhenThen”, martinfowler.com, 2013। <https://martinfowler.com/bliki/GivenWhenThen.html>
- Cucumber, “Gherkin Reference”। <https://cucumber.io/docs/gherkin/reference/>
- Gojko Adzic, *Specification by Example: How Successful Teams Deliver the Right Software*, Manning, 2011।
- Matt Wynne और Aslak Hellesøy, *The Cucumber Book: Behaviour-Driven Development for Testers and Developers*, Pragmatic Bookshelf, 2012।
- John Ferguson Smart, *BDD in Action: Behavior-Driven Development for the Whole Software Lifecycle*, Manning, 2014।
- Wikipedia, “Behavior-driven development”। <https://en.wikipedia.org/wiki/Behavior-driven_development>
- Wikipedia, “Given-When-Then”। <https://en.wikipedia.org/wiki/Given-When-Then>
