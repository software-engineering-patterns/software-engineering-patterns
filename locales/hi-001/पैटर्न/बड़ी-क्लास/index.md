---
title: बड़ी क्लास
slug: बड़ी-क्लास
category: code-smells
kind: code-smell
summary: एक class जो बहुत अधिक करने का प्रयास करती है, बहुत अधिक fields, बहुत अधिक methods, या बहुत अधिक कोड से दिखती है, इसलिए इसे समझना, परीक्षण करना, और सुरक्षित रूप से बदलना कठिन है।
aliases:
  - बड़ी क्लास
  - फूली हुई क्लास
  - ब्लॉब
  - Large Class
  - Bloated Class
  - Blob
tags:
  - cohesion
  - maintainability
  - refactoring
  - code-quality
related:
  - गॉड-ऑब्जेक्ट
  - डाइवर्जेंट-चेंज
  - लंबा-फ़ंक्शन
  - डेटा-क्लम्प्स
  - क्लास-निकालें
  - सुपरक्लास-निकालें
  - एकल-उत्तरदायित्व-सिद्धांत
  - हाई-कोहेज़न
---
# बड़ी क्लास

## सारांश

एक Large Class एक class है जिसने एक से अधिक काम ले लिए हैं। आप आमतौर पर इसे आकार से देखते हैं: दर्जनों fields, methods की एक लंबी सूची, एक file जिसमें आप मिनटों तक scroll करते हैं। आकार लक्षण है, रोग नहीं। रोग निम्न [cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) है: fields और methods के समूह जिनका एक दूसरे से कम लेना-देना है एक class साझा करते हैं क्योंकि यह उन्हें रखने का सुविधाजनक स्थान था। *Refactoring* में, Martin Fowler और Kent Beck देखते हैं कि बहुत अधिक fields वाली एक class [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) के लिए एक स्वाभाविक घर है, और कि इलाज लगभग हमेशा इसके अंदर छिपी छोटी classes को खोजना और उन्हें बाहर खींचना है।

## लक्षण

- कई instance fields, विशेष रूप से fields के समूह जो एक prefix या suffix साझा करते हैं (`billingStreet`, `billingCity`, `billingPostcode`; `retryCount`, `retryAt`, `retryReason`)।
- fields जो केवल कुछ methods द्वारा उपयोग किए जाते हैं, और methods जो केवल कुछ fields का उपयोग करते हैं। अगर आप एक graph बनाते कि कौन से methods किन fields को छूते हैं, तो यह समूहों में बँट जाता।
- लंबी parameter सूचियों वाले constructors और setup कोड जिसकी अधिकांश callers को ज़रूरत नहीं।
- class का नाम अस्पष्ट है या `Manager`, `Service`, `Helper`, या `Processor` जैसा एक suffix रखता है क्योंकि कोई अधिक विशिष्ट नाम वह सब फ़िट नहीं करता जो यह करती है।
- अलग callers public methods के असंयुक्त subsets का उपयोग करते हैं।
- बदलने के कई असंबंधित कारण: class billing, emails, और reporting के बारे में commits में समान रूप से दिखती है (वह [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/) है)।
- परीक्षणों को बड़े fixtures चाहिए, और एक feature का परीक्षण उसी class में एक असंबंधित feature में बदलाव के कारण विफल होता है।
- file लगभग हर pull request में बढ़ती है, और इसमें merge conflicts नियमित हैं।

## यह नुकसानदेह क्यों है

एक class समझ की एक इकाई है। जब आप इसे खोलते हैं, आप इसके उद्देश्य को अपने दिमाग़ में रखने की उम्मीद करते हैं। पाँच ज़िम्मेदारियों वाली एक class आपको उनमें से किसी एक को बदलने के लिए सभी पाँच को लोड करने के लिए मजबूर करती है, क्योंकि आप आसानी से नहीं बता सकते कि आप जिस method को संपादित कर रहे हैं वह वास्तव में किन fields पर निर्भर है।

बड़ी classes **अवधारणाओं को भी छिपाती हैं**। `cardLast4`, `cardBrand`, `cardExpiryMonth`, और `cardExpiryYear` नामक fields का एक समूह एक payment method है जिसे कभी अपना नाम नहीं मिला। एक नाम के बिना, इसके अपने कोई परीक्षण नहीं, कोई invariants नहीं (क्या एक समाप्त card अनुमत है?), और इसके साथ होने वाले तर्क के लिए कोई स्थान नहीं, इसलिए वह तर्क बड़ी class के methods में फैला है और अक्सर दोहराया जाता है।

वे **बदलाव और जोखिम केंद्रित करती हैं**। हर feature उसी file को छूता है, जो समीक्षाओं को धीमा, merge conflicts को अधिक बार, और regressions को अधिक संभावित बनाता है, क्योंकि एक ज़िम्मेदारी के उद्देश्य से एक बदलाव साझा स्थिति के ज़रिए दूसरी को परेशान कर सकता है।

और वे **पुन: उपयोग और परीक्षण का विरोध करती हैं**। आप billing, notification, और persistence कोड को साथ घसीटे बिना dunning तर्क का कहीं और पुन: उपयोग नहीं कर सकते जिसके बगल में यह बैठता है। एक व्यवहार का परीक्षण करने के लिए आपको पूरा object बनाना होगा।

## कारण

- **संचय।** हर feature उस class में “बस एक और field” जोड़ता है जो पहले से editor में खुली है। कोई एक बदलाव बुरा नहीं दिखता।
- **एक नाम जो सब कुछ आमंत्रित करता है।** `OrderManager` कोई भी order-संबंधित कोड स्वीकार कर सकता है, इसलिए यह करता है।
- **classes बनाने का डर।** कुछ टीमें नई classes को overhead मानती हैं, या एक framework उन्हें wire करना अजीब बनाता है।
- **एक object भाषा में प्रक्रियात्मक सोच।** data और उस पर functions कई सहयोगी objects के रूप में model होने के बजाय प्रति feature एक service class में इकट्ठे हो जाते हैं।
- **लापता domain शब्दावली।** किसी ने अवधारणाओं (billing schedule, retry नीति, payment method) को नाम नहीं दिया, इसलिए निकालने के लिए कुछ नहीं है।

## उदाहरण

एक subscription platform में एक `Subscription` class है। यह छोटी शुरू हुई। अब यह plan, billing cycle, संग्रहीत card, विफल-भुगतान retries (dunning), और ग्राहक emails संभालती है।

```typescript
type Plan = "basic" | "pro" | "team";

export class Subscription {
  plan: Plan;
  seats: number;
  // billing cycle
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  billingInterval: "month" | "year";
  // stored card
  cardBrand: string;
  cardLast4: string;
  cardExpiryMonth: number;
  cardExpiryYear: number;
  // dunning
  failedAttempts = 0;
  nextRetryAt: Date | null = null;
  // notifications
  customerEmail: string;
  lastReminderSentAt: Date | null = null;

  constructor(init: {
    plan: Plan; seats: number; start: Date; interval: "month" | "year"; email: string;
    card: { brand: string; last4: string; expMonth: number; expYear: number };
  }) {
    this.plan = init.plan;
    this.seats = init.seats;
    this.billingInterval = init.interval;
    this.currentPeriodStart = init.start;
    this.currentPeriodEnd = Subscription.addInterval(init.start, init.interval);
    this.customerEmail = init.email;
    this.cardBrand = init.card.brand;
    this.cardLast4 = init.card.last4;
    this.cardExpiryMonth = init.card.expMonth;
    this.cardExpiryYear = init.card.expYear;
  }

  priceCents(): number {
    const perSeat = { basic: 900, pro: 2900, team: 4900 }[this.plan];
    const monthly = perSeat * this.seats;
    return this.billingInterval === "year" ? monthly * 10 : monthly;
  }

  advancePeriod(): void {
    this.currentPeriodStart = this.currentPeriodEnd;
    this.currentPeriodEnd = Subscription.addInterval(this.currentPeriodStart, this.billingInterval);
  }

  cardExpiresBefore(date: Date): boolean {
    const expiry = new Date(Date.UTC(this.cardExpiryYear, this.cardExpiryMonth, 1));
    return expiry <= date;
  }

  recordFailedPayment(now: Date): void {
    this.failedAttempts++;
    const delayDays = [1, 3, 7][this.failedAttempts - 1];
    this.nextRetryAt = delayDays ? new Date(now.getTime() + delayDays * 86_400_000) : null;
  }

  shouldCancelForNonPayment(): boolean {
    return this.failedAttempts >= 3 && this.nextRetryAt === null;
  }

  renewalReminderText(): string {
    return `Your ${this.plan} plan renews on ${this.currentPeriodEnd.toDateString()} ` +
      `for $${(this.priceCents() / 100).toFixed(2)}, charged to ${this.cardBrand} ending ${this.cardLast4}.`;
  }

  private static addInterval(from: Date, interval: "month" | "year"): Date {
    const d = new Date(from);
    if (interval === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
  }
}
```

यह केवल लगभग 80 पंक्तियाँ हैं, लेकिन समूह पहले से दिखते हैं। `advancePeriod` और `addInterval` केवल period fields को छूते हैं। `cardExpiresBefore` केवल card fields को छूता है। `recordFailedPayment` और `shouldCancelForNonPayment` केवल dunning fields को छूते हैं। एक वास्तविक codebase में हर समूह अपने किनारे के मामले उगाता है (proration, card updates, grace periods), और class हर कुछ महीनों में आकार में दोगुनी होती है।

प्रति समूह एक बार [क्लास निकालें](../क्लास-निकालें/) लागू करना हर अवधारणा को एक नाम और एक घर देता है:

```typescript
type Plan = "basic" | "pro" | "team";
type Interval = "month" | "year";

export class BillingPeriod {
  constructor(readonly start: Date, readonly interval: Interval) {}

  get end(): Date {
    const d = new Date(this.start);
    if (this.interval === "month") d.setUTCMonth(d.getUTCMonth() + 1);
    else d.setUTCFullYear(d.getUTCFullYear() + 1);
    return d;
  }

  next(): BillingPeriod {
    return new BillingPeriod(this.end, this.interval);
  }
}

export class PaymentCard {
  constructor(
    readonly brand: string,
    readonly last4: string,
    private readonly expMonth: number,
    private readonly expYear: number,
  ) {}

  expiresBefore(date: Date): boolean {
    return new Date(Date.UTC(this.expYear, this.expMonth, 1)) <= date;
  }

  describe(): string {
    return `${this.brand} ending ${this.last4}`;
  }
}

export class DunningSchedule {
  private static readonly retryDelaysDays = [1, 3, 7];
  #failedAttempts = 0;
  #nextRetryAt: Date | null = null;

  recordFailure(now: Date): void {
    this.#failedAttempts++;
    const delay = DunningSchedule.retryDelaysDays[this.#failedAttempts - 1];
    this.#nextRetryAt = delay ? new Date(now.getTime() + delay * 86_400_000) : null;
  }

  get nextRetryAt(): Date | null { return this.#nextRetryAt; }
  get exhausted(): boolean { return this.#failedAttempts >= DunningSchedule.retryDelaysDays.length && this.#nextRetryAt === null; }
}

export class Subscription {
  readonly dunning = new DunningSchedule();

  constructor(
    readonly plan: Plan,
    readonly seats: number,
    public period: BillingPeriod,
    public card: PaymentCard,
    readonly customerEmail: string,
  ) {}

  priceCents(): number {
    const perSeat = { basic: 900, pro: 2900, team: 4900 }[this.plan];
    return perSeat * this.seats * (this.period.interval === "year" ? 10 : 1);
  }

  renew(): void {
    this.period = this.period.next();
  }
}

export function renewalReminderText(sub: Subscription): string {
  return `Your ${sub.plan} plan renews on ${sub.period.end.toDateString()} ` +
    `for $${(sub.priceCents() / 100).toFixed(2)}, charged to ${sub.card.describe()}.`;
}

// Usage
const sub = new Subscription(
  "pro", 4,
  new BillingPeriod(new Date(Date.UTC(2026, 0, 15)), "month"),
  new PaymentCard("Visa", "4242", 3, 2027),
  "billing@acme.example",
);
sub.dunning.recordFailure(new Date());
if (sub.card.expiresBefore(sub.period.end)) console.log("Ask the customer to update their card");
console.log(renewalReminderText(sub));
```

हर नई class संपूर्ण रूप से परीक्षण करने के लिए पर्याप्त छोटी है: महीने के अंत और लीप वर्षों में `BillingPeriod.next`, retry गिनतियों में `DunningSchedule`, सीमा महीने पर `PaymentCard.expiresBefore`। `Subscription` plan, seats, और कीमत तक सिकुड़ गई, जो नाम ने वादा किया था। reminder text एक function में चला गया, क्योंकि email copy को format करना एक प्रस्तुति चिंता है जो billing नियमों से अलग कारणों से बदलती है।

## मददगार रीफ़ैक्टरिंग

- [क्लास निकालें](../क्लास-निकालें/): मुख्य उपकरण। fields का एक समूह और उनका उपयोग करने वाले methods खोजें, और उन्हें एक नई class में ले जाएँ।
- [सुपरक्लास निकालें](../सुपरक्लास-निकालें/): जब समूह अन्य classes के साथ साझा व्यवहार है, तो इसे एक सामान्य parent में ऊपर खींचें। जब “is a” संबंध संदिग्ध हो तो प्रत्यायोजन पसंद करें।
- [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/): जब fields और methods केवल कुछ प्रकार के object पर लागू होते हैं (केवल “team” plans के seat admins हैं), तो प्रकार द्वारा विभाजित करें।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): जब class एक type field पर दोहराए switches के कारण बड़ी है।
- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): fields जो हमेशा एक साथ यात्रा करते हैं, एक [डेटा क्लम्प्स](../डेटा-क्लम्प्स/) संकेत, अक्सर पहली निकाली गई class बनते हैं।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) और [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/): पहले लंबे methods तोड़ें, ताकि आप देख सकें कि हर टुकड़ा वास्तव में किन fields का उपयोग करता है, फिर टुकड़ों को उनके नए घरों में ले जाएँ।

Fowler से एक उपयोगी चाल: देखें कि clients class का उपयोग कैसे करते हैं। अगर अलग clients इसके features के अलग subsets का उपयोग करते हैं, तो हर subset एक अलग class का उम्मीदवार है।

## कब उपयोग करें

एक class को बड़ा छोड़ना एक उचित विकल्प है जब:

- क्लास स्वाभाविक रूप से कई विशेषताओं वाली एक अकेली सुसंगत अवधारणा है, जैसे एक बड़े बाहरी एपीआई पेलोड के लिए एक उत्पन्न डेटा ट्रांसफ़र ऑब्जेक्ट।
- यह एक [फ़साड](../फ़साड/) है जो जानबूझकर कई सबसिस्टम पर एक व्यापक, सरल इंटरफ़ेस प्रदान करता है, और हर मेथड एक छोटा प्रत्यायोजन है।
- यह उत्पन्न कोड है (प्रोटोकॉल बफ़र, ओआरएम मॉडल, पार्सर आउटपुट) जिसे आप हाथ से संपादित नहीं करते।
- कोड जल्द हटाने या बदलने के लिए निर्धारित है, और इसे विभाजित करना केवल मंथन जोड़ेगा।
- विभाजन एक कसकर जुड़े एल्गोरिदम (एक स्टेट मशीन, एक संख्यात्मक सॉल्वर) को उन क्लास में बिखेर देगा जिन्हें फिर भी अपनी सारी स्थिति साझा करनी होगी।

## कब उपयोग न करें

class को विभाजित करें जब:

- आप दो या अधिक अलग ज़िम्मेदारियों का नाम ले सकते हैं, और fields उन रेखाओं के साथ समूहों में बँटते हैं।
- असंबंधित features के लिए बदलाव एक ही file में उतरते रहते हैं, और इसके कारण समीक्षाएँ या merges धीमे हो रहे हैं।
- एक व्यवहार के परीक्षणों को कई अन्य के लिए स्थिति set up करने की ज़रूरत है।
- fields का वही छोटा समूह कहीं और दोहराया या इधर-उधर पास किया जाता है।
- class एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) की ओर बढ़ रही है जिस पर बाक़ी सिस्टम निर्भर है।

## संबंधित पैटर्न

- [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): इस सड़क के अंत में anti-pattern, जहाँ एक class सिस्टम के अधिकांश भाग को जानती और नियंत्रित करती है। एक Large Class स्थानीय smell है; एक God Object architectural परिणाम है।
- [डाइवर्जेंट चेंज](../डाइवर्जेंट-चेंज/): कई अलग कारणों से बदली एक class। अक्सर वही समस्या जो source के बजाय version इतिहास से देखी गई।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): method-स्तरीय समकक्ष, और अक्सर बड़ी classes के अंदर पाया जाता है।
- [डेटा क्लम्प्स](../डेटा-क्लम्प्स/): fields के समूह जो एक साथ यात्रा करते हैं और अपनी class बनना चाहते हैं।
- [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/): वह सिद्धांत जो आपको बताता है कि कहाँ काटना है।
- [हाई कोहेज़न](../हाई-कोहेज़न/): GRASP सिद्धांत जिसे एक विभाजन बहाल करता है।
- [आलसी एलिमेंट](../आलसी-एलिमेंट/): विपरीत smell, अपना वज़न कमाने के लिए बहुत छोटी एक class। दर्जनों तुच्छ classes में अति-सुधार न करें।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ लिखा)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, refactorings का online catalog, “Extract Class”। <https://refactoring.com/catalog/extractClass.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, अध्याय 10, “Classes”।
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। सामान्यतः बताए गए Single Responsibility Principle का स्रोत।
- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। “The Blob” का वर्णन करता है।
- Craig Larman, *Applying UML and Patterns*, तीसरा संस्करण, Prentice Hall, 2004। High Cohesion सहित GRASP सिद्धांत।
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003।
- Wikipedia, “God object”। <https://en.wikipedia.org/wiki/God_object>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
