---
title: नल ऑब्जेक्ट लाएँ
slug: नल-ऑब्जेक्ट-लाएँ
category: refactorings
kind: refactoring
summary: एक अनुपस्थित सहयोगी के लिए दोहराई गई जाँचों को एक ही interface वाले एक object से बदलें जिसके methods तटस्थ, कुछ-न-करने वाला काम करते हैं, ताकि callers यह पूछे बिना इसका उपयोग कर सकें कि क्या यह वहाँ है।
aliases:
  - नल ऑब्जेक्ट लाएँ
  - Introduce Null Object
tags:
  - refactoring
  - null-handling
  - polymorphism
  - conditionals
related:
  - नल-ऑब्जेक्ट
  - स्पेशल-केस-लाएँ
  - स्पेशल-केस
  - ऑप्शन-टाइप
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - डुप्लिकेट-कोड
  - लिस्कोव-प्रतिस्थापन-सिद्धांत
  - बताएँ-पूछें-नहीं
---
# नल ऑब्जेक्ट लाएँ

## सारांश

Introduce Null Object उस कोड को खोजता है जो हर उपयोग से पहले एक अनुपस्थित सहयोगी (`null`, `undefined`, एक वैकल्पिक field) की जाँच करता है, और अनुपस्थित मान को एक ऐसे object से बदलता है जो एक ही interface लागू करता है और call किए जाने पर कुछ नहीं करता, या एक तटस्थ मान return करता है। callers “क्या यह वहाँ है?” पूछना बंद करते हैं और बस इसे call करते हैं। यह refactoring Martin Fowler की *Refactoring* (1999) के पहले संस्करण में दिखती है और फिर से, एक pattern-निर्देशित walk-through के साथ, Joshua Kerievsky की *Refactoring to Patterns* (2004) में। इसका परिणाम [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) pattern है, जिसे पहली बार Bobby Woolf ने लिखा। *Refactoring* के दूसरे संस्करण ने इसे [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/) में सामान्यीकृत किया; यह page संकीर्ण, क्लासिक रूप को कवर करता है, जहाँ प्रतिस्थापन object “यहाँ कुछ नहीं” का प्रतिनिधित्व करता है और इसका व्यवहार कुछ न करना है।

## प्रेरणा

Tony Hoare ने null reference के अपने आविष्कार को अपनी “billion-dollar mistake” कहा है। एक [null pointer](https://en.wikipedia.org/wiki/Null_pointer) हर reference type का एक मान है जो type के किसी भी operation का समर्थन नहीं करता, इसलिए हर उपयोग को एक guard की ज़रूरत है। TypeScript का `strictNullChecks` उन guards को अनिवार्य बनाता है, जो runtime पर crash होने की तुलना में एक बड़ा सुधार है। लेकिन यह guards की संख्या कम नहीं करता। यह बस सुनिश्चित करता है कि आप उन सभी को लिखें।

यह refactoring जिस smell को लक्षित करती है वह एक विशिष्ट है: वही null जाँच, जिसके बाद वही डिफ़ॉल्ट व्यवहार, कई call sites पर दोहराया गया। उदाहरण के लिए, एक order में एक coupon हो भी सकता है और नहीं भी, और हर जगह जहाँ order की कीमत लगाई जाती है, प्रदर्शित, audit, या export किया जाता है, कोई लिखता है:

- `const discount = order.coupon ? order.coupon.discountFor(subtotal) : 0;`
- `const label = order.coupon?.code ?? "None";`
- `if (order.coupon && order.coupon.isExpired(now)) { … }`

हर पंक्ति छोटी और सही है। एक साथ वे एक सूक्ष्म प्रकार के [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) हैं: निर्णय “कोई coupon नहीं का मतलब शून्य छूट, label ‘None’, और कभी समाप्त नहीं” codebase में फैला है। एक नया caller जो एक guard भूल जाता है crash होता है, या optional chaining के साथ चुपचाप `undefined` उत्पन्न करता है जहाँ एक संख्या अपेक्षित थी। और जब business तय करता है कि “कोई coupon नहीं” को “None” के बजाय एक ख़ाली string दिखानी चाहिए, तो आप हर उस स्थान को खोजते हैं जिसने डिफ़ॉल्ट चुना।

एक null object उस निर्णय को एक class में इकट्ठा करता है। `NoCoupon` `discountFor` का उत्तर शून्य से, `code` का “None” से, `isExpired` का `false` से देता है। callers भरोसा करते हैं कि order के पास हमेशा एक coupon object है और पहले इससे पूछताछ करने के बजाय [इसे बताते हैं कि क्या करना है](../बताएँ-पूछें-नहीं/)।

optional chaining (`?.`) और nullish coalescing (`??`) को कभी-कभी आधुनिक विकल्प के रूप में प्रस्तुत किया जाता है। वे हर guard को छोटा बनाते हैं, जो स्वागत योग्य है, लेकिन वे दोहराव को जगह पर छोड़ते हैं: हर call site अभी भी अपना डिफ़ॉल्ट चुनती है। अगर डिफ़ॉल्ट हर जगह एक ही हैं, तो एक null object बेहतर समाधान है। अगर वे प्रति call site भिन्न हैं, तो optional chaining उस बारे में ईमानदार है और एक null object ग़लत होगा।

## प्रक्रिया

कदम Fowler के पहले संस्करण का पालन करते हैं, TypeScript के लिए अनुकूलित, जहाँ एक interface अक्सर subclass की जगह लेता है।

1. **सहयोगी के लिए एक interface निकालें** अगर कोई मौजूद नहीं है, जिसमें वे operations हों जिनका callers उपयोग करते हैं। (एक class-आधारित design में, आप इसके बजाय subclass कर सकते हैं, जैसा Fowler ने मूल रूप से किया।)
2. **null class बनाएँ** उस interface को लागू करते हुए। हर method को तटस्थ व्यवहार दें: commands के लिए कुछ न करें, queries के लिए शून्य, एक ख़ाली collection, या एक हानिरहित डिफ़ॉल्ट return करें। एक `isNull` property केवल तभी जोड़ें जब किसी caller को वास्तव में अंतर बताने की ज़रूरत हो।
3. **उन स्थानों को खोजें जो अनुपस्थित मान उत्पन्न करते हैं** (constructors, factories, repository lookups, deserializers) और उन्हें `null` या `undefined` के बजाय null class का एक instance return करने दें। field या return type बदलें ताकि यह अब वैकल्पिक न हो।
4. **compile करें।** `strictNullChecks` चालू के साथ, compiler अब हर optional-chaining expression और `!== undefined` जाँच को चिह्नित करता है जो अनावश्यक हो गई है, जो आपको एक सटीक करने योग्य सूची देता है।
5. **हर guard को बदलें** जिसका डिफ़ॉल्ट null object के व्यवहार से मेल खाता है एक प्रत्यक्ष call से। हर समूह के बाद परीक्षण चलाएँ।
6. **बचे guards को देखें।** अगर एक caller null object से एक अलग डिफ़ॉल्ट का उपयोग करता है, तो तय करें कि क्या null object का व्यवहार ग़लत है, या क्या उस caller की वास्तव में विशेष ज़रूरतें हैं और उसे एक स्पष्ट जाँच रखनी चाहिए।
7. **instance साझा करें** अगर null class stateless है। एक अकेला frozen instance अनावश्यक allocation से बचाता है और पहचान तुलनाओं को संभव बनाता है।

## उदाहरण

एक online store orders की कीमत लगाता है। coupons वैकल्पिक हैं, और order को छूने वाला हर module यह जानता है।

```typescript
interface Coupon {
  readonly code: string;
  discountFor(subtotalCents: number): number;
  isExpired(now: Date): boolean;
}

class PercentOffCoupon implements Coupon {
  constructor(
    readonly code: string,
    private readonly percent: number,
    private readonly expiresAt: Date,
  ) {}

  discountFor(subtotalCents: number): number {
    return Math.round((subtotalCents * this.percent) / 100);
  }

  isExpired(now: Date): boolean {
    return now >= this.expiresAt;
  }
}

interface Order {
  id: string;
  subtotalCents: number;
  coupon?: Coupon;
}

function totalCents(order: Order, now: Date): number {
  const usable = order.coupon !== undefined && !order.coupon.isExpired(now);
  const discount = usable ? order.coupon!.discountFor(order.subtotalCents) : 0;
  return order.subtotalCents - discount;
}

function receiptLine(order: Order): string {
  return `Coupon: ${order.coupon?.code ?? "None"}`;
}

function analyticsEvent(order: Order) {
  return {
    orderId: order.id,
    couponCode: order.coupon ? order.coupon.code : "None",
    discountCents: order.coupon?.discountFor(order.subtotalCents),
  };
}
```

तीन functions, guard की तीन शैलियाँ, एक non-null assertion (`!`) जिसे compiler सत्यापित नहीं कर सकता, और एक bug: `analyticsEvent` बिना coupon वाले orders के लिए `discountCents: undefined` की रिपोर्ट करता है, जो एक dashboard को तोड़ता है जो field का योग करता है।

**चरण 1: null class बनाएँ।** interface पहले से मौजूद है, इसलिए इसे तटस्थ व्यवहार के साथ लागू करें।

```typescript
class NoCoupon implements Coupon {
  readonly code = "None";

  discountFor(_subtotalCents: number): number {
    return 0;
  }

  isExpired(_now: Date): boolean {
    return false;
  }
}

export const NO_COUPON: Coupon = Object.freeze(new NoCoupon());
```

क्या “कभी समाप्त नहीं” बिना coupon के लिए सही उत्तर है? domain विशेषज्ञ के साथ इस पर विचार करें। यहाँ callers जो एकमात्र प्रश्न पूछते हैं वह है “क्या मुझे यह coupon लागू करना चाहिए?”, और एक शून्य छूट लागू करना हानिरहित है, इसलिए `false` काम करता है। अगर कोई caller “आपका coupon समाप्त हो गया है” दिखाता है जब `isExpired` true है, तो यह अच्छा है कि null object इसे कभी trigger नहीं करता।

**चरण 2: field को आवश्यक बनाएँ और जहाँ orders बनाए जाते हैं वहाँ null object प्रदान करें।**

```typescript
interface Order {
  id: string;
  subtotalCents: number;
  coupon: Coupon;
}

function createOrder(id: string, subtotalCents: number, coupon?: Coupon): Order {
  return { id, subtotalCents, coupon: coupon ?? NO_COUPON };
}
```

एक शेष `??` सीमा पर बैठता है, जहाँ वास्तव में वैकल्पिक coupon वाला बाहरी data domain में प्रवेश करता है। अंदर हर जगह, अनुपस्थिति एक object द्वारा दर्शाई जाती है।

**चरण 3: guards हटाएँ।** field अब वैकल्पिक न होने के साथ, compiler (और typescript-eslint के `no-unnecessary-condition` जैसा एक linter नियम) हर guard की ओर इशारा करता है।

```typescript
function totalCents(order: Order, now: Date): number {
  const { coupon } = order;
  const discount = coupon.isExpired(now) ? 0 : coupon.discountFor(order.subtotalCents);
  return order.subtotalCents - discount;
}

function receiptLine(order: Order): string {
  return `Coupon: ${order.coupon.code}`;
}

function analyticsEvent(order: Order) {
  return {
    orderId: order.id,
    couponCode: order.coupon.code,
    discountCents: order.coupon.discountFor(order.subtotalCents),
  };
}
```

और उपयोग:

```typescript
const now = new Date("2026-11-27T12:00:00Z");
const blackFriday = new PercentOffCoupon("BF20", 20, new Date("2026-11-30T00:00:00Z"));

const withCoupon = createOrder("ORD-77", 8_000, blackFriday);
const without = createOrder("ORD-78", 8_000);

console.log(totalCents(withCoupon, now), receiptLine(withCoupon)); // 6400 "Coupon: BF20"
console.log(totalCents(without, now), receiptLine(without)); // 8000 "Coupon: None"
console.log(analyticsEvent(without)); // { orderId: "ORD-78", couponCode: "None", discountCents: 0 }
```

non-null assertion चला गया है, analytics bug एक दुष्प्रभाव के रूप में ठीक हो गया है, और अगला developer जो coupons का उपयोग करने वाला एक feature जोड़ता है एक guard नहीं भूल सकता, क्योंकि guard करने के लिए कुछ नहीं है।

## कब उपयोग करें

- **जब कई कॉल साइट्स एक ही अनुपस्थित सहयोगी की जाँच करती हैं और जब यह ग़ायब हो तो एक ही काम करती हैं।** वह दोहराया गया डिफ़ॉल्ट वह है जिसे नल ऑब्जेक्ट कैप्चर करता है।
- **जब “अनुपस्थित” का एक स्वाभाविक कुछ-न-करने वाला व्यवहार है।** एक लॉगर जो संदेशों को त्याग देता है, शून्य की छूट, एक इवेंट लिसनर जो इवेंट्स को अनदेखा करता है, एक ख़ाली अनुमति सेट। ये क्लासिक उपयोग हैं।
- **जब आप शाखाओं के बिना एक वैकल्पिक निर्भरता चाहते हैं।** परीक्षणों में या एक न्यूनतम डिप्लॉयमेंट में एक घटक को एक नल लॉगर या नल मेट्रिक्स पास करना हर कॉल को वैकल्पिक चेनिंग के साथ लिखने से साफ़ है।
- **जब गार्ड्स भूलते रहते हैं।** अगर प्रोडक्शन घटनाएँ एक अनचेक्ड अपरिभाषित मान तक वापस जाती रहती हैं, तो जाँच की ज़रूरत को हटाना और जाँचें जोड़ने से अधिक विश्वसनीय है।

## कब उपयोग न करें

- **जब callers को अलग डिफ़ॉल्ट की ज़रूरत है।** अगर एक caller एक ग़ायब coupon को शून्य मानता है और दूसरे को order अस्वीकार करना होगा, तो null object एक ऐसे निर्णय को छिपाएगा जो हर caller का है। स्पष्ट जाँचें रखें, या एक [ऑप्शन टाइप](../ऑप्शन-टाइप/) के साथ अनुपस्थिति का मॉडल बनाएँ।
- **जब अनुपस्थिति एक error है।** एक checkout पर एक ग़ायब भुगतान विधि को operation रोकना चाहिए, चुपचाप कुछ न करना नहीं। यहाँ एक null object एक ज़ोरदार विफलता को एक शांत में बदलता है, जो [एरर छिपाना](../एरर-छिपाना/) का एक रूप है।
- **जब “ग़ायब” मामले का वास्तविक व्यवहार है, केवल तटस्थ व्यवहार नहीं।** एक अज्ञात ग्राहक जिसे अभी भी एक डिफ़ॉल्ट billing plan, एक guest नाम, और एक घटा हुआ feature set मिलता है एक null object नहीं है; यह एक [स्पेशल केस](../स्पेशल-केस/) है। [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/) का उपयोग करें, इस refactoring का सामान्यीकरण।
- **जब केवल एक या दो guards हैं।** एक अकेला `?.` एक नई class से स्पष्ट है। प्रतीक्षा करें जब तक दोहराव वास्तविक न हो।
- **जब interface बड़ा है।** एक बीस-method interface का एक null कार्यान्वयन ग़लतियों को आमंत्रित करता है, और interface पर हर नया method null class में भी जोड़ा जाना चाहिए। पहले interface को संकीर्ण करने पर विचार करें।
- **जब null object पर queries का कोई ईमानदार तटस्थ उत्तर नहीं है।** अगर `NoCustomer.creditLimit` उचित रूप से शून्य या अनंत हो सकता है, तो कोई भी विकल्प किसी caller को भ्रमित करेगा। वह अस्पष्टता एक संकेत है कि अनुपस्थिति दृश्य रहनी चाहिए।

## उलटी रीफ़ैक्टरिंग

Fowler या Kerievsky की catalogs में कोई नामित उलटा नहीं है। refactoring को पूर्ववत करने के लिए, field को फिर से वैकल्पिक बनाएँ, जहाँ null object उत्पन्न हुआ था वहाँ `undefined` return करें, और compiler को आपको हर call site दिखाने दें जिसे अब एक guard की ज़रूरत है। आप यह तब करेंगे जब callers को अलग डिफ़ॉल्ट की ज़रूरत निकले, या जब null object अपना स्वयं का conditional तर्क जमा करने लगे।

## संबंधित पैटर्न

- [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/): वह design pattern जिसे यह refactoring उत्पन्न करती है।
- [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/): दूसरे संस्करण का सामान्यीकरण, कुछ-न-करने वाले व्यवहार के बजाय वास्तविक व्यवहार वाले विशेष मानों के लिए।
- [स्पेशल केस](../स्पेशल-केस/): Fowler का enterprise pattern जो Null Object को समाहित करता है।
- [ऑप्शन टाइप](../ऑप्शन-टाइप/): वह विकल्प जो type में अनुपस्थिति को स्पष्ट रखता है, उपयुक्त जब callers को तय करना होगा कि क्या करना है।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): सामान्य चाल जिसका यह एक विशेष मामला है, null जाँच को conditional के रूप में।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): एक ही डिफ़ॉल्ट वाली दोहराई गई null जाँचें वह दोहराव हैं जिसे यह हटाती है।
- [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/): null object को interface के अनुबंध का सम्मान करना होगा, अन्यथा इसे प्रतिस्थापित करना callers को तोड़ता है।
- [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/): callers यह पूछना बंद करते हैं कि क्या एक सहयोगी मौजूद है और बस इसे बताते हैं कि क्या करना है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल Introduce Null Object।
- Martin Fowler, “Introduce Special Case”, Refactoring catalog, refactoring.com। दूसरे संस्करण का सामान्यीकरण, जो Introduce Null Object को एक उपनाम के रूप में सूचीबद्ध करता है। <https://refactoring.com/catalog/introduceSpecialCase.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। एक चरण-दर-चरण, pattern-निर्देशित उपचार के साथ Introduce Null Object शामिल है। <https://www.industriallogic.com/xp/refactoring/nullObject.html>
- Bobby Woolf, “Null Object”, Robert C. Martin, Dirk Riehle, और Frank Buschmann (संपादक), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998 में। मूल pattern लेख।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Special Case pattern। <https://martinfowler.com/eaaCatalog/specialCase.html>
- Tony Hoare, “Null References: The Billion Dollar Mistake”, QCon London, 2009। <https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- MDN Web Docs, “Optional chaining (?.)”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining>
- Wikipedia, “Null object pattern”। <https://en.wikipedia.org/wiki/Null_object_pattern>
