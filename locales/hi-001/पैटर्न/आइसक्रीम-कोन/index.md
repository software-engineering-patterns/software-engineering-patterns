---
title: आइसक्रीम कोन
slug: आइसक्रीम-कोन
category: anti-patterns
kind: anti-pattern
summary: उलटे आकार का एक परीक्षण suite, जिसमें अधिकांश जाँचें धीमे, end-to-end और मैन्युअल परीक्षणों के ज़रिए की जाती हैं और नीचे बहुत कम तेज़ unit परीक्षण होते हैं।
aliases:
  - आइसक्रीम कोन
  - उलटा परीक्षण पिरामिड
  - परीक्षण आइसक्रीम कोन
  - Ice Cream Cone
  - Inverted Test Pyramid
  - Testing Ice-Cream Cone
tags:
  - testing
  - test-automation
  - continuous-integration
  - feedback-loops
related:
  - टेस्ट-पिरामिड
  - फ़्लेकी-टेस्ट
  - नाज़ुक-टेस्ट
  - पेज-ऑब्जेक्ट
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - हर्मेटिक-टेस्ट
  - टेस्ट-डबल
  - कंटीन्यूअस-इंटीग्रेशन
---
# आइसक्रीम कोन

## सारांश

ice cream cone एक परीक्षण portfolio है जो उलटा किया गया [टेस्ट पिरामिड](../टेस्ट-पिरामिड/) है। unit परीक्षणों की एक पतली परत नीचे बैठती है, integration परीक्षणों का एक चौड़ा band इसके ऊपर बैठता है, स्वचालित browser परीक्षणों की एक मोटी परत उसके ऊपर बैठती है, और मैन्युअल परीक्षण का एक बड़ा scoop शीर्ष पर बैठता है। हर जाँच उपलब्ध सबसे धीमे, सबसे महँगे, सबसे नाज़ुक पथ से चलती है, इसलिए प्रतिक्रिया में घंटे लगते हैं, विफलताओं का निदान कठिन है, और टीम suite पर भरोसा करना बंद कर देती है।

## अन्य नाम

उलटा परीक्षण पिरामिड (Inverted Test Pyramid), परीक्षण आइसक्रीम कोन (Testing Ice-Cream Cone)। Alister Scott ने 2012 में अपने WatirMelon blog पर इसे नाम दिया और बनाया, एक उलटे पिरामिड के शीर्ष पर मैन्युअल-परीक्षण “scoop” जोड़ते हुए। Martin Fowler की “Test Pyramid” bliki प्रविष्टि और Ham Vocke की “The Practical Test Pyramid” दोनों इस शब्द का उपयोग करती हैं। संबंधित आकार जिनके बारे में आप सुन सकते हैं वे हैं “hourglass” (कई unit और end-to-end परीक्षण, लगभग कोई integration परीक्षण नहीं) और “cupcake”, जहाँ अलग टीमें हर एक ओवरलैपिंग परीक्षणों की अपनी परत लिखती हैं।

## लक्षण

- **build एक कॉफ़ी ब्रेक से अधिक समय लेता है।** [continuous integration](https://en.wikipedia.org/wiki/Continuous_integration) pipeline 40 मिनट या अधिक चलती है, और उस समय का अधिकांश एक browser चलाने में बिताया जाता है।
- **अधिकांश परीक्षण “login page खोलें” से शुरू होते हैं।** suite का बड़ा भाग Selenium, Cypress, या Playwright जैसे उपकरणों के ज़रिए UI चलाता है, उन परीक्षणों सहित जिनका वास्तविक विषय एक tax नियम या एक तिथि गणना है।
- **हर release से पहले एक मैन्युअल regression चरण।** परीक्षण मामलों की एक spreadsheet हाथ से click की जाती है, और release तिथि इस पर निर्भर करती है कि लोग कितनी तेज़ी से click कर सकते हैं।
- **लाल builds जिन पर कोई विश्वास नहीं करता।** विफलताएँ अक्सर timing समस्याएँ, परीक्षण data टकराव, या एक निर्भरता जो बंद थी होती हैं, इसलिए लाल पर पहली प्रतिक्रिया “इसे फिर से चलाएँ” है। यह पैमाने पर [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/) समस्या है।
- **एक-पंक्ति बदलाव दर्जनों परीक्षण तोड़ता है।** एक button label का नाम बदलना या एक field को एक wizard के दूसरे चरण पर ले जाना हर उस परीक्षण को विफल करता है जो उस screen से गुज़रता है। यह [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/) व्यवहार है।
- **विफलताएँ नहीं बतातीं कि क्या टूटा।** एक लाल परीक्षण “element #confirm not visible after 30 s” की रिपोर्ट करता है। आपको session फिर से चलाना, server logs पढ़ना, और अनुमान लगाना होगा।
- **unit परीक्षण विरल या तुच्छ हैं।** जो कुछ मौजूद हैं वे getters का परीक्षण करते हैं, या कोड frameworks और databases से इतना उलझा है कि एक unit परीक्षण लिखना असंभव लगता है।
- **एक समर्पित “automation टीम”।** developers features लिखते हैं; एक अलग समूह बाद में browser परीक्षण लिखता है, एक चलते लक्ष्य के विरुद्ध।

## कारण

- **परीक्षण मैन्युअल QA से विकसित हुआ।** जो टीमें मैन्युअल testers से शुरू करती हैं वे स्वाभाविक रूप से वह स्वचालित करती हैं जो testers पहले से करते हैं: UI से click करना। record-and-playback उपकरण पहले इसे आसान बनाते हैं, और Fowler नोट करते हैं कि यह दृष्टिकोण “जल्दी मुसीबत में पड़ता है, एक ice-cream cone बनते हुए”।
- **परीक्षण में कठिन कोड।** जब business नियम controllers, stored procedures, या UI घटकों के अंदर रहते हैं, तो एकमात्र seam जिस तक आप पहुँच सकते हैं वह चलते सिस्टम का बाहरी भाग है। परीक्षण आकार architecture को प्रतिबिंबित करता है।
- **संगठनात्मक विभाजन।** अगर developers स्वचालित परीक्षणों के लिए ज़िम्मेदार नहीं हैं, तो परीक्षण लिखने वाले लोग केवल इसके सार्वजनिक interfaces के ज़रिए सिस्टम तक पहुँच सकते हैं। परीक्षण suite [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law) का पालन करता है।
- **ग़लत जगह आत्मविश्वास।** end-to-end परीक्षण ऐसा लगता है कि वे अधिक साबित करते हैं क्योंकि वे “असली चीज़” का अभ्यास करते हैं। हर परीक्षण अधिक कोड कवर करता है, लेकिन यह इसे उथले ढंग से और ख़राब निदान के साथ कवर करता है।
- **metrics जो ग़लत चीज़ को पुरस्कृत करते हैं।** स्वचालित परीक्षण मामलों की गिनती, या “स्वचालित मैन्युअल मामलों का प्रतिशत” track करना, टीमों को मैन्युअल scripts को एक-से-एक browser scripts में अनुवाद करने के लिए धकेलता है।
- **refactoring के लिए समय नहीं।** तर्क को unit-परीक्षण योग्य बनाने के लिए UI से बाहर खींचना वास्तविक काम है। एक और browser परीक्षण जोड़ना आज सस्ता है, इसलिए cone लंबा होता जाता है।

## परिणाम

- **धीमी प्रतिक्रिया।** developers push करते हैं और प्रतीक्षा करते हैं। लंबी प्रतीक्षाएँ बदलावों को batch करने को प्रोत्साहित करती हैं, जो हर विफलता को श्रेय देना कठिन और हर merge को जोखिम भरा बनाता है।
- **प्रति परीक्षण उच्च लागत।** browser परीक्षणों को चलती सर्विसें, seeded databases, परीक्षण accounts, और browsers का एक grid चाहिए। अगले परीक्षण की सीमांत लागत उच्च है, इसलिए किनारे के मामले अपरीक्षित रहते हैं।
- **संयोजनों का ख़राब कवरेज।** 6 inputs वाले एक pricing नियम को 40 मामलों की ज़रूरत हो सकती है। कोई 40 checkout यात्राएँ नहीं लिखता, इसलिए अधिकांश संयोजन कभी जाँचे नहीं जाते।
- **घटता भरोसा।** एक बार विफलताओं का एक अर्थपूर्ण हिस्सा शोर है, लोग लाल builds को अनदेखा करते हैं, फिर भी merge करते हैं, और वास्तविक regressions फिसल जाते हैं। Google के testing blog ने रिपोर्ट किया है कि continuous integration में जो pass-to-fail संक्रमण यह देखता है उनमें से अधिकांश में एक flaky परीक्षण शामिल है, जो दिखाता है कि बड़े suites में शोर कितनी जल्दी संकेत को डुबो सकता है।
- **release बाधाएँ।** शीर्ष पर मैन्युअल scoop एक द्वार बन जाता है जो continuous delivery को वापस एक निर्धारित घटना में बदल देता है।
- **refactoring जोखिम भरी हो जाती है।** विरोधाभासी रूप से, एक विशाल suite बदलाव को कठिन बना सकता है। क्योंकि परीक्षण screens और प्रवाहों से coupled हैं, कोड में सुधार का मतलब कई परीक्षणों को फिर से लिखना है, इसलिए लोग कोड सुधारना बंद कर देते हैं।

## उदाहरण

एक online store एक loyalty discount लागू करता है: gold सदस्यों को 10% छूट मिलती है, और discounts के बाद $100 से अधिक के किसी भी order को मुफ़्त shipping मिलती है। टीम इसका परीक्षण उस एकमात्र तरीके से करती है जो वे जानते हैं, browser के ज़रिए। यह Playwright के test runner का उपयोग करता है, जो इस प्रकार के suite के लिए विशिष्ट है।

```typescript
import { test, expect, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("correct-horse-battery");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("/account");
}

async function checkout(page: Page, sku: string, quantity: number): Promise<void> {
  await page.goto(`/products/${sku}`);
  await page.getByLabel("Quantity").fill(String(quantity));
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.goto("/cart");
  await page.getByRole("button", { name: "Checkout" }).click();
}

test("gold member gets 10% off", async ({ page }) => {
  await loginAs(page, "gold.member@example.test");
  await checkout(page, "MUG-01", 2); // 2 x $15.00
  await expect(page.getByTestId("order-total")).toHaveText("$27.00");
});

test("gold member over $100 gets free shipping", async ({ page }) => {
  await loginAs(page, "gold.member@example.test");
  await checkout(page, "KETTLE-04", 3); // 3 x $40.00
  await expect(page.getByTestId("shipping")).toHaveText("Free");
});

test("standard member at exactly $100 pays shipping", async ({ page }) => {
  await loginAs(page, "standard.member@example.test");
  await checkout(page, "KETTLE-04", 2); // $80: no seeded product combination totals exactly $100
  await expect(page.getByTestId("shipping")).not.toHaveText("Free");
});

// ...and 60 more journeys like these, one per pricing rule and edge case.
```

हर परीक्षण 8 से 15 सेकंड लेता है, विशिष्ट users और products के साथ एक seeded database चाहिए, और उन users को अन्य परीक्षणों के साथ साझा करता है जो समानांतर में चलते हैं। तीसरा परीक्षण वास्तविक लागत दिखाता है: UI के ज़रिए सटीक सीमा मामला बनाना अजीब है, इसलिए यह ग़लत चीज़ का परीक्षण कर बैठता है। जब “Checkout” button “Continue to payment” बन जाता है, सभी 63 परीक्षण एक साथ विफल होते हैं। जब एक साझा staging environment पर cart सर्विस धीमी है, एक यादृच्छिक मुट्ठी भर time out होते हैं। इनमें से कोई विफलता discount नियम के बारे में कुछ नहीं कहती।

## रीफ़ैक्टर किया गया समाधान

हर जाँच को उस सबसे निचले स्तर पर ले जाएँ जो bug पकड़ सके, और उच्च-स्तरीय परीक्षणों की एक छोटी संख्या रखें जो केवल वे साबित कर सकते हैं: कि भाग एक साथ जुड़े हैं। व्यवहार में इसका मतलब नियम को UI से बाहर खींचना, फिर इसका सीधे परीक्षण करना है।

```typescript
// pricing.ts: the rule, with no framework, I/O, or UI.
export type Tier = "standard" | "gold";
export interface Line { sku: string; quantity: number; unitPriceCents: number }
export interface Quote { subtotalCents: number; discountCents: number; shippingCents: number; totalCents: number }

const FREE_SHIPPING_THRESHOLD_CENTS = 10_000;
const FLAT_SHIPPING_CENTS = 799;

export function quote(lines: readonly Line[], tier: Tier): Quote {
  const subtotalCents = lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents = tier === "gold" ? Math.round(subtotalCents * 0.1) : 0;
  const afterDiscount = subtotalCents - discountCents;
  const shippingCents = afterDiscount > FREE_SHIPPING_THRESHOLD_CENTS ? 0 : FLAT_SHIPPING_CENTS;
  return { subtotalCents, discountCents, shippingCents, totalCents: afterDiscount + shippingCents };
}
```

```typescript
// pricing.test.ts: dozens of cases in milliseconds, using Node's built-in runner.
import { test } from "node:test";
import assert from "node:assert/strict";
import { quote, type Line, type Tier } from "./pricing.js";

const mug = (quantity: number): Line => ({ sku: "MUG-01", quantity, unitPriceCents: 1_500 });

const cases: Array<{ name: string; lines: Line[]; tier: Tier; total: number; shipping: number }> = [
  { name: "gold gets 10% off", lines: [mug(2)], tier: "gold", total: 2_700 + 799, shipping: 799 },
  { name: "exactly $100 still pays shipping", lines: [{ sku: "GIFT", quantity: 1, unitPriceCents: 10_000 }], tier: "standard", total: 10_799, shipping: 799 },
  { name: "one cent over is free", lines: [{ sku: "GIFT", quantity: 1, unitPriceCents: 10_001 }], tier: "standard", total: 10_001, shipping: 0 },
  { name: "discount can drop below threshold", lines: [{ sku: "GIFT", quantity: 1, unitPriceCents: 11_000 }], tier: "gold", total: 9_900 + 799, shipping: 799 },
];

for (const c of cases) {
  test(c.name, () => {
    const q = quote(c.lines, c.tier);
    assert.equal(q.totalCents, c.total);
    assert.equal(q.shippingCents, c.shipping);
  });
}
```

```typescript
// checkout.e2e.ts: one journey proves the wiring, not the arithmetic.
import { test, expect } from "@playwright/test";

test("a customer can place an order", async ({ page }) => {
  await page.goto("/products/MUG-01");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "Cart" }).click();
  await page.getByRole("button", { name: /checkout/i }).click();
  await expect(page.getByRole("heading", { name: "Order confirmed" })).toBeVisible();
});
```

जो सीमा मामले browser में अजीब थे वे अब हर एक एक पंक्ति हैं, और “discount सीमा से नीचे गिरता है” मामला, जिसके बारे में किसी ने click करके देखने का नहीं सोचा था, स्वाभाविक रूप से निकल आता है। इन दो स्तरों के बीच, कुछ integration परीक्षण जोड़ें: एक कि checkout endpoint database से ग्राहक के tier के साथ `quote` call करता है, और storefront और pricing सर्विस के बीच [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) अगर वे अलग से deploy होते हैं। सर्विस सीमाओं पर [टेस्ट डबल](../टेस्ट-डबल/) का उपयोग करें ताकि वे परीक्षण [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/) बने रहें।

एक व्यावहारिक migration योजना:

1. **आकार मापें।** स्तर द्वारा परीक्षणों और कुल run समय की गिनती करें। आप उसे नहीं चला सकते जो आप नहीं देखते।
2. **रक्तस्राव रोकें।** सहमत हों कि नए business नियमों को unit परीक्षण मिलते हैं, और नए browser परीक्षणों को एक कारण चाहिए जिसे एक निचला स्तर कवर नहीं कर सकता।
3. **परीक्षणों को एक-एक करके नीचे धकेलें।** हर धीमे या flaky browser परीक्षण के लिए, पूछें “यह कौन सा bug पकड़ेगा?” उस जाँच को उस सबसे निचले स्तर पर लिखें जो इसे पकड़ सके, फिर browser परीक्षण को हटाएँ या मिलाएँ।
4. **जैसे-जैसे आप चलते हैं कोड को परीक्षण योग्य बनाएँ।** नियमों को controllers और घटकों से निकालें (UI परत के लिए एक [हम्बल ऑब्जेक्ट](../हम्बल-ऑब्जेक्ट/) मदद करता है)। architecture और परीक्षण आकार एक साथ सुधरते हैं।
5. **शीर्ष को पतला और मज़बूत रखें।** शेष UI परीक्षणों के लिए [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/) का उपयोग करें, और उन्हें एक स्थिर environment के विरुद्ध चलाएँ।
6. **मैन्युअल scoop को स्वचालित करें।** मनुष्यों द्वारा खोजपूर्ण परीक्षण रखें, जो वे चीज़ें खोजता है जो scripts कभी नहीं खोजेंगी, लेकिन scripted मैन्युअल regression pass को सेवानिवृत्त करें।

लक्ष्य एक portfolio है, एक पूर्ण त्रिकोण नहीं। परीक्षण आकारों पर Fowler का 2021 का लेख इंगित करता है कि लोग इस पर असहमत हैं कि “unit” का क्या मतलब है, और “testing trophy” जैसे आकार integration परीक्षणों पर अधिक भार डालते हैं। वे उचित बहसें हैं। ice cream cone वह आकार है जिसका कोई बचाव नहीं करता: अधिकांश भार सबसे धीमी, सबसे कम निदानात्मक परत में।

## कब उपयोग करें

एक शीर्ष-भारी suite कभी लक्ष्य नहीं है, लेकिन उच्च-स्तरीय परीक्षणों पर झुकना कुछ स्थितियों में एक उचित, अस्थायी चुनाव है:

- **बिना सीम वाला पुराना कोड।** जब आप एक ऐसा सिस्टम विरासत में पाते हैं जिसका बड़ी सर्जरी के बिना यूनिट परीक्षण नहीं हो सकता, तो व्यापक एंड-टू-एंड या [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) वह सुरक्षा जाल हैं जो उस सर्जरी को संभव बनाते हैं। निचले-स्तर के परीक्षण जोड़ते हुए उन्हें सिकोड़ने की योजना बनाएँ।
- **अल्पकालिक प्रोटोटाइप और डेमो।** उस कोड पर कुछ यात्रा परीक्षण जो एक महीने में फेंक दिया जाएगा परीक्षण योग्यता के लिए डिज़ाइन करने से सस्ता है।
- **पतले गोंद सिस्टम।** एक सेवा जो ज़्यादातर तृतीय-पक्ष सिस्टमों के बीच अनुरोध आगे भेजती है उसमें यूनिट परीक्षण के लिए थोड़ा तर्क है। इसका अधिकांश जोखिम एकीकरण में रहता है, इसलिए आकार वैध रूप से ऊपर झुकता है (हालाँकि अनुबंध परीक्षण अभी भी पूर्ण ब्राउज़र परीक्षणों से बेहतर हैं)।
- **एक विक्रेता उत्पाद की स्वीकृति।** जब आप कोड लिखने के बजाय एक व्यावसायिक उत्पाद कॉन्फ़िगर करते हैं, तो बाहर-से-अंदर परीक्षण एकमात्र परीक्षण हो सकते हैं जो आप लिख सकते हैं।

## कब उपयोग न करें

- **जब कोड में वास्तविक business नियम हैं।** pricing, scheduling, पात्रता, और validation तर्क कई मामलों के साथ तेज़ unit परीक्षणों में होना चाहिए।
- **जब टीम continuous integration या delivery का अभ्यास करती है।** एक घंटा लेने वाली pipelines दिन में कई बार एकीकृत करने के उद्देश्य को विफल करती हैं।
- **जब flaky विफलताएँ नियमित रूप से फिर से चलाई जाती हैं।** उस आदत का मतलब है कि suite पहले ही एक संकेत के रूप में अपना मूल्य खो चुका है; अधिक शीर्ष-स्तरीय परीक्षण जोड़ना इसे बदतर बनाता है।
- **जब एक UI बदलाव कई असंबंधित परीक्षण तोड़ता है।** यह आकार आपको बता रहा है कि अधिकांश परीक्षण ग़लत परत से coupled हैं।
- **जब releases एक मैन्युअल regression pass की प्रतीक्षा करती हैं।** वह scoop सबसे महँगी परत है, और यह आपके द्वारा जोड़ी गई हर feature के साथ बढ़ता है।

## संबंधित पैटर्न

- [टेस्ट पिरामिड](../टेस्ट-पिरामिड/): स्वस्थ आकार जिसे ice cream cone उलटता है; कई तेज़ unit परीक्षण, कम सर्विस परीक्षण, बहुत कम UI परीक्षण।
- [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/): अनिश्चित विफलताएँ जो शीर्ष-भारी suites थोक में उत्पन्न करते हैं।
- [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/): असंबंधित बदलावों से निश्चित टूटन, screens और प्रवाहों से coupled परीक्षणों की विशिष्ट।
- [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/): जो browser परीक्षण आप रखते हैं उन्हें हर markup बदलाव पर टूटने से बचाता है।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): कई cross-service end-to-end परीक्षणों को तेज़, लक्षित अनुबंध जाँचों से बदलता है।
- [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/): परीक्षण जो अपनी निर्भरताएँ लाते हैं, जो environmental शोर का अधिकांश हटाता है।
- [टेस्ट डबल](../टेस्ट-डबल/): वे विकल्प जो आपको पूरे सिस्टम को चलाए बिना एक unit का परीक्षण करने देते हैं।
- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): वह अभ्यास जो एक धीमे, अविश्वसनीय suite से सबसे अधिक पीड़ित होता है।

## संदर्भ और आगे पढ़ने के लिए

- Alister Scott, “Introducing the software testing ice-cream cone (anti-pattern)”, WatirMelon blog, 2012। वह post जिसने anti-pattern को नाम दिया और बनाया।
- Mike Cohn, *Succeeding with Agile: Software Development Using Scrum*, Addison-Wesley, 2009। test automation pyramid प्रस्तुत करता है।
- Martin Fowler, “Test Pyramid”, martinfowler.com, 2012। <https://martinfowler.com/bliki/TestPyramid.html>
- Ham Vocke, “The Practical Test Pyramid”, martinfowler.com, 2018। <https://martinfowler.com/articles/practical-test-pyramid.html>
- Martin Fowler, “On the Diverse And Fantastical Shapes of Testing”, martinfowler.com, 2021। <https://martinfowler.com/articles/2021-test-shapes.html>
- Mike Wacker, “Just Say No to More End-to-End Tests”, Google Testing Blog, 2015। <https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html>
- John Micco, “Flaky Tests at Google and How We Mitigate Them”, Google Testing Blog, 2016। <https://testing.googleblog.com/2016/05/flaky-tests-at-google-and-how-we.html>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020। परीक्षण अध्याय परीक्षण आकारों और suite आकार पर चर्चा करते हैं। <https://abseil.io/resources/swe-book>
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। दिखाता है कि end-to-end और unit परीक्षणों के संतुलन के साथ एक सिस्टम कैसे विकसित करें।
- Wikipedia, “Test automation”। <https://en.wikipedia.org/wiki/Test_automation>
