---
title: टेस्ट पिरामिड
slug: टेस्ट-पिरामिड
category: testing
kind: pattern
summary: एक स्वचालित test suite को कई तेज़, केंद्रित unit tests, कम integration tests, और केवल मुट्ठी भर धीमे end-to-end tests के साथ संतुलित करें।
aliases:
  - टेस्ट पिरामिड
  - परीक्षण पिरामिड
  - टेस्ट ऑटोमेशन पिरामिड
  - Test Pyramid
  - Test Automation Pyramid
  - Testing Pyramid
tags:
  - test-strategy
  - automation
  - continuous-integration
  - feedback
related:
  - आइसक्रीम-कोन
  - हर्मेटिक-टेस्ट
  - टेस्ट-डबल
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - स्मोक-टेस्ट
  - फ़्लेकी-टेस्ट
  - डिप्लॉयमेंट-पाइपलाइन
  - टेस्ट-ड्रिवन-डेवलपमेंट
---
# टेस्ट पिरामिड

## सारांश

test pyramid एक स्वचालित test suite के आकार के लिए एक अनुमानी नियम है। बहुत सारे छोटे, तेज़ tests लिखें जो अलगाव में तर्क की इकाइयाँ जाँचते हैं, कम संख्या में tests जो जाँचते हैं कि आपका कोड वास्तविक डेटाबेस, queues, और दूसरी सर्विसों के साथ कैसे एकीकृत होता है, और बहुत कम end-to-end tests जो पूरे सिस्टम को इसके उपयोगकर्ता interface के ज़रिए चलाते हैं। आकार लागत से आता है: एक test जितना ऊपर बैठता है, यह उतना धीमा, नाज़ुक, और निदान में महँगा हो जाता है।

## अन्य नाम

टेस्ट ऑटोमेशन पिरामिड (Test automation pyramid), वह नाम जो Mike Cohn ने इसे प्रस्तुत करते समय उपयोग किया। टेस्टिंग पिरामिड (Testing pyramid)।

## उद्देश्य

अधिकांश बदलावों पर तेज़, विश्वसनीय प्रतिक्रिया पाएँ, फिर भी यह सिद्ध करते हुए कि जुड़ा सिस्टम काम करता है, हर जाँच को सबसे निचले स्तर तक धकेलकर जो bug पकड़ सके।

## समस्या

एक online store की checkout टीम के 600 स्वचालित tests हैं, और उनमें से 540 browser tests हैं जो login करते हैं, cart में products जोड़ते हैं, और checkout में click करते हैं। उन्हें इस तरह लिखा गया क्योंकि वे “वह परखते हैं जो उपयोगकर्ता देखता है”, और कुछ समय तक उन्होंने वास्तविक bugs पकड़े। अब suite आठ समानांतर machines पर 70 मिनट लेता है। हर सप्ताह कुछ tests विफल होते हैं क्योंकि एक पृष्ठ धीमे लोड हुआ या एक test खाते को दूसरे run ने एक अजीब state में छोड़ दिया। developers विफल builds को तब तक फिर से चलाते हैं जब तक वे पास न हों। जब एक test एक वास्तविक कारण से विफल होता है, तो यह कहता है “expected text 'Order confirmed' not found”, और कोई यह पता लगाने में एक घंटा बिताता है कि एक कर rounding नियम बदला।

टीम discount engine बदलना चाहती है, लेकिन कोई हिम्मत नहीं करता, क्योंकि एकमात्र सुरक्षा जाल उत्तर देने में एक घंटे से अधिक लेता है और जब देता है तो उस पर भरोसा नहीं होता। अधिक browser tests जोड़ना इनमें से हर समस्या को बदतर बनाता है।

यह आकार, ऊपर चौड़ा और नीचे संकीर्ण, [आइसक्रीम कोन](../आइसक्रीम-कोन/) anti-pattern है। test pyramid इसका सुधार है।

## संदर्भ और प्रभावी कारक

- **प्रतिक्रिया गति व्यवहार को आकार देती है।** developers हर commit से पहले एक 20-सेकंड suite चलाते हैं। वे एक 70-मिनट suite बिल्कुल नहीं चलाते।
- **एक test का विस्तार सटीकता के विरुद्ध व्यापार करता है।** एक [end-to-end test](https://en.wikipedia.org/wiki/End-to-end_testing) सब कुछ अभ्यास करता है और इसलिए, विफल होने पर, कुछ भी विशेष की ओर इशारा नहीं करता। एक unit test थोड़ा अभ्यास करता है और सटीक इशारा करता है।
- **आत्मविश्वास को वास्तविक integration चाहिए।** अलगाव में परिपूर्ण इकाइयाँ फिर भी एक column नाम, एक तिथि स्वरूप, या एक संदेश schema पर असहमत हो सकती हैं।
- **हर बाहरी निर्भरता अनियतता जोड़ती है।** networks, घड़ियाँ, साझा डेटाबेस, और browsers सभी समय और state लाते हैं जो tests को flaky बनाते हैं।
- **अनुरक्षण लागत युग्मन के साथ बढ़ती है।** पृष्ठ layout पर निर्भर tests layout बदलने पर टूटते हैं, भले ही व्यवहार नहीं बदला।
- **कुछ जोखिम केवल शीर्ष पर दिखते हैं।** configuration, deployment wiring, और cross-service यात्राओं को वास्तविक संयोजन के कम से कम कुछ tests चाहिए।

## समाधान

tests को दायरे द्वारा परतों में छाँटें, और हर परत में गिनती को इसकी लागत के व्युत्क्रमानुपाती रखें। सटीक परत नाम सिद्धांत से कम मायने रखते हैं, जिसे Ham Vocke इस रूप में सारांशित करते हैं: अलग granularity के साथ tests लिखना और वे जितने उच्च-स्तरीय हों उतने कम रखना।

प्रतिभागी हैं:

- **Unit tests** (आधार): एक फ़ंक्शन, class, या classes के छोटे समूह को परखते हैं, memory में, बिना I/O के। धीमे या अनियतात्मक सहयोगियों को एक [टेस्ट डबल](../टेस्ट-डबल/) से बदला जाता है। उनमें से हज़ारों सेकंडों में चलते हैं।
- **Integration tests** (मध्य): आपके कोड को एक बार में एक वास्तविक बाहरी चीज़ के विरुद्ध परखते हैं, जैसे आपके repository के ज़रिए डेटाबेस, एक stubbed या contract-सत्यापित API के विरुद्ध आपका HTTP client, या एक container में एक वास्तविक broker के विरुद्ध आपका message consumer। उनमें से सैकड़ों मिनटों में चलते हैं।
- **End-to-end tests** (शिखर): deploy किए सिस्टम को इसके वास्तविक प्रवेश बिंदु के ज़रिए चलाते हैं, आमतौर पर एक browser या एक सार्वजनिक API, कई सर्विसों के पार। अधिकतम कुछ दर्जन, उन यात्राओं को कवर करते हुए जो पैसा कमाती हैं या टूटने पर सुर्ख़ियाँ बनाएँगी।
- **Pipeline**: परतों को गति के क्रम में चलाती है ताकि सस्ती वाली पहले विफल हों। [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) देखें।

दो नियम समय के साथ आकार बनाए रखते हैं। पहला, tests को नीचे धकेलें: अगर एक bug एक unit test से पकड़ा जा सकता है, तो unit test लिखें, भले ही आपने bug UI के ज़रिए पाया हो। दूसरा, दोहराएँ नहीं: एक end-to-end test को जाँचना चाहिए कि टुकड़े आपस में जुड़े हैं, न कि हर उस व्यावसायिक नियम को फिर से सत्यापित करना जिसे unit tests पहले से कवर करते हैं।

## संरचना

```mermaid
flowchart TB
    E2E["End-to-end: few, slow, broad<br/>browser or public API, full stack"]
    INT["Integration: some, medium<br/>real database, broker, or contract"]
    UNIT["Unit: many, fast, focused<br/>in memory, no I/O"]
    E2E --- INT
    INT --- UNIT
```

आरेख को नीचे से पढ़ें। हर ऊपर की परत वास्तविक घटक जोड़ती है और इसलिए wiring के बारे में आत्मविश्वास, और हर ऊपर की परत run समय, flakiness, और निदान प्रयास में प्रति test अधिक लागत लेती है। एक बदलाव जो एक व्यावसायिक नियम तोड़ता है उसे सेकंडों के भीतर एक unit test को लाल करना चाहिए। एक बदलाव जो एक SQL query तोड़ता है उसे मिनटों के भीतर एक integration test को लाल करना चाहिए। end-to-end tests को शायद ही कभी कुछ भी पहले नोटिस करना चाहिए।

## उदाहरण

checkout सर्विस में एक coupon सुविधा पर विचार करें। pyramid की हर परत इसके बारे में एक अलग प्रश्न परखती है।

आधार पर, pricing नियम शुद्ध फ़ंक्शन हैं, इसलिए उनके tests को इनपुट और outputs के अलावा कुछ नहीं चाहिए। ये हर नियम और हर किनारे मामले को कवर करते हैं।

```typescript
// src/pricing.ts
export interface LineItem {
  sku: string;
  unitPriceCents: number;
  quantity: number;
}

export interface Coupon {
  code: string;
  percentOff: number; // 1..100
  minimumSubtotalCents: number;
}

export function subtotalCents(items: readonly LineItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
}

export function totalCents(items: readonly LineItem[], coupon?: Coupon): number {
  const subtotal = subtotalCents(items);
  if (!coupon || subtotal < coupon.minimumSubtotalCents) return subtotal;
  return subtotal - Math.round((subtotal * coupon.percentOff) / 100);
}
```

```typescript
// test/unit/pricing.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { totalCents, type Coupon, type LineItem } from "../../src/pricing.js";

const beans: LineItem = { sku: "ESP-500", unitPriceCents: 1_800, quantity: 1 };
const welcome: Coupon = { code: "WELCOME10", percentOff: 10, minimumSubtotalCents: 1_500 };

test("applies the coupon percentage to the subtotal", () => {
  assert.equal(totalCents([beans], welcome), 1_620);
});

test("ignores the coupon below its minimum subtotal", () => {
  assert.equal(totalCents([{ ...beans, unitPriceCents: 1_400 }], welcome), 1_400);
});

test("rounds the discount to the nearest cent", () => {
  assert.equal(totalCents([{ ...beans, unitPriceCents: 1_999 }], welcome), 1_799);
});
```

मध्य में, integration test एक ऐसा प्रश्न पूछता है जिसका उत्तर unit tests नहीं दे सकते: क्या repository का SQL वास्तव में PostgreSQL के विरुद्ध काम करता है? यह Testcontainers के साथ एक container में एक फेंकने योग्य डेटाबेस शुरू करता है, इसलिए यह एक साझा वातावरण पर निर्भर नहीं।

```typescript
// test/integration/coupon-repository.test.ts
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { PgCouponRepository } from "../../src/coupon-repository.js";

let container: StartedPostgreSqlContainer;
let pool: pg.Pool;

before(async () => {
  container = await new PostgreSqlContainer("postgres:16-alpine").start();
  pool = new pg.Pool({ connectionString: container.getConnectionUri() });
  await pool.query(`
    CREATE TABLE coupons (
      code text PRIMARY KEY,
      percent_off integer NOT NULL CHECK (percent_off BETWEEN 1 AND 100),
      minimum_subtotal_cents integer NOT NULL,
      expires_at timestamptz NOT NULL
    )`);
});

after(async () => {
  await pool.end();
  await container.stop();
});

test("finds an active coupon case-insensitively and skips expired ones", async () => {
  await pool.query(
    `INSERT INTO coupons VALUES
       ('WELCOME10', 10, 1500, '2099-01-01T00:00:00Z'),
       ('SPRING25', 25, 5000, '2020-01-01T00:00:00Z')`,
  );
  const repository = new PgCouponRepository(pool);
  const now = new Date("2026-06-01T12:00:00Z");

  assert.deepEqual(await repository.findActive("welcome10", now), {
    code: "WELCOME10",
    percentOff: 10,
    minimumSubtotalCents: 1_500,
  });
  assert.equal(await repository.findActive("SPRING25", now), undefined);
});
```

शिखर पर, Playwright के साथ एक end-to-end test सिद्ध करता है कि टुकड़े जुड़े हैं: coupon field API तक पहुँचता है, API डेटाबेस तक पहुँचता है, और ग्राहक को दिखाया योग छूट दर्शाता है। यह rounding या न्यूनतम को फिर से नहीं परखता; unit tests उनके स्वामी हैं।

```typescript
// e2e/checkout-with-coupon.spec.ts
import { expect, test } from "@playwright/test";

test("a customer can apply a coupon and place an order", async ({ page }) => {
  await page.goto("/products/espresso-beans-500g");
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.getByRole("link", { name: "Cart" }).click();

  await page.getByLabel("Coupon code").fill("WELCOME10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByTestId("order-total")).toHaveText("$16.20");

  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Thank you for your order" })).toBeVisible();
});
```

इस एक सुविधा के लिए गिनतियाँ पंद्रह unit tests, तीन integration tests, और ऊपर का एकल end-to-end test हो सकती हैं। pipeline में, unit परत हर commit पर सेकंडों में चलती है, integration परत अगले कुछ मिनटों में चलती है, और end-to-end परत release से पहले एक deploy किए test वातावरण के विरुद्ध चलती है, जिसके बाद production में एक [स्मोक टेस्ट](../स्मोक-टेस्ट/)।

## कब उपयोग करें

- एक स्वचालित suite वाला कोई भी codebase जो निरंतर integration (CI) में चलता है और बढ़ने की अपेक्षा है।
- जब builds धीमे या flaky हैं और अधिकांश tests UI चलाते हैं: pyramid को एक क्रमिक पुनर्संतुलन के लक्ष्य आकार के रूप में उपयोग करें।
- एक नई सर्विस के लिए test रणनीति की योजना बनाते समय, इस पर सहमत होने के लिए कि हर परत किसके लिए ज़िम्मेदार है।
- एक browser test जोड़ने वाले pull request की समीक्षा करते समय, यह पूछने के लिए कि क्या जाँच नीचे होनी चाहिए।
- [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/) का अभ्यास करने वाली टीमों में, जो स्वाभाविक रूप से एक चौड़ा आधार उत्पन्न करती है।

## कब उपयोग न करें

- एक कोटा के रूप में। “70% unit, 20% integration, 10% end-to-end” एक अंगूठे का नियम है, और इसे संख्यात्मक रूप से लागू करना अनुपात पूरा करने के लिए अर्थहीन tests उत्पन्न करता है।
- पतली सर्विसों के लिए जो अधिकतर कम तर्क के साथ एक डेटाबेस और एक HTTP API के बीच डेटा ले जाती हैं। उनका जोखिम integration में रहता है, और integration tests की ओर झुका एक suite (कभी-कभी एक honeycomb या एक trophy के रूप में बनाया) बेहतर फिट है।
- जब “unit” को “एक class, बाक़ी सब mocked” के रूप में पढ़ा जाता है। भारी mocked unit tests पास हो सकते हैं जबकि वास्तविक सिस्टम टूटा है; pyramid मानता है कि आपके unit tests व्यवहार परखते हैं।
- खोजपूर्ण, उपयोगिता, और performance testing के लिए, जिसके बारे में pyramid कुछ नहीं कहता।
- बिना seams वाले legacy सिस्टमों पर, जहाँ पहला सुरक्षा जाल व्यापक tests होना चाहिए; कुछ उच्च-स्तरीय [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) runs से शुरू करें और refactor करते हुए नीचे धकेलें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| तेज़ प्रतिक्रिया: अधिकांश विफलताएँ सेकंडों में सामने आती हैं | अगर मध्य परत पतली है तो wiring bugs निकल सकते हैं |
| विफलताएँ कारण की ओर इशारा करती हैं | test doubles का भारी उपयोग tests को कार्यान्वयन से जोड़ सकता है |
| कम flaky tests, क्योंकि अधिकांश tests में कोई I/O नहीं | परखने योग्यता के लिए डिज़ाइन किया कोड चाहिए (seams, inject की गई निर्भरताएँ) |
| चलाने और अनुरक्षित करने में सस्ता | रूपक जोखिमों के बजाय परत नामों पर बहस को आमंत्रित करता है |
| मॉड्यूलर, असंबद्ध डिज़ाइन को प्रोत्साहित करता है | कम सीधा प्रमाण कि उपयोगकर्ता यात्राएँ शुरू से अंत तक काम करती हैं |

केंद्रीय तनाव विश्वसनीयता और प्रतिक्रिया के बीच है। production जैसे tests आपको प्रति test अधिक आत्मविश्वास और प्रति विफलता कम जानकारी देते हैं, ऊँची क़ीमत पर। एक इकाई को अलग करने वाले tests आपको गति और सटीकता देते हैं, लेकिन हर एक पूरे के बारे में कम सिद्ध करता है। pyramid का उत्तर है अपना अधिकांश आत्मविश्वास नीचे सस्ते में ख़रीदना, फिर शीर्ष पर एक छोटा बजट उस पर ख़र्च करना जिसे केवल शीर्ष सिद्ध कर सकता है। Kent Beck और दूसरों ने बताया है कि सही आकार सिस्टम पर निर्भर है; विचार का टिकाऊ हिस्सा है “हर test को जितना नीचे जा सके उतना धकेलें”, जो भी आकृति वह उत्पन्न करे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **परतों को इससे परिभाषित करें कि वे क्या छूती हैं, उपकरण से नहीं।** Google के small, medium, और large test आकार (एक process, एक machine, कुछ भी) “unit” का मतलब क्या है इस पर बहस का एक उपयोगी, स्पष्ट विकल्प हैं।
- **मध्य परत को [hermetic](../हर्मेटिक-टेस्ट/) बनाएँ।** डेटाबेस और brokers के लिए containers, third parties के लिए fakes, कोई साझा वातावरण नहीं। यह integration tests को भेष में flaky end-to-end tests बनने से रोकता है।
- **सर्विसों के बीच contract tests उपयोग करें।** [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) कई cross-service end-to-end tests को हर पक्ष पर तेज़ जाँचों से बदलते हैं।
- **bugs को नीचे धकेलें।** जब एक end-to-end test या एक production घटना एक bug प्रकट करती है, तो इसे ठीक करने से पहले सबसे निचले स्तर का test लिखें जो इसे पकड़ लेता।
- **flaky tests को तुरंत quarantine करें और ठीक करें।** शीर्ष पर एक [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/) पूरे suite में भरोसा घटाता है।
- **समय पर नज़र रखें।** CI में प्रति परत suite अवधि ट्रैक करें; एक रेंगती unit परत का आमतौर पर मतलब है I/O घुस आया है।

## ज्ञात उपयोग

- माइक कोन ने *Succeeding with Agile* में और अपने blog पर pyramid (उपयोगकर्ता interface, सर्विस, unit) प्रस्तुत किया।
- *Software Engineering at Google*, एक बहुत मोटे दिशानिर्देश के रूप में, लगभग 80% संकीर्ण-दायरे unit tests, 15% मध्यम-दायरे integration tests, और 5% end-to-end tests का मिश्रण देती है, और Google Testing Blog ने end-to-end tests पर अति-निर्भरता के विरुद्ध तर्क दिया है।
- मार्टिन फ़ाउलर की site Ham Vocke का “The Practical Test Pyramid” होस्ट करती है, काम किए उदाहरणों के साथ एक व्यापक रूप से उपयोग की जाने वाली मार्गदर्शिका।
- सक्रिय उपयोग में वैकल्पिक आकारों में front-end कोड के लिए Kent C. Dodds का “testing trophy” और microservices के लिए Spotify engineers द्वारा वर्णित “honeycomb” शामिल हैं।

## संबंधित पैटर्न

- [आइसक्रीम कोन](../आइसक्रीम-कोन/): उल्टा pyramid जिसे पैटर्न सुधारता है।
- [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/): हर परत पर tests को नियतात्मक रखता है, विशेष रूप से integration tests।
- [टेस्ट डबल](../टेस्ट-डबल/): धीमे सहयोगियों को बदलकर तेज़ आधार परत को संभव बनाता है।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): एक मध्य-परत तकनीक जो कई cross-service end-to-end tests को बदलती है।
- [स्मोक टेस्ट](../स्मोक-टेस्ट/): deployment के बाद कुछ व्यापक जाँचें, pyramid के शिखर के ऊपर बैठी।
- [फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/): वह anti-pattern जो एक शीर्ष-भारी suite में फलता-फूलता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): परतों को लागत के क्रम में चलाती है।
- [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/): एक अभ्यास जो एक दुष्प्रभाव के रूप में एक चौड़ा आधार बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Mike Cohn, *Succeeding with Agile: Software Development Using Scrum*, Addison-Wesley, 2009। <https://www.informit.com/store/succeeding-with-agile-software-development-using-scrum-9780321579362>
- Mike Cohn, “The Forgotten Layer of the Test Automation Pyramid”, Mountain Goat Software। <https://www.mountaingoatsoftware.com/agile/the-forgotten-layer-of-the-test-automation-pyramid>
- Ham Vocke, “The Practical Test Pyramid”, martinfowler.com, 2018। <https://martinfowler.com/articles/practical-test-pyramid.html>
- Martin Fowler, “TestPyramid”, martinfowler.com, 2012। <https://martinfowler.com/bliki/TestPyramid.html>
- Mike Wacker, “Just Say No to More End-to-End Tests”, Google Testing Blog, 2015। <https://testing.googleblog.com/2015/04/just-say-no-to-more-end-to-end-tests.html>
- Simon Stewart, “Test Sizes”, Google Testing Blog, 2010। <https://testing.googleblog.com/2010/12/test-sizes.html>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google*, O'Reilly, 2020, अध्याय 11, “Testing Overview”। <https://abseil.io/resources/swe-book/html/ch11.html>
- Kent Beck, “On the Diverse And Fantastical Shapes of Testing”, martinfowler.com, 2021। <https://martinfowler.com/articles/2021-test-shapes.html>
- Kent C. Dodds, “The Testing Trophy and Testing Classifications”। <https://kentcdodds.com/blog/the-testing-trophy-and-testing-classifications>
