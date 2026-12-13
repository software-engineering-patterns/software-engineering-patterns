---
title: क्लास निकालें
slug: क्लास-निकालें
category: refactorings
kind: refactoring
summary: दो का काम करने वाली एक class को fields और methods के एक सुसंगत समूह को एक नई class में ले जाकर विभाजित करें, और मूल को उसका एक संदर्भ रखवाएँ।
aliases:
  - क्लास निकालें
  - Extract Class
tags:
  - refactoring
  - classes
  - cohesion
  - decomposition
related:
  - क्लास-इनलाइन-करें
  - बड़ी-क्लास
  - डाइवर्जेंट-चेंज
  - डेटा-क्लम्प्स
  - फ़ील्ड-स्थानांतरित-करें
  - फ़ंक्शन-स्थानांतरित-करें
  - एकल-उत्तरदायित्व-सिद्धांत
  - प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें
---
# क्लास निकालें

## सारांश

Extract Class एक class लेता है जो दो या अधिक ज़िम्मेदारियाँ ले जाने के लिए बढ़ गई है, fields के एक सुसंगत समूह और उन पर काम करने वाले methods को चुनता है, और उस समूह को एक नई class में ले जाता है। मूल class नई का एक संदर्भ रखती है और जहाँ callers को अभी भी पुराने interface की ज़रूरत है वहाँ उसे प्रत्यायोजित करती है। यह [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का class-स्तरीय समकक्ष है: एक छिपी अवधारणा को एक नाम और एक सीमा देने का एक तरीका। इसका उलटा [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/) है।

## प्रेरणा

classes शायद ही कभी बहुत बड़ी शुरू होती हैं। कोई एक plan, एक status, और एक नवीनीकरण तिथि के साथ एक `Subscription` class लिखता है। एक महीने बाद billing टीम ग्राहक का card brand और अंतिम चार अंक जोड़ती है ताकि नवीनीकरण email कह सके “हम 4242 पर समाप्त होने वाले आपके Visa से charge करेंगे”। फिर समाप्ति तिथियाँ, ताकि सिस्टम समाप्त होने वाले cards के बारे में चेतावनी दे सके। फिर card label format करने के लिए एक method, यह जाँचने के लिए एक method कि क्या यह समाप्त हो गया है, payment provider के token के लिए एक field। हर जोड़ अपने आप में उचित था। साथ में उन्होंने `Subscription` को एक नाम साझा करने वाली दो classes बना दिया है।

*Refactoring* में Fowler का मार्गदर्शन यह है कि एक class एक स्पष्ट abstraction होनी चाहिए जो कुछ स्पष्ट ज़िम्मेदारियाँ संभालती है। जब आप data का एक subset और methods का एक subset देखते हैं जो एक साथ लगते हैं, और जो एक साथ बदलते हैं, तो एक class बाहर निकलने की कोशिश कर रही है। ठोस संकेत:

- **fields का एक समूह एक prefix या suffix साझा करता है**: `cardBrand`, `cardLast4`, `cardExpMonth`, `cardExpYear`। prefix लापता class का नाम है।
- **methods का एक समूह केवल कुछ fields का उपयोग करता है।** अगर आप class के ज़रिए एक रेखा खींच सकते हैं जहाँ हर तरफ़ के methods केवल अपनी तरफ़ के fields को छूते हैं, तो class का [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) कम है।
- **अलग बदलाव अलग भागों को छूते हैं।** pricing बदलाव class के एक आधे को संपादित करते हैं और payment-method बदलाव दूसरे आधे को। यह [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/) है।
- **वही fields अन्य स्थानों पर भी एक साथ दिखते हैं**, जैसे function parameters या अन्य classes। यह एक [डेटा क्लम्प्स](../डेटा-क्लम्प्स/) smell है, और गुच्छा एक class होना चाहता है।
- **class के भाग पर subtyping दबाव।** अगर आप subclass करने के लिए लालायित हैं क्योंकि केवल कुछ features भिन्न होते हैं (cards बनाम bank transfers), तो भिन्न होने वाला भाग शायद पहले अपनी class चाहता है।

Fowler से अनुकूलित एक उपयोगी परीक्षण: पूछें कि क्या होगा अगर आपने इनमें से एक field या method हटा दिया। अगर अन्य fields का एक गुच्छा इसके साथ अर्थहीन हो जाएगा, तो वह गुच्छा निकासी के लिए एक उम्मीदवार है।

लाभ एक whiteboard के बजाय वास्तविक कोड पर लागू [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/) है। हर class छोटी और परीक्षण करने में आसान हो जाती है, नई class का पुन: उपयोग किया जा सकता है (ग्राहकों के पास भी cards हैं, केवल subscriptions के पास नहीं), और एक क्षेत्र में बदलाव असंबंधित परीक्षणों में लहरें भेजना बंद कर देते हैं। Extract Class एक [बड़ी क्लास](../बड़ी-क्लास/) का मुख्य इलाज और एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) से बाहर का पहला कदम भी है।

## प्रक्रिया

1. **तय करें कि ज़िम्मेदारियों को कैसे विभाजित करना है।** लिखें कि कौन से fields और methods नई अवधारणा से संबंधित हैं। अगर विभाजन अस्पष्ट है, तो अक्सर data से शुरू करना और methods को पालन करने देना बेहतर है।
2. **नई class बनाएँ** और इसे उस ज़िम्मेदारी के आधार पर नाम दें जो यह लेती है। अगर पुरानी class का नाम अब जो बचा है उसमें फ़िट नहीं होता, तो उसका भी नाम बदलें (या योजना बनाएँ)।
3. **पुरानी class से नई तक एक link बनाएँ।** आमतौर पर पुरानी class एक field में एक instance बनाती है और उसकी स्वामी होती है। नई से पुरानी तक एक back-link से बचें जब तक आपको वास्तव में इसकी ज़रूरत न हो; एक-तरफ़ा संदर्भ सरल हैं।
4. **हर field पर [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/) का उपयोग करें जिसे आप ले जाना चाहते हैं।** हर एक के बाद परीक्षण करें। अभी के लिए मूल class पर पुराने accessors को प्रत्यायोजित करने वाले methods के रूप में रखें, ताकि callers अभी न बदलें।
5. **methods को नई class में ले जाने के लिए [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/) का उपयोग करें।** निचले-स्तर के methods (वे जो दूसरों द्वारा call किए जाते हैं बजाय दूसरों को call करने के) से शुरू करें, ताकि हर चाल में फिर से जोड़ने के लिए कम निर्भरताएँ हों। हर चाल के बाद परीक्षण करें।
6. **दोनों classes के interfaces की समीक्षा करें।** उन प्रत्यायोजित methods को हटाएँ जिनकी किसी caller को ज़रूरत नहीं है, उन methods का नाम बदलें जिनके नाम केवल पुराने संदर्भ में अर्थपूर्ण थे, और तय करें कि क्या नई class को clients के सामने उजागर किया जाना चाहिए।
7. **तय करें कि नए object को उजागर करना है या नहीं।** अगर आप इसे उजागर करते हैं, तो तय करें कि यह एक संदर्भ है या एक अपरिवर्तनीय मान। अगर यह एक मान हो सकता है, तो [रेफ़रेंस को वैल्यू में बदलें](../रेफ़रेंस-को-वैल्यू-में-बदलें/) इसे साझा करना सुरक्षित बनाता है।

## उदाहरण

यहाँ एक software-as-a-service product के लिए एक subscription class है। इसने समय के साथ payment-card विवरण इकट्ठा किए हैं।

```typescript
type Plan = "starter" | "team" | "business";

const MONTHLY_PRICE_CENTS: Record<Plan, number> = {
  starter: 900,
  team: 2_900,
  business: 9_900,
};

export class Subscription {
  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    public cardBrand: string,
    public cardLast4: string,
    public cardExpMonth: number,
    public cardExpYear: number,
    public cardProviderToken: string,
  ) {}

  monthlyChargeCents(): number {
    return MONTHLY_PRICE_CENTS[this.plan] * this.seats;
  }

  cardLabel(): string {
    return `${this.cardBrand} ending ${this.cardLast4}`;
  }

  cardExpiresBefore(date: Date): boolean {
    // Cards are valid through the last day of the expiry month.
    const firstInvalidDay = new Date(this.cardExpYear, this.cardExpMonth, 1);
    return firstInvalidDay <= date;
  }

  renewalNotice(): string {
    const warning = this.cardExpiresBefore(this.renewsOn)
      ? " Your card expires before then, please update it."
      : "";
    return (
      `Your ${this.plan} plan renews on ${this.renewsOn.toDateString()}. ` +
      `We will charge ${this.cardLabel()} ${(this.monthlyChargeCents() / 100).toFixed(2)}.` +
      warning
    );
  }
}
```

पाँच `card*` fields एक prefix साझा करते हैं, और `cardLabel` और `cardExpiresBefore` केवल उनका उपयोग करते हैं। account settings page, जो subscriptions के बजाय ग्राहकों से निपटता है, ने label तर्क को दोहराया है। यह पर्याप्त प्रमाण है।

**चरण 2 और 3: class बनाएँ और उससे link करें।** इसे पुराने constructor में बनाएँ ताकि callers अप्रभावित रहें।

```typescript
export class PaymentCard {
  constructor(
    readonly brand: string,
    readonly last4: string,
    readonly expMonth: number,
    readonly expYear: number,
    readonly providerToken: string,
  ) {
    if (!/^d{4}$/.test(last4)) throw new RangeError("last4 must be four digits");
    if (expMonth < 1 || expMonth > 12) throw new RangeError("expMonth must be 1-12");
  }
}
```

**चरण 4: fields को एक-एक करके ले जाएँ, प्रत्यायोजित accessors रखते हुए।** सभी पाँच चालों के बाद, subscription अंदर से ऐसी दिखती है, जबकि इसकी सार्वजनिक सतह वही है।

```typescript
export class Subscription {
  #card: PaymentCard;

  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    cardBrand: string,
    cardLast4: string,
    cardExpMonth: number,
    cardExpYear: number,
    cardProviderToken: string,
  ) {
    this.#card = new PaymentCard(cardBrand, cardLast4, cardExpMonth, cardExpYear, cardProviderToken);
  }

  get cardBrand(): string {
    return this.#card.brand;
  }
  get cardLast4(): string {
    return this.#card.last4;
  }
  // ...and so on for the other three fields
}
```

**चरण 5: methods ले जाएँ।** `cardLabel` और `cardExpiresBefore` `PaymentCard` में जाते हैं, अपना `card` prefix खोते हुए क्योंकि class का नाम अब इसे प्रदान करता है।

```typescript
export class PaymentCard {
  // ...constructor as above

  label(): string {
    return `${this.brand} ending ${this.last4}`;
  }

  expiresBefore(date: Date): boolean {
    const firstInvalidDay = new Date(this.expYear, this.expMonth, 1);
    return firstInvalidDay <= date;
  }
}
```

**चरण 6 और 7: interfaces साफ़ करें।** callers जो केवल subscription के ज़रिए card fields पढ़ते हैं `subscription.card` पर स्विच किए जाते हैं, और प्रत्यायोजित getters हटा दिए जाते हैं। card अपरिवर्तनीय है, इसलिए इसे उजागर करना सुरक्षित है, और एक card बदलना पाँच के बजाय एक अकेला assignment है।

```typescript
export class Subscription {
  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    public card: PaymentCard,
  ) {}

  monthlyChargeCents(): number {
    return MONTHLY_PRICE_CENTS[this.plan] * this.seats;
  }

  renewalNotice(): string {
    const warning = this.card.expiresBefore(this.renewsOn)
      ? " Your card expires before then, please update it."
      : "";
    return (
      `Your ${this.plan} plan renews on ${this.renewsOn.toDateString()}. ` +
      `We will charge ${this.card.label()} ${(this.monthlyChargeCents() / 100).toFixed(2)}.` +
      warning
    );
  }
}

// usage
const card = new PaymentCard("Visa", "4242", 6, 2026, "tok_9f8e7d");
const sub = new Subscription("acct_311", "team", 5, new Date(2026, 6, 1), card);
console.log(sub.renewalNotice());
// Your team plan renews on Wed Jul 01 2026. We will charge Visa ending 4242 145.00. Your card expires before then, please update it.

// The account settings page now reuses the same class.
console.log(card.label(), card.expiresBefore(new Date(2026, 5, 15)));
// Visa ending 4242 false

sub.card = new PaymentCard("Mastercard", "4444", 11, 2029, "tok_1a2b3c");
```

अंतिम constructor signature बदल गया, जो subscriptions बनाने वाले किसी के लिए भी एक तोड़ने वाला बदलाव है। कई call sites वाले एक codebase में, पुराने constructor आकार को कुछ समय के लिए रखें (या एक static factory जोड़ें) और [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) के साथ callers को migrate करें। refactoring फिर भी इसके लायक है: समाप्ति नियम के अब अपने unit tests हैं जिन्हें एक plan, seat गिनती, या नवीनीकरण तिथि की ज़रूरत नहीं है, और अगले feature, एक वैकल्पिक payment method के रूप में bank debits का समर्थन करने, के पास एक स्पष्ट सीवन है जहाँ एक `PaymentMethod` interface जा सकता है।

## कब उपयोग करें

- **जब फ़ील्ड और मेथड का एक सबसेट अपनी अवधारणा बनाता है**, अक्सर एक साझा नाम प्रीफ़िक्स या फ़ील्ड के एक समूह के रूप में दिखता है जो हमेशा एक साथ सेट होते हैं।
- **जब एक क्लास असंबंधित कारणों से बदलती है।** अगर दो टीमें या दो प्रकार के फ़ीचर अनुरोध एक ही क्लास को अलग स्थानों पर संपादित करते रहते हैं, तो उस रेखा के साथ विभाजित करें।
- **जब आप एक क्लास के भाग को कहीं और पुन: उपयोग करना चाहते हैं।** भाग को निकालना अन्य क्लास को बाक़ी विरासत में लिए या कॉपी किए बिना इसे रखने देता है।
- **जब एक व्यवहार के परीक्षण के लिए बहुत सी असंबंधित स्थिति बनानी पड़ती है।** एक छोटी क्लास को एक परीक्षण में केवल अपने डेटा की ज़रूरत है।
- **जब एक क्लास का केवल भाग भिन्न होता है।** भिन्न भाग को निकालना आपको पूरी चीज़ को सबक्लास किए बिना इसे अलग कार्यान्वयनों से बदलने देता है ([स्ट्रैटेजी](../स्ट्रैटेजी/) या [सबक्लास को डेलिगेट से बदलें](../सबक्लास-को-डेलिगेट-से-बदलें/) की ओर एक कदम)।

## कब उपयोग न करें

- **जब “ज़िम्मेदारी” बिना व्यवहार का एक field है।** एक अकेली property और कोई नियम वाला एक wrapper अभी एक class नहीं है; field को जहाँ है वहीं छोड़ें, या [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/) का उपयोग करें अगर मान के अपने नियम हैं।
- **जब विभाजन एक तंग गुच्छे को काटेगा।** अगर जिन methods को आप ले जाना चाहते हैं वे लगातार उन fields को पढ़ते हैं जिन्हें आप रखना चाहते हैं, और इसके विपरीत, तो दोनों आधे वास्तव में एक अवधारणा हैं। निकालना दो classes बनाता है जो एक दूसरे से बकबक करती हैं (दोनों दिशाओं में [फ़ीचर एनवी](../फ़ीचर-एनवी/))।
- **जब class एक सीमा पर एक data धारक है।** एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) जो एक JSON payload या एक database पंक्ति को प्रतिबिंबित करता है अपने format द्वारा आकार दिया गया है। transport type को पुनर्गठित करने के बजाय अपने domain कोड में अवधारणा को model करें।
- **जब आपको तुरंत एक back-reference की ज़रूरत होगी।** अगर नई class अपना काम केवल अपने अधिकांश data के लिए पुरानी में वापस call करके कर सकती है, तो आपने एक [मैसेज चेन](../मैसेज-चेन/) जनरेटर पाया है, एक साफ़ सीमा नहीं। विभाजन पर पुनर्विचार करें।
- **जब सीमा अनुमानित है।** एक 120-पंक्ति class को चार 30-पंक्ति classes में इस डर से विभाजित करना कि एक भाग किसी दिन पुन: उपयोग होगा बिना लाभ के नेविगेशन जोड़ता है। दबाव वास्तविक होने तक प्रतीक्षा करें; [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) देखें।

## उलटी रीफ़ैक्टरिंग

[क्लास इनलाइन करें](../क्लास-इनलाइन-करें/) ठीक उलटा है: यह एक class को जो अब अपना भार नहीं उठाती वापस उस class में मोड़ता है जो इसका उपयोग करती है। दोनों अक्सर क्रम में उपयोग होते हैं। जब ज़िम्मेदारियाँ दो classes के बीच बुरी तरह विभाजित हैं, तो एक को दूसरे में inline करें ताकि एक अकेली संयुक्त class मिले, फिर एक बेहतर रेखा के साथ फिर से निकालें।

## संबंधित पैटर्न

- [क्लास इनलाइन करें](../क्लास-इनलाइन-करें/): उलटा, बहुत कम करने वाली एक class को वापस उसके उपयोगकर्ता में मिलाना।
- [बड़ी क्लास](../बड़ी-क्लास/): वह code smell जिसका Extract Class सबसे सीधे इलाज करता है।
- [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/): कई असंबंधित कारणों से बदलने वाली एक class की smell, उन कारणों को अलग करके ठीक की जाती है।
- [डेटा क्लम्प्स](../डेटा-क्लम्प्स/): fields के समूह जो एक साथ यात्रा करते हैं और एक class होना चाहते हैं।
- [फ़ील्ड स्थानांतरित करें](../फ़ील्ड-स्थानांतरित-करें/) और [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): छोटी refactorings जो निकासी को अंजाम देती हैं।
- [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/): विभाजन के पीछे का design सिद्धांत।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): विशेष मामला जहाँ निकाली गई class एक मान लपेटती है।
- [डेलिगेट छिपाएँ](../डेलिगेट-छिपाएँ/): क्या करें अगर clients मूल class के ज़रिए नई में आपकी इच्छा से अधिक पहुँचने लगें।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 7, “Encapsulation”, Extract Class प्रस्तुत करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Extract Class”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/extractClass.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल प्रविष्टि, “Moving Features Between Objects” अध्याय में।
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। Single Responsibility Principle पर अध्याय बदलने के कारण द्वारा classes को विभाजित करना समझाता है।
- Craig Larman, *Applying UML and Patterns*, तीसरा संस्करण, Prentice Hall, 2004। GRASP patterns High Cohesion और Information Expert यह तय करने के लिए शब्दावली देते हैं कि विभाजन कहाँ जाता है।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। Strategy और State की ओर कई refactorings एक निकाली गई class से शुरू होती हैं।
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। अध्याय 20, “This Class Is Too Big and I Don't Want It to Get Any Bigger”, बड़ी classes में ज़िम्मेदारियाँ खोजने को कवर करता है।
- Wikipedia, “Cohesion (computer science)”। <https://en.wikipedia.org/wiki/Cohesion_(computer_science)>
- Wikipedia, “Single-responsibility principle”। <https://en.wikipedia.org/wiki/Single-responsibility_principle>
