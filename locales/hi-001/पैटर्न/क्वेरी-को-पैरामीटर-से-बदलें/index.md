---
title: क्वेरी को पैरामीटर से बदलें
slug: क्वेरी-को-पैरामीटर-से-बदलें
category: refactorings
kind: refactoring
summary: जब एक function एक global, घड़ी, या किसी अन्य object से एक मान पढ़ने के लिए बाहर पहुँचता है जिस पर इसे निर्भर नहीं होना चाहिए, तो उस मान को एक parameter बनाएँ और caller को इसे प्रदान करने दें।
aliases:
  - क्वेरी को पैरामीटर से बदलें
  - Replace Query with Parameter
tags:
  - refactoring
  - parameters
  - testability
  - purity
related:
  - पैरामीटर-को-क्वेरी-से-बदलें
  - प्योर-फ़ंक्शन
  - ग्लोबल-डेटा
  - डिपेंडेंसी-इंजेक्शन
  - फ़ंक्शनल-कोर-इम्पेरेटिव-शेल
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - फ़ंक्शन-निकालें
  - परिवर्तनशील-डेटा
---
# क्वेरी को पैरामीटर से बदलें

## सारांश

Replace Query with Parameter एक मान लेता है जिसे एक function स्वयं खोजता है (एक global variable, एक singleton, सिस्टम घड़ी, या एक object से जिसके बारे में इसे जानने का कोई काम नहीं है) और इसे एक parameter में बदलता है। caller अब मान प्रदान करता है, और function केवल अपने inputs से अपने परिणाम की गणना करता है। यह [पैरामीटर को क्वेरी से बदलें](../पैरामीटर-को-क्वेरी-से-बदलें/) का उलटा है, और यह छिपी निर्भरताओं वाले एक function को एक [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) में बदलने के सबसे प्रत्यक्ष तरीकों में से एक है जिसका परीक्षण और पुन: उपयोग आसान है।

## प्रेरणा

हर संदर्भ जो एक function अपने parameters के बाहर किसी चीज़ का करता है एक निर्भरता है। कुछ निर्भरताएँ ठीक हैं: pricing module में एक function उचित रूप से किसी अन्य pricing function को call कर सकता है। अन्य एक समस्या हैं:

- **global या module-स्तरीय state।** एक function जो `config.taxRate` या `currentUser` पढ़ता है केवल उस environment में काम करता है जहाँ वह global सही ढंग से set किया गया है। यह [ग्लोबल डेटा](../ग्लोबल-डेटा/) है, और यह हर परीक्षण को एक setup अभ्यास में बदलता है।
- **घड़ी और अन्य परिवेशी स्रोत।** एक function जो `new Date()` या `Date.now()` को call करता है कल एक अलग परिणाम return करता है। इस पर निर्भर परीक्षण आधी रात को, लीप दिनों पर, या एक continuous integration machine पर एक अलग time zone में विफल होते हैं।
- **परिवर्तनशील साझा objects।** अगर function एक ऐसे object का एक field पढ़ता है जिसे अन्य कोड बदलता है, तो इसका परिणाम कहीं और घटनाओं के क्रम पर निर्भर करता है। यह काम पर [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/) smell है।
- **निर्भरताएँ जो ग़लत दिशा में इशारा करती हैं।** एक domain function जो एक HTTP request object या एक UI component की state से पढ़ता है business नियमों को infrastructure से जोड़ता है। निम्न-स्तरीय, अधिक स्थिर कोड को उच्च-स्तरीय, अधिक अस्थिर कोड के बारे में नहीं जानना चाहिए।

मान को एक parameter में ले जाना इन सभी को ठीक करता है। function [referentially transparent](https://en.wikipedia.org/wiki/Referential_transparency) हो जाता है: समान inputs, समान output। यह गुण वह है जो एक function को परीक्षण के लिए सस्ता, cache के लिए सुरक्षित, और तर्क करने में सरल बनाता है। Fowler का दूसरा संस्करण समझौते का स्पष्ट वर्णन करता है: लागत यह है कि callers को अब जानना होगा कि मान कैसे प्रदान करें, और लाभ यह है कि function को अब नहीं जानना। आप ज़िम्मेदारी को call stack में ऊपर ले जा रहे हैं, उस कोड की ओर जो पहले से बाहरी दुनिया से निपटता है।

वह अंतिम बिंदु कारण है कि यह refactoring [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/) के साथ इतनी स्वाभाविक रूप से बैठती है। shell घड़ी पढ़ता है, configuration load करता है, और inputs इकट्ठा करता है। core उन्हें parameters के रूप में प्राप्त करता है और निर्णय लेता है। Replace Query with Parameter का हर अनुप्रयोग core से shell तक एक और निर्भरता ले जाता है।

यह [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) का function-स्तरीय रिश्तेदार भी है। dependency injection का आमतौर पर मतलब सहयोगियों (एक repository, एक घड़ी, एक logger) को एक object के constructor में पास करना है। Replace Query with Parameter एक अकेली function सीमा पर एक अकेले मान के लिए वही काम करता है। जब मान data के बजाय एक सर्विस है, तो एक constructor के ज़रिए injection अक्सर बेहतर रूप है; जब यह एक सादा मान है, तो एक parameter सरल है।

## प्रक्रिया

1. **query कोड पर [वेरिएबल निकालें](../वेरिएबल-निकालें/) का उपयोग करें** lookup को बाक़ी function body से अलग करने के लिए। आप शीर्ष पर `const now = new Date();` जैसी एक पंक्ति चाहते हैं, और बाक़ी body केवल `now` पढ़ती हुई।
2. **lookup के बिना body पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) लागू करें।** नए function को एक अस्थायी नाम दें। यह निकाले गए मान को एक parameter के रूप में लेता है, साथ ही जो कुछ भी मूल ने लिया।
3. **चरण 1 में निकाले गए variable को inline करें**, ताकि मूल function अब बस “मान खोजें, फिर इसके साथ नए function को call करें” हो।
4. **हर call site पर मूल function पर [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) का उपयोग करें।** callers अब स्वयं lookup करते हैं और नए function को call करते हैं। हर caller के बाद परीक्षण चलाएँ।
5. **नए function का नाम मूल नाम में बदलें** [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) के साथ।

ये कदम हर चरण पर कोड को काम करता रखते हैं। अगर आप सभी callers को नियंत्रित करते हैं और function छोटा है, तो आप इसे एक चाल में कर सकते हैं: parameter जोड़ें, callers को update करें, lookup हटाएँ। strict TypeScript हर उस call site को चिह्नित करता है जिसमें नया argument ग़ायब है।

एक उपयोगी अर्ध-मार्ग एक डिफ़ॉल्ट parameter है: `function isTrialExpired(account: Account, now: Date = new Date())`। मौजूदा callers काम करते रहते हैं, और परीक्षण एक स्पष्ट तिथि पास करते हैं। इसे domain कोड के लिए एक अंतिम state के बजाय एक migration कदम मानें, क्योंकि एक डिफ़ॉल्ट मान अभी भी एक छिपी query है जिस पर production callers इसे देखे बिना निर्भर करते हैं।

## उदाहरण

एक software-as-a-service product नए accounts को 14-दिन का trial देता है। billing module तय करता है कि क्या एक trial समाप्त हो गया है और कितने दिन शेष हैं।

```typescript
// billing/trial.ts
import { settings } from "../config/settings";

export interface Account {
  id: string;
  plan: "trial" | "starter" | "business";
  createdAt: Date;
  trialExtensionDays: number;
}

const MS_PER_DAY = 86_400_000;

export function trialDaysRemaining(account: Account): number {
  if (account.plan !== "trial") return 0;
  const length = settings.trialLengthDays + account.trialExtensionDays;
  const elapsed = Math.floor((Date.now() - account.createdAt.getTime()) / MS_PER_DAY);
  return Math.max(length - elapsed, 0);
}

export function isTrialExpired(account: Account): boolean {
  return account.plan === "trial" && trialDaysRemaining(account) === 0;
}
```

दो छिपे inputs हैं: `Date.now()` और `settings.trialLengthDays`, startup पर environment variables से load किया गया एक परिवर्तनशील module-स्तरीय object। इसके परीक्षण ऐसे दिखते हैं:

```typescript
// A flaky test: depends on the real clock and on global settings.
settings.trialLengthDays = 14;
const account: Account = {
  id: "acct-77",
  plan: "trial",
  createdAt: new Date(Date.now() - 10 * 86_400_000),
  trialExtensionDays: 0,
};
expect(trialDaysRemaining(account)).toBe(4);
```

परीक्षण एक global को mutate करता है (और इसे reset करना याद रखना होगा), और यह वर्तमान समय के सापेक्ष एक तिथि बनाता है, जो तब तक काम करती है जब तक एक daylight-saving संक्रमण अंकगणित को खिसका नहीं देता। बदतर, marketing टीम एक पूर्वावलोकन page चाहती है जो एक काल्पनिक trial लंबाई के लिए “आपका trial ... पर समाप्त होगा” दिखाए। यह असंभव है जब तक लंबाई एक global से पढ़ी जाती है।

**चरण 1: lookups को variables के रूप में निकालें।**

```typescript
export function trialDaysRemaining(account: Account): number {
  const now = Date.now();
  const trialLengthDays = settings.trialLengthDays;
  if (account.plan !== "trial") return 0;
  const length = trialLengthDays + account.trialExtensionDays;
  const elapsed = Math.floor((now - account.createdAt.getTime()) / MS_PER_DAY);
  return Math.max(length - elapsed, 0);
}
```

**चरण 2 से 5: body निकालें, lookups को callers तक ले जाएँ, और नाम बदलें।** समय के लिए एक कच्ची संख्या के बजाय एक `Date` का उपयोग करें, ताकि parameter स्वयं को प्रलेखित करे।

```typescript
// billing/trial.ts: no imports from config, no clock
export interface TrialPolicy {
  trialLengthDays: number;
}

export function trialDaysRemaining(account: Account, policy: TrialPolicy, asOf: Date): number {
  if (account.plan !== "trial") return 0;
  const length = policy.trialLengthDays + account.trialExtensionDays;
  const elapsed = Math.floor((asOf.getTime() - account.createdAt.getTime()) / MS_PER_DAY);
  return Math.max(length - elapsed, 0);
}

export function isTrialExpired(account: Account, policy: TrialPolicy, asOf: Date): boolean {
  return account.plan === "trial" && trialDaysRemaining(account, policy, asOf) === 0;
}
```

lookups अब उस कोड में रहते हैं जो पहले से बाहरी दुनिया से निपटता है: request handler और रात का job।

```typescript
// http/accountBanner.ts
import { settings } from "../config/settings";
import { trialDaysRemaining, type Account } from "../billing/trial";

export function bannerFor(account: Account): string | null {
  const days = trialDaysRemaining(account, settings, new Date());
  return days > 0 ? `${days} days left in your trial` : null;
}

// http/trialPreview.ts: the feature that was impossible before
export function previewTrialEnd(account: Account, lengthDays: number): number {
  return trialDaysRemaining(account, { trialLengthDays: lengthDays }, new Date());
}
```

और परीक्षण inputs और outputs की एक सादी table बन जाता है, बिना setup या teardown के:

```typescript
const policy: TrialPolicy = { trialLengthDays: 14 };
const account: Account = {
  id: "acct-77",
  plan: "trial",
  createdAt: new Date("2026-03-01T00:00:00Z"),
  trialExtensionDays: 0,
};

expect(trialDaysRemaining(account, policy, new Date("2026-03-11T00:00:00Z"))).toBe(4);
expect(isTrialExpired(account, policy, new Date("2026-03-15T00:00:00Z"))).toBe(true);
```

`settings` संयोग से `TrialPolicy` के साथ संरचनात्मक रूप से संगत है, इसलिए callers इसे सीधे पास कर सकते हैं। यह [पूरा ऑब्जेक्ट बनाए रखें](../पूरा-ऑब्जेक्ट-बनाए-रखें/) और structural typing एक साथ काम करते हुए है: billing module केवल वह घोषित करता है जिसकी इसे ज़रूरत है, और यह अब configuration module को बिल्कुल import नहीं करता।

लागत भी दृश्य है। हर caller अब दो और arguments पास करता है। अगर बीस callers सभी `settings, new Date()` लिखते हैं, तो shell परत में एक छोटे wrapper पर विचार करें, या एक class जो अपने constructor के ज़रिए एक बार policy और एक घड़ी प्राप्त करती है। लक्ष्य core तर्क से छिपी निर्भरता हटाना था, हर call site को शब्दाडंबरपूर्ण बनाना नहीं।

## कब उपयोग करें

- **जब एक फ़ंक्शन घड़ी, एक रैंडम स्रोत, या अन्य परिवेशी इनपुट पढ़ता है।** समय या रैंडम मान अंदर पास करें, और फ़ंक्शन निर्धारक बन जाता है।
- **जब एक फ़ंक्शन ग्लोबल या मॉड्यूल-स्तरीय कॉन्फ़िगरेशन पढ़ता है।** मान को एक पैरामीटर में बदलना परीक्षणों से सेटअप और टियरडाउन हटाता है और पूर्वावलोकन और क्या-अगर गणनाओं जैसी प्रति-कॉल भिन्नता की अनुमति देता है।
- **जब एक फ़ंक्शन एक ऐसे मॉड्यूल पर निर्भर करता है जिसके बारे में इसे नहीं जानना चाहिए।** अगर व्यावसायिक तर्क एक रिक्वेस्ट, एक सेशन, या एक यूआई स्टोर से पढ़ता है, तो मान अंदर पास करें और निर्भरता काटें।
- **जब आप परिणाम को कैश या मेमोइज़ करना चाहते हैं।** मेमोइज़ेशन केवल रेफ़रेंशियली ट्रांसपेरेंट फ़ंक्शनों के लिए सही है। छिपे इनपुट को स्पष्ट बनाना पूर्वापेक्षा है।
- **जब आप एक फ़ंक्शनल कोर की ओर बढ़ रहे हैं।** हर छिपा लुकअप जिसे आप बाहर उठाते हैं तर्क का एक और टुकड़ा है जिसका आप मॉक्स के बिना परीक्षण कर सकते हैं।

## कब उपयोग न करें

- **जब यह बिना वास्तविक लाभ के कई callers पर एक थकाऊ lookup धकेलेगा।** अगर मान स्थिर है, function के अपने inputs से व्युत्पन्न है, और इसमें कोई परीक्षण योग्यता समस्या नहीं है, तो एक parameter केवल शोर जोड़ता है। यह [पैरामीटर को क्वेरी से बदलें](../पैरामीटर-को-क्वेरी-से-बदलें/) का मामला है।
- **जब callers असंगत मान पास कर सकते हैं।** अगर मान को हमेशा किसी अन्य input से मेल खाना चाहिए (एक check-in तिथि का मौसम, एक राशि की मुद्रा), तो एक parameter बेमेल को आमंत्रित करता है। इसके बजाय इसे निकालें।
- **जब निर्भरता एक सहयोगी है, एक मान नहीं।** हर function call में एक repository या एक HTTP client पास करना अनाड़ी है। constructor injection का उपयोग करें; [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) देखें।
- **जब function पहले से shell पर बैठता है।** एक request handler या एक scheduled job वह जगह है जहाँ lookups होने चाहिए। इसे `now` को एक parameter के रूप में लेने देना केवल lookup को एक ऐसे caller तक ले जाता है जिसके पास इसके साथ करने के लिए कुछ बेहतर नहीं है।
- **जब parameter सूची पहले से लंबी है।** एक छठा argument जोड़ना एक smell को दूसरे से बदलता है। पहले [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/) के साथ संबंधित inputs को समूहित करें, या एक context object पास करें।

## उलटी रीफ़ैक्टरिंग

[पैरामीटर को क्वेरी से बदलें](../पैरामीटर-को-क्वेरी-से-बदलें/) ठीक उलटा है: एक parameter हटाएँ जिसे function स्वयं निर्धारित कर सकता है। सामान्य रूप से कोई भी दिशा बेहतर नहीं है। Replace Query with Parameter व्यस्त callers की कीमत पर शुद्धता और अलगाव को प्राथमिकता देता है; इसका उलटा callee में एक निर्भरता की कीमत पर सरल callers और एक अकेली व्युत्पत्ति को प्राथमिकता देता है। अंगूठे का एक अच्छा नियम: उन मानों को निकालें जो function के अपने inputs के बारे में तथ्य हैं, और उन मानों को parameters के रूप में स्वीकार करें जो बाहरी दुनिया से आते हैं।

## संबंधित पैटर्न

- [पैरामीटर को क्वेरी से बदलें](../पैरामीटर-को-क्वेरी-से-बदलें/): उलटा; function को इसके लिए पूछने के बजाय एक मान की गणना करने दें।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): वह गुण जिसे यह refactoring एक-एक छिपे input से बहाल करती है।
- [ग्लोबल डेटा](../ग्लोबल-डेटा/): वह code smell जिसे यह refactoring function की body से हटाती है।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): परिवर्तनशील साझा state के छिपे reads एक सामान्य लक्ष्य हैं।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): object स्तर पर वही विचार, मानों के बजाय सहयोगियों के लिए।
- [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/): वह architecture जो तब परिणत होता है जब lookups किनारों पर जाते हैं।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) और [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): प्रक्रिया के निर्माण खंड।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 11, “Refactoring APIs”, Replace Query with Parameter को Replace Parameter with Query के उलटे के रूप में प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Query with Parameter”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceQueryWithParameter.html>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। कोड को परीक्षण के अंतर्गत लाने के लिए छिपी निर्भरताओं को तोड़ने के लिए Parameterize Method और Parameterize Constructor जैसी तकनीकें।
- Gary Bernhardt, “Boundaries”, SCNA 2012 में वार्ता, और Destroy All Software पर संबंधित “Functional Core, Imperative Shell” screencast, side effects को किनारों पर धकेलने पर।
- Mark Seemann और Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019। एक pattern के रूप में method injection को कवर करता है और समझाता है कि Ambient Context, जैसे एक global घड़ी, एक anti-pattern क्यों है।
- Wikipedia, “Referential transparency”। <https://en.wikipedia.org/wiki/Referential_transparency>
- Wikipedia, “Pure function”। <https://en.wikipedia.org/wiki/Pure_function>
