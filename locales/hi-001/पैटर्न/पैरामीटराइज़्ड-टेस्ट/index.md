---
title: पैरामीटराइज़्ड टेस्ट
slug: पैरामीटराइज़्ड-टेस्ट
category: testing
kind: pattern
summary: एक test body लिखें और इसे इनपुट और अपेक्षित outputs की एक table के विरुद्ध चलाएँ, ताकि हर नया मामला test की एक copy के बजाय डेटा की एक पंक्ति हो।
aliases:
  - पैरामीटराइज़्ड टेस्ट
  - प्राचलित परीक्षण
  - टेबल-चालित टेस्ट
  - डेटा-चालित टेस्ट
  - सारणीबद्ध टेस्ट
  - Parameterized Test
  - Table-Driven Test
  - Data-Driven Test
  - Tabular Test
tags:
  - unit-testing
  - test-design
  - duplication
  - boundary-values
related:
  - प्रॉपर्टी-आधारित-टेस्टिंग
  - कस्टम-असर्शन
  - टेस्ट-डेटा-बिल्डर
  - चार-चरणीय-टेस्ट
  - अरेंज-एक्ट-असर्ट
  - अप्रूवल-टेस्टिंग
  - खुद-को-न-दोहराएँ
---
# पैरामीटराइज़्ड टेस्ट

## सारांश

एक Parameterized Test एक test के तर्क को उस डेटा से अलग करता है जिस पर यह चलता है। आप setup, action, और सत्यापन एक बार लिखते हैं, और मामलों की एक table देते हैं, हर एक अपने इनपुट, अपने अपेक्षित परिणाम, और एक नाम के साथ। test runner हर पंक्ति को अपने रिपोर्ट किए test में बदलता है, इसलिए एक नई सीमा के लिए कवरेज जोड़ना एक पंक्ति है, और table स्वयं व्यवहार का एक पठनीय विनिर्देश बन जाती है।

## अन्य नाम

टेबल-चालित टेस्ट (Table-Driven Test, Go समुदाय में सामान्य नाम), डेटा-चालित टेस्ट (Data-Driven Test), सारणीबद्ध टेस्ट (Tabular Test)। Gerard Meszaros *xUnit Test Patterns* में Tabular Test को Parameterized Test के एक रूपांतर के रूप में वर्णित करते हैं; उस रूपांतर में, कई पंक्तियाँ एक test method साझा करती हैं और एक साथ रिपोर्ट होती हैं। अधिकांश आधुनिक runners हर पंक्ति को अलग से रिपोर्ट करते हैं, जो वह रूप है जिसकी यह पृष्ठ सिफ़ारिश करता है।

## उद्देश्य

उन tests के बीच दोहराव हटाएँ जो केवल अपने डेटा में भिन्न हैं, कवर किए मामलों के समूह को एक नज़र में दृश्यमान बनाएँ, और एक नया मामला जोड़ना इतना सस्ता बनाएँ कि लोग वास्तव में ऐसा करें।

## समस्या

एक online store checkout पर डिलीवरी तिथियों का वादा करता है। नियम सरल लगता है: मानक shipping में तीन कार्य दिवस लगते हैं, express में एक, दोपहर 2 बजे की cutoff के बाद दिए ऑर्डर अगले कार्य दिवस पर भेजे जाते हैं, और सप्ताहांत और सार्वजनिक छुट्टियाँ नहीं गिनी जातीं। ग्राहक तुरंत नोटिस करते हैं जब वादा ग़लत होता है, इसलिए टीम पूर्ण tests चाहती है।

पहले tests एक-एक करके लिखे जाते हैं:

```typescript
it("delivers standard orders placed Monday morning on Thursday", () => {
  expect(estimateDelivery(new Date("2026-03-02T10:00:00Z"), "standard")).toBe("2026-03-05");
});

it("delivers standard orders placed Monday afternoon on Friday", () => {
  expect(estimateDelivery(new Date("2026-03-02T15:00:00Z"), "standard")).toBe("2026-03-06");
});

// ...eleven more, each a copy with two values changed
```

चौदहवीं copy तक, तीन समस्याएँ दिखती हैं। पहला, दिलचस्प जानकारी (इनपुट और outputs) boilerplate में दबी है, इसलिए एक समीक्षक नहीं देख सकता कि कौन से संयोजन कवर हैं और कौन से अनुपस्थित। क्या ठीक 14:00 पर दिए ऑर्डर के लिए एक test है? शनिवार के ऑर्डर के लिए? dispatch दिवस पर एक छुट्टी के लिए? उत्तर देने का मतलब हर test पढ़ना है। दूसरा, जब फ़ंक्शन signature एक warehouse समय क्षेत्र लेने के लिए बदलता है, तो चौदह tests को वही संपादन चाहिए। तीसरा, एक नया मामला लिखने की लागत इतनी है कि लोग ऐसा करना बंद कर देते हैं, इसलिए ठीक 14:00 की सीमा को कभी एक test नहीं मिलता, और वहीं bug रहता है।

## संदर्भ और प्रभावी कारक

- **कई मामले, एक व्यवहार।** सीमा नियमों (cutoffs, thresholds, calendars, कर slabs) को स्थिर करने के लिए कई उदाहरण चाहिए, और उदाहरण केवल डेटा में भिन्न होते हैं।
- **कवरेज दृश्यमान होना चाहिए।** समीक्षकों को देखना है कि कौन से मामले मौजूद हैं और कौन से अनुपस्थित, आदर्श रूप से एक table के रूप में।
- **विफलताएँ विशिष्ट होनी चाहिए।** जब एक मामला टूटता है, तो रिपोर्ट को एक अर्थपूर्ण नाम से बताना चाहिए कि कौन सा, और दूसरे मामले फिर भी चलने चाहिए।
- **दोहराव tests को बदलना महँगा बनाता है।** copy-paste tests हर signature बदलाव की लागत को कई गुना करते हैं।
- **सामान्य test bodies चतुर बन सकती हैं।** एक साझा body जो पंक्ति डेटा पर शाखा करके तय करती है कि क्या जाँचना है अलग tests से पढ़ने में कठिन है।
- **उदाहरण सीमित हैं।** एक table केवल वे मामले जाँचती है जिनके बारे में किसी ने सोचा।

## समाधान

test को दो हिस्सों में बाँटें:

1. **एक मामला table**: सादे records का एक array। हर पंक्ति में एक मानव-पठनीय `name`, इनपुट, और अपेक्षित output है। पंक्तियाँ केवल डेटा हैं, बिना तर्क के।
2. **एक test body**: एक फ़ंक्शन जो एक पंक्ति लेता है, [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/) चरण (setup, exercise, verify, teardown) करता है, और अपेक्षित output पर assert करता है।

फिर framework (या एक सादे loop) को प्रति पंक्ति एक test पंजीकृत करने दें। हर पंक्ति स्वतंत्र रूप से पास या विफल होती है, रिपोर्ट में अपने नाम से दिखती है, और अक्सर अकेले चलाई जा सकती है।

प्रतिभागी हैं:

- **मामला table**: पंक्तियाँ, typed ताकि एक अनुपस्थित field एक compile त्रुटि हो।
- **Test body**: साझा तर्क, पंक्ति सामग्री पर conditionals से मुक्त रखा।
- **Runner integration**: Vitest और Jest में `it.each`, JUnit 5 में sources के साथ `@ParameterizedTest`, NUnit में `[TestCase]`, `pytest.mark.parametrize`, या Go में एक loop के अंदर `t.Run`।
- **मामला नाम**: एक वर्णन जो विफलता output में पंक्ति की पहचान करता है, जैसे “standard, सोमवार को ठीक cutoff पर ऑर्डर किया”।

पंक्तियाँ चुनना वह जगह है जहाँ कौशल है। उन इनपुट समूहों को खोजने के लिए [equivalence partitioning](https://en.wikipedia.org/wiki/Equivalence_partitioning) उपयोग करें जिन्हें एक जैसा व्यवहार करना चाहिए, हर एक से एक प्रतिनिधि लें, और हर threshold के दोनों ओर [boundary values](https://en.wikipedia.org/wiki/Boundary-value_analysis) जोड़ें: 13:59 और 14:00, 10:00 और 16:00 नहीं।

यह अपने पड़ोसियों से कैसे भिन्न है: [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/) भी एक test body को कई इनपुट पर चलाता है, लेकिन एक generator इनपुट का आविष्कार करता है और test एक सामान्य गुण जाँचता है (उदाहरण के लिए, “डिलीवरी तिथि कभी सप्ताहांत नहीं होती”)। एक parameterized test सटीक अपेक्षित outputs के साथ हाथ से चुने उदाहरण उपयोग करता है। दोनों अच्छी तरह मिलते हैं: table उन नियमों को स्थिर करती है जिनकी लोग परवाह करते हैं, और गुण उन मामलों की खोज करते हैं जिनके बारे में किसी ने नहीं सोचा।

## संरचना

```mermaid
flowchart LR
    T["Case table<br/>name, inputs, expected"] --> R["Runner<br/>it.each / loop"]
    R -->|row 1| B1["Test body"]
    R -->|row 2| B2["Test body"]
    R -->|row n| B3["Test body"]
    B1 --> S["System under test"]
    B2 --> S
    B3 --> S
    B1 --> Rep["Report: one result per named row"]
    B2 --> Rep
    B3 --> Rep
```

runner table पढ़ता है और प्रति पंक्ति एक test बनाता है, पंक्ति को उसी body को पास करते हुए। हर body पंक्ति के इनपुट के साथ system under test बुलाती है और पंक्ति का अपेक्षित output जाँचती है। परिणाम प्रति पंक्ति रिपोर्ट होते हैं, पंक्ति का नाम उपयोग करते हुए, इसलिए एक अकेले विफल मामले को पहचानना और फिर से चलाना आसान है।

## उदाहरण

परीक्षण के तहत फ़ंक्शन एक डिलीवरी तिथि का अनुमान लगाता है। यह उदाहरण को नियतात्मक रखने के लिए UTC में काम करता है।

```typescript
// shipping/delivery.ts
export type Service = "standard" | "express";

const TRANSIT_BUSINESS_DAYS: Record<Service, number> = { standard: 3, express: 1 };
const CUTOFF_HOUR_UTC = 14;

const isoDay = (d: Date): string => d.toISOString().slice(0, 10);

function isBusinessDay(d: Date, holidays: ReadonlySet<string>): boolean {
  const weekday = d.getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.has(isoDay(d));
}

function nextDay(d: Date): Date {
  const next = new Date(d);
  next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

export function estimateDelivery(
  orderedAt: Date,
  service: Service,
  holidays: ReadonlySet<string> = new Set(),
): string {
  if (Number.isNaN(orderedAt.getTime())) throw new RangeError("Invalid order timestamp");

  let day = new Date(Date.UTC(orderedAt.getUTCFullYear(), orderedAt.getUTCMonth(), orderedAt.getUTCDate()));
  const missedCutoff = orderedAt.getUTCHours() >= CUTOFF_HOUR_UTC;
  if (missedCutoff || !isBusinessDay(day, holidays)) {
    do day = nextDay(day); while (!isBusinessDay(day, holidays));
  }

  for (let remaining = TRANSIT_BUSINESS_DAYS[service]; remaining > 0; ) {
    day = nextDay(day);
    if (isBusinessDay(day, holidays)) remaining--;
  }
  return isoDay(day);
}
```

tests एक typed table और एक body हैं। Vitest का `it.each` हर पंक्ति से `$name` को test शीर्षक में interpolate करता है।

```typescript
// shipping/delivery.test.ts
import { describe, expect, it } from "vitest";
import { estimateDelivery, type Service } from "./delivery";

interface DeliveryCase {
  name: string;
  orderedAt: string; // ISO timestamp, UTC
  service: Service;
  holidays?: readonly string[];
  expected: string;
}

// 2026-03-02 is a Monday; 2026-05-25 is Memorial Day (a Monday).
const cases: readonly DeliveryCase[] = [
  { name: "standard, Monday morning", orderedAt: "2026-03-02T10:00:00Z", service: "standard", expected: "2026-03-05" },
  { name: "standard, one minute before cutoff", orderedAt: "2026-03-02T13:59:00Z", service: "standard", expected: "2026-03-05" },
  { name: "standard, exactly at cutoff", orderedAt: "2026-03-02T14:00:00Z", service: "standard", expected: "2026-03-06" },
  { name: "standard, Friday morning spans weekend", orderedAt: "2026-03-06T10:00:00Z", service: "standard", expected: "2026-03-11" },
  { name: "standard, Saturday order waits for Monday", orderedAt: "2026-03-07T09:00:00Z", service: "standard", expected: "2026-03-12" },
  { name: "express, Friday morning arrives Monday", orderedAt: "2026-03-06T10:00:00Z", service: "express", expected: "2026-03-09" },
  { name: "express, Friday after cutoff arrives Tuesday", orderedAt: "2026-03-06T16:30:00Z", service: "express", expected: "2026-03-10" },
  {
    name: "standard, holiday inside transit window",
    orderedAt: "2026-05-22T10:00:00Z", service: "standard", holidays: ["2026-05-25"], expected: "2026-05-28",
  },
  {
    name: "express, ordered on a holiday",
    orderedAt: "2026-05-25T08:00:00Z", service: "express", holidays: ["2026-05-25"], expected: "2026-05-27",
  },
];

describe("estimateDelivery", () => {
  it.each(cases)("$name", ({ orderedAt, service, holidays = [], expected }) => {
    const actual = estimateDelivery(new Date(orderedAt), service, new Set(holidays));
    expect(actual).toBe(expected);
  });

  it("rejects an invalid timestamp", () => {
    expect(() => estimateDelivery(new Date("not a date"), "standard")).toThrow(RangeError);
  });
});
```

त्रुटि मामला जान-बूझकर एक अलग test है। इसे table में मोड़ने के लिए एक `expectError` flag और body में एक `if` चाहिए, जो ठीक वह conditional test तर्क है जिससे पैटर्न को बचना चाहिए। अगर आपके पास कई त्रुटि मामले हैं, तो उन्हें उनकी अपनी table और अपनी body दें।

आपको framework समर्थन की ज़रूरत नहीं। Node के अंतर्निहित runner के साथ, एक loop वही काम करता है, और भावना में Go के table-चालित tests ऐसे ही दिखते हैं:

```typescript
// shipping/delivery.node.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateDelivery } from "./delivery";
import { cases } from "./delivery.cases";

for (const c of cases) {
  test(`estimateDelivery: ${c.name}`, () => {
    assert.equal(estimateDelivery(new Date(c.orderedAt), c.service, new Set(c.holidays ?? [])), c.expected);
  });
}
```

यहाँ table अपने module, `delivery.cases.ts`, में रहती है, जो इसे runners के बीच साझा करना या एक product owner के साथ समीक्षा करना आसान बनाता है जो डिलीवरी वादों की परवाह करता है लेकिन TypeScript की नहीं।

## कब उपयोग करें

- एक व्यवहार को कई उदाहरण चाहिए जो केवल इनपुट और अपेक्षित outputs में भिन्न हैं: गणनाएँ, parsers, validators, calendars, मूल्य और कर नियम, state संक्रमण tables।
- आप सीमाओं और विभाजनों को व्यवस्थित रूप से कवर कर रहे हैं और चाहते हैं कि कवरेज एक table के रूप में समीक्षा योग्य हो।
- एक bug रिपोर्ट आपको एक ठोस विफल इनपुट देती है; इसे एक नई पंक्ति के रूप में जोड़ना सबसे तेज़ regression test है।
- कई लगभग-समान tests पहले से मौजूद हैं और उन्हें बार-बार वही संपादन चाहिए।
- गैर-प्रोग्रामर (विश्लेषक, product owners) को मामले पढ़ने या सुझाने में सक्षम होना चाहिए।

## कब उपयोग न करें

- मामलों को अलग setup या अलग assertions चाहिए। `if` कथनों से भरी एक body से अलग tests स्पष्ट हैं।
- केवल एक या दो मामले हैं; एक table बिना लाभ के औपचारिकता जोड़ती है।
- हर मामला अपनी कहानी वाला एक विशिष्ट व्यावसायिक परिदृश्य है; नामित, अलग tests (शायद [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/) रूप में) बेहतर संवाद करते हैं।
- आप उदाहरणों की गणना करने के बजाय एक विशाल इनपुट क्षेत्र की खोज करना चाहते हैं; [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/) उपयोग करें।
- अपेक्षित output बड़ा और जटिल है (एक rendered रिपोर्ट, एक बड़ा JSON दस्तावेज़); [अप्रूवल टेस्टिंग](../अप्रूवल-टेस्टिंग/) इसे एक table में हाथ से लिखे अपेक्षित मानों से बेहतर संभालता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक मामला जोड़ने की लागत एक पंक्ति है | साझा body को conditionals के साथ अति-सामान्यीकृत करना आसान है |
| कवर किए मामले एक table के रूप में दृश्यमान और समीक्षा योग्य हैं | एक विफल पंक्ति का stack trace साझा body की ओर इशारा करता है, पंक्ति की ओर नहीं |
| API बदलने पर अद्यतन करने के लिए एक जगह | कई fields वाली लंबी पंक्तियाँ देखने में कठिन हो जाती हैं |
| हर पंक्ति स्वतंत्र रूप से रिपोर्ट और विफल होती है | tables कुछ अच्छी तरह चुने मामलों के बजाय कई समान मामलों को प्रोत्साहित करती हैं |
| किसी भी runner के साथ काम करता है, एक सादे loop के साथ भी | केवल वे उदाहरण कवर करता है जिन्हें किसी ने लिखने का सोचा |

केंद्रीय तनाव सामान्यता और स्पष्टता के बीच है। साझा body पूरा मुद्दा है, लेकिन हर बार जब आप इसे एक और प्रकार का मामला स्वीकार करने के लिए चौड़ा करते हैं (एक वैकल्पिक flag, एक अलग assertion, एक विशेष setup चरण), तो यह पढ़ने में कठिन और ग़लत करने में आसान होती जाती है। body को नीरस और पंक्तियों को मूर्ख रखें। जब एक नया मामला फिट नहीं होता, तो मौजूदा body को एक नई चाल सिखाने के बजाय एक नया test या एक दूसरी table लिखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पंक्तियों को हमेशा नाम दें।** index-आधारित नाम (“case 7”) विफलताओं को गूढ़ बनाते हैं। नाम को हर पंक्ति में पहले रखें ताकि यह दस्तावेज़ीकरण का भी काम करे।
- **table को type करें।** पंक्तियों के लिए एक typed interface compile समय पर अनुपस्थित fields और typos पकड़ता है।
- **पंक्तियों को डेटा के रूप में रखें।** अगर पंक्तियों में closures या builder कॉलें हैं, तो उन्हें छोटा और घोषणात्मक रखें। प्रति पंक्ति एक या दो overrides वाला एक [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/) जटिल इनपुट के लिए अच्छा काम करता है; पंक्ति के overrides से body के अंदर object बनाएँ ताकि हर पंक्ति को एक ताज़ा object मिले।
- **साझा परिवर्तनशील state से बचें।** एक object साझा करने वाली पंक्तियाँ एक-दूसरे में बदलाव लीक कर सकती हैं, और कुछ runners पंक्तियों को समवर्ती रूप से execute करते हैं।
- **एक cross product कम उपयोग करें।** एक table पर `describe.each` और दूसरी पर `it.each` मामलों को जल्दी कई गुना करता है। धीमे tests का एक [combinatorial explosion](https://en.wikipedia.org/wiki/Combinatorial_explosion) किसी की मदद नहीं करता; जोड़े जान-बूझकर चुनें।
- **समृद्ध परिणामों के लिए एक custom assertion उपयोग करें।** अगर सत्यापन को कई जाँचें चाहिए, तो एक [कस्टम असर्शन](../कस्टम-असर्शन/) body को छोटा और विफलता संदेश को पंक्ति के लिए विशिष्ट रखता है।
- **पंक्तियों को क्रमबद्ध और समूहित करें।** विभाजन (cutoff से पहले, cutoff के बाद, सप्ताहांत, छुट्टी) द्वारा समूहित करें ताकि अंतराल दिखें।
- **जाँचें कि पंक्तियाँ विफल हो सकती हैं।** पंक्तियों का एक batch जोड़ते समय, अस्थायी रूप से कार्यान्वयन तोड़ें और पुष्टि करें कि अपेक्षित पंक्तियाँ विफल होती हैं; यह उन tables को पकड़ता है जो दिखने से कम परखती हैं।

## ज्ञात उपयोग

- जेयूनिट 5 `@ValueSource`, `@CsvSource`, और `@MethodSource` जैसे sources के साथ `@ParameterizedTest` देता है।
- गो के मानक `testing` package में कोई विशेष syntax नहीं है, और समुदाय मुहावरा `t.Run` के साथ iterate किया structs का एक slice है, Go wiki पर table-चालित tests के रूप में दस्तावेज़ित।
- पाइटेस्ट `@pytest.mark.parametrize` देता है; NUnit `[TestCase]` और `[TestCaseSource]` देता है; xUnit.net `[InlineData]` के साथ `[Theory]` देता है।
- जेस्ट और वाइटेस्ट `it.each` और `describe.each` देते हैं, array और tagged-template दोनों table syntax के साथ।
- गूगलटेस्ट `TEST_P` और `INSTANTIATE_TEST_SUITE_P` के ज़रिए value-parameterized tests का समर्थन करता है।

## संबंधित पैटर्न

- [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/): हाथ से चुनी पंक्तियों और सटीक outputs के बजाय उत्पन्न इनपुट और सामान्य गुण।
- [कस्टम असर्शन](../कस्टम-असर्शन/): साझा body के सत्यापन को छोटा और इसकी विफलताओं को वर्णनात्मक रखता है।
- [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/): हर पंक्ति को केवल वे overrides बताने देता है जो इसे विशेष बनाते हैं।
- [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/): वह संरचना जिसका साझा body हर पंक्ति के लिए अनुसरण करती है।
- [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/): अधिक आम शब्दावली में वही संरचना।
- [अप्रूवल टेस्टिंग](../अप्रूवल-टेस्टिंग/): बेहतर फिट जब अपेक्षित outputs एक table में लिखने के लिए बहुत बड़े हों।
- [खुद को न दोहराएँ](../खुद-को-न-दोहराएँ/): वह सिद्धांत जिसे पैटर्न सीमाओं के भीतर test कोड पर लागू करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। Parameterized Test और इसके Tabular Test और Loop-Driven Test रूपांतर। <http://xunitpatterns.com/Parameterized%20Test.html>
- Go wiki, “TableDrivenTests”। <https://go.dev/wiki/TableDrivenTests>
- Dave Cheney, “Prefer table driven tests”, 2019। <https://dave.cheney.net/2019/05/07/prefer-table-driven-tests>
- JUnit 5 User Guide, “Parameterized Tests”। <https://junit.org/junit5/docs/current/user-guide/>
- Vitest API संदर्भ, `test.each` और `describe.each`। <https://vitest.dev/api/>
- pytest दस्तावेज़ीकरण, “How to parametrize fixtures and test functions”। <https://docs.pytest.org/en/stable/how-to/parametrize.html>
- Node.js दस्तावेज़ीकरण, “Test runner”। <https://nodejs.org/api/test.html>
- Wikipedia, “Data-driven testing”। <https://en.wikipedia.org/wiki/Data-driven_testing>
