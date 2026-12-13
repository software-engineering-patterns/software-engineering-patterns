---
title: कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें
slug: कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
category: refactorings
kind: refactoring
summary: एक type पर switch करने वाले conditional की हर branch को अपनी class में ले जाएँ, और भाषा के dynamic dispatch को सही व्यवहार चुनने दें।
aliases:
  - कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें
  - Replace Conditional with Polymorphism
tags:
  - refactoring
  - conditionals
  - polymorphism
  - object-oriented-design
related:
  - दोहराए-गए-स्विच
  - टाइप-कोड-को-सबक्लास-से-बदलें
  - कंडीशनल-लॉजिक-को-स्ट्रैटेजी-से-बदलें
  - स्पेशल-केस-लाएँ
  - स्ट्रैटेजी
  - स्टेट
  - कंडीशनल-को-विघटित-करें
  - ओपन-क्लोज़्ड-सिद्धांत
---
# कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें

## सारांश

Replace Conditional with Polymorphism एक `switch` या `if`/`else` श्रृंखला लेता है जो उस चीज़ के प्रकार के आधार पर व्यवहार चुनती है जिसे यह देख रही है, और हर branch को एक class (या object) में ले जाता है जो उस प्रकार का प्रतिनिधित्व करती है। मूल conditional एक अकेला method call बन जाता है, और [dynamic dispatch](https://en.wikipedia.org/wiki/Dynamic_dispatch) आपके लिए branch चुनता है। यह Martin Fowler की *Refactoring* के “Simplifying Conditional Logic” अध्याय की refactorings में से एक है, और यह कई स्थानों पर दोहराई गई एक ही type जाँच का क्लासिक इलाज है।

## प्रेरणा

एक type पर एक अकेला `switch` शायद ही कभी एक समस्या है। आप इसे एक बार पढ़ते हैं, आप हर मामला देखते हैं, और आप आगे बढ़ते हैं। परेशानी तब शुरू होती है जब वही switch एक codebase में तीन, पाँच, दस बार दिखता है: एक कीमत की गणना के लिए, एक सीमा तय करने के लिए, एक label render करने के लिए, एक support queue चुनने के लिए। हर switch इसका एक टुकड़ा encode करता है कि एक “pro plan” या एक “freight shipment” होने का क्या मतलब है, और वह ज्ञान बिखरा हुआ है। एक नया प्रकार जोड़ने का मतलब हर switch को खोजना है, और जिसे आप छोड़ देते हैं वह production में एक bug बन जाता है। Fowler इस smell को [दोहराए गए स्विच](../दोहराए-गए-स्विच/) नाम देते हैं, और यह [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) का एक विशिष्ट, दर्दनाक रूप है।

[Polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) इसे पलट देता है। कई functions के बजाय जिनमें से हर एक हर प्रकार के बारे में जानता है, आपको प्रति प्रकार एक class मिलती है जो अपने बारे में सब कुछ जानती है। एक प्रकार जोड़ने का मतलब एक class जोड़ना है। एक प्रकार के व्यवहार को बदलने का मतलब एक file संपादित करना है। यह एक अकेली refactoring के पैमाने पर [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/) है: प्रकारों का set विस्तार के लिए खुला हो जाता है जबकि calling कोड बंद रहता है।

Fowler एक दूसरे, शांत उपयोग की ओर भी इशारा करते हैं। कभी-कभी आपके पास भिन्नताओं के साथ एक आधार व्यवहार होता है: अधिकांश मामले एक ही काम करते हैं, और कुछ कुछ विशेष करते हैं। साझा व्यवहार को एक superclass में रखें और subclasses को केवल वह override करने दें जो भिन्न है। वह conditional जो पहले कहता था “अगर यह इन विशेष मामलों में से एक है, तो इसके बजाय यह करें” overrides में ग़ायब हो जाता है।

संकेत कि यह refactoring फ़ायदेमंद होगी:

- वही `switch (x.type)` या `if (x.kind === ...)` श्रृंखला एक से अधिक function में दिखती है।
- हर branch कई पंक्तियों लंबी है, इसलिए conditional वास्तविक तर्क को छिपाता है।
- नए प्रकार नियमित रूप से आते हैं, और हर जोड़ कई files को छूता है।
- एक प्रकार के परीक्षण टूटते रहते हैं जब कोई दूसरे की branch संपादित करता है।

## प्रक्रिया

Fowler के कदम, TypeScript के अनुकूल। हर कदम के बाद परीक्षण चलाएँ।

1. **सुनिश्चित करें कि व्यवहार टाँगने के लिए कुछ है।** अगर type एक सादे record पर एक string या enum field है, तो पहले प्रति प्रकार एक class बनाएँ, आमतौर पर [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) के साथ। अगर record व्यापक रूप से साझा है और एक class नहीं बन सकता, तो इसे एक नई class में लपेटें।
2. **एक factory बनाएँ जो हर प्रकार के लिए सही instance return करती है।** यह एकमात्र स्थान है जो अभी भी type पर switch करता है। [कंस्ट्रक्टर को फ़ैक्टरी फ़ंक्शन से बदलें](../कंस्ट्रक्टर-को-फ़ैक्टरी-फ़ंक्शन-से-बदलें/) चाल का वर्णन करता है।
3. **calling कोड को factory से होकर जाने के लिए बदलें।** callers अब सही class का एक instance रखते हैं, भले ही हर class का अभी भी वही व्यवहार है।
4. **conditional वाले function को आधार class पर ले जाएँ।** अगर conditional एक बड़े function का केवल भाग है, तो पहले [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का उपयोग करें ताकि conditional अकेला खड़ा हो।
5. **एक subclass चुनें और method को उस subclass की branch की एक प्रति से override करें।** type field के बजाय `this` का उपयोग करने के लिए body समायोजित करें। परीक्षण चलाएँ।
6. **हर branch के लिए दोहराएँ।** हर एक के बाद, आप branch को अंत तक मृत कोड के रूप में आधार method में छोड़ सकते हैं, या किसी छूटे dispatch को पकड़ने के लिए इसे एक throw से बदल सकते हैं।
7. **डिफ़ॉल्ट मामले को आधार class में छोड़ें, या method को abstract बनाएँ।** अगर हर प्रकार अब method को override करता है, तो इसे `abstract` घोषित करें ताकि compiler भविष्य के प्रकारों को इसे लागू करने के लिए मजबूर करे।
8. **उसी type पर switch करने वाले हर function के लिए दोहराएँ।** हर एक hierarchy पर एक method बन जाता है।

जब conditional कुछ अपवादों के साथ एक आधार व्यवहार का वर्णन करता है, तो कदम वही हैं, लेकिन आधार class साझा तर्क रखती है और केवल अपवादों को overrides मिलते हैं।

## उदाहरण

एक software-as-a-service product के तीन subscription plans हैं। plan subscription record पर एक string है, और तीन अलग modules इस पर switch करते हैं।

```typescript
type PlanCode = "free" | "pro" | "enterprise";

interface Subscription {
  accountId: string;
  plan: PlanCode;
  seats: number;
  annual: boolean;
  negotiatedSeatPriceCents?: number;
}

export function monthlyChargeCents(sub: Subscription): number {
  switch (sub.plan) {
    case "free":
      return 0;
    case "pro": {
      const perSeat = sub.annual ? 1_000 : 1_200;
      return perSeat * sub.seats;
    }
    case "enterprise": {
      const perSeat = sub.negotiatedSeatPriceCents ?? 2_500;
      return Math.max(perSeat * sub.seats, 50_000);
    }
  }
}

export function seatLimit(sub: Subscription): number {
  switch (sub.plan) {
    case "free":
      return 3;
    case "pro":
      return 100;
    case "enterprise":
      return Number.POSITIVE_INFINITY;
  }
}

export function supportResponseHours(sub: Subscription): number {
  if (sub.plan === "enterprise") return 1;
  if (sub.plan === "pro") return 24;
  return 72;
}
```

billing टीम `monthlyChargeCents` की स्वामी है, product टीम `seatLimit` की, और support `supportResponseHours` की। जब कंपनी एक “team” plan जोड़ती है, तो तीनों टीमों को अपना कोड बदलना याद रखना होगा। कोई नहीं रखेगा।

**चरण 1 और 2: classes और एक factory।** record को प्रति plan एक class में लपेटें, एक factory के साथ जो एक शेष switch करती है।

```typescript
abstract class Plan {
  constructor(protected readonly sub: Subscription) {}

  abstract monthlyChargeCents(): number;
  abstract seatLimit(): number;

  supportResponseHours(): number {
    return 72;
  }

  canAddSeat(): boolean {
    return this.sub.seats < this.seatLimit();
  }
}

export function planFor(sub: Subscription): Plan {
  switch (sub.plan) {
    case "free":
      return new FreePlan(sub);
    case "pro":
      return new ProPlan(sub);
    case "enterprise":
      return new EnterprisePlan(sub);
  }
}
```

**चरण 5 से 7: हर branch को उसकी class में ले जाएँ।** free plan डिफ़ॉल्ट support response रखता है; अन्य इसे override करते हैं।

```typescript
class FreePlan extends Plan {
  monthlyChargeCents(): number {
    return 0;
  }
  seatLimit(): number {
    return 3;
  }
}

class ProPlan extends Plan {
  private static readonly MONTHLY_SEAT_CENTS = 1_200;
  private static readonly ANNUAL_SEAT_CENTS = 1_000;

  monthlyChargeCents(): number {
    const perSeat = this.sub.annual ? ProPlan.ANNUAL_SEAT_CENTS : ProPlan.MONTHLY_SEAT_CENTS;
    return perSeat * this.sub.seats;
  }
  seatLimit(): number {
    return 100;
  }
  override supportResponseHours(): number {
    return 24;
  }
}

class EnterprisePlan extends Plan {
  private static readonly LIST_SEAT_CENTS = 2_500;
  private static readonly MINIMUM_CENTS = 50_000;

  monthlyChargeCents(): number {
    const perSeat = this.sub.negotiatedSeatPriceCents ?? EnterprisePlan.LIST_SEAT_CENTS;
    return Math.max(perSeat * this.sub.seats, EnterprisePlan.MINIMUM_CENTS);
  }
  seatLimit(): number {
    return Number.POSITIVE_INFINITY;
  }
  override supportResponseHours(): number {
    return 1;
  }
}
```

**बाद में।** callers plan से पूछते हैं, और फिर कभी plan code नहीं देखते।

```typescript
const sub: Subscription = { accountId: "acct_481", plan: "pro", seats: 12, annual: true };
const plan = planFor(sub);

console.log(plan.monthlyChargeCents()); // 12000
console.log(plan.canAddSeat()); // true
console.log(plan.supportResponseHours()); // 24
```

एक “team” plan जोड़ने का मतलब अब एक नई class और `planFor` में एक नया मामला है। क्योंकि `monthlyChargeCents` और `seatLimit` `abstract` हैं, TypeScript compiler तब तक build करने से इनकार करता है जब तक नई class उन्हें लागू नहीं करती। क्योंकि `supportResponseHours` का एक डिफ़ॉल्ट है, team plan को 72-घंटे का support मिलता है जब तक कोई अन्यथा तय नहीं करता, जो एक product निर्णय है जिसे आप अब एक स्थान पर देख सकते हैं। यह भी ध्यान दें कि `canAddSeat` आधार class पर रहता है और हर plan के लिए काम करता है; वह व्यवहार जिसे पहले अपने switch की ज़रूरत थी अक्सर polymorphic methods के शब्दों में व्यक्त किया जा सकता है।

### TypeScript विकल्प: exhaustive unions

TypeScript आपको एक मज़बूत विकल्प देता है जो पारंपरिक object-oriented भाषाओं में नहीं था। एक [tagged union](https://en.wikipedia.org/wiki/Tagged_union) और `strict` mode के साथ, एक `switch` जो एक मामला छोड़ देता है compile होने में विफल होता है जब function को एक मान return करना होता है, और एक `never` जाँच इसे स्पष्ट बनाती है:

```typescript
function assertNever(value: never): never {
  throw new Error(`Unhandled plan: ${JSON.stringify(value)}`);
}

export function seatLimitOf(sub: Subscription): number {
  switch (sub.plan) {
    case "free": return 3;
    case "pro": return 100;
    case "enterprise": return Number.POSITIVE_INFINITY;
    default: return assertNever(sub.plan);
  }
}
```

यह classes प्रस्तुत किए बिना दोहराए switches का सबसे बुरा जोखिम (छूटा मामला) हटाता है। दोनों के बीच चुनाव लघु रूप में [expression problem](https://en.wikipedia.org/wiki/Expression_problem) है। classes एक नया प्रकार जोड़ना सस्ता और एक नया operation जोड़ना महँगा बनाती हैं, क्योंकि हर class को नए method की ज़रूरत होती है। exhaustive switches एक operation जोड़ना सस्ता और एक प्रकार जोड़ना महँगा बनाते हैं। अगर आपके plans अक्सर बदलते हैं और आपके operations स्थिर हैं, तो polymorphism जीतता है। अगर प्रकारों का set निश्चित है और नए operations (reports, exports, migrations) आते रहते हैं, तो exhaustive switches के साथ एक union आमतौर पर बेहतर है, और [विज़िटर](../विज़िटर/) pattern वही गुण पाने का object-oriented तरीका है।

## कब उपयोग करें

- **जब वही टाइप स्विच कई फ़ंक्शनों में दिखता है।** प्रति प्रकार एक क्लास बिखरे ज्ञान को एक स्थान पर इकट्ठा करती है। यह मुख्य मामला है।
- **जब नए प्रकार नए ऑपरेशनों से अधिक बार जोड़े जाते हैं।** हर नया प्रकार हर स्विच में संपादनों के बजाय एक नई क्लास बन जाता है।
- **जब अधिकांश प्रकार व्यवहार साझा करते हैं और कुछ भिन्न होते हैं।** ओवरराइड्स के साथ एक आधार क्लास “सामान्य, इनको छोड़कर” को विशेष मामलों से भरे एक कंडीशनल से अधिक स्पष्ट रूप से व्यक्त करती है।
- **जब शाखाएँ लंबी हैं और अपना डेटा रखती हैं।** एंटरप्राइज़ प्राइसिंग को एक बातचीत की गई कीमत और एक न्यूनतम की ज़रूरत है; फ़्री प्राइसिंग को कुछ नहीं। क्लासेस हर प्रकार को ठीक वह स्टेट रखने देती हैं जिसकी इसे ज़रूरत है।
- **जब व्यवहार को रनटाइम पर बदलना चाहिए जैसे-जैसे स्टेट बदलती है।** तब ऑब्जेक्ट स्टेट्स बन जाते हैं और रीफ़ैक्टरिंग आपको [स्टेट](../स्टेट/) पैटर्न की ओर ले जाती है।

## कब उपयोग न करें

- **जब एक स्थान पर एक अकेला conditional है।** एक बार दिखने वाला switch पहले से नियम की सबसे प्रत्यक्ष अभिव्यक्ति है। इसके लिए एक class hierarchy [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है।
- **जब conditional मानों के बारे में है, प्रकारों के बारे में नहीं।** `if (total > 5_000)` एक business नियम है, एक type नहीं। polymorphism मदद नहीं करता; [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/) या [कंडीशनल एक्सप्रेशन समेकित करें](../कंडीशनल-एक्सप्रेशन-समेकित-करें/) करता है।
- **जब प्रकारों का set बंद है और operations बढ़ते हैं।** exhaustive switches के साथ एक discriminated union, जैसा ऊपर दिखाया गया, हर operation को एक पठनीय function में रखता है और compiler अभी भी छूटे मामलों को पकड़ता है।
- **जब data serialization सीमाओं से आता है।** JSON या एक database से parse किए गए records सादे objects हैं। हर सीमा पर उन्हें classes में लपेटने में प्रयास लगता है; एक union type और pure functions आपके architecture में बेहतर फ़िट हो सकते हैं।
- **जब “प्रकार” केवल एक छोटे मान में भिन्न हैं।** अगर plans के बीच एकमात्र अंतर एक संख्या है, तो संख्या को एक lookup table या configuration में रखें। एक table की प्रति पंक्ति एक class अति है।
- **जब आपको multiple dispatch की ज़रूरत होगी।** अगर व्यवहार एक साथ दो objects के प्रकारों पर निर्भर करता है (उदाहरण के लिए shipment प्रकार और carrier), तो single-dispatch polymorphism अजीब हो जाता है। एक table, एक [विज़िटर](../विज़िटर/), पर विचार करें, या conditional रखें।

## उलटी रीफ़ैक्टरिंग

Fowler की catalog में कोई अकेला नामित उलटा नहीं है, लेकिन आप उसी रास्ते पर पीछे चल सकते हैं। [सबक्लास हटाएँ](../सबक्लास-हटाएँ/) subclasses को वापस एक type field में मोड़ता है जब वे अब ख़ुद को उचित ठहराने के लिए पर्याप्त व्यवहार नहीं रखते, और [पदानुक्रम को समेटें](../पदानुक्रम-को-समेटें/) एक subclass को इसके parent में मिलाता है। उसके बाद, व्यवहार फिर से conditionals में रहता है। यह सही चाल है जब एक hierarchy उन classes तक सिमट गई है जिनमें से हर एक एक तुच्छ method को override करती है।

## संबंधित पैटर्न

- [दोहराए गए स्विच](../दोहराए-गए-स्विच/): वह code smell जिसका यह refactoring सबसे सीधे इलाज करती है।
- [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/): आमतौर पर पहला कदम, उन classes को बनाना जिनमें branches जाती हैं।
- [कंडीशनल लॉजिक को स्ट्रैटेजी से बदलें](../कंडीशनल-लॉजिक-को-स्ट्रैटेजी-से-बदलें/): Joshua Kerievsky का variant जो branches को subclassing के बजाय मूल class द्वारा रखे गए अलग strategy objects में ले जाता है। इसे पसंद करें जब host class के पास पहले से एक hierarchy है या जब व्यवहार runtime पर बदलने योग्य होना चाहिए।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): वह design pattern जिस पर आप पहुँचते हैं जब भिन्न व्यवहार एक delegate में रहता है।
- [स्टेट](../स्टेट/): वह design pattern जिस पर आप पहुँचते हैं जब प्रकार एक object के जीवनकाल में बदलता है।
- [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/): एक विशेष प्रकार, आमतौर पर “ग़ायब” या “अज्ञात”, पर उसी विचार का एक केंद्रित अनुप्रयोग।
- [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/): सही उपकरण जब conditional प्रकारों के बजाय मानों का परीक्षण करता है।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): वह सिद्धांत जिसे यह refactoring व्यवहार में लाती है।
- [विज़िटर](../विज़िटर/): विकल्प जब operations प्रकारों से अधिक बार बदलते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 10, “Simplifying Conditional Logic”, पूर्ण प्रक्रिया के साथ Replace Conditional with Polymorphism प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Conditional with Polymorphism”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। उसी नाम के अंतर्गत मूल प्रविष्टि।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। Replace Conditional Logic with Strategy और Replace State-Altering Conditionals with State को कवर करता है।
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Strategy, State, और Visitor patterns।
- Bertrand Meyer, *Object-Oriented Software Construction*, दूसरा संस्करण, Prentice Hall, 1997। Open-Closed Principle का स्रोत और type case विश्लेषण पर dynamic binding के लिए एक विस्तारित तर्क।
- Philip Wadler, “The Expression Problem”, Java Genericity mailing list को संदेश, 1998। प्रकार जोड़ने और operations जोड़ने के बीच समझौते को नाम देता है।
- TypeScript Handbook, “Narrowing”, discriminated unions और `never` के साथ exhaustiveness जाँच सहित। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, “Polymorphism (computer science)”। <https://en.wikipedia.org/wiki/Polymorphism_(computer_science)>
