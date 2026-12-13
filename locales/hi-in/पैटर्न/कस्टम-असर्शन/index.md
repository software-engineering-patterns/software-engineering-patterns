---
title: कस्टम असर्शन
slug: कस्टम-असर्शन
category: testing
kind: pattern
summary: एक आवर्ती, domain-विशिष्ट जाँच को एक नामित assertion फ़ंक्शन में लपेटें जो अपेक्षा को एक पंक्ति में बताता है और विफलताओं को domain शब्दों में समझाता है।
aliases:
  - कस्टम असर्शन
  - विशिष्ट असर्शन
  - कस्टम मैचर
  - डोमेन असर्शन
  - Custom Assertion
  - Bespoke Assertion
  - Custom Matcher
  - Domain Assertion
tags:
  - assertions
  - unit-testing
  - readability
  - diagnostics
related:
  - चार-चरणीय-टेस्ट
  - अरेंज-एक्ट-असर्ट
  - टेस्ट-डेटा-बिल्डर
  - पैरामीटराइज़्ड-टेस्ट
  - अप्रूवल-टेस्टिंग
  - इरादा-प्रकट-करने-वाला-इंटरफ़ेस
  - नाज़ुक-टेस्ट
---
# कस्टम असर्शन

## सारांश

एक Custom Assertion एक test helper है जो system under test के बारे में एक अर्थपूर्ण शर्त जाँचता है और एक ऐसे संदेश के साथ विफल होता है जो domain की भाषा में समझाता है कि क्या ग़लत हुआ। fields की एक-एक करके तुलना करने वाली पाँच निम्न-स्तरीय `expect` कॉलों के बजाय, test कहता है `assertLedgerBalanced(entries)` या `expect(total).toEqualMoney(usd(42_00))`। test एक विनिर्देश की तरह पढ़ता है, जाँच तर्क एक जगह रहता है, और एक विफलता आपको बताती है कि क्या टूटा बजाय यह कि एक लंबे block की कौन सी पंक्ति संयोग से पहले विफल हुई।

## अन्य नाम

विशिष्ट असर्शन (Bespoke Assertion); जेरार्ड मेसारोस यह उपनाम अपनी पुस्तक *xUnit Test Patterns* में सूचीबद्ध करते हैं। matcher libraries वाले frameworks में यही विचार एक कस्टम मैचर (Custom Matcher) है: जावा में हैमक्रेस्ट matchers, जेस्ट और वाइटेस्ट में `expect.extend` matchers, एसर्टजे की custom assertion classes। मेसारोस इसके कई रूपांतरों के भी नाम देते हैं, जिनमें Custom Equality Assertion, Object Attribute Equality Assertion, Domain Assertion, Diagnostic Assertion, और Verification Method शामिल हैं।

## उद्देश्य

एक test के सत्यापन चरण के स्तर को domain के स्तर तक उठाएँ, tests के पार दोहराए जाँच तर्क को हटाएँ, और test विफलताओं को स्वयं का निदान करने दें।

## समस्या

एक subscription व्यवसाय के billing module की कल्पना करें। यह हर वित्तीय घटना को [double-entry bookkeeping](https://en.wikipedia.org/wiki/Double-entry_bookkeeping) पंक्तियों के एक समूह के रूप में दर्ज करता है: एक refund “refunds” को debit करता है और “accounts receivable” को credit करता है, एक proration एक शुल्क को दो plans में बाँटता है, और एक मुद्रा रूपांतरण दो मुद्राओं में प्रविष्टियाँ post करता है। हर operation के बाद एक अपरिवर्तनीय नियम बना रहना चाहिए: हर मुद्रा के लिए, debits credits के बराबर हों।

tests उस नियम को हाथ से जाँचते हैं। एक सामान्य test ऐसे समाप्त होता है:

```typescript
const usd = entries.filter((e) => e.currency === "USD");
const debits = usd.filter((e) => e.side === "debit").reduce((s, e) => s + e.amountCents, 0);
const credits = usd.filter((e) => e.side === "credit").reduce((s, e) => s + e.amountCents, 0);
expect(debits).toBe(credits);
```

वह block, छोटे अंतरों के साथ, चालीस tests में दिखता है। कुछ केवल USD जाँचते हैं, इसलिए एक bug जो EUR प्रविष्टियों को असंतुलित करता है निकल जाता है। कुछ integer cents के बजाय floating-point dollars से जोड़ते हैं। जब एक विफल होता है, तो संदेश `expected 129900 to be 130000` पढ़ता है, और developer को test फिर से पढ़ना, इसे एक debugger के तहत फिर से चलाना, और प्रविष्टियाँ print करनी होती हैं यह पता लगाने के लिए कि एक proration पंक्ति दो बार post हुई।

पैसे की तुलनाओं में भी यही समस्या है। tests `expect(invoice.total.amountCents).toBe(4200)` लिखते हैं और मुद्रा जाँचना भूल जाते हैं, या पूरे objects की `toEqual` से तुलना करते हैं और आंतरिक fields का एक संरचनात्मक अंतर पाते हैं जो उस एक चीज़ को छिपाता है जो मायने रखती है।

हर test एक domain नियम को फिर से लागू करता है, उनमें से कुछ इसे ग़लत करते हैं, और वे सभी विफलताओं को बुरी तरह समझाते हैं।

## संदर्भ और प्रभावी कारक

- **tests दस्तावेज़ीकरण हैं।** सत्यापन चरण को अपेक्षित परिणाम के रूप में पढ़ना चाहिए, इसे जाँचने के लिए उपयोग किए अंकगणित के रूप में नहीं।
- **दोहराया जाँच तर्क भटकता है।** एक अपरिवर्तनीय नियम जाँच की चालीस प्रतियाँ चालीस थोड़े अलग नियम बन जाती हैं।
- **विफलताओं को स्वयं का निदान करना चाहिए।** निरंतर integration (CI) में एक विफल test को एक debugger सत्र के बिना आपको बताना चाहिए कि क्या ग़लत है।
- **सामान्य assertions domain के बारे में कुछ नहीं जानते।** `toEqual` संरचना की तुलना करता है, अर्थ की नहीं; यह नहीं जान सकता कि अलग मुद्राओं वाले दो `Money` मान कभी बराबर नहीं होते।
- **helpers बहुत अधिक छिपा सकते हैं।** एक assertion जो चुपचाप बारह चीज़ें जाँचता है विफलताओं को आश्चर्यजनक और test के इरादे को अस्पष्ट बनाता है।
- **assertion helpers भी कोड हैं।** एक दोषपूर्ण custom assertion सब कुछ पास कर सकता है, इसलिए इसे सरल और परखा हुआ होना चाहिए।

## समाधान

आवर्ती जाँच को एक नामित फ़ंक्शन (या एक framework matcher) में निकालें जो:

1. **domain मानों को arguments के रूप में लेता है**, जैसे ledger प्रविष्टियों की एक सूची या पैसे की एक वास्तविक और अपेक्षित राशि।
2. **domain नियमों का उपयोग करके जाँच करता है**, एक जगह।
3. **एक domain संदेश के साथ विफल होता है** जिसमें प्रासंगिक वास्तविक मान शामिल हैं: कौन सी मुद्रा असंतुलित है और कितनी, कौन सी प्रविष्टियाँ शामिल थीं।
4. **framework का assertion विफलता type throw करता है**, ताकि test runner इसे एक अप्रत्याशित त्रुटि के बजाय एक विफल assertion के रूप में रिपोर्ट करे।

प्रतिभागी हैं:

- **Test**: अपने सत्यापन चरण में assertion बुलाता है, आमतौर पर एक पंक्ति से।
- **Custom Assertion**: वह फ़ंक्शन या matcher जो जाँच और विफलता संदेश को समाहित करता है।
- **अंतर्निहित assertion सुविधाएँ**: framework का `AssertionError`, diff printer, या matcher context, जिन पर custom assertion बनता है।
- **Domain types**: जाँचे जा रहे मान, अक्सर setup चरण में एक [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/) द्वारा उत्पन्न।

दो आम आकार हैं। एक **फ़ंक्शन assertion** (`assertLedgerBalanced(entries)`) किसी भी test framework में काम करता है और सबसे सरल विकल्प है। एक **पंजीकृत matcher** (`expect(entries).toBeBalanced()`) framework की fluent `expect` शैली में जुड़ता है, निषेध (`not.toBeBalanced()`) मुफ़्त पाता है, और `toEqual` के अंदर असममित मिलान में भाग ले सकता है।

एक Custom Assertion एक [अप्रूवल टेस्टिंग](../अप्रूवल-टेस्टिंग/) जाँच से अलग है, जो एक पूरे output की तुलना एक संग्रहीत, मानव-अनुमोदित snapshot से करती है। एक custom assertion एक नियम encode करता है; एक approval test एक उदाहरण दर्ज करता है। यह एक [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/) अपेक्षा से भी भिन्न है, जो एक परिणाम की state के बजाय सहयोगियों के साथ अंतःक्रियाएँ सत्यापित करती है।

## संरचना

```mermaid
sequenceDiagram
    participant T as Test
    participant S as System under test
    participant A as Custom assertion
    participant F as Test framework
    T->>S: exercise (post refund)
    S-->>T: ledger entries
    T->>A: assertLedgerBalanced(entries)
    A->>A: sum debits and credits per currency
    alt balanced
        A-->>T: return
    else unbalanced
        A->>F: throw AssertionError("EUR unbalanced by 4.50 ...")
        F-->>T: test fails with domain message
    end
```

test अपना परिणाम assertion को सौंपता है और आगे बढ़ता है। assertion नियम और संदेश का स्वामी है। जब यह विफल होता है, तो framework custom संदेश और test में कॉल स्थल की रिपोर्ट करता है, इसलिए पाठक टूटा नियम और उसे तोड़ने वाला test दोनों देखता है।

## उदाहरण

domain types छोटे हैं: integer cents में पैसा, और ledger प्रविष्टियाँ।

```typescript
// billing/money.ts
export type Currency = "USD" | "EUR" | "GBP";

export interface Money {
  readonly amountCents: number;
  readonly currency: Currency;
}

export const usd = (cents: number): Money => ({ amountCents: cents, currency: "USD" });
export const eur = (cents: number): Money => ({ amountCents: cents, currency: "EUR" });

export const formatMoney = (m: Money): string =>
  `${(m.amountCents / 100).toFixed(2)} ${m.currency}`;

// billing/ledger.ts
export interface LedgerEntry {
  readonly account: string;
  readonly side: "debit" | "credit";
  readonly amountCents: number;
  readonly currency: Currency;
  readonly memo: string;
}
```

पहला custom assertion एक सादा फ़ंक्शन है। यह किसी भी runner के साथ काम करता है, Node का अपना `AssertionError` उपयोग करता है, और ख़ुद को stack trace से हटाता है ताकि विफलता test की ओर इशारा करे।

```typescript
// test/assertions/ledger.ts
import { AssertionError } from "node:assert";
import type { Currency, LedgerEntry } from "../../billing/ledger";
import { formatMoney } from "../../billing/money";

export function assertLedgerBalanced(entries: readonly LedgerEntry[]): void {
  if (entries.length === 0) {
    throw new AssertionError({
      message: "Expected a balanced ledger, but no entries were posted",
      stackStartFn: assertLedgerBalanced,
    });
  }

  const net = new Map<Currency, number>();
  for (const e of entries) {
    const signed = e.side === "debit" ? e.amountCents : -e.amountCents;
    net.set(e.currency, (net.get(e.currency) ?? 0) + signed);
  }

  const problems = [...net]
    .filter(([, cents]) => cents !== 0)
    .map(([currency, cents]) => {
      const heavier = cents > 0 ? "debits" : "credits";
      const lines = entries
        .filter((e) => e.currency === currency)
        .map((e) => `    ${e.side.padEnd(6)} ${e.account.padEnd(22)} ${formatMoney(e)}  ${e.memo}`)
        .join("\n");
      return `  ${currency}: ${heavier} exceed by ${formatMoney({ amountCents: Math.abs(cents), currency })}\n${lines}`;
    });

  if (problems.length > 0) {
    throw new AssertionError({
      message: `Expected debits to equal credits in every currency:\n${problems.join("\n")}`,
      actual: Object.fromEntries(net),
      expected: Object.fromEntries([...net.keys()].map((c) => [c, 0])),
      operator: "assertLedgerBalanced",
      stackStartFn: assertLedgerBalanced,
    });
  }
}
```

दूसरा पैसे के लिए एक पंजीकृत Vitest matcher है। यह अलग मुद्राओं की राशियों को बराबर मानने से इनकार करता है और मानों को वैसे print करता है जैसे एक व्यक्ति उन्हें पढ़ेगा।

```typescript
// test/assertions/money-matchers.ts
import { expect } from "vitest";
import { formatMoney, type Money } from "../../billing/money";

interface MoneyMatchers<R = unknown> {
  toEqualMoney(expected: Money): R;
}

declare module "vitest" {
  interface Assertion<T = any> extends MoneyMatchers<T> {}
  interface AsymmetricMatchersContaining extends MoneyMatchers {}
}

expect.extend({
  toEqualMoney(received: Money, expected: Money) {
    const sameCurrency = received.currency === expected.currency;
    const pass = sameCurrency && received.amountCents === expected.amountCents;
    const reason = sameCurrency ? "" : " (currencies differ)";
    return {
      pass,
      message: () =>
        this.isNot
          ? `expected ${formatMoney(received)} not to equal ${formatMoney(expected)}`
          : `expected ${formatMoney(received)} to equal ${formatMoney(expected)}${reason}`,
      actual: formatMoney(received),
      expected: formatMoney(expected),
    };
  },
});
```

matcher को Vitest setup file (config में `setupFiles`) में एक बार पंजीकृत करें, और tests billing के बारे में कथनों की तरह पढ़ते हैं:

```typescript
// test/refunds.test.ts
import { describe, expect, it } from "vitest";
import { issuePartialRefund, prorateUpgrade } from "../billing/refunds";
import { eur, usd } from "../billing/money";
import { assertLedgerBalanced } from "./assertions/ledger";
import { anInvoice } from "./builders";

describe("partial refunds", () => {
  it("posts a balanced set of entries", () => {
    const invoice = anInvoice().withTotal(usd(129_00)).build();

    const result = issuePartialRefund(invoice, usd(30_00));

    assertLedgerBalanced(result.entries);
    expect(result.refunded).toEqualMoney(usd(30_00));
  });

  it("keeps the invoice currency for euro customers", () => {
    const invoice = anInvoice().withTotal(eur(80_00)).build();

    const result = issuePartialRefund(invoice, eur(10_00));

    expect(result.remainingBalance).toEqualMoney(eur(70_00));
  });
});

describe("plan upgrades", () => {
  it("balances proration across both plans", () => {
    const entries = prorateUpgrade({ fromPlan: "basic", toPlan: "pro", daysRemaining: 12 });
    assertLedgerBalanced(entries);
  });
});
```

जब proration कोड अपने मेल खाने वाले debit के बिना एक credit post करता है, तो विफलता अब `expected 129900 to be 130000` नहीं कहती। यह कहती है:

```text
Expected debits to equal credits in every currency:
  USD: credits exceed by 4.50 USD
    debit  accounts-receivable    12.00 USD  pro plan, 12 days
    credit revenue:pro            12.00 USD  pro plan, 12 days
    credit revenue:basic           4.50 USD  basic plan credit
```

bug रिपोर्ट में दिखता है: एक basic-plan credit का कोई मेल खाने वाला debit नहीं है।

## कब उपयोग करें

- वही बहु-चरण जाँच कई tests में दिखती है, छोटे रूपांतरों के साथ जो जान-बूझकर हो भी सकते हैं और नहीं भी।
- जाँच एक domain नियम (संतुलित ledgers, वैध state संक्रमण, पैसे की समानता) encode करती है जिसे सामान्य समानता व्यक्त नहीं कर सकती।
- एक क्षेत्र में विफलताओं का डिफ़ॉल्ट संदेशों से निदान करना कठिन है, और developers उन्हें समझने के लिए `console.log` जोड़ते रहते हैं।
- आप ऐसे objects की तुलना करते हैं जिनकी अर्थपूर्ण समानता संरचनात्मक समानता से भिन्न है: उत्पन्न IDs या timestamps को अनदेखा करना, मुद्रा के साथ पैसे की तुलना करना, दिन की सटीकता पर तिथियों की तुलना करना।
- आप ऐसे tests चाहते हैं जो उन लोगों द्वारा पठनीय हों जो domain जानते हैं लेकिन framework नहीं।

## कब उपयोग न करें

- जाँच एक बार होती है। इसे inline करें; एक test द्वारा उपयोग किया एक helper बिना लाभ की अप्रत्यक्षता है।
- एक अंतर्निहित matcher पहले से इसे स्पष्ट रूप से कहता है (`toContain`, `toMatchObject`, एक संदेश के साथ `toThrow`)।
- assertion असंबंधित जाँचों को `assertOrderIsCorrect` जैसे एक अस्पष्ट नाम के तहत बाँधेगा; इसे विभाजित करें या स्पष्ट assertions रखें।
- आप एक बड़ा, जटिल output जाँचना चाहते हैं जिसके अपेक्षित आकार की समीक्षा करना वर्णन करने से आसान है; इसके बजाय [अप्रूवल टेस्टिंग](../अप्रूवल-टेस्टिंग/) पर विचार करें।
- helper को यह तय करने के लिए test मामले पर आधारित शाखा तर्क चाहिए कि क्या जाँचना है। वह तर्क अलग tests या एक [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/) में होता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| tests परिणामों को domain भाषा में बताते हैं | पाठकों को देखना होता है कि assertion क्या जाँचता है |
| हर नियम का एक कार्यान्वयन, इसलिए tests सहमत होते हैं | assertion में एक bug कई tests को ग़लत तरीक़े से पास करा सकता है |
| विफलता संदेश समस्या को domain शब्दों में समझाते हैं | अच्छे संदेश लिखने में पहले से प्रयास लगता है |
| test bodies से दोहराया अंकगणित हटाता है | typed matcher पंजीकरण framework-विशिष्ट boilerplate जोड़ता है |
| matchers निषेध और असममित मिलान के साथ संयोजित होते हैं | अत्यधिक व्यापक assertions छिपाते हैं कि कौन सी property विफल हुई |

केंद्रीय तनाव अमूर्तता बनाम पारदर्शिता है। एक custom assertion जाँच तर्क छिपाकर test को छोटा बनाता है, और तर्क छिपाना केवल तब सुरक्षित है जब नाम ठीक-ठीक बताए कि क्या जाँचा जाता है और विफलता संदेश विवरण प्रकट करे। हर assertion को संकीर्ण रखें (एक नियम, एक नाम), इसके संदेश को साक्ष्य ले जाने दें, और सौदा आपके पक्ष में है। जब एक assertion जाँचों को चालू और बंद करने के लिए विकल्प flags स्वीकार करने लगता है, तो यह एक दूसरा test framework बन गया है; इसे तोड़ें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **framework के assertion type के साथ विफल हों।** एक सादा `Error` throw करना काम करता है, लेकिन runners और IDEs `AssertionError` (`actual` और `expected` के साथ) को एक उचित assertion विफलता के रूप में प्रस्तुत करते हैं, अक्सर एक diff के साथ।
- **stack को छाँटें।** Node का `stackStartFn` विकल्प (या `Error.captureStackTrace`) विफलता को helper के अंदर के बजाय test पंक्ति की ओर इशारा करता रखता है।
- **संदेश में साक्ष्य शामिल करें।** वे मान दिखाएँ जिन्होंने नियम को विफल किया, मनुष्यों के लिए स्वरूपित। एक संदेश सबसे सस्ता debugger है जो आप कभी लिखेंगे।
- **assertion को परखें।** Meszaros इसे एक Custom Assertion Test कहते हैं: कुछ tests जो assertion को पास और विफल इनपुट खिलाते हैं और इसके परिणाम और संदेश की जाँच करते हैं। इसमें अंकगणित वाली किसी भी चीज़ के लिए यह करने योग्य है।
- **इसे निष्कर्षण द्वारा test-first लिखें।** पहले दो या तीन tests में अटपटी inline जाँचें लिखें, फिर सामान्य हिस्सा निकालें। आप assertion को अनुमान लगाने के बजाय एक वास्तविक ज़रूरत के नाम पर रखेंगे।
- **निषेध का ध्यान रखें।** पंजीकृत matchers के साथ, सुनिश्चित करें कि संदेश `.not` के लिए सही पढ़े; Vitest और Jest इसके लिए `this.isNot` उजागर करते हैं।
- **इसे दुष्प्रभावों से मुक्त रखें।** एक assertion जो अपने इनपुट को बदलता है या system under test को बुलाता है tests को क्रम-निर्भर बनाता है।
- **builders के साथ जोड़ें।** एक [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/) setup चरण को छाँटता है और एक custom assertion सत्यापन को छाँटता है, action को एक [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/) या [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/) test के दृश्यमान केंद्र के रूप में छोड़ते हुए।

## ज्ञात उपयोग

- जेस्ट और वाइटेस्ट `expect.extend` के ज़रिए custom matchers का समर्थन करते हैं, और समुदाय package jest-extended उनका एक बड़ा संग्रह है।
- हैमक्रेस्ट, Java और कई दूसरी भाषाओं के लिए उपलब्ध, संयोजनीय matcher objects के इर्द-गिर्द बना है; JUnit 4 का `assertThat` सीधे Hamcrest matchers स्वीकार करता था।
- एसर्टजे परियोजना-विशिष्ट assertion classes को प्रोत्साहित करता है और एक generator देता है जो उन्हें domain classes से बनाता है।
- चाय (Chai) plugins का समर्थन करता है जो इसकी `expect` और `should` शैलियों में domain-विशिष्ट assertions जोड़ते हैं।
- गो के लिए Testify और NUnit का constraint मॉडल तुलनीय विस्तार बिंदु देते हैं।

## संबंधित पैटर्न

- [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/): custom assertions सत्यापन चरण को एक स्पष्ट पंक्ति तक रखते हैं।
- [अरेंज-एक्ट-असर्ट](../अरेंज-एक्ट-असर्ट/): वही लाभ, अधिक आम तीन-चरण शब्दावली में।
- [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/): setup चरण के लिए समकक्ष।
- [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/): table-चालित मामले अक्सर एक custom assertion साझा करते हैं।
- [अप्रूवल टेस्टिंग](../अप्रूवल-टेस्टिंग/): एक विकल्प जब अपेक्षित परिणाम की समीक्षा करना इसे एक नियम के रूप में बताने से आसान हो।
- [इरादा प्रकट करने वाला इंटरफ़ेस](../इरादा-प्रकट-करने-वाला-इंटरफ़ेस/): एक अच्छे assertion नाम के पीछे का नामकरण सिद्धांत।
- [नाज़ुक टेस्ट](../नाज़ुक-टेस्ट/): जाँचों को एक जगह केंद्रीकृत करना उन tests की संख्या घटाता है जो एक नियम के विवरण बदलने पर टूटते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। Custom Assertion और इसके रूपांतर। <http://xunitpatterns.com/Custom%20Assertion.html>
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। पठनीय विफलता निदान और Hamcrest matchers पर चर्चा करती है। <http://www.growing-object-oriented-software.com/>
- Vitest दस्तावेज़ीकरण, “Extending Matchers”। <https://vitest.dev/guide/extending-matchers>
- Jest दस्तावेज़ीकरण, “Expect”, `expect.extend` सहित। <https://jestjs.io/docs/expect>
- Node.js दस्तावेज़ीकरण, “Assert”, `AssertionError` सहित। <https://nodejs.org/api/assert.html>
- AssertJ दस्तावेज़ीकरण, custom assertions सहित। <https://assertj.github.io/doc/>
- Hamcrest परियोजना site। <https://hamcrest.org/>
- Wikipedia, “Assertion (software development)”। <https://en.wikipedia.org/wiki/Assertion_(software_development)>
