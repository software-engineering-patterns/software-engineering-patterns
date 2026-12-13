---
title: फ़ंक्शन को कमांड से बदलें
slug: फ़ंक्शन-को-कमांड-से-बदलें
category: refactorings
kind: refactoring
summary: एक function को एक execute method वाले object में बदलें, ताकि इसके local variables fields बन जाएँ और तर्क को विभाजित, विस्तारित, पूर्ववत, या बाद में चलाया जा सके।
aliases:
  - फ़ंक्शन को कमांड से बदलें
  - मेथड को मेथड ऑब्जेक्ट से बदलें
  - मेथड ऑब्जेक्ट
  - Replace Function with Command
  - Replace Method with Method Object
  - Method Object
tags:
  - refactoring
  - functions
  - objects
  - decomposition
related:
  - कमांड-को-फ़ंक्शन-से-बदलें
  - कमांड
  - फ़ंक्शन-निकालें
  - लंबा-फ़ंक्शन
  - फ़ंक्शन-को-क्लास-में-मिलाएँ
  - चरण-को-विभाजित-करें
  - टेम्प-को-क्वेरी-से-बदलें
  - क्लोज़र
---
# फ़ंक्शन को कमांड से बदलें

## सारांश

Replace Function with Command एक function को उसकी अपनी class में ले जाता है। function के parameters constructor arguments बन जाते हैं, इसकी body एक `execute` method बन जाती है, और इसके local variables fields बन सकते हैं। Fowler ऐसे object को एक command कहते हैं। लाभ वह लचीलापन है जो एक सादे function में नहीं है: आप एक उलझी body को छोटे methods में तोड़ सकते हैं जो fields के ज़रिए state साझा करते हैं, subclasses में कदमों को override कर सकते हैं, undo जैसे operations जोड़ सकते हैं, और command को एक स्थान पर बनाकर दूसरे में चला सकते हैं। *Refactoring* के पहले संस्करण में यह Kent Beck के Method Object pattern के अनुसार Replace Method with Method Object था। इसका उलटा [कमांड को फ़ंक्शन से बदलें](../कमांड-को-फ़ंक्शन-से-बदलें/) है।

## प्रेरणा

functions सही डिफ़ॉल्ट हैं। वे सरल हैं, वे compose होते हैं, और एक पाठक वह सब देख सकता है जो अंदर जाता और बाहर आता है। Fowler स्पष्ट हैं कि आपको एक command के लिए केवल तभी हाथ बढ़ाना चाहिए जब आपको कुछ ऐसा चाहिए जो एक function नहीं दे सकता। हालाँकि वे ज़रूरतें वास्तविक हैं:

- **एक लंबा function जो [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का विरोध करता है।** एक function को विभाजित करना कठिन होने का सामान्य कारण यह है कि इसके टुकड़े कई साझा local variables पढ़ते और लिखते हैं। हर extraction को पाँच parameters और तीन return मानों की ज़रूरत होगी। एक command में, वे locals fields बन जाते हैं, और हर निकाला गया method कुछ भी पास किए बिना उन्हें पढ़ और update कर सकता है। यह *Smalltalk Best Practice Patterns* में Method Object pattern के लिए Beck का मूल कारण है।
- **पूरक operations।** एक command `execute` के साथ एक `undo` ले जा सकता है, स्वयं को उलटने के लिए आवश्यक data रख सकता है, या प्रगति की रिपोर्ट कर सकता है। एक function के पास इसे रखने के लिए कोई जगह नहीं है।
- **call से अलग एक जीवनचक्र।** आप एक command को एक स्थान पर बना सकते हैं, इसे validate कर सकते हैं, इसे एक queue में रख सकते हैं, इसे log कर सकते हैं, और इसे बाद में या कहीं और execute कर सकते हैं। तब तक parameters fields में रहते हैं।
- **inheritance के ज़रिए अनुकूलन।** कदम methods बन जाते हैं जिन्हें एक subclass override कर सकता है, जो Template Method pattern का आकार है।
- **समृद्ध configuration।** एक command चलने से पहले setters या एक builder के ज़रिए वैकल्पिक settings ले सकता है, जहाँ एक function को वैकल्पिक parameters की एक लगातार लंबी होती सूची की ज़रूरत होगी।

### यह refactoring बनाम Command pattern

Gang of Four पुस्तक से [कमांड](../कमांड/) design pattern उस object को अलग करने के लिए मौजूद है जो एक request को trigger करता है उस object से जो इसे करता है: menu items, undo stacks, job queues, macro recording। वे commands आमतौर पर `execute(): void` जैसा एक interface साझा करते हैं ताकि एक invoker उन्हें एक समान मान सके।

Replace Function with Command आकार उधार लेता है लेकिन अक्सर इसका एक संकीर्ण लक्ष्य होता है। अधिकांश समय आप इसे locals के स्थान पर fields पाने के लिए लागू करते हैं ताकि आप एक कठिन function को विघटित कर सकें। केवल एक call site, कोई invoker, और कोई undo न हो सकता है। परिणामी object को कभी-कभी एक method object या function object कहा जाता है, इसे एक पूर्ण Command pattern प्रतिभागी से अलग करने के लिए। एक बार आपके पास object है, इसे एक वास्तविक Command pattern में बढ़ाना (एक साझा interface, एक queue, या undo जोड़ना) एक छोटा कदम है, लेकिन आपको इसे उठाने की ज़रूरत नहीं है।

JavaScript और TypeScript में, [क्लोज़र](../क्लोज़र/) आपको एक तीसरा विकल्प देते हैं। एक function जो साझा variables पर बंद होने वाले आंतरिक functions का एक object return करता है साझा-locals समस्या को भी हल कर सकता है। classes अधिक स्पष्ट होती हैं जब कई कदम होते हैं, और वे state को fields की एक सूची में दृश्य बनाती हैं।

## प्रक्रिया

1. **function के लिए एक ख़ाली class बनाएँ।** इसका नाम function के अनुसार या उसके अनुसार रखें जिसकी यह गणना करता है, उदाहरण के लिए `CommissionCalculation` या `CommissionCalculator`।
2. **function को class में ले जाने के लिए [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) का उपयोग करें।** मूल function को अंत तक एक forwarding function के रूप में रखें, ताकि callers को अभी बदलने की ज़रूरत न हो। method का नाम उस परंपरा के अनुसार रखें जिसका आपकी टीम commands के लिए उपयोग करती है: `execute`, `run`, `call`, या `calculate` जैसा कुछ domain-विशिष्ट।
3. **हर parameter को constructor में set एक field बनाने पर विचार करें।** वे parameters जिनकी हर कदम को ज़रूरत है constructor में होने चाहिए। अगर command को configure और फिर execute करने के लिए है, तो constructor में केवल आवश्यक data रखें।
4. **परीक्षण चलाएँ।** व्यवहार नहीं बदला है; केवल आकार बदला है।
5. **local variables को एक-एक करके fields में बदलें,** जहाँ ऐसा करना extraction में मदद करता है। फिर `execute` के टुकड़ों पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का उपयोग करें, जो अब उन fields को सीधे पढ़ और लिख सकते हैं। हर extraction के बाद परीक्षण चलाएँ।
6. **forwarding function पर निर्णय लें।** इसे रखें अगर callers को class के बारे में नहीं जानना चाहिए, या इसे inline करें अगर उन्हें command रखने से लाभ होता है।

locals को fields में बदलना सुविधा के लिए स्पष्ट data प्रवाह का व्यापार करता है। यह केवल उन variables के लिए करें जिनकी कई निकाले गए methods को ज़रूरत है। एक field जिसका केवल एक method उपयोग करता है उस method के अंदर एक local रहना चाहिए।

## उदाहरण

एक sales संगठन मासिक commissions का भुगतान करता है। गणना छोटी शुरू हुई और वर्षों में नियम विकसित किए: tiered दरें, नए accounts के लिए एक bonus, refunds के लिए clawbacks, और एक सीमा।

```typescript
interface Sale {
  id: string;
  amountCents: number;
  accountIsNew: boolean;
  refundedCents: number;
}

interface CommissionPlan {
  tiers: { upToCents: number; rate: number }[]; // ascending; last tier upToCents = Infinity
  newAccountBonusCents: number;
  capCents: number;
}

export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  let netRevenue = 0;
  let newAccounts = 0;
  let clawback = 0;
  for (const sale of sales) {
    netRevenue += sale.amountCents - sale.refundedCents;
    if (sale.accountIsNew && sale.refundedCents === 0) newAccounts++;
    if (sale.refundedCents > 0 && sale.accountIsNew) clawback += plan.newAccountBonusCents / 2;
  }

  let commission = 0;
  let previousCap = 0;
  for (const tier of plan.tiers) {
    if (netRevenue <= previousCap) break;
    const inTier = Math.min(netRevenue, tier.upToCents) - previousCap;
    commission += inTier * tier.rate;
    previousCap = tier.upToCents;
  }

  commission += newAccounts * plan.newAccountBonusCents;
  commission -= clawback;
  commission = Math.max(0, Math.min(commission, plan.capCents));
  return Math.round(commission);
}
```

payroll टीम अब एक statement चाहती है जो हर घटक (tiered commission, bonus, clawback, और क्या सीमा लागू हुई) दिखाए ताकि reps देख सकें कि उन्हें जो मिला वह क्यों मिला। हर घटक के लिए functions निकालना अजीब है: `netRevenue`, `newAccounts`, और `clawback` एक loop द्वारा उत्पन्न होते हैं और कई स्थानों पर उपभोग होते हैं। हर निकाले गए function को उनमें से कई को अंदर पास करने की ज़रूरत होगी, और statement को उन सभी को बाहर return करने की ज़रूरत होगी।

**चरण 1 से 4: function को एक forwarding function के साथ एक class में ले जाएँ।**

```typescript
export class CommissionCalculation {
  constructor(
    private readonly sales: readonly Sale[],
    private readonly plan: CommissionPlan,
  ) {}

  execute(): number {
    const { sales, plan } = this;
    let netRevenue = 0;
    let newAccounts = 0;
    let clawback = 0;
    for (const sale of sales) {
      netRevenue += sale.amountCents - sale.refundedCents;
      if (sale.accountIsNew && sale.refundedCents === 0) newAccounts++;
      if (sale.refundedCents > 0 && sale.accountIsNew) clawback += plan.newAccountBonusCents / 2;
    }
    let commission = 0;
    let previousCap = 0;
    for (const tier of plan.tiers) {
      if (netRevenue <= previousCap) break;
      commission += (Math.min(netRevenue, tier.upToCents) - previousCap) * tier.rate;
      previousCap = tier.upToCents;
    }
    commission += newAccounts * plan.newAccountBonusCents - clawback;
    return Math.round(Math.max(0, Math.min(commission, plan.capCents)));
  }
}

export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  return new CommissionCalculation(sales, plan).execute();
}
```

**चरण 5: साझा locals को fields में बदलें, फिर निकालें।** योग एक बार गणना किए गए fields बन जाते हैं; हर नियम एक छोटा method बन जाता है जो उन्हें पढ़ता है।

```typescript
export interface CommissionStatement {
  netRevenueCents: number;
  tieredCents: number;
  bonusCents: number;
  clawbackCents: number;
  capped: boolean;
  payoutCents: number;
}

export class CommissionCalculation {
  private netRevenue = 0;
  private newAccounts = 0;
  private clawback = 0;

  constructor(
    private readonly sales: readonly Sale[],
    private readonly plan: CommissionPlan,
  ) {}

  execute(): CommissionStatement {
    this.summarizeSales();
    const tiered = this.tieredCommission();
    const bonus = this.newAccounts * this.plan.newAccountBonusCents;
    const uncapped = tiered + bonus - this.clawback;
    const payout = Math.max(0, Math.min(uncapped, this.plan.capCents));
    return {
      netRevenueCents: this.netRevenue,
      tieredCents: Math.round(tiered),
      bonusCents: bonus,
      clawbackCents: this.clawback,
      capped: uncapped > this.plan.capCents,
      payoutCents: Math.round(payout),
    };
  }

  private summarizeSales(): void {
    for (const sale of this.sales) {
      this.netRevenue += sale.amountCents - sale.refundedCents;
      if (!sale.accountIsNew) continue;
      if (sale.refundedCents === 0) this.newAccounts++;
      else this.clawback += this.plan.newAccountBonusCents / 2;
    }
  }

  protected tieredCommission(): number {
    let commission = 0;
    let floor = 0;
    for (const tier of this.plan.tiers) {
      if (this.netRevenue <= floor) break;
      commission += (Math.min(this.netRevenue, tier.upToCents) - floor) * tier.rate;
      floor = tier.upToCents;
    }
    return commission;
  }
}
```

उपयोग स्वाभाविक रूप से पढ़ता है, और पुराना function उन callers के लिए रहता है जो केवल संख्या चाहते हैं:

```typescript
export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  return new CommissionCalculation(sales, plan).execute().payoutCents;
}

const plan: CommissionPlan = {
  tiers: [
    { upToCents: 5_000_000, rate: 0.05 },
    { upToCents: Infinity, rate: 0.08 },
  ],
  newAccountBonusCents: 50_000,
  capCents: 1_500_000,
};

const statement = new CommissionCalculation(marchSales, plan).execute();
console.table(statement);
```

दो विवरण इस संस्करण को सुरक्षित बनाते हैं। पहला, `execute` को प्रति instance एक बार call किया जाना चाहिए, क्योंकि `summarizeSales` fields में संचित करता है। कई टीमें इसे command बनाकर और एक अकेले expression में execute करके लागू करती हैं, जैसा ऊपर, या एक flag के साथ रक्षा करके जो एक दूसरी call पर throw करता है। दूसरा, `tieredCommission` `protected` है, इसलिए एक `PartnerCommissionCalculation` subclass बाक़ी सब कुछ का पुन: उपयोग करते हुए channel partners के लिए tier तर्क को override कर सकता है। उस प्रकार की भिन्नता को function संस्करण में एक callback parameter या एक flag की ज़रूरत होती।

एक बार धूल बैठ जाए, जाँचें कि क्या आपको अभी भी class की ज़रूरत है। अगर एकमात्र लाभ statement था, तो आप अब [चरण को विभाजित करें](../चरण-को-विभाजित-करें/) के साथ काम को एक शुद्ध `summarize(sales)` में विभाजित कर सकते हैं जो योग return करता है और एक शुद्ध `commissionFrom(summary, plan)`, और फिर [कमांड को फ़ंक्शन से बदलें](../कमांड-को-फ़ंक्शन-से-बदलें/) लागू कर सकते हैं। command विघटन के लिए एक उपयोगी मचान था; इसे अंतिम design होने की ज़रूरत नहीं है।

## कब उपयोग करें

- **जब एक लंबा फ़ंक्शन साझा लोकल वेरिएबल्स के कारण एक्सट्रैक्शन का विरोध करता है।** उन लोकल्स को फ़ील्ड्स में बदलना आपको स्वतंत्र रूप से निकालने देता है।
- **जब आपको कॉल करने से परे ऑपरेशनों की ज़रूरत है,** जैसे अनडू, प्रगति रिपोर्टिंग, या एक ऑडिट लॉग के लिए कार्य का वर्णन।
- **जब निर्माण और निष्पादन अलग समय या स्थानों पर होते हैं।** कतारबद्ध जॉब्स, निर्धारित कार्य, और पुनः प्रयास योग्य ऑपरेशन एक ऐसे ऑब्जेक्ट से लाभान्वित होते हैं जो अपने पैरामीटर रखता है।
- **जब कदमों को सबक्लास के अनुसार भिन्न होना चाहिए।** ओवरराइड योग्य कदमों वाला एक कमांड फ़्लैग पैरामीटर्स के बिना भिन्नताओं का समर्थन करता है।
- **जब फ़ंक्शन की कई वैकल्पिक सेटिंग्स हैं।** एक कमांड को निष्पादित करने से पहले कॉन्फ़िगर करना एक दर्जन वैकल्पिक पैरामीटर्स से स्पष्ट हो सकता है।

## कब उपयोग न करें

- **जब एक function पर्याप्त है।** अधिकांश functions को objects होने की ज़रूरत नहीं है। एक command एक class, एक constructor, परिवर्तनशील fields, और एक “एक बार execute करें” नियम जोड़ता है। Fowler डिफ़ॉल्ट रूप से functions की सिफ़ारिश करते हैं और commands केवल तब जब उनकी अतिरिक्त क्षमता उस जटिलता की कीमत चुकाती है।
- **जब साझा state को इसके बजाय एक छोटे record के रूप में पास किया जा सकता है।** अगर extraction का विरोध करने वाले locals एक साथ गणना किए गए दो या तीन मान हैं, तो एक function निकालें जो उन्हें एक object के रूप में return करता है, या [चरण को विभाजित करें](../चरण-को-विभाजित-करें/) लागू करें। यह data प्रवाह को स्पष्ट रखता है।
- **जब कई functions data साझा करते हैं, बजाय एक function के locals साझा करने के।** यह [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/) है: साझा data पर संबंधित operations को समूहित करने वाली एक class, बजाय एक object में बदले गए एक operation के।
- **जब आप concurrency सुरक्षा चाहते हैं और command साझा होगा।** एक command जो मध्यवर्ती परिणामों को fields में संग्रहीत करता है दो बार या समवर्ती रूप से execute करने के लिए सुरक्षित नहीं है। प्रति execution एक नया instance बनाएँ।
- **जब भाषा एक हल्का उपकरण प्रदान करती है जिसका आप पहले से उपयोग करते हैं।** functional TypeScript कोड में, एक closure या pure functions का एक छोटा module कम औपचारिकता के साथ वही विघटन व्यक्त कर सकता है।

## उलटी रीफ़ैक्टरिंग

[कमांड को फ़ंक्शन से बदलें](../कमांड-को-फ़ंक्शन-से-बदलें/) उलटा है। इसे लागू करें जब एक command की अतिरिक्त क्षमताओं का अब उपयोग नहीं होता: इसका एक caller है, यह तुरंत execute होता है, इसका कोई undo नहीं है, और यह subclassed नहीं है। इसे वापस एक function में समेटना class, fields, और “execute को ठीक एक बार call करें” नियम को हटाता है। कई command classes अपना जीवन इसी तरह समाप्त करती हैं जब उनके द्वारा सक्षम किया गया विघटन और सरल हो गया हो।

## संबंधित पैटर्न

- [कमांड को फ़ंक्शन से बदलें](../कमांड-को-फ़ंक्शन-से-बदलें/): उलटा; एक command को समेटें जिसे अब एक object होने की ज़रूरत नहीं है।
- [कमांड](../कमांड/): वह design pattern जिसके लिए यह refactoring कच्चा माल उत्पन्न करती है; वहाँ पहुँचने के लिए एक साझा interface, एक invoker, और undo जोड़ें।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): वह refactoring जिसे यह सबसे अधिक बार सक्षम करती है, एक बार locals fields बन गए हों।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): वह code smell जो आमतौर पर बदलाव को प्रेरित करती है।
- [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/): साझा data के चारों ओर कई functions को समूहित करता है; यह refactoring एक function को एक object में बदलती है।
- [चरण को विभाजित करें](../चरण-को-विभाजित-करें/): एक विकल्प जो चरणों के बीच एक मध्यवर्ती data संरचना पास करके data प्रवाह को स्पष्ट रखता है।
- [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/): अस्थायी variables को methods में बदलता है, जो एक command के अंदर विशेष रूप से अच्छा काम करता है।
- [क्लोज़र](../क्लोज़र/): एक class के बिना आंतरिक functions के बीच state साझा करने का functional तरीका।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 11, “Refactoring APIs”, Replace Function with Command और इसका उलटा, Replace Command with Function, प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Function with Command”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceFunctionWithCommand.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Replace Method with Method Object।
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997। Method Object pattern, इस refactoring का स्रोत।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Command और Template Method patterns।
- Alexander Shvets, “Replace Method with Method Object”, Refactoring.Guru। <https://refactoring.guru/replace-method-with-method-object>
- Wikipedia, “Command pattern”। <https://en.wikipedia.org/wiki/Command_pattern>
- Wikipedia, “Function object”। <https://en.wikipedia.org/wiki/Function_object>
