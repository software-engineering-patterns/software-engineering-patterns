---
title: फ़ील्ड स्थानांतरित करें
slug: फ़ील्ड-स्थानांतरित-करें
category: refactorings
kind: refactoring
summary: एक field को उस record या class से जहाँ यह रहता है उसमें ले जाएँ जो data का अधिक स्वाभाविक रूप से स्वामी है, हर पाठक और लेखक को नए घर का उपयोग करने के लिए update करते हुए।
aliases:
  - फ़ील्ड ले जाएँ
  - फ़ील्ड स्थानांतरित करें
  - Move Field
tags:
  - refactoring
  - data-structures
  - cohesion
  - modularity
related:
  - फ़ंक्शन-स्थानांतरित-करें
  - वेरिएबल-एनकैप्सुलेट-करें
  - रिकॉर्ड-एनकैप्सुलेट-करें
  - क्लास-निकालें
  - असर्शन-लाएँ
  - डेटा-क्लम्प्स
  - शॉटगन-सर्जरी
  - एक्सपैंड-और-कॉन्ट्रैक्ट
---
# फ़ील्ड स्थानांतरित करें

## सारांश

Move Field data के एक टुकड़े को एक record, class, या object से दूसरे में स्थानांतरित करता है, और हर read और write को नए स्थान पर पुनर्निर्देशित करता है। यह [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) का data समकक्ष है। सामान्य कारण यह है कि field उस अवधारणा से अलग अवधारणा का वर्णन करता है जो वर्तमान में इसे रखती है, इसलिए इसे वहाँ रखना अतिरिक्त parameters, दोहराए updates, या असंगत प्रतियों के लिए मजबूर करता है। Fowler इसे catalog में अधिक नाज़ुक चालों में से एक मानते हैं, क्योंकि data के व्यवहार से अधिक संबंध हैं: हर पाठक, हर लेखक, और अक्सर एक database column।

## प्रेरणा

Fred Brooks ने *The Mythical Man-Month* में लिखा कि अपनी tables (data संरचनाएँ) दिखाना flowcharts (कोड) को स्पष्ट बनाता है। Fowler एक समान बात कहते हैं जब वे Move Field को प्रेरित करते हैं: एक program की अधिकांश ताक़त इसकी [data structures](https://en.wikipedia.org/wiki/Data_structure) से आती है। जब data अच्छी तरह आकार दिया गया है, तो इसका उपयोग करने वाला कोड सरल है। जब यह बुरी तरह आकार दिया गया है, तो कोड को हर जगह क्षतिपूर्ति करनी पड़ती है: अतिरिक्त मान इधर-उधर ले जाना, उन्हें objects के बीच कॉपी करना, और उन प्रतियों को sync में रखना।

आपको शायद ही कभी पहली कोशिश में data संरचनाएँ सही मिलती हैं। आप बनाते समय domain सीखते हैं, और एक field जो लगता था कि एक ग्राहक का है ग्राहक के अनुबंध का निकलता है, या एक मान जो प्रति-item लगता था प्रति-order निकलता है। Move Field वह है जिससे आप इसे देखने के बाद ठीक करते हैं।

संकेत कि एक field ग़लत स्थान पर है:

- **आप इसे हमेशा किसी अन्य object के साथ पास करते हैं।** जब भी आप एक function को एक `Account` देते हैं, आप इसे `account.currency` भी देते हैं, या इसके विपरीत। यह एक [डेटा क्लम्प्स](../डेटा-क्लम्प्स/) smell है, और field शायद उस चीज़ के साथ होना चाहिए जिसके साथ यह यात्रा करता है।
- **एक record में बदलाव दूसरे में बदलाव के लिए मजबूर करता है।** एक product की tax श्रेणी update करने का मतलब हर line item को update करना है जिसने इसे कॉपी किया। यह data स्तर पर [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) है।
- **प्रतियाँ अलग बहती हैं।** वही तथ्य दो स्थानों पर संग्रहीत है, और एक bug report उन्हें असहमत दिखाती है। एक अकेला घर इलाज है, [single source of truth](https://en.wikipedia.org/wiki/Single_source_of_truth) का data-संरचना रूप।
- **एक function चला गया, और इसके data को पालन करना चाहिए।** एक [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) के बाद, function एक field के लिए अपने पुराने घर तक वापस पहुँच सकता है। उस field को भी ले जाना काम पूरा करता है।
- **fields का एक गुच्छा अपनी class चाहता है।** जब कई fields एक साथ चलते हैं, तो आप वास्तव में [क्लास निकालें](../क्लास-निकालें/) कर रहे हैं, जो हर सदस्य के लिए Move Field का उपयोग करता है।

एक विशेष और महत्वपूर्ण मामला एक field को कई instances से एक साझा object में ले जाना है। अगर हर `Subscription` अपनी trial लंबाई संग्रहीत करती है, लेकिन वह लंबाई वास्तव में `Plan` की एक property है, तो इसे plan में ले जाना program को “हर subscription का एक मान है” से “एक plan पर सभी subscriptions एक मान साझा करती हैं” में बदलता है। यह केवल तभी एक refactoring है अगर एक plan पर हर subscription का पहले से वही मान है। आप इसे पहले साबित करते हैं, आमतौर पर एक assertion के साथ, प्रति-instance प्रति हटाने से पहले।

## प्रक्रिया

1. **सुनिश्चित करें कि field encapsulated है।** सभी reads और writes accessors के ज़रिए जाने चाहिए। एक सादे record के लिए, [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/) लागू करें; एक अकेले उजागर field या variable के लिए, [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/)। परीक्षण चलाएँ। यह कदम वह है जो बाक़ी को सुरक्षित बनाता है, क्योंकि इसके बाद केवल दो स्थान हैं (getter और setter) जो field को सीधे छूते हैं।
2. **लक्ष्य में field और इसके accessors बनाएँ।** compiler चलाएँ।
3. **सुनिश्चित करें कि source लक्ष्य तक पहुँच सकता है।** आमतौर पर एक मौजूदा field या function आपको लक्ष्य object देता है। अगर नहीं, तो एक संदर्भ जोड़ें, या तय करें कि चाल को एक अलग आकार की ज़रूरत है।
4. **अगर लक्ष्य साझा है, तो जाँचें कि मान सहमत हैं।** setter या constructor में एक assertion जोड़ें ([असर्शन लाएँ](../असर्शन-लाएँ/) देखें) कि source का मान लक्ष्य के बराबर है। परीक्षण चलाएँ, और महत्वपूर्ण data के लिए, इसे कुछ समय के लिए production में चलाएँ, throw करने के बजाय logging करते हुए।
5. **source के accessors को लक्ष्य field का उपयोग करने के लिए बदलें।** getter लक्ष्य से पढ़ता है; setter लक्ष्य पर लिखता है (या, एक साझा मान के लिए, हटा दिया जाता है)। परीक्षण चलाएँ।
6. **source field हटाएँ।** परीक्षण चलाएँ। फिर विचार करें कि क्या callers को सीधे लक्ष्य से बात करनी चाहिए, और अगर हाँ, तो उन्हें update करें और source accessors हटाएँ।

स्थायी data के लिए, एक schema कदम जोड़ें। एक column downtime के बिना एक deployment में नहीं जा सकता, इसलिए [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) का उपयोग करें: नया column जोड़ें, दोनों में लिखें, backfill करें, reads स्विच करें, पुराने column में लिखना बंद करें, और अंत में इसे हटाएँ। हर चरण अपना deployment है, और चरण 1 से accessor encapsulation वह है जो हर चरण के application पक्ष को छोटा रखता है।

## उदाहरण

एक software-as-a-service कंपनी कई plans पर subscriptions बेचती है। जब कोड पहली बार लिखा गया था, तो हर subscription ने निर्माण समय पर plan की trial लंबाई कॉपी की।

```typescript
export class Plan {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly monthlyPriceCents: number,
  ) {}
}

export class Subscription {
  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly plan: Plan,
    readonly startedAt: Date,
    public trialDays: number,
  ) {}

  get trialEndsAt(): Date {
    return new Date(this.startedAt.getTime() + this.trialDays * 86_400_000);
  }

  isInTrial(now: Date): boolean {
    return now < this.trialEndsAt;
  }
}

// Somewhere in the signup flow
const TRIAL_DAYS_BY_PLAN: Record<string, number> = { starter: 14, team: 30, enterprise: 30 };

export function startSubscription(customerId: string, plan: Plan, now: Date): Subscription {
  return new Subscription(crypto.randomUUID(), customerId, plan, now, TRIAL_DAYS_BY_PLAN[plan.id] ?? 14);
}
```

trial लंबाई वास्तव में plan की एक property है: marketing इसे प्रति plan set करता है, और signup प्रवाह में lookup table plan data के लिए एक दूसरा, अनौपचारिक घर है। जब marketing team plan पर एक 21-दिन trial चाहता है, तो किसी को उस table के बारे में जानना होगा।

**चरण 1: encapsulate करें।** `trialDays` एक public परिवर्तनशील field है। इसे accessors के पीछे private बनाएँ और जाँचें कि setter का उपयोग कौन करता है। इस codebase में, केवल एक support tool इसे लिखता है, extensions देने के लिए। यह एक महत्वपूर्ण खोज है: कुछ subscriptions वैध रूप से अपने plan से भिन्न हैं। एक साझा plan field अपने आप में इसे model नहीं कर सकता।

```typescript
export class Subscription {
  #trialDays: number;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly plan: Plan,
    readonly startedAt: Date,
    trialDays: number,
  ) {
    this.#trialDays = trialDays;
  }

  get trialDays(): number {
    return this.#trialDays;
  }

  set trialDays(days: number) {
    this.#trialDays = days;
  }

  // trialEndsAt and isInTrial unchanged
}
```

extension plan की trial लंबाई से एक अलग तथ्य है। इसलिए जो design निकलता है वह है: plan आधार trial लंबाई का स्वामी है, और subscription एक वैकल्पिक extension का स्वामी है। आप आधार मान को ले जाएँगे और extension को एक अलग field के रूप में प्रस्तुत करेंगे, जो इसे एक व्यवहार-संरक्षित बदलाव रखता है।

**चरण 2: लक्ष्य पर field बनाएँ।**

```typescript
export class Plan {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly monthlyPriceCents: number,
    readonly trialDays: number,
  ) {}
}
```

compiler हर उस स्थान को सूचीबद्ध करता है जहाँ एक `Plan` बनाया जाता है। signup table से मान भरें।

**चरण 3: जाँचें कि मान सहमत हैं।** reads स्विच करने से पहले, `Subscription` constructor में एक अस्थायी assertion जोड़ें और इसे परीक्षण suite और एक production data export के विरुद्ध चलाएँ।

```typescript
if (trialDays !== plan.trialDays) {
  logger.warn("trial length differs from plan", { subscriptionId: id, trialDays, planTrialDays: plan.trialDays });
}
```

यह दो प्रकार की पंक्तियों को चिह्नित करता है: support extensions वाली subscriptions (अपेक्षित) और मुट्ठी भर legacy subscriptions जो starter plan की trial के 30 दिनों से 14 में बदलने से पहले बनाई गईं। वे legacy पंक्तियाँ कारण हैं कि यह एक निर्णय का विषय है न कि एक यांत्रिक कदम। टीम data migration के दौरान उनके अंतर को एक extension के रूप में दर्ज करने का निर्णय लेती है, ताकि उनका व्यवहार न बदले।

**चरण 4: accessors को लक्ष्य पर स्विच करें।**

```typescript
export class Subscription {
  #trialExtensionDays = 0;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private readonly plan: Plan,
    readonly startedAt: Date,
    trialExtensionDays = 0,
  ) {
    this.#trialExtensionDays = trialExtensionDays;
  }

  get trialDays(): number {
    return this.plan.trialDays + this.#trialExtensionDays;
  }

  extendTrial(days: number): void {
    if (days <= 0) throw new RangeError("Extension must be positive");
    this.#trialExtensionDays += days;
  }

  get trialEndsAt(): Date {
    return new Date(this.startedAt.getTime() + this.trialDays * 86_400_000);
  }

  isInTrial(now: Date): boolean {
    return now < this.trialEndsAt;
  }
}
```

**चरण 5: पुराना field और lookup table हटाएँ।** signup प्रवाह सरल होता है:

```typescript
const team = new Plan("team", "Team", 4_900, 30);

const subscription = new Subscription(crypto.randomUUID(), "cus_8812", team, new Date("2026-06-01T00:00:00Z"));
subscription.extendTrial(7); // support grants a week
console.log(subscription.trialEndsAt.toISOString()); // 2026-07-08T00:00:00.000Z
```

database में, यह एक expand-and-contract migration था: `plans.trial_days` और `subscriptions.trial_extension_days` जोड़ें, दोनों को पुराने `subscriptions.trial_days` से backfill करें, application को नए accessors पर स्विच करें, और एक release बाद पुराना column हटाएँ।

ध्यान दें कि सामान्य setter ग़ायब हो गया। field को ले जाने ने उजागर किया कि “trial लंबाई set करें” कभी एक वास्तविक operation नहीं था; “trial बढ़ाएँ” था। यह एक सामान्य दुष्प्रभाव है: जब data अपना उचित घर पाता है, तो उस पर operations को स्पष्ट नाम मिलते हैं।

## कब उपयोग करें

- **जब एक फ़ील्ड हमेशा किसी अन्य ऑब्जेक्ट के डेटा के साथ उपयोग होता है।** इसे उस डेटा के बगल में ले जाएँ जिसके साथ यह यात्रा करता है।
- **जब एक मान बदलना कहीं और प्रतियों के अपडेट के लिए मजबूर करता है।** इसे एक बार, स्वामी में संग्रहीत करें, और दूसरों को एक संदर्भ के ज़रिए पढ़ने दें।
- **जब एक [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) ने एक फ़ंक्शन को डेटा के लिए वापस पहुँचता छोड़ दिया।** डेटा को भी ले जाएँ, ताकि फ़ंक्शन का नया घर आत्मनिर्भर हो।
- **जब आप एक क्लास को विभाजित कर रहे हैं।** [क्लास निकालें](../क्लास-निकालें/) मूव फ़ील्ड और मूव फ़ंक्शन चरणों का एक क्रम है।
- **जब इंस्टेंस में दोहराए गए मान वास्तव में एक साझा प्रॉपर्टी हैं।** उन्हें साझा ऑब्जेक्ट में ले जाएँ, यह साबित करने के बाद कि हर इंस्टेंस सहमत है।

## कब उपयोग न करें

- **जब प्रति जानबूझकर है।** एक order पंक्ति ख़रीद के समय की कीमत ठीक इसलिए संग्रहीत करती है ताकि बाद के catalog बदलाव इतिहास को फिर से न लिखें। यह एक snapshot है, एक ग़लत स्थान वाला field नहीं। इसे product में ले जाना एक bug होगा।
- **जब field एक wire format या एक public API का भाग है।** बाहरी उपभोक्ता इसके स्थान पर निर्भर करते हैं। पुराने field को एक गणना किए गए, deprecated view के रूप में रखें, या API को version करें।
- **जब instances सहमत नहीं हैं और आपने तय नहीं किया कि इसका क्या मतलब है।** एक प्रति-instance मान को एक साझा object में ले जाना हर भिन्न instance के लिए व्यवहार बदलता है। पहले अंतरों को हल करें।
- **जब source के पास लक्ष्य तक कोई विश्वसनीय path नहीं है।** अगर नए घर तक पहुँचने के लिए एक database lookup या objects की एक लंबी श्रृंखला की आवश्यकता है ([मैसेज चेन](../मैसेज-चेन/) देखें), तो चाल coupling में जितना बचाती है उससे अधिक लागत ले सकती है।
- **जब आप पहले field को encapsulate नहीं कर सकते।** दर्जनों modules से सीधे पढ़ा गया एक field, या उस serialized data से जिसे आप नियंत्रित नहीं करते, तब तक ले जाने के लिए सुरक्षित नहीं है जब तक पहुँच accessors के ज़रिए नहीं भेजी जाती।

## संबंधित पैटर्न

- [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): व्यवहार के लिए साथी चाल; fields और उनका उपयोग करने वाले functions अक्सर एक जोड़ी के रूप में चलते हैं।
- [वेरिएबल एनकैप्सुलेट करें](../वेरिएबल-एनकैप्सुलेट-करें/): आवश्यक पहला कदम जो सभी पहुँच को accessors के ज़रिए भेजता है।
- [रिकॉर्ड एनकैप्सुलेट करें](../रिकॉर्ड-एनकैप्सुलेट-करें/): सादे records और object literals के लिए वही पहला कदम।
- [क्लास निकालें](../क्लास-निकालें/): कई fields और functions को एक बार में एक नई class में ले जाता है।
- [असर्शन लाएँ](../असर्शन-लाएँ/): एक field को एक साझा object में ले जाने से पहले साबित करता है कि मान सहमत हैं।
- [डेटा क्लम्प्स](../डेटा-क्लम्प्स/): fields जो हमेशा एक साथ यात्रा करते हैं एक संकेत हैं कि उनमें से एक ग़लत स्थान पर है।
- [शॉटगन सर्जरी](../शॉटगन-सर्जरी/): दोहराया data जिसे कई स्थानों पर बदलना पड़ता है एक कारण है।
- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): downtime के बिना एक persisted field को ले जाने की deployment तकनीक।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Move Field features ले जाने पर अध्याय में दिखता है, एक field को एक साझा object में ले जाने के मामले सहित। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Move Field”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/moveField.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Move Field प्रविष्टि।
- Frederick P. Brooks Jr., *The Mythical Man-Month: Essays on Software Engineering*, वर्षगाँठ संस्करण, Addison-Wesley, 1995। इस अवलोकन का स्रोत कि data संरचनाएँ, कोड से अधिक, एक design को प्रकट करती हैं।
- Scott W. Ambler और Pramod J. Sadalage, *Refactoring Databases: Evolutionary Database Design*, Addison-Wesley, 2006। “Move Column” और schemas को सुरक्षित रूप से बदलने के लिए संक्रमण-अवधि तकनीकें।
- Danilo Sato, “ParallelChange”, martinfowler.com, 2014। चरणों में एक interface बदलने के लिए expand, migrate, और contract क्रम। <https://martinfowler.com/bliki/ParallelChange.html>
- Craig Larman, *Applying UML and Patterns*, तीसरा संस्करण, Prentice Hall, 2004। यह तय करने के लिए Information Expert सिद्धांत कि कौन सा object किस data का स्वामी है।
- Alexander Shvets, “Move Field”, Refactoring.Guru। <https://refactoring.guru/move-field>
- Wikipedia, “Database normalization”। हर तथ्य को एक बार संग्रहीत करने का relational दृष्टिकोण। <https://en.wikipedia.org/wiki/Database_normalization>
