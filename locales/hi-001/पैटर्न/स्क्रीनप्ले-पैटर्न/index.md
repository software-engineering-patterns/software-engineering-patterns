---
title: स्क्रीनप्ले पैटर्न
slug: स्क्रीनप्ले-पैटर्न
category: testing
kind: pattern
summary: स्वचालित स्वीकृति tests को actors के रूप में मॉडल करें जो tasks करने और questions पूछने के लिए abilities उपयोग करते हैं, ताकि tests उपयोगकर्ता लक्ष्यों का वर्णन करें और page objects से आगे scale करें।
aliases:
  - स्क्रीनप्ले पैटर्न
  - पटकथा पैटर्न
  - स्क्रीनप्ले
  - यात्रा पैटर्न
  - Screenplay Pattern
  - Screenplay
  - Journey Pattern
tags:
  - acceptance-testing
  - test-automation
  - bdd
  - ui-testing
related:
  - पेज-ऑब्जेक्ट
  - बिहेवियर-ड्रिवन-डेवलपमेंट
  - गिवन-व्हेन-देन
  - कमांड
  - एकल-उत्तरदायित्व-सिद्धांत
  - ओपन-क्लोज़्ड-सिद्धांत
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
  - कस्टम-असर्शन
---
# स्क्रीनप्ले पैटर्न

## सारांश

Screenplay Pattern स्वचालित [acceptance tests](https://en.wikipedia.org/wiki/Acceptance_testing) को सिस्टम उपयोग करने वाले लोगों के इर्द-गिर्द संरचित करता है। एक **actor** के पास **abilities** हैं (web browse करना, एक API बुलाना), यह छोटी **interactions** से बने **tasks** करता है, और सिस्टम की state के बारे में **questions** पूछता है। इनमें से हर एक छोटा, एकल-उद्देश्य object है, इसलिए tests इस वर्णन की तरह पढ़ते हैं कि उपयोगकर्ता क्या हासिल करने की कोशिश कर रहे हैं, और नया व्यवहार मौजूदा classes को बढ़ाने के बजाय नई छोटी classes लिखकर जोड़ा जाता है।

## अन्य नाम

स्क्रीनप्ले (Screenplay)। शुरुआती संस्करणों को Journey Pattern कहा जाता था, जैसे 2016 के लेख “Page Objects Refactored: SOLID Steps to the Screenplay/Journey Pattern” में। अंतर्निहित मॉडल पहली बार “Roles, Goals, Tasks, Actions” के रूप में प्रस्तुत किया गया।

## उद्देश्य

स्वीकृति tests के बड़े suites को पठनीय और अनुरक्षणीय रखें, यह मॉडल करके कि कौन क्या और क्यों कर रहा है, उपयोगकर्ता लक्ष्यों (tasks) को एक विशेष interface के साथ अंतःक्रिया की यांत्रिकी (interactions और abilities) से अलग करते हुए।

## समस्या

एक retail कंपनी के पास अपने storefront और back office के लिए 400 browser tests हैं, [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/) पैटर्न के साथ संगठित। तीन वर्षों में, कुछ चीज़ें हुई हैं।

`CheckoutPage` 90 methods तक बढ़ गया है। कुछ अकेले actions हैं (`clickPlaceOrder`), कुछ पूरे workflows हैं (`checkoutAsGuestWithExpressShippingAndGiftWrap`), और कुछ एक test के लिए workarounds हैं। हर टीम इसमें जोड़ती है, merge conflicts सामान्य हैं, और कोई निश्चित नहीं कि कौन से methods अभी भी उपयोग होते हैं। class के बदलने का कोई एक कारण नहीं: यह बदलती है जब markup बदलता है, जब एक workflow बदलता है, और जब किसी को एक नए संयोजन की ज़रूरत होती है।

दो लोगों को शामिल करने वाले tests अटपटे हैं। “एक store manager एक coupon बनाता है, फिर एक ग्राहक इसे लागू करता है” के लिए test को दो browser contexts और एक admin API client को संभालना पड़ता है, और page objects को पता नहीं कि कौन कार्य कर रहा है। back-office UI के ज़रिए coupon सेट करने में 20 सेकंड लगते हैं; admin API बुलाने में 50 मिलीसेकंड लगेंगे, लेकिन page objects केवल पृष्ठ चलाना जानते हैं, इसलिए API कॉलें test files में बिखरे तदर्थ helpers के रूप में समाप्त होती हैं।

tests स्वयं पृष्ठ operations के अनुक्रमों की तरह पढ़ते हैं। समीक्षक देख सकते हैं कि किसी ने “Apply” click किया, लेकिन यह नहीं कि परिदृश्य कौन सा लक्ष्य व्यक्त करता है या कौन सा उपयोगकर्ता शामिल है। page object पदानुक्रम उपयोगकर्ता interface की संरचना का वर्णन करता है; test को जो वर्णन करना है वह इसका उपयोग करने वाले लोगों का व्यवहार है।

## संदर्भ और प्रभावी कारक

- **suites बढ़ते हैं।** कई टीमों के पार सैकड़ों परिदृश्यों को एक ऐसे संगठन की ज़रूरत है जो केंद्रीय god classes के बिना scale करे।
- **उपयोगकर्ताओं के लक्ष्य हैं, interfaces के widgets हैं।** लक्ष्य (“एक coupon के साथ एक mug ख़रीदें”) स्थिर हैं; screen पर उन्हें हासिल करने का तरीक़ा बदलता है।
- **परिदृश्यों में कई लोग और चैनल शामिल हैं।** ग्राहक, managers, और support agents एक परिदृश्य में web, mobile apps, और APIs के ज़रिए अंतःक्रिया करते हैं।
- **setup को सबसे तेज़ चैनल उपयोग करना चाहिए।** वही task UI के ज़रिए किया जा सकता है जब वह परीक्षण के तहत हो और एक API के ज़रिए जब यह केवल setup हो।
- **गैर-developers के लिए पठनीयता मायने रखती है।** [बिहेवियर-ड्रिवन डेवलपमेंट](../बिहेवियर-ड्रिवन-डेवलपमेंट/) (BDD) ऐसे tests पर निर्भर है जिनका व्यावसायिक लोग अनुसरण कर सकें।
- **अधिक अमूर्तता की लागत अधिक है।** Screenplay अधिक, छोटी classes लाता है, और एक टीम को इसकी शब्दावली सीखनी होगी।

## समाधान

test को एक पटकथा के रूप में मॉडल करें, इन प्रतिभागियों के साथ:

- **Actor**: परिदृश्य में एक भूमिका निभाने वाला एक व्यक्ति या बाहरी सिस्टम, जैसे “Morgan the store manager” या “Pat the customer”। actors एकमात्र चीज़ हैं जिन्हें tests सीधे संबोधित करते हैं।
- **Ability**: वह जो एक actor को सिस्टम के साथ अंतःक्रिया करने देता है, एक client library को लपेटते हुए: `BrowseTheWeb` एक browser पृष्ठ रखता है, `CallAnApi` एक HTTP client और credentials रखता है। abilities actor को कार्यान्वयन विवरण जाने बिना क्षमताएँ देती हैं।
- **Interaction**: एक ability के ज़रिए एक निम्न-स्तरीय action, जैसे एक URL पर navigate करना, एक button click करना, पाठ दर्ज करना, या एक POST अनुरोध भेजना।
- **Task**: interactions और दूसरे tasks से बनी एक व्यावसायिक-स्तरीय गतिविधि, जैसे “cart में दो mugs जोड़ें” या “coupon SPRING10 लागू करें”। tasks लक्ष्यों के नाम पर रखे जाते हैं और कुछ नहीं जानते कि उन्हें कौन करता है।
- **Question**: एक actor द्वारा देखी गई सिस्टम की state के बारे में जानकारी प्राप्त करता है, जैसे cart योग या एक ऑर्डर का status। tests उत्तरों पर assertions करते हैं।

actor `attemptsTo(...)` के साथ गतिविधियाँ करता है और questions का उत्तर देकर जानकारी प्राप्त करता है। tasks और interactions छोटे [कमांड](../कमांड/) objects हैं: हर एक एक काम करता है, एक पठनीय वर्णन रखता है, और बड़े tasks में संयोजित किया जा सकता है। क्योंकि हर class का एक काम है, डिज़ाइन [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/) का अनुसरण करता है, और क्योंकि नया व्यवहार नई task या question classes के रूप में आता है, यह [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/) का अनुसरण करता है। actors abilities और संयोजन के ज़रिए व्यवहार प्राप्त करते हैं, [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) का एक अनुप्रयोग।

यह [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/) पैटर्न से कैसे भिन्न है: page objects test कोड को उपयोगकर्ता interface की संरचना द्वारा संगठित करते हैं, जबकि Screenplay इसे actors और उनके लक्ष्यों द्वारा संगठित करता है। दोनों परस्पर अनन्य नहीं हैं। कई Screenplay codebases छोटे page-object-जैसे modules (या “targets”) रखते हैं जो locators रखते हैं, और interactions उन्हें उपयोग करती हैं। जो बदलता है वह यह है कि workflows कहाँ रहते हैं: tasks में, पृष्ठों पर नहीं।

## संरचना

```mermaid
classDiagram
    class Actor {
        +name
        +whoCan(abilities)
        +attemptsTo(activities)
        +answer(question)
    }
    class Ability
    class BrowseTheWeb
    class CallAnApi
    class Performable {
        <<interface>>
        +performAs(actor)
    }
    class Task
    class Interaction
    class Question {
        <<interface>>
        +answeredBy(actor)
    }
    Ability <|-- BrowseTheWeb
    Ability <|-- CallAnApi
    Performable <|.. Task
    Performable <|.. Interaction
    Actor o-- Ability : has
    Actor ..> Performable : attemptsTo
    Actor ..> Question : answers
    Task o-- Performable : composed of
    Interaction ..> Ability : uses
    Question ..> Ability : uses
```

एक test actors बनाता है और उन्हें abilities देता है। फिर यह हर actor से tasks का प्रयास करने को कहता है। tasks interactions में विस्तारित होते हैं, और केवल interactions और questions browser या API को छूने के लिए abilities तक पहुँचते हैं। अंत में, test actor से questions पूछता है और उत्तरों पर assert करता है। हर तीर एक संकीर्ण निर्भरता है, यही कारण है कि टुकड़े छोटे रहते हैं।

## उदाहरण

यह TypeScript में एक जान-बूझकर छोटा Screenplay core है, चलते हिस्सों को दिखाने के लिए पर्याप्त। व्यवहार में आप शायद Serenity/JS जैसी एक library उपयोग करेंगे, जो reporting, कई अंतर्निहित interactions, और integrations के साथ वही अवधारणाएँ देती है।

```typescript
// screenplay/core.ts
export interface Performable {
  performAs(actor: Actor): Promise<void>;
  toString(): string;
}

export interface Question<T> {
  answeredBy(actor: Actor): Promise<T>;
  toString(): string;
}

type AbilityClass<A> = abstract new (...args: never[]) => A;

export class Actor {
  private readonly abilities = new Map<Function, object>();

  constructor(readonly name: string, private readonly log: (line: string) => void = () => {}) {}

  whoCan(...abilities: object[]): this {
    for (const ability of abilities) this.abilities.set(ability.constructor, ability);
    return this;
  }

  abilityTo<A>(type: AbilityClass<A>): A {
    const ability = this.abilities.get(type);
    if (!ability) throw new Error(`${this.name} lacks the ability ${type.name}`);
    return ability as A;
  }

  async attemptsTo(...activities: Performable[]): Promise<void> {
    for (const activity of activities) {
      this.log(`${this.name} ${activity}`);
      await activity.performAs(this);
    }
  }

  answer<T>(question: Question<T>): Promise<T> {
    return question.answeredBy(this);
  }
}

export const task = (description: string, ...steps: Performable[]): Performable => ({
  performAs: (actor) => actor.attemptsTo(...steps),
  toString: () => description,
});
```

abilities client libraries को लपेटती हैं। interactions एकमात्र performables हैं जो उन्हें उपयोग करती हैं।

```typescript
// screenplay/abilities.ts
import type { Locator, Page } from "@playwright/test";
import type { Actor, Performable } from "./core";

export class BrowseTheWeb {
  private constructor(readonly page: Page) {}
  static using(page: Page) { return new BrowseTheWeb(page); }
}

export class CallAnApi {
  private constructor(private readonly baseUrl: string, private readonly token: string) {}
  static at(baseUrl: string, token: string) { return new CallAnApi(baseUrl, token); }

  async send<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const response = await fetch(new URL(path, this.baseUrl), {
      method,
      headers: { authorization: `Bearer ${this.token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${path} failed with ${response.status}`);
    return (await response.json()) as T;
  }
}

// A target names a UI element and knows how to find it on a page.
export interface Target { description: string; locate(page: Page): Locator }
export const target = (description: string, locate: (page: Page) => Locator): Target => ({ description, locate });

export const Navigate = {
  to: (path: string): Performable => ({
    performAs: async (actor: Actor) => { await actor.abilityTo(BrowseTheWeb).page.goto(path); },
    toString: () => `navigates to ${path}`,
  }),
};

export const Click = {
  on: (t: Target): Performable => ({
    performAs: async (actor) => { await t.locate(actor.abilityTo(BrowseTheWeb).page).click(); },
    toString: () => `clicks on ${t.description}`,
  }),
};

export const Enter = {
  theValue: (value: string) => ({
    into: (t: Target): Performable => ({
      performAs: async (actor) => { await t.locate(actor.abilityTo(BrowseTheWeb).page).fill(value); },
      toString: () => `enters "${value}" into ${t.description}`,
    }),
  }),
};
```

tasks और questions store की भाषा बोलते हैं। ध्यान दें कि `CreateCoupon` API उपयोग करता है क्योंकि, इस suite में, coupon निर्माण परीक्षण के तहत व्यवहार के बजाय setup है।

```typescript
// store/tasks.ts
import { BrowseTheWeb, CallAnApi, Click, Enter, Navigate, target } from "../screenplay/abilities";
import { task, type Performable, type Question } from "../screenplay/core";

const Product = {
  quantity: target("the quantity field", (p) => p.getByLabel("Quantity")),
  addToCart: target("the Add to cart button", (p) => p.getByRole("button", { name: "Add to cart" })),
};
const Cart = {
  couponField: target("the coupon field", (p) => p.getByLabel("Coupon code")),
  applyCoupon: target("the Apply coupon button", (p) => p.getByRole("button", { name: "Apply coupon" })),
  total: target("the cart total", (p) => p.getByTestId("cart-total")),
};

export const AddToCart = {
  item: (sku: string, quantity = 1): Performable =>
    task(`adds ${quantity} x ${sku} to the cart`,
      Navigate.to(`/products/${sku}`),
      Enter.theValue(String(quantity)).into(Product.quantity),
      Click.on(Product.addToCart)),
};

export const ApplyCoupon = {
  withCode: (code: string): Performable =>
    task(`applies coupon ${code}`,
      Navigate.to("/cart"),
      Enter.theValue(code).into(Cart.couponField),
      Click.on(Cart.applyCoupon)),
};

export const CreateCoupon = {
  called: (code: string, percentOff: number): Performable => ({
    performAs: async (actor) => {
      await actor.abilityTo(CallAnApi).send("POST", "/api/admin/coupons", { code, percentOff });
    },
    toString: () => `creates coupon ${code} for ${percentOff}% off`,
  }),
};

export const TheCartTotal: Question<string> = {
  answeredBy: async (actor) =>
    (await Cart.total.locate(actor.abilityTo(BrowseTheWeb).page).innerText()).trim(),
  toString: () => "the cart total",
};
```

test दो actors को भूमिका देता है, हर एक को वे abilities देता है जिनकी उनकी भूमिका को ज़रूरत है, और उस परिदृश्य की तरह पढ़ता है जिसका एक product owner वर्णन करेगा। Playwright का `expect.poll` question को तब तक फिर से प्रयास करता है जब तक पृष्ठ स्थिर न हो।

```typescript
// e2e/coupons.spec.ts
import { expect, test } from "@playwright/test";
import { Actor } from "../screenplay/core";
import { BrowseTheWeb, CallAnApi } from "../screenplay/abilities";
import { AddToCart, ApplyCoupon, CreateCoupon, TheCartTotal } from "../store/tasks";
import { ADMIN_TOKEN, BASE_URL } from "./config";

test("a coupon created by a manager discounts a customer's cart", async ({ page }) => {
  const morgan = new Actor("Morgan the store manager", console.log)
    .whoCan(CallAnApi.at(BASE_URL, ADMIN_TOKEN));
  const pat = new Actor("Pat the customer", console.log)
    .whoCan(BrowseTheWeb.using(page));

  await morgan.attemptsTo(CreateCoupon.called("SPRING10", 10));

  await pat.attemptsTo(
    AddToCart.item("MUG-01", 2),
    ApplyCoupon.withCode("SPRING10"),
  );

  await expect.poll(() => pat.answer(TheCartTotal)).toBe("$27.00");
});
```

log एक कथा की तरह पढ़ता है, जिसमें हर पंक्ति एक चरण का वर्णन करती है: पहले store manager मॉर्गन 10% छूट वाला coupon SPRING10 बनाता है, फिर ग्राहक पैट cart में MUG-01 के दो नग जोड़ता है, और अंत में पैट coupon SPRING10 लागू करता है। Serenity-शैली frameworks ठीक इसी जानकारी को जीवित दस्तावेज़ीकरण रिपोर्टों में बदलते हैं।

अगर coupon field हिलता है, तो एक target बदलता है। अगर व्यवसाय back-office UI के ज़रिए coupon निर्माण परखना चाहता है, तो आप एक दूसरा `CreateCoupon` कार्यान्वयन लिखते हैं जो `BrowseTheWeb` उपयोग करता है, और `morgan` को वह ability मिलती है। कोई मौजूदा class नहीं बढ़ती।

## कब उपयोग करें

- बड़े स्वीकृति-test suites, कई टीमों द्वारा अनुरक्षित, जहाँ page objects फूल गए हैं और स्वामित्व कठिन हो गया है।
- एक ही test में कई actors (ग्राहक और support agent, ख़रीदार और विक्रेता) या कई चैनलों (web, mobile, API) वाले परिदृश्य।
- BDD प्रथाएँ, जहाँ [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/) रूप में लिखे परिदृश्यों को उपयोगकर्ता लक्ष्यों के नाम पर कोड पर स्वच्छ रूप से map होना चाहिए।
- suites जिन्हें APIs के ज़रिए तेज़ setup और UI के ज़रिए यथार्थवादी सत्यापन चाहिए, प्रति परिदृश्य चुना।
- जीवित दस्तावेज़ीकरण: आप ऐसी test रिपोर्टें चाहते हैं जो चरण-दर-चरण वर्णन करें कि उपयोगकर्ताओं ने क्या किया।

## कब उपयोग न करें

- कुछ दर्जन UI tests और एक अकेली उपयोगकर्ता भूमिका वाले छोटे suites; अच्छी तरह बँटे page objects सरल हैं।
- unit और घटक tests। Screenplay ऐसी संरचना जोड़ता है जो केवल end-to-end और स्वीकृति tests में लाभ देती है।
- test automation में नई टीमें जिन्होंने अभी तक page object फैलाव का दर्द महसूस नहीं किया; मूल बातों के साथ एक नई शब्दावली सीखना बहुत है।
- फेंकने योग्य या खोजपूर्ण automation scripts जहाँ दीर्घकालिक अनुरक्षण एक चिंता नहीं।
- जब टीम छोटे, एकल-उद्देश्य tasks का अनुशासन नहीं बनाए रखेगी; god tasks के साथ Screenplay अतिरिक्त चरणों वाले page objects है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| tests उपयोगकर्ता लक्ष्यों की तरह पढ़ते हैं, एक स्वाभाविक कथा log के साथ | page objects से अधिक classes और अवधारणाएँ |
| छोटी, एकल-उद्देश्य classes जो शायद ही कभी टकराती हैं | तीव्र सीखने का वक्र; शब्दावली सिखानी होगी |
| कई actors और चैनल प्रथम-श्रेणी हैं | कई छोटी files में navigate करना अप्रत्यक्ष लग सकता है |
| नए व्यवहार का मतलब नई classes है, बड़ी नहीं | छोटे suites के लिए अति-इंजीनियरिंग आसान है |
| tasks tests बदले बिना चैनल (UI या API) बदल सकते हैं | frameworks API विवरणों में भिन्न हैं, इसलिए ज्ञान अपूर्ण रूप से स्थानांतरित होता है |

केंद्रीय तनाव संरचना बनाम औपचारिकता है। Screenplay test कोड को कई छोटे, संयोजनीय टुकड़ों में बाँटकर scalability ख़रीदता है, और यह केवल तब लाभ देता है जब suite इतना बड़ा हो कि page objects चोट पहुँचाएँ। इसे अपनाएँ जब आप ठोस दर्द (फूले page objects, बहु-actor परिदृश्य, दोहराए workflows) की ओर इशारा कर सकें, और इसे क्रमिक रूप से लाएँ: Screenplay शैली में नए परिदृश्य, मौजूदा page objects को targets या interactions के रूप में लपेटते हुए, एक big-bang पुनर्लेखन के बजाय।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **tasks को लक्ष्यों के नाम पर रखें।** “coupon field भरें और button click करें” के बजाय “coupon SPRING10 लागू करें”। interactions यांत्रिकी का वर्णन करती हैं; tasks इरादे का।
- **tasks को assertions से मुक्त रखें।** questions उत्तर लौटाते हैं; tests तय करते हैं कि क्या अपेक्षा करनी है। कुछ frameworks प्रवाह के अंदर assertions के लिए एक `Ensure` interaction देते हैं, जो तब तक ठीक है जब तक tasks स्वयं assertion-मुक्त रहें।
- **actors को केवल वे abilities दें जिनकी उन्हें ज़रूरत है।** `CallAnApi` के बिना एक ग्राहक actor संयोग से उस UI को दरकिनार नहीं कर सकता जिसे परिदृश्य को परखना है।
- **वर्णनों को सटीक बनाएँ।** हर गतिविधि का `toString` रिपोर्ट बन जाता है; ग़लत वर्णन किसी के न होने से बदतर हैं।
- **प्रतीक्षा को interactions और questions में संभालें।** questions को फिर से प्रयास करें (जैसे `expect.poll` के साथ) या interactions में प्रतीक्षा बनाएँ ताकि tasks भावना में synchronous रहें।
- **पृष्ठ ज्ञान को targets के रूप में फिर से उपयोग करें।** locators छोटे, page-object-जैसे modules में रह सकते हैं। वह अपने उपयोगी core तक घटाया एक [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/) है।
- **custom matchers के साथ questions उपयोग करें।** एक question के उत्तर पर एक [कस्टम असर्शन](../कस्टम-असर्शन/) सत्यापन को tasks जितना पठनीय रखता है।
- **एक स्थापित framework को प्राथमिकता दें।** Serenity BDD (Java) और Serenity/JS (TypeScript) reporting, समानांतरता, और कई तैयार interactions जोड़ते हैं; एक हाथ से बना core सीखने के लिए या बहुत छोटी ज़रूरतों के लिए ठीक है।

## ज्ञात उपयोग

- सेरेनिटी बीडीडी ने 2015 में Java के लिए मूल Screenplay समर्थन जोड़ा, जिसने पैटर्न को व्यापक रूप से ज्ञात बनाया।
- सेरेनिटी/जेएस JavaScript और TypeScript के लिए पैटर्न लागू करता है, Playwright, WebdriverIO, Cucumber, और दूसरे runners के साथ integrations के साथ।
- बोआ कंस्ट्रिक्टर, एंड्रयू नाइट द्वारा शुरू किया गया, Screenplay Pattern का एक .NET कार्यान्वयन है।
- स्क्रीनपाई, पेरी गॉय द्वारा शुरू किया गया, पैटर्न का एक Python कार्यान्वयन है।

## संबंधित पैटर्न

- [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/): UI संरचना द्वारा संगठित करता है; Screenplay actors और लक्ष्यों द्वारा संगठित करता है और अक्सर page objects को targets के रूप में फिर से उपयोग करता है।
- [बिहेवियर-ड्रिवन डेवलपमेंट](../बिहेवियर-ड्रिवन-डेवलपमेंट/): वह अभ्यास जिसके परिदृश्य Screenplay tests सबसे अधिक लागू करते हैं।
- [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/): वह परिदृश्य स्वरूप जो setup tasks, परीक्षण के तहत action, और questions पर map होता है।
- [कमांड](../कमांड/): tasks और interactions एक पठनीय वर्णन वाले commands हैं।
- [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/): वह सिद्धांत जिसने page objects को tasks, interactions, और questions में बाँटने को प्रेरित किया।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): नया व्यवहार मौजूदा classes में संपादनों के बजाय नई classes के रूप में आता है।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): actors base classes के बजाय abilities के ज़रिए क्षमताएँ प्राप्त करते हैं।
- [कस्टम असर्शन](../कस्टम-असर्शन/): questions के उत्तरों पर पठनीय जाँचें।

## संदर्भ और आगे पढ़ने के लिए

- Andy Palmer, Antony Marcano, Jan Molak, और John Ferguson Smart, “Beyond Page Objects: Next Generation Test Automation with Serenity and the Screenplay Pattern”, InfoQ, 2016। <https://www.infoq.com/articles/Beyond-Page-Objects-Test-Automation-Serenity-Screenplay/>
- Antony Marcano, Andy Palmer, John Ferguson Smart, और Jan Molak, “Page Objects Refactored: SOLID Steps to the Screenplay/Journey Pattern”, DZone, 2016।
- Serenity/JS handbook, “Screenplay Pattern”, पैटर्न के इतिहास सहित। <https://serenity-js.org/handbook/design/screenplay-pattern/>
- Serenity BDD दस्तावेज़ीकरण, “Screenplay Fundamentals”। <https://serenity-bdd.github.io/docs/screenplay/screenplay_fundamentals>
- John Ferguson Smart, *BDD in Action: Behavior-Driven Development for the Whole Software Lifecycle*, दूसरा संस्करण, Manning, 2023। <https://www.manning.com/books/bdd-in-action-second-edition>
- Martin Fowler, “PageObject”, martinfowler.com, 2013। <https://martinfowler.com/bliki/PageObject.html>
- Wikipedia, “Behavior-driven development”। <https://en.wikipedia.org/wiki/Behavior-driven_development>
