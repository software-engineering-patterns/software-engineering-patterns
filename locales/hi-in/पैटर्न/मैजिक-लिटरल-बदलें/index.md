---
title: मैजिक लिटरल बदलें
slug: मैजिक-लिटरल-बदलें
category: refactorings
kind: refactoring
summary: कोड में एक अस्पष्ट संख्या या string को एक अच्छे नाम वाले constant (या constants के एक typed set) से बदलकर एक नाम दें, ताकि पाठक देखें कि इसका क्या अर्थ है और बदलाव एक स्थान पर हों।
aliases:
  - मैजिक लिटरल बदलें
  - मैजिक नंबर को सिम्बॉलिक कॉन्स्टेंट से बदलें
  - Replace Magic Literal
  - Replace Magic Number with Symbolic Constant
  - Replace Magic Number
tags:
  - refactoring
  - readability
  - constants
  - naming
related:
  - मैजिक-नंबर
  - वेरिएबल-निकालें
  - प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें
  - प्रिमिटिव-ऑब्सेशन
  - डुप्लिकेट-कोड
  - वेरिएबल-इनलाइन-करें
  - वेरिएबल-का-नाम-बदलें
  - शॉटगन-सर्जरी
---
# मैजिक लिटरल बदलें

## सारांश

Replace Magic Literal कोड में एक literal मान लेता है जिसका अर्थ स्पष्ट नहीं है, जैसे `14`, `0.0725`, या `"PD"`, और इसे एक नामित [constant](https://en.wikipedia.org/wiki/Constant_(computer_programming)) से बदलता है जो कहता है कि मान किस लिए है। Martin Fowler की *Refactoring* के पहले संस्करण में इस चाल को Replace Magic Number with Symbolic Constant कहा गया था; दूसरे संस्करण ने इसका नाम Replace Magic Literal रखा क्योंकि strings, तिथियाँ, और status codes संख्याओं जैसी ही परेशानी पैदा करते हैं। यह [मैजिक नंबर](../मैजिक-नंबर/) smell का मानक इलाज है, और सबसे सस्ती refactorings में से एक है जो आप कर सकते हैं।

## प्रेरणा

एक [magic number](https://en.wikipedia.org/wiki/Magic_number_(programming)) एक literal है जो एक ऐसा अर्थ ले जाता है जिसे कोड नहीं बताता। जब आप `if (daysOverdue > 14)` पढ़ते हैं, तो आप तुलना जानते हैं लेकिन नियम नहीं। क्या 14 एक विलंबित invoice के लिए छूट अवधि है? एक trial की लंबाई? एक क़ानूनी सीमा जो देश के अनुसार भिन्न होती है? लेखक जानता था; पाठक को अनुमान लगाना, पूछना, या commit history खोजनी पड़ती है।

मान को नाम देना एक साथ तीन समस्याएँ ठीक करता है:

- **यह इरादा बताता है।** `daysOverdue > PAYMENT_GRACE_PERIOD_DAYS` एक business नियम के रूप में पढ़ता है। पाठक अब एक नंगी संख्या से अर्थ का reverse-engineering नहीं करता।
- **यह छिपे दोहराव को हटाता है।** वही 14 आमतौर पर कई स्थानों पर दिखता है: dunning job, reminder email, account status page। जब business छूट अवधि को 10 दिन में बदलता है, तो आप codebase में हर 14 को खोजने और यह तय करने के बजाय कि कौन से छूट अवधि हैं और कौन से कुछ और, एक पंक्ति बदलते हैं। बिखरे literals [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) का एक शांत रूप हैं, और उन्हें बदलना [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) का एक क्लासिक मामला है।
- **यह उन समान मानों को अलग करता है जिनका अलग अर्थ है।** एक ही मान लेकिन अलग अर्थ वाले दो literals ख़तरनाक मामला हैं। अगर छूट अवधि और “एक draft invoice रखने के दिनों की संख्या” दोनों आज 14 हैं, तो एक वैश्विक search-and-replace कल उनमें से एक को तोड़ देगा। एक ही मान वाले दो नामित constants अर्थों को अलग रखते हैं।

strings संख्याओं जितने ही ध्यान के योग्य हैं। `"PD"` और `"ACT"` जैसे status codes, header नाम, event types, और feature flag keys सभी magic literals हैं। एक में typo (`"past_due"` बनाम `"pastDue"`) ठीक compile होता है और runtime पर चुपचाप विफल होता है। TypeScript में, उन strings को एक constant object और एक literal union type से बदलना typo को एक compile error में बदलता है, जो अकेले पठनीयता से बड़ी जीत है।

हर literal magic नहीं है। एक योग की शुरुआत के रूप में `0`, एक वृद्धि के रूप में `1`, एक प्रतिशत गणना में `100`, और एक expression के रूप में लिखा `24 * 60 * 60 * 1000` आमतौर पर संदर्भ में स्पष्ट हैं। दूसरे संस्करण में Fowler की अपनी सलाह इस refactoring को तब लागू करने की है जब literal का अर्थ स्पष्ट नहीं है, और सुप्रसिद्ध मानों को अकेला छोड़ने की। `ONE` या `ZERO` नामक एक constant कुछ नहीं जोड़ता।

## प्रक्रिया

1. **एक literal खोजें जिसका अर्थ स्पष्ट नहीं है।** आसपास का कोड पढ़ें और तय करें कि मान domain में क्या दर्शाता है। अगर आप इसे कुछ शब्दों में नहीं कह सकते, तो नाम देने से पहले पूछें: एक ग़लत नाम एक नंगी संख्या से बदतर है।
2. **एक ऐसे नाम के साथ एक constant घोषित करें जो अर्थ बताता है, मान नहीं।** `PAYMENT_GRACE_PERIOD_DAYS = 14`, कभी `FOURTEEN = 14` नहीं। जब इकाई अस्पष्ट हो (दिन, cents, milliseconds, प्रतिशत) तो नाम या type में इकाई शामिल करें।
3. **चुनें कि constant कहाँ रहता है।** इसे उस कोड के बगल में रखें जो नियम का स्वामी है: उस file में module scope जो इसका उपयोग करती है, एक domain module जब कई modules इसे साझा करते हैं, या configuration जब मान वास्तव में environments के बीच भिन्न होता है। इसे केवल तभी export करें जब किसी अन्य module को इसकी ज़रूरत हो।
4. **एक ही अर्थ वाली हर घटना को बदलें।** literal को खोजें और हर hit का निरीक्षण करें। केवल उन्हें बदलें जिनका एक ही अर्थ है; दूसरों को अकेला छोड़ें या उन्हें उनके अपने constants दें।
5. **हर प्रतिस्थापन या प्रतिस्थापनों के छोटे समूह के बाद compile करें और परीक्षण चलाएँ।**
6. **संबंधित string literals के एक परिवार के लिए, एक typed set प्रस्तुत करें।** TypeScript में, `as const` घोषित एक object और एक व्युत्पन्न union type (या अपने आप में एक string union) आपको status codes और event नामों के लिए autocomplete और compile-time जाँच देता है।
7. **एक मज़बूत चाल पर विचार करें।** अगर literal व्यवहार (formatting, validation, इकाइयों के बीच रूपांतरण) के साथ यात्रा करता है, तो एक constant केवल पहला कदम है। [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/) के साथ जारी रखें।

## उदाहरण

एक subscription billing सर्विस तय करती है कि अवैतनिक invoices के साथ क्या करना है। नियम सही हैं, और उन्हें लिखने वाले लोग तब से जा चुके हैं।

```typescript
interface Invoice {
  id: string;
  accountId: string;
  amountCents: number;
  dueDate: Date;
  status: string;
}

export function assessInvoice(invoice: Invoice, now: Date): { status: string; feeCents: number } {
  const daysOverdue = Math.floor((now.getTime() - invoice.dueDate.getTime()) / 86_400_000);

  if (invoice.status === "PD" || daysOverdue <= 14) {
    return { status: invoice.status, feeCents: 0 };
  }
  if (daysOverdue > 60) {
    return { status: "SUSP", feeCents: Math.min(Math.round(invoice.amountCents * 0.015), 5_000) };
  }
  return { status: "OVD", feeCents: Math.min(Math.round(invoice.amountCents * 0.015), 5_000) };
}

export function shouldSendReminder(invoice: Invoice, now: Date): boolean {
  const daysOverdue = Math.floor((now.getTime() - invoice.dueDate.getTime()) / 86_400_000);
  return invoice.status === "OVD" && daysOverdue % 7 === 0 && daysOverdue <= 60;
}
```

उन प्रश्नों को गिनें जो एक नए पाठक के पास हैं। 86,400,000 क्या है? `"PD"`, `"SUSP"`, और `"OVD"` का क्या अर्थ है, और `status` और कौन से मान रख सकता है? क्या 0.015 एक late fee दर, एक tax, या एक processor अधिभार है? क्या 5,000 cents fee पर एक सीमा है, और क्या यह दोनों शाखाओं में एक ही नियम है? क्या `shouldSendReminder` में 60 वही 60 है जो `assessInvoice` में है, ताकि एक को बदलने के लिए दूसरे को बदलना आवश्यक हो?

**चरण 1: संख्याओं को अर्थ से नाम दें।** हर constant module scope पर जाता है, नाम में इकाई के साथ।

```typescript
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const PAYMENT_GRACE_PERIOD_DAYS = 14;
const SUSPENSION_THRESHOLD_DAYS = 60;
const REMINDER_INTERVAL_DAYS = 7;

const LATE_FEE_RATE = 0.015; // 1.5% of the invoice amount
const LATE_FEE_CAP_CENTS = 5_000;
```

`MS_PER_DAY` उद्देश्यपूर्वक एक expression के रूप में लिखा गया है: अंकगणित स्वयं को समझाता है, और नाम समझाता है कि आपको इसकी ज़रूरत क्यों है। निलंबन सीमा और reminder cutoff एक ही नियम निकले (account निलंबित होने के बाद याद दिलाना बंद करें), इसलिए दोनों उपयोग अब एक constant साझा करते हैं। अगर वे अलग नियम होते जो संयोग से मान 60 साझा करते, तो उन्हें दो constants मिलते।

**चरण 2: status strings को एक typed set से बदलें।** यहीं TypeScript आपको लौटाता है। नंगा `string` type किसी भी मान को आने देता था; एक literal union नहीं।

```typescript
export const InvoiceStatus = {
  Open: "OPEN",
  Paid: "PD",
  Overdue: "OVD",
  Suspended: "SUSP",
} as const;

export type InvoiceStatus = (typeof InvoiceStatus)[keyof typeof InvoiceStatus];
```

संग्रहीत मान (`"PD"`, `"OVD"`) वही रहते हैं, क्योंकि एक database column या एक बाहरी API शायद उन पर निर्भर करता है। केवल कोड को नाम मिलते हैं। एक व्युत्पन्न union के साथ एक `const` object एक TypeScript [enum](https://www.typescriptlang.org/docs/handbook/enums.html) का एक सामान्य विकल्प है: इसमें कोई अतिरिक्त runtime semantics नहीं है, यह `isolatedModules` और type-stripping tools के साथ काम करता है, और union type compile time पर typos को अस्वीकार करता है।

**बाद में।** नियम अब नियमों के रूप में पढ़ते हैं।

```typescript
interface Invoice {
  id: string;
  accountId: string;
  amountCents: number;
  dueDate: Date;
  status: InvoiceStatus;
}

function daysOverdue(invoice: Invoice, now: Date): number {
  return Math.floor((now.getTime() - invoice.dueDate.getTime()) / MS_PER_DAY);
}

function lateFeeCents(invoice: Invoice): number {
  return Math.min(Math.round(invoice.amountCents * LATE_FEE_RATE), LATE_FEE_CAP_CENTS);
}

export function assessInvoice(
  invoice: Invoice,
  now: Date,
): { status: InvoiceStatus; feeCents: number } {
  const overdue = daysOverdue(invoice, now);

  if (invoice.status === InvoiceStatus.Paid || overdue <= PAYMENT_GRACE_PERIOD_DAYS) {
    return { status: invoice.status, feeCents: 0 };
  }
  const status = overdue > SUSPENSION_THRESHOLD_DAYS ? InvoiceStatus.Suspended : InvoiceStatus.Overdue;
  return { status, feeCents: lateFeeCents(invoice) };
}

export function shouldSendReminder(invoice: Invoice, now: Date): boolean {
  const overdue = daysOverdue(invoice, now);
  return (
    invoice.status === InvoiceStatus.Overdue &&
    overdue % REMINDER_INTERVAL_DAYS === 0 &&
    overdue <= SUSPENSION_THRESHOLD_DAYS
  );
}
```

और उपयोग:

```typescript
const result = assessInvoice(
  {
    id: "INV-2209",
    accountId: "acct_481",
    amountCents: 129_900,
    dueDate: new Date("2026-09-01T00:00:00Z"),
    status: InvoiceStatus.Open,
  },
  new Date("2026-10-15T00:00:00Z"),
);
console.log(result); // { status: "OVD", feeCents: 1949 }

// assessInvoice({ ...invoice, status: "OVERDUE" }, now);
// Error: Type '"OVERDUE"' is not assignable to type 'InvoiceStatus'.
```

ध्यान दें कि refactoring ने दोहराव (fee सूत्र और दिन गणना) को भी उजागर किया, जिसे [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) ने फिर हटाया। यह विशिष्ट है: एक बार मानों के नाम होते हैं, उनके आसपास की संरचना दृश्य हो जाती है।

एक linter नए magic numbers को बाहर रख सकता है। ESLint का `no-magic-numbers` नियम और इसका typescript-eslint विस्तार एक allow list के बाहर संख्यात्मक literals को चिह्नित करते हैं। उन्हें एक छोटी allow list (`0`, `1`, `-1`, `100`) के साथ उपयोग करें और test files को अनदेखा करें, अन्यथा नियम मूल्य से अधिक शोर उत्पन्न करता है।

## कब उपयोग करें

- **जब एक पाठक को पूछना पड़ता है “यह संख्या क्या है?”** अगर एक लिटरल को समझने के लिए एक टिप्पणी, एक खोज, या एक सहकर्मी से प्रश्न की आवश्यकता है, तो इसे नाम दें।
- **जब एक ही अर्थ वाला एक ही मान एक से अधिक स्थानों पर दिखता है।** एक कॉन्स्टेंट एक बहु-फ़ाइल बदलाव को एक-पंक्ति बदलाव में बदलता है।
- **जब समान लिटरल्स का अलग अर्थ है।** हर अर्थ को उसका अपना कॉन्स्टेंट दें ताकि एक नियम बदलना दूसरे को न तोड़ सके।
- **जब एक स्ट्रिंग लिटरल एक कोड या कुंजी के रूप में कार्य करता है।** स्टेटस कोड, इवेंट नाम, रोल नाम, और कैश कुंजियाँ कॉन्स्टेंट्स के एक टाइप्ड सेट से लाभान्वित होती हैं जिसे कंपाइलर जाँच सकता है।
- **जब एक इकाई अस्पष्ट है।** तीस का टाइमआउट सेकंड या मिलीसेकंड हो सकता है। इकाई वाला एक नाम नहीं।

## कब उपयोग न करें

- **जब literal स्व-व्याख्यात्मक है।** `items.length === 0`, `index + 1`, `percent / 100`, और `Math.PI * 2` को किसी नाम की ज़रूरत नहीं है। `ZERO` नामक एक constant शोर है।
- **जब एकमात्र नाम जो आप पा सकते हैं मान को दोहराता है।** `const SIXTY = 60` या `const DEFAULT_VALUE = 60` literal को समझाए बिना छिपाता है। पहले पता करें कि मान का क्या अर्थ है।
- **परीक्षणों में, उदाहरण data के लिए।** एक परीक्षण में, `amountCents: 129_900` एक constant के पीछे की तुलना में inline अधिक स्पष्ट है, क्योंकि पाठक अपेक्षित output के बगल में वास्तविक input देखना चाहता है। परीक्षण मानों को केवल तभी नाम दें जब वे एक नियम encode करते हैं (वह सीमा जिसके आसपास आप परीक्षण कर रहे हैं)।
- **जब मान वास्तव में configuration है।** एक मान जो environments या ग्राहकों के बीच भिन्न होता है configuration या एक database में होना चाहिए, एक constant में नहीं। एक constant केवल उन मानों के लिए सही कदम है जो एक code release के साथ बदलते हैं।
- **जब literal को एक नाम की नहीं, व्यवहार की ज़रूरत है।** अगर एक currency code या एक प्रतिशत का हर उपयोग इसे format, validate, या convert भी करता है, तो एक constant केवल समस्या को स्थानांतरित करता है। [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/) का उपयोग करें और [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) देखें।
- **जब constant अपने एकल उपयोग से दूर रहेगा।** एक अकेले function में उपयोग किया गया एक एकबारगी मान एक साझा `constants.ts` file में एक module-स्तरीय export के बजाय, जिसका कोई स्वामी नहीं, एक अच्छे नाम वाला local हो सकता है ([वेरिएबल निकालें](../वेरिएबल-निकालें/) देखें)।

उस `constants.ts` file पर एक शब्द: system में हर constant रखने वाला एक अकेला module इस refactoring को यांत्रिक रूप से लागू करने का एक सामान्य परिणाम है। यह मानों को अर्थ के बजाय प्रकार (वे सभी constants हैं) द्वारा समूहित करता है, इसलिए यह असंबंधित features को जोड़ता है और कोई संकेत नहीं देता कि हर मान का स्वामी कौन है। constants को उस कोड के साथ रखें जिसके नियम वे व्यक्त करते हैं।

## उलटी रीफ़ैक्टरिंग

कोई नामित उलटा नहीं है, लेकिन एक constant को inline करना कभी-कभी सही है। अगर एक constant का नाम कुछ नहीं जोड़ता (`MAX_RETRIES_THREE = 3`), या अगर इसका केवल एक उपयोग है और संदर्भ मान को स्पष्ट बनाता है, तो constant को उसके literal से बदलें, उसी तरह जैसे [वेरिएबल इनलाइन करें](../वेरिएबल-इनलाइन-करें/) एक local को हटाता है जो अपनी कीमत नहीं कमाता। अगर एक constant का नाम केवल अस्पष्ट है, तो [वेरिएबल का नाम बदलें](../वेरिएबल-का-नाम-बदलें/) बेहतर चाल है।

## संबंधित पैटर्न

- [मैजिक नंबर](../मैजिक-नंबर/): वह code smell जिसे यह refactoring हटाती है।
- [वेरिएबल निकालें](../वेरिएबल-निकालें/): local-scope सहोदर; एक module में साझा एक मान के बजाय एक function के अंदर एक expression को नाम दें।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): अगला कदम जब एक नामित मान को validation, formatting, या अंकगणित नियमों की भी ज़रूरत हो।
- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/): domain अवधारणाओं के लिए कच्ची संख्याओं और strings का उपयोग करने की व्यापक smell।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): दोहराए गए literals वह दोहराव हैं जिसे एक text खोज छिपाती है।
- [शॉटगन सर्जरी](../शॉटगन-सर्जरी/): एक अनाम, दोहराए गए मान को बदलना कैसा लगता है।
- [वेरिएबल इनलाइन करें](../वेरिएबल-इनलाइन-करें/): एक constant को पूर्ववत करें जिसका नाम कुछ नहीं जोड़ता।
- [वेरिएबल का नाम बदलें](../वेरिएबल-का-नाम-बदलें/): एक constant को ठीक करें जिसका नाम उसके मान को दोहराता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Replace Magic Literal शामिल है, इसे केवल तब लागू करने की सलाह के साथ जब literal का अर्थ स्पष्ट न हो। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Magic Literal”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceMagicLiteral.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Replace Magic Number with Symbolic Constant।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 12, “Fundamental Data Types”, magic numbers और magic strings से बचने पर चर्चा करता है।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। अपने heuristics में “Replace Magic Numbers with Named Constants” सूचीबद्ध करता है।
- Andrew Hunt और David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999। DRY (don't repeat yourself) सिद्धांत, जिसका बिखरे literals उल्लंघन करते हैं।
- ESLint दस्तावेज़ीकरण, “no-magic-numbers”। <https://eslint.org/docs/latest/rules/no-magic-numbers>
- typescript-eslint दस्तावेज़ीकरण, “no-magic-numbers”। <https://typescript-eslint.io/rules/no-magic-numbers/>
- TypeScript Handbook, “Enums”, `as const` objects के साथ तुलना सहित। <https://www.typescriptlang.org/docs/handbook/enums.html>
- Wikipedia, “Magic number (programming)”। <https://en.wikipedia.org/wiki/Magic_number_(programming)>
