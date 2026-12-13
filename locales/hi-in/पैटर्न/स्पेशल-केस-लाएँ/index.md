---
title: स्पेशल केस लाएँ
slug: स्पेशल-केस-लाएँ
category: refactorings
kind: refactoring
summary: एक विशेष मान, जैसे एक ग़ायब या अज्ञात ग्राहक, के लिए दोहराई जाँचों को एक special-case object से बदलें जो सहमत डिफ़ॉल्ट व्यवहार के साथ वही प्रश्नों का उत्तर देता है।
aliases:
  - विशेष मामला लाएँ
  - नल ऑब्जेक्ट लाएँ
  - Introduce Special Case
  - Introduce Null Object
tags:
  - refactoring
  - conditionals
  - null-handling
  - polymorphism
related:
  - स्पेशल-केस
  - नल-ऑब्जेक्ट
  - नल-ऑब्जेक्ट-लाएँ
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - डुप्लिकेट-कोड
  - फ़ंक्शन-को-क्लास-में-मिलाएँ
  - दोहराए-गए-स्विच
  - लिस्कोव-प्रतिस्थापन-सिद्धांत
---
# स्पेशल केस लाएँ

## सारांश

Introduce Special Case उस कोड को खोजता है जो एक विशेष मान (आमतौर पर `null`, `undefined`, या `"unknown"` जैसा एक sentinel) के लिए बार-बार जाँच करता है और फिर हर बार वही fallback काम करता है। यह उस मान को एक special-case object से बदलता है जिसका वास्तविक चीज़ के समान interface है और जो स्वयं fallback व्यवहार return करता है। callers जाँचना बंद कर देते हैं और बस methods call करते हैं। Martin Fowler इसे *Refactoring* के दूसरे संस्करण में यह नाम देते हैं; पहले संस्करण में यह संकीर्ण Introduce Null Object था।

## प्रेरणा

एक store की कल्पना करें जो लोगों को guests के रूप में checkout करने देता है। guests के orders का कोई ग्राहक record नहीं है, इसलिए `order.customer` `null` है। ग्राहक को छूने वाला हर कोड का टुकड़ा अब एक ही तरह शुरू होता है: अगर कोई ग्राहक नहीं है तो receipt “Guest” print करती है, loyalty module शून्य points return करता है, discount module सदस्य छूट छोड़ता है, email module marketing छोड़ता है। उनमें से हर जाँच छोटी और स्पष्ट है। मिलकर वे अंदर एक छिपी नीति के साथ [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) हैं। अगर business तय करता है कि guests को एक स्वागत छूट मिलनी चाहिए, तो आपको हर `if (customer === null)` खोजना होगा और तय करना होगा कि किनकी परवाह है।

बदतर, हर नए caller को जाँच याद रखनी पड़ती है। इसे एक बार भूलें और आपको `TypeError: Cannot read properties of null` मिलता है, वह error जिसे Tony Hoare ने [null reference](https://en.wikipedia.org/wiki/Null_pointer) के आविष्कार पर पीछे मुड़कर देखते हुए अपनी “billion-dollar mistake” कहा।

एक special-case object दोहराई नीति को data में बदलता है। आप एक `GuestCustomer` बनाते हैं जो `displayName` का उत्तर “Guest” से, `loyaltyPoints` का 0 से, और `acceptsMarketing` का `false` से देता है। order का हमेशा एक ग्राहक होता है; कभी-कभी वह ग्राहक guest होता है। जिस कोड को अंतर की परवाह नहीं है वह जाँचना बंद कर देता है। जिस कोड को परवाह है वह स्पष्ट रूप से `customer.isGuest` पूछता है, जो एक null जाँच के बजाय एक domain प्रश्न के रूप में पढ़ता है।

Fowler परिणाम को *Patterns of Enterprise Application Architecture* से [स्पेशल केस](../स्पेशल-केस/) pattern के रूप में वर्णित करते हैं, और [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) pattern (Bobby Woolf द्वारा लिखा) सबसे प्रसिद्ध उदाहरण है: “कुछ नहीं” के लिए एक special case जिसके methods कुछ नहीं करते। Introduce Special Case वह refactoring है जो आपको मौजूदा कोड से वहाँ ले जाती है। pattern pages design समझाते हैं; यह page कदम समझाता है।

## प्रक्रिया

Fowler की प्रक्रिया classes, object literals, और रूपांतरित records के लिए काम करती है। विषय वह type है जिसके विशेष मान को आप बदल रहे हैं (यहाँ, `Customer`)।

1. **विषय में एक special-case जाँच property जोड़ें**, `false` return करती हुई। उदाहरण के लिए, `get isGuest() { return false; }`।
2. **केवल उस property के साथ एक special-case class या object बनाएँ**, `true` return करती हुई।
3. **तुलना कोड पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) लागू करें।** हर `customer === null` (या `customer.id === "guest"`) को एक function की call से बदलें, जैसे `isGuest(customer)`। अब “विशेष” कैसा दिखता है इसका ज्ञान एक स्थान पर बैठता है।
4. **special-case object को कोड में प्रस्तुत करें।** जहाँ भी विशेष मान बनाया या return किया जाता है (एक repository lookup, एक parser, एक डिफ़ॉल्ट parameter), इसके बजाय special-case object return करें।
5. **तुलना function की body बदलें** property का उपयोग करने के लिए: `return customer.isGuest;`।
6. **परीक्षण करें।**
7. **साझा fallback व्यवहार को special case पर ले जाएँ।** हर उस client के लिए जिसकी special-case branch अन्य के समान काम करती है, special-case object को एक method या property दें जो वह उत्तर return करे, और branch हटाएँ। [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/) या [फ़ंक्शन को ट्रांसफ़ॉर्म में मिलाएँ](../फ़ंक्शन-को-ट्रांसफ़ॉर्म-में-मिलाएँ/) मदद करते हैं जब fallback तर्क फैला हुआ है।
8. **तुलना function को inline करें** [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) के साथ जहाँ भी callers को अभी भी special case को अलग करने की ज़रूरत है, ताकि वे सीधे `customer.isGuest` पढ़ें।

जिन clients का fallback साझा वाले से भिन्न है वे एक स्पष्ट जाँच रखते हैं। यह ठीक है: special case साझा उत्तर को कवर करता है, और अपवाद दृश्य रहते हैं।

## उदाहरण

**पहले।** guest checkout का समर्थन करने वाले एक store में एक order सर्विस। चार modules एक ग़ायब ग्राहक के लिए जाँच करते हैं।

```typescript
interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  loyaltyPoints: number;
  marketingOptIn: boolean;
}

interface Order {
  id: string;
  totalCents: number;
  customer: CustomerRecord | null;
}

export function receiptGreeting(order: Order): string {
  const name = order.customer === null ? "Guest" : order.customer.name;
  return `Thanks for your order, ${name}!`;
}

export function pointsEarned(order: Order): number {
  if (order.customer === null) return 0;
  return Math.floor(order.totalCents / 100);
}

export function memberDiscountCents(order: Order): number {
  if (order.customer === null) return 0;
  return order.customer.loyaltyPoints >= 1_000 ? Math.round(order.totalCents * 0.05) : 0;
}

export function marketingRecipients(orders: Order[]): string[] {
  return orders
    .filter((o) => o.customer !== null && o.customer.marketingOptIn)
    .map((o) => o.customer!.email);
}
```

अंतिम function में non-null assertion `o.customer!` एक संकेत है कि null जाँच और उपयोग अलग बह गए हैं।

**बाद में।** एक छोटी `Customer` class और एक `GuestCustomer` special case एक interface साझा करते हैं।

```typescript
class Customer {
  constructor(private readonly record: CustomerRecord) {}

  get isGuest(): boolean {
    return false;
  }
  get name(): string {
    return this.record.name;
  }
  get email(): string | undefined {
    return this.record.email;
  }
  get loyaltyPoints(): number {
    return this.record.loyaltyPoints;
  }
  get acceptsMarketing(): boolean {
    return this.record.marketingOptIn;
  }
  pointsFor(totalCents: number): number {
    return Math.floor(totalCents / 100);
  }
}

class GuestCustomer extends Customer {
  constructor() {
    super({ id: "guest", name: "Guest", email: "", loyaltyPoints: 0, marketingOptIn: false });
  }
  override get isGuest(): boolean {
    return true;
  }
  override get email(): undefined {
    return undefined;
  }
  override pointsFor(): number {
    return 0;
  }
}

const GUEST: Customer = new GuestCustomer();
Object.freeze(GUEST);

interface Order {
  id: string;
  totalCents: number;
  customer: Customer;
}

export function toOrder(row: { id: string; totalCents: number; customer: CustomerRecord | null }): Order {
  return {
    id: row.id,
    totalCents: row.totalCents,
    customer: row.customer === null ? GUEST : new Customer(row.customer),
  };
}
```

`toOrder` एकमात्र स्थान है जो अभी भी जानता है कि guests पहले `null` थे। clients अपनी branches खो देते हैं:

```typescript
export function receiptGreeting(order: Order): string {
  return `Thanks for your order, ${order.customer.name}!`;
}

export function pointsEarned(order: Order): number {
  return order.customer.pointsFor(order.totalCents);
}

export function memberDiscountCents(order: Order): number {
  return order.customer.loyaltyPoints >= 1_000 ? Math.round(order.totalCents * 0.05) : 0;
}

export function marketingRecipients(orders: Order[]): string[] {
  return orders
    .filter((o) => o.customer.acceptsMarketing)
    .flatMap((o) => (o.customer.email ? [o.customer.email] : []));
}

const order = toOrder({ id: "ORD-77", totalCents: 4_250, customer: null });
console.log(receiptGreeting(order)); // Thanks for your order, Guest!
console.log(pointsEarned(order)); // 0
```

`memberDiscountCents` को किसी विशेष handling की बिल्कुल ज़रूरत नहीं थी: एक guest के शून्य loyalty points हैं, इसलिए सामान्य नियम पहले से सही उत्तर देता है। यह अक्सर होता है एक बार special case समझदार मान रखता है, और यह सबसे मज़बूत संकेत है कि refactoring इसके लायक थी।

### भिन्नताएँ

- **object literal।** अगर special case कभी नहीं बदलता और तर्क वाले methods की ज़रूरत नहीं है, तो एक interface को संतुष्ट करने वाला एक frozen literal पर्याप्त है: `const GUEST: CustomerView = Object.freeze({ isGuest: true, name: "Guest", ... })`। freezing मायने रखता है: एक साझा special case जिसे एक caller mutate करता है हर अन्य caller को दूषित करता है।
- **transform।** जब data एक API या database से एक सादा record है, तो इसे सीमा पर एक transform कदम में समृद्ध करें (Fowler का “Combine Functions into Transform” variant) ताकि downstream कोड हमेशा एक पूर्ण record देखे।
- **null से परे।** विशेष मान कोई भी सहमत मामला हो सकता है: एक “अज्ञात” ग्राहक, एक “अनिर्दिष्ट” warehouse, एक “no-op” logger, एक “असीमित” quota। refactoring वही है।

## कब उपयोग करें

- **जब कई कॉलर्स एक ही विशेष मान की जाँच करते हैं और फिर एक ही काम करते हैं।** वह दोहराया फ़ॉलबैक एक नीति है, और यह एक ऑब्जेक्ट में होना चाहिए।
- **जब जाँच भूलने से क्रैश होते हैं।** नल को एक ऑब्जेक्ट से बदलना ग़ायब मामले को दुर्घटनावश डीरेफ़रेंस करना असंभव बनाता है।
- **जब फ़ॉलबैक मान वास्तव में समझदार हैं।** एक गेस्ट के वास्तव में शून्य पॉइंट और कोई मार्केटिंग सहमति नहीं है, इसलिए डिफ़ॉल्ट उत्तर सही हैं, केवल सुविधाजनक नहीं।
- **जब आप एक स्पष्ट सीमा पर डेटा लोड करते हैं।** एक रिपॉज़िटरी, पार्सर, या मैपर विशेष मामले को प्रतिस्थापित करने के लिए एक स्वाभाविक अकेला स्थान है।
- **जब विशेष मामला एक वास्तविक डोमेन अवधारणा है।** “गेस्ट”, “अनिर्दिष्ट”, या “वॉक-इन” कोड में एक नाम के हक़दार हैं।

## कब उपयोग न करें

- **जब callers सभी अलग प्रतिक्रिया करते हैं।** अगर हर client एक ग़ायब मान के लिए कुछ अलग करता है, तो special case के पास रखने के लिए कोई साझा व्यवहार नहीं है, और आप केवल जाँचों को ले जाते हैं।
- **जब अनुपस्थिति को नोटिस किया जाना चाहिए।** एक ग़ायब payment method को checkout रोकना चाहिए, चुपचाप एक ख़ाली की तरह कार्य नहीं करना चाहिए। एक वास्तविक error को विश्वसनीय डिफ़ॉल्ट के पीछे छिपाना Null Object की क्लासिक विफलता है। इसके बजाय ज़ोर से विफल हों, [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/) देखें।
- **जब type सिस्टम पहले से इसे अच्छी तरह संभालता है।** strict TypeScript में, optional chaining (`customer?.name ?? "Guest"`) के साथ `Customer | undefined` स्पष्ट और compiler-जाँचा है। अगर दो या तीन ऐसी जाँचें हैं, तो यह अक्सर पर्याप्त है।
- **जब special case विषय के अनुबंध का उल्लंघन करेगा।** अगर `GuestCustomer.email` को एक string return करनी होगी लेकिन एक guest के पास कोई नहीं है, तो `""` return करना callers से झूठ बोलता है। type को ईमानदार बनाएँ, जैसा उदाहरण `string | undefined` के साथ करता है, या स्पष्ट जाँच रखें। [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/) देखें।
- **जब data serialized है।** एक database या API में वापस लिखा गया एक special-case object जैसे कि यह एक वास्तविक ग्राहक हो प्रेत records बना सकता है। बाहर जाने वाली सीमा पर वापस `null` में बदलें।

## उलटी रीफ़ैक्टरिंग

Fowler एक उलटा नाम नहीं देते। बदलाव को पूर्ववत करने के लिए, special-case व्यवहार को स्पष्ट जाँचों के रूप में हर client में वापस inline करें और सीमा से फिर से `null` return करें। यह तब करें जब special case ने इतने overrides जमा कर लिए हों कि यह अब विषय जैसा नहीं दिखता, या जब अनुपस्थिति को type checker को दिखाई देने की ज़रूरत हो।

## संबंधित पैटर्न

- [स्पेशल केस](../स्पेशल-केस/): वह design pattern जो यह refactoring उत्पन्न करती है, Fowler की *Patterns of Enterprise Application Architecture* से।
- [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/): सबसे सामान्य special case, एक object जो कुछ नहीं करता, Bobby Woolf द्वारा प्रलेखित।
- [नल ऑब्जेक्ट लाएँ](../नल-ऑब्जेक्ट-लाएँ/): संकीर्ण पहले-संस्करण का नाम, जिसका उपयोग Joshua Kerievsky ने *Refactoring to Patterns* में भी किया। यह केवल `null` से निपटता है; Introduce Special Case इसे किसी भी सहमत मान तक सामान्यीकृत करता है।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): सामान्य चाल; Introduce Special Case इसे एक मान पर लागू करता है।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): दोहराई null जाँचें इसका एक रूप हैं।
- [फ़ंक्शन को क्लास में मिलाएँ](../फ़ंक्शन-को-क्लास-में-मिलाएँ/): fallback व्यवहार को special case पर इकट्ठा करने में मदद करता है।
- [लिस्कोव प्रतिस्थापन सिद्धांत](../लिस्कोव-प्रतिस्थापन-सिद्धांत/): special case को विषय के अनुबंध का सम्मान करना चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 10, “Simplifying Conditional Logic”, class, literal, और transform variants के साथ Introduce Special Case प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Introduce Special Case”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/introduceSpecialCase.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Special Case pattern। <https://martinfowler.com/eaaCatalog/specialCase.html>
- Bobby Woolf, “Null Object”, Robert C. Martin, Dirk Riehle, और Frank Buschmann (संपादक), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998 में।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। Introduce Null Object refactoring।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण, Addison-Wesley, 1999। मूल Introduce Null Object प्रविष्टि।
- Tony Hoare, “Null References: The Billion Dollar Mistake”, QCon London में वार्ता, 2009।
- Wikipedia, “Null object pattern”। <https://en.wikipedia.org/wiki/Null_object_pattern>
