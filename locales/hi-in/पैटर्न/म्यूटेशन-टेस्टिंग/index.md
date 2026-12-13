---
title: म्यूटेशन टेस्टिंग
slug: म्यूटेशन-टेस्टिंग
category: testing
kind: pattern
summary: कोड में छोटे, जान-बूझकर bugs लगाकर और जाँचकर कि tests उन्हें नोटिस करते हैं या नहीं, एक test suite का मूल्यांकन करें।
aliases:
  - म्यूटेशन टेस्टिंग
  - उत्परिवर्तन परीक्षण
  - म्यूटेशन विश्लेषण
  - दोष-आधारित टेस्टिंग
  - Mutation Testing
  - Mutation Analysis
  - Fault-Based Testing
tags:
  - test-quality
  - test-adequacy
  - coverage
  - automation
related:
  - प्रॉपर्टी-आधारित-टेस्टिंग
  - फ़ज़-टेस्टिंग
  - टेस्ट-ड्रिवन-डेवलपमेंट
  - कैरेक्टराइज़ेशन-टेस्ट
  - पैरामीटराइज़्ड-टेस्ट
  - टेस्ट-पिरामिड
  - कस्टम-असर्शन
---
# म्यूटेशन टेस्टिंग

## सारांश

mutation testing मापता है कि आपके tests bugs पकड़ने में कितने अच्छे हैं। एक उपकरण production कोड में कई छोटे बदलाव करता है, एक बार में एक (एक `>=` को `>` में पलटना, एक शर्त को `true` से बदलना, एक कथन हटाना), और हर बदली copy के विरुद्ध tests चलाता है। जिस बदलाव पर tests विफल होते हैं वह “killed” है; जो बदलाव हर test पास करता है वह “survives” और उस व्यवहार की ओर इशारा करता है जिसे आपका suite वास्तव में नहीं जाँचता।

## अन्य नाम

म्यूटेशन विश्लेषण (Mutation analysis), जब ज़ोर tests लिखने के बजाय एक suite को मापने पर हो। दोष-आधारित टेस्टिंग (Fault-based testing), वह व्यापक परिवार जिसका यह हिस्सा है।

## उद्देश्य

आपको “क्या मेरे tests यहाँ एक bug पकड़ेंगे?” का एक ईमानदार, यांत्रिक उत्तर दें, और आपको ठीक दिखाएँ कि आपके tests किन पंक्तियों और शर्तों को सत्यापित किए बिना execute करते हैं।

## समस्या

आपकी टीम का एक नियम है: 90% [code coverage](https://en.wikipedia.org/wiki/Code_coverage) से नीचे कोई pull request merge नहीं होता। shipping-fee module 100% पंक्ति कवरेज पर है, इसलिए हर कोई इस पर भरोसा करता है। फिर एक pricing बदलाव मुफ़्त-shipping threshold को हिलाता है, एक developer refactoring करते समय `>=` को `>` में पलटता है, और एक सप्ताह तक जिन ग्राहकों का cart योग ठीक $50.00 है उनसे shipping शुल्क लिया जाता है। support tickets जमा होते हैं। हर test हरा रहा।

कवरेज रिपोर्ट में कुछ ग़लत नहीं था। कवरेज आपको बताता है कि tests के दौरान कौन सी पंक्तियाँ चलीं। यह कुछ नहीं कहता कि अगर उन पंक्तियों ने अलग व्यवहार किया होता तो कोई assertion बदलता या नहीं। एक test जो `shippingFeeCents(cart)` बुलाता है और केवल assert करता है कि परिणाम एक संख्या है हर पंक्ति execute करता है और कुछ नहीं बचाता। वास्तविक suites शायद ही कभी इतने स्पष्ट होते हैं, लेकिन वे शांत अंतरालों से भरे होते हैं: सीमाएँ जिन्हें किसी ने ठीक-ठीक नहीं परखा, flags जो fixtures में हमेशा false हैं, शाखाएँ जिनके दो परिणाम चुने इनपुट के लिए संयोग से वही मान उत्पन्न करते हैं।

आपको एक माप चाहिए जो जाँचने को पुरस्कृत करे, केवल execute करने को नहीं।

## संदर्भ और प्रभावी कारक

- **कवरेज सस्ता और भ्रामक है।** इसकी गणना करना आसान है और इसे खेलना आसान है, अक्सर संयोग से।
- **वास्तविक bugs अधिकतर छोटे हैं।** *competent programmer hypothesis* मानती है कि प्रोग्रामर ऐसा कोड लिखते हैं जो सही के क़रीब है, इसलिए सामान्य दोष off-by-one या एक ग़लत operator जैसे छोटे विचलन हैं।
- **छोटे दोष बड़े से जुड़ते हैं।** *coupling effect* देखता है कि सरल दोष पकड़ने वाले tests उनसे बने जटिल दोष भी पकड़ने की प्रवृत्ति रखते हैं।
- **suite चलाना मुफ़्त नहीं।** हर mutant को कम से कम एक आंशिक test run चाहिए, और एक मामूली codebase हज़ारों mutants उत्पन्न करता है।
- **कुछ mutants को मारा नहीं जा सकता।** एक *equivalent mutant* कोड बदलता है बिना इसका व्यवहार बदले, और कोई test इसे मूल से अलग नहीं बता सकता।
- **developer ध्यान सबसे दुर्लभ संसाधन है।** 400 जीवित mutants वाली एक रिपोर्ट अनदेखी होती है; पाँच प्रासंगिक वाली ठीक होती है।

## समाधान

हर mutant को एक काल्पनिक bug के रूप में मानें और suite से इसे खोजने को कहें। *mutation score* उन गैर-equivalent mutants का अंश है जिन्हें आपके tests मारते हैं। एक जीवित mutant एक ठोस, समीक्षा योग्य खोज है: “अगर यह पंक्ति `>=` के बजाय `>` कहती, तो कुछ विफल नहीं होता”।

प्रतिभागी हैं:

- **परीक्षण के तहत प्रोग्राम**: production कोड, आमतौर पर उन files या फ़ंक्शनों तक सीमित जिनकी आपको अभी परवाह है।
- **Mutation operators**: नियम जो mutants उत्पन्न करते हैं। आम वाले relational operators (`<` को `<=` से), अंकगणितीय operators (`+` को `-` से), boolean literals और शर्तें (`a && b` को `a || b` से, `cond` को `true` से) बदलते हैं, कथन या method कॉलें हटाते हैं, और लौटाए मानों या string literals को ख़ाली से बदलते हैं।
- **Mutants**: प्रोग्राम की प्रतियाँ, हर एक मूल से एक operator अनुप्रयोग द्वारा भिन्न।
- **Test runner**: हर mutant के विरुद्ध प्रासंगिक tests चलाता है। अच्छे उपकरण केवल उन tests को चलाते हैं जो बदली पंक्ति को कवर करते हैं, और पहली विफलता पर रुकते हैं।
- **Report**: killed, survived, timed-out, और no-coverage mutants सूचीबद्ध करती है, और score की गणना करती है।

यह विचार Richard DeMillo, Richard Lipton, और Frederick Sayward के 1978 के paper से आता है, जिसने test-डेटा चयन को ऐसे छोटे दोषों का पता लगाने के इर्द-गिर्द प्रस्तुत किया। tooling दशकों बाद ही पकड़ में आया, जब machines पर्याप्त तेज़ हो गईं और उपकरणों ने अनावश्यक काम छोड़ना सीखा।

## संरचना

```mermaid
flowchart LR
    Source[Production code] --> Ops[Mutation operators]
    Ops --> M1[Mutant 1]
    Ops --> M2[Mutant 2]
    Ops --> Mn[Mutant N]
    M1 --> Run[Run covering tests]
    M2 --> Run
    Mn --> Run
    Run -->|a test fails| Killed[Killed]
    Run -->|all tests pass| Survived[Survived: review]
    Survived -->|behavior differs| NewTest[Add or sharpen a test]
    Survived -->|behavior identical| Equivalent[Mark equivalent]
```

उपकरण source को parse करता है, आमतौर पर एक [abstract syntax tree](https://en.wikipedia.org/wiki/Abstract_syntax_tree) में, और mutants उत्पन्न करने के लिए हर पात्र स्थान पर हर operator लागू करता है। हर mutant के लिए यह उन tests को चलाता है जो उस स्थान को कवर करते हैं। एक विफल test mutant को मारता है। जीवित बचे एक रिपोर्ट में आते हैं, जहाँ एक व्यक्ति तय करता है कि mutant एक अनुपस्थित test प्रकट करता है या मूल के equivalent है। बिना कवर करने वाले test वाले mutants अलग से रिपोर्ट होते हैं, क्योंकि वे सामान्य कवरेज अंतराल हैं।

## उदाहरण

यहाँ एक online store का एक shipping-fee फ़ंक्शन है, और वे tests जिन्होंने इसे 100% पंक्ति कवरेज दिया।

```typescript
// src/shipping.ts
export type Destination = "domestic" | "international";
export type MemberTier = "none" | "plus";

export interface Cart {
  subtotalCents: number;
  itemCount: number;
  destination: Destination;
  memberTier: MemberTier;
}

export const FREE_SHIPPING_THRESHOLD_CENTS = 5_000;
const BASE_FEE_CENTS: Record<Destination, number> = { domestic: 599, international: 1_999 };
const INCLUDED_ITEMS = 3;
const EXTRA_ITEM_FEE_CENTS = 150;

export function shippingFeeCents(cart: Cart): number {
  if (cart.itemCount === 0) return 0;

  const qualifiesForFree =
    cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";
  if (cart.destination === "domestic" && qualifiesForFree) return 0;

  const extraItems = cart.itemCount > INCLUDED_ITEMS ? cart.itemCount - INCLUDED_ITEMS : 0;
  return BASE_FEE_CENTS[cart.destination] + extraItems * EXTRA_ITEM_FEE_CENTS;
}
```

```typescript
// test/shipping.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { shippingFeeCents, type Cart } from "../src/shipping.js";

const cart = (overrides: Partial<Cart>): Cart => ({
  subtotalCents: 2_000,
  itemCount: 1,
  destination: "domestic",
  memberTier: "none",
  ...overrides,
});

test("an empty cart ships free", () => {
  assert.equal(shippingFeeCents(cart({ itemCount: 0 })), 0);
});

test("large domestic orders ship free", () => {
  assert.equal(shippingFeeCents(cart({ subtotalCents: 8_000 })), 0);
});

test("small domestic orders pay the base fee", () => {
  assert.equal(shippingFeeCents(cart({})), 599);
});

test("international orders pay per extra item", () => {
  assert.equal(shippingFeeCents(cart({ destination: "international", itemCount: 5 })), 2_299);
});
```

StrykerJS जैसा एक mutation उपकरण, `src/**/*.ts` को mutate करने और इन tests को चलाने के लिए configured, कुछ ऐसा रिपोर्ट करता है (संक्षिप्त):

```text
[Survived] EqualityOperator  src/shipping.ts:21
-   cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";
+   cart.subtotalCents > FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";

[Survived] ConditionalExpression  src/shipping.ts:21
-   cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || cart.memberTier === "plus";
+   cart.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS || false;

[Survived] EqualityOperator  src/shipping.ts:24
-   const extraItems = cart.itemCount > INCLUDED_ITEMS ? cart.itemCount - INCLUDED_ITEMS : 0;
+   const extraItems = cart.itemCount >= INCLUDED_ITEMS ? cart.itemCount - INCLUDED_ITEMS : 0;

Mutation score: 81.25% (13 killed, 3 survived)
```

हर जीवित बचा एक अलग कहानी बताता है:

1. **threshold सीमा।** कोई test ठीक 5,000 cents का subtotal उपयोग नहीं करता, इसलिए `>=` और `>` अप्रभेद्य हैं। यह ठीक समस्या कथन का production bug है।
2. **सदस्य लाभ।** हर fixture में `memberTier: "none"` है, इसलिए “plus सदस्य मुफ़्त ship करते हैं” नियम बिना किसी विफल test के ग़ायब हो सकता है।
3. **extra-item सीमा।** यह एक equivalent mutant है। जब `itemCount` 3 है, तो मूल 0 अतिरिक्त items की गणना करता है और mutant `3 - 3` की गणना करता है, जो भी 0 है। कोई इनपुट उन्हें अलग नहीं बता सकता, इसलिए आप इसे equivalent के रूप में चिह्नित करते हैं (StrykerJS एक कारण के साथ एक `// Stryker disable next-line` टिप्पणी का समर्थन करता है) या पंक्ति को `Math.max(0, cart.itemCount - INCLUDED_ITEMS)` के रूप में फिर से लिखते हैं, जो अनावश्यक तुलना को पूरी तरह हटाता है।

पहले दो का सुधार कुछ तीक्ष्ण tests है:

```typescript
test("the free-shipping threshold is inclusive", () => {
  assert.equal(shippingFeeCents(cart({ subtotalCents: 4_999 })), 599);
  assert.equal(shippingFeeCents(cart({ subtotalCents: 5_000 })), 0);
});

test("plus members ship free domestically regardless of subtotal", () => {
  assert.equal(shippingFeeCents(cart({ memberTier: "plus", subtotalCents: 100 })), 0);
});

test("plus members still pay for international shipping", () => {
  assert.equal(
    shippingFeeCents(cart({ memberTier: "plus", destination: "international" })),
    1_999,
  );
});
```

उपकरण को फिर से चलाएँ और score मारने योग्य mutants के 100% तक पहुँचता है। संख्या से अधिक उपयोगी: suite अब उन दो व्यावसायिक नियमों को स्थिर करता है जिनके बारे में कवरेज रिपोर्ट ने दावा किया था कि वे पहले से परखे गए थे।

इस परियोजना के लिए एक न्यूनतम StrykerJS configuration `stryker.config.json` में रहता है। यह `testRunner` को आपके उपयोग किए runner पर सेट करता है (मेल खाते plugin के साथ स्थापित), `mutate` को source globs पर, `checkers` को `["typescript"]` पर ताकि type जाँच में विफल होने वाले mutants किसी test के चलने से पहले त्याग दिए जाएँ, और `thresholds.break` को एक चुने score से नीचे build विफल करने के लिए।

## कब उपयोग करें

- मुख्य व्यावसायिक नियम (pricing, पात्रता, अनुमतियाँ, पैसे की आवाजाही) जहाँ एक चुप regression महँगा है।
- जब कवरेज ऊँचा है लेकिन दोष फिर भी निकल जाते हैं, और आपको पता लगाना है क्यों।
- एक pull request में tests की गुणवत्ता की समीक्षा करने के लिए, केवल बदली पंक्तियों को mutate करके।
- यह तय करते समय कि क्या एक legacy module के tests के विरुद्ध refactor करने के लिए वे पर्याप्त भरोसेमंद हैं।
- एक टीम को सिखाते समय कि एक अच्छा assertion कैसा दिखता है; जीवित mutants पाठ को ठोस बनाते हैं।

## कब उपयोग न करें

- हर निरंतर integration (CI) run में एक पूरे बड़े codebase पर। लागत बहुत अधिक है; इसे बदले कोड तक सीमित करें या रात में चलाएँ।
- glue कोड, उत्पन्न कोड, logging, और configuration पर, जहाँ mutants अधिकतर शोर हैं।
- जब test suite धीमा या flaky हो। mutation testing runtime को कई गुना करता है और हर flaky test को झूठे “killed” परिणामों में बदलता है; पहले suite ठीक करें ([फ़्लेकी टेस्ट](../फ़्लेकी-टेस्ट/) देखें)।
- अधिकतम करने के लक्ष्य के रूप में। 100% का पीछा करना ऐसे tests को आमंत्रित करता है जो कार्यान्वयन विवरणों पर assert करते हैं और हर refactor पर टूटते हैं।
- नए crashing इनपुट खोजने के लिए। वह [फ़ज़ टेस्टिंग](../फ़ज़-टेस्टिंग/) का काम है, जो कोड के बजाय इनपुट को mutate करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| मापता है कि क्या tests व्यवहार जाँचते हैं, केवल यह नहीं कि वे कोड चलाते हैं | महँगा: प्रति source file कई test runs |
| सटीक पंक्तियों पर विशिष्ट, कार्रवाई योग्य खोजें उत्पन्न करता है | equivalent mutants को मानव निर्णय और दमन चाहिए |
| उन अनुपस्थित सीमा और शाखा tests को उजागर करता है जिन्हें कवरेज छिपाता है | filtering के बिना रिपोर्टें लंबी और शोरपूर्ण हो सकती हैं |
| वास्तविक assertions लिखे बिना खेलना कठिन | अधिक-निर्दिष्ट tests को प्रोत्साहित करता है अगर score एक लक्ष्य बन जाए |
| आपके मौजूदा test framework के साथ काम करता है | उपकरण समर्थन भाषा और test runner के अनुसार भिन्न है |

केंद्रीय तनाव पूर्णता और लागत के बीच है, machine समय में और मानव ध्यान में। सब कुछ mutate करना सबसे पूरी तस्वीर और सबसे कम उपयोगी रिपोर्ट देता है। व्यावहारिक समाधान, जिसका Google का प्रकाशित अनुभव समर्थन करता है, केवल उन पंक्तियों को mutate करना है जिन्हें एक बदलाव छूता है, उन operators को दबाना जो शायद ही कभी उपयोगी tests की ओर ले जाते हैं, और code review के दौरान मुट्ठी भर जीवित बचे सामने लाना जहाँ एक developer पहले से उस कोड के बारे में सोच रहा है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **क्रमिक रूप से चलाएँ।** StrykerJS में एक incremental मोड है जो अपरिवर्तित कोड और tests के लिए परिणाम फिर से उपयोग करता है; Java के लिए PIT समान इतिहास समर्थन देता है। pull requests में diff-आधारित runs प्रतिक्रिया को मिनटों में रखते हैं।
- **प्रति-test कवरेज उपयोग करें।** उपकरण जो जानते हैं कि कौन से tests कौन सी पंक्तियाँ execute करते हैं प्रति mutant केवल वे tests चलाते हैं, जो अकेली सबसे बड़ी गति वृद्धि है।
- **एक timeout सेट करें।** कुछ mutants अनंत loops बनाते हैं (`i++` `i--` बन जाता है)। उपकरण एक timeout को एक kill मानते हैं, इसलिए सुनिश्चित करें कि timeout सामान्य test समय के सापेक्ष उदार हो।
- **type-अवैध mutants त्यागें।** TypeScript में, एक type-checker plugin उन mutants को हटाता है जो compile नहीं होंगे, जो समय बचाता है और झूठे जीवित बचों से बचाता है।
- **जीवित बचों को पढ़ें, केवल गिनें नहीं।** एक जीवित बचे का मतलब एक अनुपस्थित test, एक अनुपस्थित assertion, एक equivalent mutant, या मृत कोड हो सकता है। मृत कोड हटाना एक mutant को मारने का पूरी तरह अच्छा तरीक़ा है।
- **दूसरी तकनीकों के साथ जोड़ें।** mutation testing एक suite को अंक देता है; [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/) और [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/) उन सीमा-भारी tests को लिखने के कुशल तरीक़े हैं जिनकी यह माँग करता है।
- **अपने test doubles का ध्यान रखें।** सब कुछ mock करने वाले tests परीक्षण के तहत कोड में mutants मार सकते हैं जबकि घटकों के बीच अनुबंध bugs चूक जाते हैं; score केवल वह मापता है जिसका tests अभ्यास करते हैं।

## ज्ञात उपयोग

- स्ट्राइकर म्यूटेटर परियोजना से StrykerJS (JavaScript और TypeScript), Stryker.NET, और Stryker4s (Scala)।
- पिट (PITest), Java और दूसरी JVM भाषाओं के लिए आम विकल्प, Maven और Gradle plugins के साथ।
- पाइथन के लिए mutmut और Cosmic Ray; Rust के लिए cargo-mutants; PHP के लिए Infection।
- गूगल कई भाषाओं के पार code review में diff-आधारित mutation testing चलाता है, जैसा Petrović और Ivanković ने “State of Mutation Testing at Google” में वर्णित किया।

## संबंधित पैटर्न

- [फ़ज़ टेस्टिंग](../फ़ज़-टेस्टिंग/): crashes खोजने के लिए इनपुट mutate करता है; mutation testing tests को अंक देने के लिए कोड mutate करता है।
- [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/): बताए गुणों के विरुद्ध कई इनपुट उत्पन्न करता है, जो सीमा mutants को मारने की प्रवृत्ति रखता है।
- [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/): पहले लिखे tests, एक बार में एक व्यवहार के लिए, अच्छा score करते हैं क्योंकि हर पंक्ति एक test पास करने के लिए मौजूद है।
- [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/): mutation testing आपको बताता है कि क्या characterization tests एक refactoring से पहले पर्याप्त व्यवहार स्थिर करते हैं।
- [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/): उन सीमा मामलों को जोड़ने का एक संक्षिप्त तरीक़ा जिनकी ओर जीवित बचे इशारा करते हैं।
- [टेस्ट पिरामिड](../टेस्ट-पिरामिड/): mutation testing तेज़ unit परत पर सबसे सस्ता और सबसे उपयोगी है।
- [कस्टम असर्शन](../कस्टम-असर्शन/): तीक्ष्ण assertions प्रति test अधिक mutants मारते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Richard A. DeMillo, Richard J. Lipton, और Frederick G. Sayward, “Hints on Test Data Selection: Help for the Practicing Programmer”, *Computer*, IEEE, 1978। <https://doi.org/10.1109/C-M.1978.218136>
- Yue Jia और Mark Harman, “An Analysis and Survey of the Development of Mutation Testing”, *IEEE Transactions on Software Engineering*, 2011। <https://doi.org/10.1109/TSE.2010.62>
- Goran Petrović और Marko Ivanković, “State of Mutation Testing at Google”, ICSE Software Engineering in Practice, 2018। <https://research.google/pubs/state-of-mutation-testing-at-google/>
- Stryker Mutator दस्तावेज़ीकरण। <https://stryker-mutator.io/docs/>
- PIT mutation testing for the JVM। <https://pitest.org/>
- Martin Fowler, “TestCoverage”, martinfowler.com, 2012। <https://martinfowler.com/bliki/TestCoverage.html>
- Wikipedia, “Mutation testing”। <https://en.wikipedia.org/wiki/Mutation_testing>
