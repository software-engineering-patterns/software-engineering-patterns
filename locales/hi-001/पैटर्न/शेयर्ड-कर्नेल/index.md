---
title: शेयर्ड कर्नेल
slug: शेयर्ड-कर्नेल
category: domain-driven-design
kind: pattern
summary: दो टीमें domain मॉडल और उसके कोड का एक छोटा, संयुक्त रूप से स्वामित्व वाला हिस्सा स्पष्ट रूप से साझा करती हैं, और सहमत होती हैं कि कोई भी दूसरी के बिना उसे नहीं बदलेगी।
aliases:
  - साझा कर्नेल
  - शेयर्ड कर्नेल
  - साझा मूल
  - Shared Kernel
tags:
  - domain-driven-design
  - context-mapping
  - strategic-design
  - team-collaboration
related:
  - बाउंडेड-कॉन्टेक्स्ट
  - कॉन्टेक्स्ट-मैप
  - पार्टनरशिप
  - कस्टमर-सप्लायर
  - कन्फ़ॉर्मिस्ट
  - पब्लिश्ड-लैंग्वेज
  - साझा-डेटाबेस
  - कंटीन्यूअस-इंटीग्रेशन
---
# शेयर्ड कर्नेल

## सारांश

एक Shared Kernel एक domain मॉडल का एक जान-बूझकर छोटा उपसमूह (कोड, और अक्सर एक डेटाबेस schema टुकड़ा) है जिसे दो bounded contexts साझा करते हैं और जिसकी उनकी टीमें साथ स्वामी हैं। kernel के अंदर, बदलावों को दोनों टीमों की सहमति चाहिए और उन्हें दोनों टीमों के tests पास करने होंगे। उसके बाहर, हर टीम अपना मॉडल रखती है और अपनी गति से चलती है। यह उन संबंधों में से एक है जिन्हें आप एक [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) पर बनाते हैं।

## उद्देश्य

दो निकट संबंधित bounded contexts के बीच दोहराव और अनुवाद घटाएँ, मॉडल का वह हिस्सा साझा करके जिस पर वे वास्तव में सहमत हैं, जबकि उस साझा हिस्से को छोटा, स्पष्ट, और एक संयुक्त बदलाव प्रक्रिया द्वारा सुरक्षित रखें।

## समस्या

एक बीमा कंपनी में दो टीमें हैं। एक policy प्रशासन (quoting, जारी करना, और policies का नवीनीकरण) बनाती है। दूसरी claims बनाती है। दोनों को `PolicyNumber` (एक check digit वाला एक स्वरूपित पहचानकर्ता), `Money` (मुद्रा और rounding नियमों वाली राशियाँ), और `CoveragePeriod` (समावेशी शुरुआत और अनन्य अंत वाली एक तिथि range) की समान धारणाएँ चाहिए। हर टीम ने अपने versions लिखे। claims टीम का `CoveragePeriod` अंत तिथि को समावेशी मानता है। महीनों तक कोई ध्यान नहीं देता, जब तक एक policy के अंतिम दिन दायर एक claim को claims स्वीकार नहीं करता और policy सर्विस अस्वीकार करती है, और ग्राहक को दो परस्पर विरोधी पत्र मिलते हैं।

टीमें उनके बीच एक अनुवाद परत के साथ एक [पार्टनरशिप](../पार्टनरशिप/) आज़माती हैं, लेकिन साझा अवधारणाओं के हर बदलाव को अब दोनों तरफ़ मेल खाते संपादन और बीच में mapping कोड चाहिए, और स्वयं अनुवाद में bugs हैं। वे दोनों संदर्भों को एक में विलय करने पर भी विचार करती हैं, लेकिन claims और policy मॉडल अधिकांश दूसरे पहलुओं में वास्तव में भिन्न हैं: claims में एक “policy” हानि के समय कवरेज का एक snapshot है, जबकि policy प्रशासन में यह एक जीवित, versioned अनुबंध है।

उन्हें ठीक उन अवधारणाओं को साझा करने का एक तरीक़ा चाहिए जो वास्तव में समान हैं, और कुछ नहीं।

## संदर्भ और प्रभावी कारक

- **कुछ अवधारणाएँ वास्तव में समान हैं।** पहचानकर्ता, धन, और कुछ मूल value types का अक्सर दो पड़ोसी संदर्भों में ठीक एक ही अर्थ होता है।
- **दोहराव भटकता है।** एक ही अवधारणा की दो प्रतियाँ, दो टीमों द्वारा बनाए रखी, सूक्ष्म तरीक़ों से भिन्न होती हैं, जैसे समावेशी और अनन्य अंत तिथियों के साथ।
- **अनुवाद मुफ़्त नहीं है।** लगभग समान मॉडलों के बीच mapping कोड, विकास में देरी, और अपने bugs जोड़ती है।
- **स्वायत्तता मायने रखती है।** हर टीम दूसरी की प्रतीक्षा किए बिना release करना चाहती है। साझा कोड एक समन्वय बिंदु है जो दोनों टीमों को धीमा करता है।
- **साझाकरण बढ़ने की प्रवृत्ति रखता है।** एक बार एक साझा library मौजूद होने पर, यह कुछ भी आकर्षित करती है जो “दोनों टीमें उपयोग कर सकती हैं”, और युग्मन चुपचाप बढ़ता है।
- **टीमों को बात करने में सक्षम होना चाहिए।** संयुक्त स्वामित्व केवल उन टीमों के बीच काम करता है जो अक्सर संवाद करती हैं और एक-दूसरे पर भरोसा करती हैं, जो पैटर्न को [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law) से बाँधता है।

## समाधान

मॉडल के एक छोटे, स्पष्ट रूप से सीमित हिस्से को साझा के रूप में नामित करें। इसे दोनों टीमों के स्पष्ट स्वामित्व के साथ अपने package या module में रखें। नियमों पर सहमत हों:

- **इसे छोटा रखें।** केवल वे अवधारणाएँ शामिल करें जिन्हें दोनों संदर्भ ठीक एक ही तरह उपयोग करते हैं: आमतौर पर [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/), पहचानकर्ता, और शायद कुछ events का आकार। कुछ भी बाहर रखें जिसे एक टीम को अपने आप विकसित करना है।
- **इसे केवल सहमति से बदलें।** कोई टीम kernel को एकतरफ़ा नहीं बदलती। बदलावों की समीक्षा हर टीम से किसी द्वारा की जाती है।
- **इसे दोनों तरफ़ से परखें।** kernel के अपने tests हैं, और हर टीम का build वर्तमान kernel के विरुद्ध अपने tests चलाता है। Evans [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) की भावना में kernel को बार-बार एकीकृत करने की सलाह देते हैं, ताकि टूटना release समय पर नहीं, घंटों के भीतर दिखे।
- **सीमा को दृश्यमान बनाएँ।** इसे context map पर एक Shared Kernel के रूप में नाम दें, और package संरचना को ठीक दिखाने दें कि अंदर क्या है।
- **इसे जान-बूझकर version करें।** चाहे दोनों संदर्भ एक ही commit (एक monorepo) से build करें या एक versioned package उपभोग करें, तय करें कि हर एक को एक नया version कितनी जल्दी अपनाना है।

प्रतिभागी हैं **दो bounded contexts** और उनकी टीमें, स्वयं **kernel**, **संयुक्त बदलाव प्रक्रिया**, और **साझा test suite** जिसे दोनों builds चलाते हैं।

Shared Kernel context map पर अपने पड़ोसियों से भिन्न है। एक [पार्टनरशिप](../पार्टनरशिप/) में, दो टीमें निकट समन्वय करती हैं लेकिन अलग मॉडल रखती हैं। एक [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/) संबंध में, एक टीम upstream है और दूसरी की ज़रूरतों के लिए योजना बनाती है। एक [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/) संबंध में, downstream टीम upstream मॉडल को पूरी तरह अपनाती है बिना उसमें कोई आवाज़ के। एक Shared Kernel एकमात्र है जिसमें दो टीमें एक ही मॉडल कोड की साथ स्वामी हैं। और यह एक मॉडलिंग संबंध है, एक [साझा डेटाबेस](../साझा-डेटाबेस/) के विपरीत, जहाँ टीमें एक मॉडल पर सहमत हुए बिना भंडारण साझा करती हैं, जो आमतौर पर दोनों दुनियाओं का सबसे ख़राब है।

## संरचना

```mermaid
flowchart LR
    subgraph Policy["Policy administration context"]
        P[Policy model]
    end
    subgraph Kernel["Shared kernel (jointly owned)"]
        K1[PolicyNumber]
        K2[Money]
        K3[CoveragePeriod]
    end
    subgraph Claims["Claims context"]
        C[Claims model]
    end
    P --> Kernel
    C --> Kernel
    T[Kernel test suite] -.->|runs in both pipelines| Kernel
```

दोनों संदर्भ kernel पर निर्भर हैं; कोई भी दूसरे के मॉडल पर निर्भर नहीं। kernel का अपना test suite है, जो हर टीम के अपने tests के साथ दोनों टीमों की build pipelines में चलता है। kernel के बदलावों को दोनों टीमों की समीक्षा चाहिए।

## उदाहरण

kernel एक छोटा workspace package है। इसमें तीन value objects हैं जिन्हें दोनों संदर्भ समान रूप से उपयोग करते हैं। इसकी README और code owners file (दिखाई नहीं गई) दोनों टीमों को स्वामी के रूप में नाम देती हैं।

```typescript
// packages/insurance-kernel/src/index.ts
// Shared Kernel: owned jointly by Policy Administration and Claims.
// Changes require approval from both teams. Keep this file small.

export class PolicyNumber {
  private constructor(readonly value: string) {}

  static parse(raw: string): PolicyNumber {
    const match = /^POL-(\d{7})-(\d)$/.exec(raw.trim().toUpperCase());
    if (!match) throw new Error(`Malformed policy number: ${raw}`);
    const [, digits, check] = match as unknown as [string, string, string];
    if (PolicyNumber.checkDigit(digits) !== Number(check)) throw new Error(`Bad check digit: ${raw}`);
    return new PolicyNumber(`POL-${digits}-${check}`);
  }

  static checkDigit(digits: string): number {
    const sum = [...digits].reduce((acc, d, i) => acc + Number(d) * (i % 2 === 0 ? 3 : 1), 0);
    return (10 - (sum % 10)) % 10;
  }

  equals(other: PolicyNumber): boolean { return this.value === other.value; }
}

export type Currency = "USD" | "CAD";

export class Money {
  private constructor(readonly cents: number, readonly currency: Currency) {}

  static of(amount: number, currency: Currency): Money {
    return new Money(Math.round(amount * 100), currency);
  }

  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }

  format(): string { return `${(this.cents / 100).toFixed(2)} ${this.currency}`; }
}

/** Coverage from start (inclusive) to end (exclusive), as calendar dates in UTC. */
export class CoveragePeriod {
  private constructor(readonly start: string, readonly endExclusive: string) {}

  static of(start: string, endExclusive: string): CoveragePeriod {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(endExclusive)) {
      throw new Error("Dates must be YYYY-MM-DD");
    }
    if (endExclusive <= start) throw new Error("Coverage must end after it starts");
    return new CoveragePeriod(start, endExclusive);
  }

  covers(date: string): boolean {
    return date >= this.start && date < this.endExclusive;
  }
}
```

हर संदर्भ kernel import करता है और उसके चारों ओर अपना मॉडल बनाता है। ध्यान दें कि दोनों `Policy` अवधारणाएँ भिन्न हैं और अपने संदर्भों में रहती हैं; केवल साझा value types पार करते हैं।

```typescript
// contexts/policy-admin/src/renewal.ts
import { CoveragePeriod, Money, PolicyNumber } from "@insurer/insurance-kernel";

export interface PolicyVersion {
  number: PolicyNumber;
  period: CoveragePeriod;
  annualPremium: Money;
}

export function renew(current: PolicyVersion, nextStart: string, nextEnd: string, premium: Money): PolicyVersion {
  return { number: current.number, period: CoveragePeriod.of(nextStart, nextEnd), annualPremium: premium };
}

// contexts/claims/src/first-notice-of-loss.ts
import { CoveragePeriod, PolicyNumber } from "@insurer/insurance-kernel";

export interface CoverageSnapshot { policy: PolicyNumber; period: CoveragePeriod; deductibleCents: number }

export function isLossCovered(snapshot: CoverageSnapshot, lossDate: string): boolean {
  return snapshot.period.covers(lossDate);
}
```

kernel के अपने tests उस व्यवहार को निर्धारित करते हैं जिस पर दोनों टीमें निर्भर हैं। दोनों pipelines उन्हें चलाती हैं, इसलिए एक बदलाव जो किसी भी टीम को आश्चर्यचकित करेगा merge होने से पहले विफल होता है।

```typescript
// packages/insurance-kernel/test/kernel.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { CoveragePeriod, Money, PolicyNumber } from "../src/index.js";

test("coverage end date is exclusive", () => {
  const period = CoveragePeriod.of("2026-01-01", "2027-01-01");
  assert.equal(period.covers("2026-12-31"), true);
  assert.equal(period.covers("2027-01-01"), false);
});

test("policy numbers are normalized and check-digit validated", () => {
  const digit = PolicyNumber.checkDigit("1234567");
  assert.equal(PolicyNumber.parse(` pol-1234567-${digit} `).value, `POL-1234567-${digit}`);
  assert.throws(() => PolicyNumber.parse(`POL-1234567-${(digit + 1) % 10}`));
});

test("money adds in cents and refuses mixed currencies", () => {
  assert.equal(Money.of(10.25, "USD").add(Money.of(0.1, "USD")).format(), "10.35 USD");
  assert.throws(() => Money.of(1, "USD").add(Money.of(1, "CAD")));
});
```

समस्या कथन की विफलता (समावेशी बनाम अनन्य अंत तिथियाँ) अब निर्माण से असंभव है: एक `CoveragePeriod` है, और एक test उसके अर्थ का दस्तावेज़ीकरण करता है।

## कब उपयोग करें

- दो bounded contexts कुछ अवधारणाओं को ठीक एक ही तरह उपयोग करते हैं, और दोहरी प्रतियाँ पहले से भटक चुकी हैं या भटकने की संभावना है।
- दोनों टीमें आसानी से संवाद करती हैं, आदर्श रूप से संरेखित लक्ष्यों के साथ एक ही संगठन में बैठती हैं, और एक-दूसरे के बदलावों की जल्दी समीक्षा कर सकती हैं।
- इन अवधारणाओं के लिए संदर्भों के बीच अनुवाद अधिकतर यांत्रिक और त्रुटि-प्रवण होगा।
- दोनों टीमें अपनी pipelines में एक साझा test suite चला सकती हैं और बार-बार एकीकृत कर सकती हैं।
- साझा हिस्सा स्थिर है: यह हर मॉडल के बाक़ी हिस्से की तुलना में शायद ही कभी बदलता है।

## कब उपयोग न करें

- जब टीमें संगठनात्मक रूप से दूर हों, कम अतिव्यापन वाले अलग time zones में हों, या परस्पर विरोधी प्राथमिकताएँ हों। संयुक्त स्वामित्व एक bottleneck या एक युद्धक्षेत्र में बदल जाएगा।
- जब एक टीम स्पष्ट रूप से दूसरी पर निर्भर हो। वह [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/) की माँग करता है या, अगर upstream आपको समायोजित नहीं करेगा, तो [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/) या एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/)।
- जब “साझा” अवधारणाओं का वास्तव में संदर्भों के बीच अलग अर्थ हो। उन्हें साझा करना एक समझौता मॉडल को बाध्य करता है जो किसी की सेवा नहीं करता।
- एक सामान्य utilities library के रूप में। logging helpers, HTTP clients, और string फ़ंक्शन domain मॉडल नहीं हैं और एक kernel में नहीं आते।
- जब दो या तीन से अधिक संदर्भ इसे साझा करेंगे। हर अतिरिक्त स्वामी समन्वय को गुणा करता है; इसके बजाय एक [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| वास्तव में साझा अवधारणाओं के लिए दोहराव और भटकाव हटाता है | kernel पर दो टीमों के release चक्रों को जोड़ता है |
| साझा हिस्से के लिए कोई अनुवाद परत नहीं | बदलावों को cross-team सहमति चाहिए, जो उन्हें धीमा करती है |
| एक test suite साझा अर्थ का दस्तावेज़ीकरण करता है | सक्रिय रूप से छोटा न रखा जाए तो बढ़ने की प्रवृत्ति |
| दो मॉडलों के पूर्ण एकीकरण से सस्ता | एक तोड़ने वाला बदलाव दोनों टीमों को एक साथ रोक सकता है |
| context map पर साझा निर्भरता को स्पष्ट बनाता है | टीमों के बीच भरोसा और बार-बार संवाद चाहिए |

केंद्रीय तनाव संगति और स्वायत्तता के बीच है। आप kernel में जो हर अवधारणा ले जाते हैं वह एक कम चीज़ है जो भटक सकती है, और एक और चीज़ जिसे कोई भी टीम अकेले नहीं बदल सकती। स्थिर value types के छोटे kernels कम स्वायत्तता लागत पर अधिकांश संगति लाभ देते हैं। entities, व्यवहार, या अभी खोजी जा रही किसी भी चीज़ को शामिल करने वाले बड़े kernels टीमों को लगभग एक टीम जितना कसकर बाँधते हैं, वास्तव में एक होने के लाभों के बिना। जब kernel बढ़ता रहे, तो पूछें कि क्या दोनों संदर्भों को विलय होना चाहिए, या साझा अवधारणाओं को एक पक्ष के स्वामित्व वाली एक [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) बनना चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्रोत, केवल एक binary नहीं।** Evans kernel को साझा मॉडल और कोड के रूप में वर्णित करते हैं। एक साझा compiled artifact जिसे एक टीम प्रकाशित करती है और दूसरी उपभोग करती है Customer-Supplier के निकट है जब तक दोनों वास्तव में उसके स्वामी न हों।
- **Repository layout।** एक monorepo दोनों pipelines के लिए एक ही kernel commit के विरुद्ध build करना आसान बनाता है। अलग repositories के साथ, kernel को एक versioned package के रूप में प्रकाशित करें और नए versions अपनाने के लिए एक छोटी खिड़की पर सहमत हों, तोड़ने वाले बदलावों को चिह्नित करने के लिए [सिमेंटिक वर्ज़निंग](../सिमेंटिक-वर्ज़निंग/) का उपयोग करते हुए।
- **स्वामित्व tooling।** code owner files जो हर टीम से एक समीक्षक माँगती हैं “सहमति से बदलाव” को एक लागू नियम में बदलती हैं।
- **क्या शामिल करें।** पहचानकर्ता, value objects, साझा संदर्भ डेटा की गणनाएँ, और कभी-कभी event schemas। aggregates और repositories से बचें: उनका जीवनचक्र और persistence लगभग हमेशा संदर्भ-विशिष्ट होते हैं।
- **साझा डेटाबेस schemas।** Evans kernel को एक डेटाबेस schema का हिस्सा शामिल करने की अनुमति देते हैं। सावधान रहें: tables साझा करना छोटा रखना कहीं कठिन है और एक [साझा डेटाबेस](../साझा-डेटाबेस/) एकीकरण की ओर का रास्ता है।
- **निकास रणनीति।** अगर टीमें अलग भटकती हैं या kernel विवादित हो जाता है, तो इसे fork करें: हर टीम kernel को अपने संदर्भ में कॉपी करती है और सीमा पर अनुवाद जोड़ती है। वह एक अलग संबंध की ओर एक ईमानदार कदम है, जिसे आप फिर context map पर दर्ज करते हैं।

## संबंधित पैटर्न

- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): kernel दो bounded contexts के अतिव्यापन पर बैठता है।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): जहाँ Shared Kernel संबंध दूसरों के साथ दर्ज किया जाता है।
- [पार्टनरशिप](../पार्टनरशिप/): अलग मॉडलों वाली टीमों के बीच निकट सहयोग; अक्सर वह संबंध जो एक kernel को घेरता है।
- [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/): एक एक-दिशात्मक संबंध, उपयोग जब एक टीम साझा करने के बजाय दूसरी पर निर्भर हो।
- [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/): downstream upstream मॉडल को उस पर बिना प्रभाव के अपनाता है।
- [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/): एक पक्ष के स्वामित्व वाली एक प्रलेखित साझा भाषा, एक विकल्प जब कोड साझा करना बहुत कसा हो।
- [साझा डेटाबेस](../साझा-डेटाबेस/): एक साझा मॉडल के बिना भंडारण साझा करना, एक एकीकरण शैली जिसमें kernel को नहीं भटकना चाहिए।
- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): वह अभ्यास जो दोनों टीमों के लिए kernel को स्वस्थ रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 14, “Maintaining Model Integrity”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 3, “Context Maps”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016। <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021। संदर्भ एकीकरण के सहयोग पैटर्नों में Shared Kernel पर चर्चा करती है।
- DDD Crew, “Context Mapping”, GitHub। <https://github.com/ddd-crew/context-mapping>
- Martin Fowler, “BoundedContext”, martinfowler.com, 2014। <https://martinfowler.com/bliki/BoundedContext.html>
- Microsoft, “Use domain analysis to model microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
