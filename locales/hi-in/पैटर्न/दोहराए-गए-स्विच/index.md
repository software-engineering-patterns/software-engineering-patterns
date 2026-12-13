---
title: दोहराए गए स्विच
slug: दोहराए-गए-स्विच
category: code-smells
kind: code-smell
summary: एक ही type code पर वही switch या if-else श्रृंखला कई स्थानों पर दिखती है, इसलिए एक मामला जोड़ने का मतलब हर प्रति को खोजना और संपादित करना है।
aliases:
  - दोहराए गए स्विच
  - बार-बार स्विच
  - स्विच कथन
  - Repeated Switches
  - Switch Statements
tags:
  - refactoring
  - conditionals
  - polymorphism
  - object-oriented-design
related:
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - शॉटगन-सर्जरी
  - कंडीशनल-जटिलता
  - स्ट्रैटेजी
  - स्टेट
  - विज़िटर
  - ओपन-क्लोज़्ड-सिद्धांत
  - बीजगणितीय-डेटा-टाइप
---
# दोहराए गए स्विच

## सारांश

Repeated Switches एक ही conditional के बार-बार दिखने की smell है: pricing में `plan.tier` पर एक `switch`, seat सीमाओं में दूसरा, feature जाँचों में दूसरा, billing email में दूसरा। हर एक उसका भाग encode करता है जिसका एक tier मतलब है, इसलिए एक नया tier जोड़ने का मतलब हर switch खोजना और एक मामला जोड़ना है, और एक भूलना एक bug उत्पन्न करता है। एक अकेला switch ठीक है। smell दोहराव है। सामान्य इलाज दोहराए conditionals को [polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) से, या प्रति-मामला व्यवहार की एक table से बदलना है, ताकि हर मामला एक स्थान पर परिभाषित हो।

smell को Fowler की *Refactoring* (1999) के पहले संस्करण में Switch Statements कहा गया, जिसने सामान्य रूप से switch कथनों को संदेह से देखा। दूसरे संस्करण (2018) ने इसका नाम Repeated Switches रखा और इसे संकीर्ण किया: एक अकेला, अच्छी तरह रखा switch एक smell नहीं है; कोड में दोहराया गया वही switching तर्क है।

## लक्षण

- एक type code (`"enterprise"`, `PlanTier.Team`, `case 3:`) के लिए खोजना कई files में hits लौटाता है, हर एक एक `switch` या एक `if`/`else if` श्रृंखला के अंदर।
- श्रृंखलाएँ मामलों का वही set सूचीबद्ध करती हैं, उसी या अलग क्रमों में, कभी-कभी एक `default` के साथ जो चुपचाप उन मामलों को संभालता है जिनके बारे में किसी ने नहीं सोचा।
- एक variant जोड़ने के लिए एक checklist चाहिए (“इसे price switch, limits switch, feature gate, label, export में जोड़ें”) और checklist कभी-कभी ग़लत होती है।
- एक bug रिपोर्ट ऐसी पढ़ती है “नया plan X को छोड़कर हर जगह काम करता है”, जहाँ X वह switch है जिसे किसी ने छोड़ा।
- एक `default` branch run time पर “unknown tier” throw करता है, जो यह है कि आप production में एक छूटे मामले की खोज कैसे करते हैं।
- मामले एक साथ कई संबंधित तरीकों से भिन्न होते हैं: एक कीमत, एक सीमा, एक label, एक नीति। अंतरों का वह बंडल एक type है जिसका नाम नहीं रखा गया।

## यह नुकसानदेह क्यों है

Repeated Switches [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) का एक विशेष, बहुत सामान्य रूप है। एक variant का क्या मतलब है इसका ज्ञान इसका उल्लेख करने वाले हर switch में बिखरा है।

- **एक मामला जोड़ना महँगा और जोखिम भरा है।** हर switch संपादित करने का एक स्थान है, और एक `string` पर एक सादे `switch` में कुछ भी आपको नहीं बताता कि आपने एक छोड़ा। [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/) का सबसे व्यावहारिक तरीके से उल्लंघन होता है: सिस्टम का विस्तार करने का मतलब कई मौजूदा functions को संशोधित करना है।
- **defaults ग़लतियाँ छिपाते हैं।** एक `default:` branch जो एक उचित मान लौटाता है एक छूटे मामले को एक error के बजाय ग़लत व्यवहार में बदलता है। एक नया “business” plan चुपचाप मुफ़्त plan की seat सीमा पाता है।
- **तर्क दोहराया जाता है।** switches अक्सर संरचना साझा करते हैं, और एक पर लागू सुधार दूसरों पर लागू नहीं होते।
- **अवधारणा अदृश्य है।** “एक enterprise plan में क्या शामिल है?” का कोड में कोई एक उत्तर नहीं। आपको हर switch पढ़ना होगा और इसे अपने दिमाग़ में इकट्ठा करना होगा।
- **परीक्षण बिखरा है।** हर switch को प्रति मामला अपने परीक्षण चाहिए, और एक variant का समग्र रूप से परीक्षण करने का कोई स्वाभाविक स्थान नहीं।

## कारण

- **types के बजाय type codes।** एक string या enum field व्यवहार चलाता है, और उस व्यवहार की ज़रूरत वाला हर module field पर switch करता है। यह आमतौर पर [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) के रूप में शुरू होता है।
- **प्रक्रियात्मक विघटन।** operations के आसपास व्यवस्थित कोड (एक pricing module, एक limits module, एक email module) स्वाभाविक रूप से प्रति operation एक switch उगाता है।
- **क्रमिक features।** पहला switch सही निर्णय था। दूसरा पहले से कॉपी किया गया। पाँचवें तक, pattern architecture बन गया है।
- **class hierarchies का डर।** गहरी inheritance से जले developers polymorphism से पूरी तरह बचते हैं, जहाँ यह अच्छी तरह फ़िट होता है वहाँ भी।
- **टीमों के बीच सीमाएँ।** हर टीम स्वामी टीम से type में व्यवहार जोड़ने के लिए कहने के बजाय एक साझा type code पर अपना conditional जोड़ती है।

## उदाहरण

एक software-as-a-service product तीन subscription tiers बेचता है। tier एक string है, और चार modules उस पर switch करते हैं।

```typescript
type Tier = "free" | "team" | "enterprise";

interface Subscription { tier: Tier; seats: number }

// billing/pricing.ts
export function monthlyPriceCents(sub: Subscription): number {
  switch (sub.tier) {
    case "free": return 0;
    case "team": return 1_200 * sub.seats;
    case "enterprise": return Math.max(50_000, 2_500 * sub.seats);
    default: return 0;
  }
}

// accounts/limits.ts
export function seatLimit(tier: Tier): number {
  if (tier === "team") return 50;
  if (tier === "enterprise") return Number.POSITIVE_INFINITY;
  return 3;
}

// auth/sso.ts
export function canUseSingleSignOn(tier: Tier): boolean {
  return tier === "enterprise";
}

// web/labels.ts
export function tierLabel(tier: Tier): string {
  switch (tier) {
    case "free": return "Free";
    case "team": return "Team";
    case "enterprise": return "Enterprise";
    default: return "Unknown";
  }
}
```

business एक “business” tier जोड़ता है: $20 प्रति seat, 250 seats तक, single sign-on के साथ। `Tier` union का विस्तार करना कुछ भी compile में विफल नहीं करता, क्योंकि हर function में एक `default`, एक अंतर्निहित fallthrough, या एक समानता जाँच है जो बस `false` लौटाती है। एक नया business ग्राहक $0 का भुगतान करेगा, 3 seats पाएगा, कोई single sign-on नहीं, और header में “Unknown” देखेगा। एक बदलाव से चार bugs।

TypeScript में दो अच्छे इलाज हैं। object-oriented वाला [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) लागू करता है: हर tier एक object बन जाता है जो अपने बारे में सभी प्रश्नों का उत्तर देता है, और एक अकेला lookup इसे बनाता है।

```typescript
interface TierPolicy {
  readonly label: string;
  readonly seatLimit: number;
  readonly singleSignOn: boolean;
  monthlyPriceCents(seats: number): number;
}

const TIERS = {
  free: { label: "Free", seatLimit: 3, singleSignOn: false, monthlyPriceCents: () => 0 },
  team: { label: "Team", seatLimit: 50, singleSignOn: false, monthlyPriceCents: (seats) => 1_200 * seats },
  business: { label: "Business", seatLimit: 250, singleSignOn: true, monthlyPriceCents: (seats) => 2_000 * seats },
  enterprise: {
    label: "Enterprise",
    seatLimit: Number.POSITIVE_INFINITY,
    singleSignOn: true,
    monthlyPriceCents: (seats) => Math.max(50_000, 2_500 * seats),
  },
} satisfies Record<string, TierPolicy>;

export type Tier = keyof typeof TIERS;

export class Subscription {
  constructor(readonly tier: Tier, readonly seats: number) {
    if (seats > this.policy.seatLimit) throw new Error(`${this.policy.label} allows at most ${this.policy.seatLimit} seats`);
  }

  private get policy(): TierPolicy {
    return TIERS[this.tier]; // the one place that dispatches on the tier
  }

  get monthlyPriceCents(): number { return this.policy.monthlyPriceCents(this.seats); }
  get label(): string { return this.policy.label; }
  get canUseSingleSignOn(): boolean { return this.policy.singleSignOn; }
}

// Usage
const acme = new Subscription("business", 40);
console.log(acme.label, acme.monthlyPriceCents, acme.canUseSingleSignOn); // Business 80000 true
```

अब एक tier एक स्थान पर परिभाषित है, और `satisfies Record<string, TierPolicy>` का मतलब है कि एक नया tier जो अपनी seat सीमा या कीमत भूल जाता है एक compile error है। उपभोक्ता switch करने के बजाय subscription से पूछते हैं। जब प्रति-tier व्यवहार समृद्ध होता है (अलग proration नियम, अलग trial handling), सादे objects `TierPolicy` लागू करने वाली classes बन सकते हैं, जो पाठ्यपुस्तक [स्ट्रैटेजी](../स्ट्रैटेजी/) व्यवस्था है।

functional इलाज switches रखता है लेकिन उन्हें सुरक्षित बनाता है। TypeScript एक [tagged union](https://en.wikipedia.org/wiki/Tagged_union) पर exhaustiveness जाँचता है जब आप `default` हटाते हैं और बचे मान को `never` को असाइन करते हैं:

```typescript
function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${String(value)}`);
}

export function tierLabel(tier: "free" | "team" | "business" | "enterprise"): string {
  switch (tier) {
    case "free": return "Free";
    case "team": return "Team";
    case "business": return "Business";
    case "enterprise": return "Enterprise";
    default: return assertNever(tier); // compile error here if a case is missing
  }
}
```

यह हर भूले मामले को एक compile error में बदलता है, जो अधिकांश जोखिम हटाता है। यह बिखराव नहीं हटाता: आप अभी भी हर switch पर जाते हैं। दोनों इलाजों के बीच यह पूछकर चुनें कि कौन सा अक्ष अधिक बार बदलता है। यह समझौता [expression problem](https://en.wikipedia.org/wiki/Expression_problem) के रूप में जाना जाता है। अगर आप नए operations की तुलना में नए variants अधिक बार जोड़ते हैं, तो प्रति variant व्यवहार इकट्ठा करें (polymorphism, नीति tables)। अगर आप नए variants की तुलना में नए operations अधिक बार जोड़ते हैं, जैसे एक compiler में एक abstract syntax tree के साथ, तो operations को एक साथ रखें और exhaustive switches या [विज़िटर](../विज़िटर/) pattern का उपयोग करें।

## मददगार रीफ़ैक्टरिंग

- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): प्राथमिक इलाज। प्रति मामला एक type बनाएँ और हर branch को संबंधित type में ले जाएँ।
- [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/): एक प्रारंभिक कदम जब type code एक मौजूदा class पर रहता है।
- [कंडीशनल लॉजिक को स्ट्रैटेजी से बदलें](../कंडीशनल-लॉजिक-को-स्ट्रैटेजी-से-बदलें/): Joshua Kerievsky का variant, जो भिन्न तर्क को subclasses के बजाय strategy objects में ले जाता है, उपयोगी जब host class की पहले से एक superclass है या variant run time पर बदल सकता है।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): पहले string या enum code को एक object में बदलें, जो व्यवहार को कहीं जाने के लिए देता है।
- [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/): जब दोहराई branches में से एक एक विशेष मान (जैसे एक लापता ग्राहक) के लिए जाँच है, तो उस मान को अपना object दें।
- [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/): अगर आप एक class hierarchy पर नीतियों की एक table पसंद करते हैं तो प्रति-मामला functions को एक स्थान पर इकट्ठा करें।

## कब उपयोग करें

ये वे स्थितियाँ हैं जहाँ smell सहना एक उचित विकल्प है।

- स्विच एक बार दिखता है। एक फ़ैक्टरी में एक अकेला स्विच जो एक कोड को एक ऑब्जेक्ट पर मैप करता है एक पॉलीमॉर्फ़िक दुनिया में प्रवेश करने का मानक तरीका है; रॉबर्ट सी. मार्टिन की *Clean Code* वही छूट देती है।
- मामलों का सेट बंद और स्थिर है, ऑपरेशन अक्सर बदलते हैं, और स्विच कंपाइल-समय जाँच के साथ संपूर्ण हैं। यह एक्सप्रेशन प्रॉब्लम का फ़ंक्शनल पक्ष है, और यह एक स्मेल के बजाय एक जानबूझकर डिज़ाइन है।
- स्विच एक सीमा पर है, बाहरी कोड (एचटीटीपी स्टेटस कोड, संदेश टाइप, डेटाबेस एनम) को आपके अपने टाइप में अनुवाद करता है। एक सीमा पर मैपिंग कोड से स्विच करने की अपेक्षा है।
- दो मामले हैं और उनके बढ़ने की संभावना नहीं। एक बूलियन फ़्लैग पर एक अकेले `if` को एक क्लास पदानुक्रम से बदलना अति-इंजीनियरिंग है।

## कब उपयोग न करें

ये वे स्थितियाँ हैं जहाँ आपको smell के साथ जीने के बजाय इसे ठीक करना चाहिए।

- उसी type code पर तीन या अधिक स्थानों पर switch किया जाता है, और साल में कई बार नए मामले जोड़े जाते हैं।
- एक छूटे मामले ने पहले ही एक production bug पैदा किया है, विशेष रूप से एक `default` branch द्वारा छिपाया गया।
- मामले संबंधित तरीकों के एक बंडल (कीमत, सीमाएँ, labels, permissions) में भिन्न होते हैं जो मिलकर एक अवधारणा का वर्णन करते हैं।
- type code के स्वामी के अलावा अन्य टीमें इस पर अपने switches जोड़ रही हैं।
- switches में कोई exhaustiveness जाँच नहीं है और उन्हें आसानी से कोई नहीं दी जा सकती।

## संबंधित पैटर्न

- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): वह refactoring जो smell को हल करती है।
- [शॉटगन सर्जरी](../शॉटगन-सर्जरी/): व्यापक smell; दोहराए switches इसके सबसे सामान्य कारणों में से हैं।
- [कंडीशनल जटिलता](../कंडीशनल-जटिलता/): एक अकेले conditional के बारे में Kerievsky की smell जो बड़ा और उलझा हो गया है। Repeated Switches उसी conditional के दोहराए जाने के बारे में है; Conditional Complexity एक conditional के बहुत जटिल होने के बारे में है। दोनों अक्सर [स्ट्रैटेजी](../स्ट्रैटेजी/) की ओर ले जाते हैं।
- [स्ट्रैटेजी](../स्ट्रैटेजी/) और [स्टेट](../स्टेट/): switches को बदलने के लिए सबसे अधिक बार प्रस्तुत patterns, इस पर निर्भर करते हुए कि variant एक बार चुना जाता है या एक object के जीवनकाल में बदलता है।
- [विज़िटर](../विज़िटर/): operations को एक साथ रखने का object-oriented तरीका जब variants स्थिर हैं और operations नहीं।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): exhaustive matching के साथ बंद unions, functional विकल्प जो दोहराए switches को सुरक्षित बनाता है।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): वह सिद्धांत जिसका दोहराए switches उल्लंघन करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, Kent Beck के योगदान के साथ, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code”। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ, *Refactoring: Improving the Design of Existing Code*, Addison-Wesley, 1999। “Switch Statements” smell।
- Martin Fowler, “Replace Conditional with Polymorphism”, refactoring catalog। <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। <https://www.informit.com/store/refactoring-to-patterns-9780321213358>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। अध्याय 3 switch कथनों पर चर्चा करता है।
- Philip Wadler, “The Expression Problem”, Java Genericity mailing list को email, 1998। Wikipedia, “Expression problem” भी देखें। <https://en.wikipedia.org/wiki/Expression_problem>
- TypeScript Handbook, “Narrowing”, `never` के साथ exhaustiveness जाँच सहित। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003। <https://www.informit.com/store/refactoring-workbook-9780321109293>
