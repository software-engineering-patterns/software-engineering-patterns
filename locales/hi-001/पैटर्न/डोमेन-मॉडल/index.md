---
title: डोमेन मॉडल
slug: डोमेन-मॉडल
category: enterprise-application
kind: pattern
summary: बिज़नेस को ऑब्जेक्ट के एक जाल के रूप में प्रस्तुत करें जो डेटा और उसे नियंत्रित करने वाले नियम दोनों रखते हैं, ताकि जटिल लॉजिक उन अवधारणाओं के साथ रहे जिनसे वह संबंधित है।
aliases:
  - डोमेन मॉडल
  - समृद्ध डोमेन मॉडल
  - Rich domain model
tags:
  - poeaa
  - domain-logic
  - object-oriented
  - domain-driven-design
related:
  - ट्रांज़ैक्शन-स्क्रिप्ट
  - टेबल-मॉड्यूल
  - सर्विस-लेयर
  - डेटा-मैपर
  - एक्टिव-रिकॉर्ड
  - एनीमिक-डोमेन-मॉडल
  - एग्रीगेट
  - वैल्यू-ऑब्जेक्ट
---
# डोमेन मॉडल

## सारांश

एक डोमेन मॉडल बिज़नेस का एक ऑब्जेक्ट मॉडल है जिसमें हर ऑब्जेक्ट अपना डेटा और उस पर लागू होने वाला व्यवहार दोनों रखता है। पंक्तियाँ लाने और निर्णय लेने वाली प्रक्रियाओं के बजाय, आपके पास `Subscription`, `Plan`, और `Invoice` ऑब्जेक्ट हैं जो जानते हैं कि ख़ुद को कैसे अपग्रेड, prorate, और निपटाना है। यह वह पैटर्न है जिसकी ओर बिज़नेस नियम असंख्य, परस्पर क्रिया करने वाले, और बदलते होने पर हाथ बढ़ाना है, और यह वह आधार है जिस पर [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design) निर्माण करता है।

## अन्य नाम

समृद्ध डोमेन मॉडल, इसे [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) एंटी-पैटर्न से विपरीत करने के लिए, जहाँ ऑब्जेक्ट डेटा रखते हैं लेकिन व्यवहार नहीं।

## उद्देश्य

हर बिज़नेस नियम को उस ऑब्जेक्ट पर रखें जो उसे ज़रूरी डेटा का मालिक है, ताकि नियम एक बार परिभाषित हों, सामान्य मेथड कॉल और polymorphism के ज़रिए संयोजित हों, और डेटाबेस के बिना मेमोरी में टेस्ट किए जा सकें।

## समस्या

आप एक software-as-a-service प्रोडक्ट के लिए बिलिंग चलाते हैं। एक ग्राहक की सब्सक्रिप्शन मासिक या वार्षिक प्लान पर हो सकती है, चक्र के बीच में अपग्रेड या डाउनग्रेड हो सकती है, रोकी जा सकती है, और एक कूपन ले सकती है। अपग्रेड दिन के अनुसार prorate होते हैं। डाउनग्रेड अगले नवीनीकरण पर प्रभावी होते हैं। रुकी हुई सब्सक्रिप्शन अपग्रेड नहीं की जा सकतीं। वार्षिक प्लान को दो महीने मुफ़्त मिलते हैं। कूपन कुछ प्लान पर लागू होते हैं और दूसरों पर नहीं, और कुछ तीन बिलिंग चक्रों के बाद समाप्त हो जाते हैं।

आपने प्रक्रियाओं से शुरू किया: `upgradeSubscription`, `renewSubscription`, `applyCoupon`। हर एक पंक्तियाँ लोड करती है, स्थिति जाँचती है, पैसा गणित करती है, और पंक्तियाँ लिखती है। अब proration नियम तीन प्रक्रियाओं में दिखता है, हर एक में थोड़ा अलग लिखा। “रुकी हुई सब्सक्रिप्शन प्लान नहीं बदल सकतीं” नियम `upgradeSubscription` में लागू है और एडमिन टूल में भुला दिया गया है। एक बग रिपोर्ट कहती है कि एक वार्षिक ग्राहक से एक मासिक proration चार्ज किया गया, और इसे ठीक करने का मतलब हर उस जगह को खोजना है जो एक दैनिक दर गणित करती है।

नियम अलग-अलग कठिन नहीं हैं। वे कठिन हैं क्योंकि वे परस्पर क्रिया करते हैं, और प्रक्रियात्मक कोड उन्हें कोई अकेला घर नहीं देता।

## संदर्भ और प्रभावी कारक

- **नियम परस्पर क्रिया करते हैं।** proration प्लान, बिलिंग अंतराल, कूपन, और सब्सक्रिप्शन की स्थिति पर निर्भर करता है। एक को बदलना दूसरों को प्रभावित करता है।
- **नियम अक्सर बदलते हैं।** मूल्य निर्धारण टीम हर तिमाही एक प्लान प्रकार या एक प्रमोशन जोड़ेगी।
- **संगति मायने रखती है।** एक सब्सक्रिप्शन बदलने वाले हर रास्ते को वही नियम लागू करने होंगे, एडमिन टूल और बैच नवीनीकरण जॉब सहित।
- **टेस्ट योग्यता।** आप “30-दिन के चक्र के 10वें दिन अपग्रेड” को मिलीसेकंड में, डेटाबेस के बिना, टेस्ट करना चाहते हैं।
- **persistence एक अलग चिंता है।** भंडारण और रिपोर्टिंग के लिए अनुकूलित एक रिलेशनल स्कीमा शायद ही कभी उस आकार से मेल खाता है जो व्यवहार को व्यक्त करना आसान बनाता है। वह अंतर [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) है।
- **प्रवेश की लागत।** एक डोमेन मॉडल को मैपिंग इन्फ्रास्ट्रक्चर, डिज़ाइन कौशल, और बिज़नेस की एक साझा समझ चाहिए। यह सरल डेटा प्रविष्टि के लिए अति है।

## समाधान

बिज़नेस अवधारणाओं को क्लास के रूप में मॉडल करें। हर क्लास को वह डेटा दें जिसकी वह मालिक है और वे ऑपरेशन जो उस डेटा को बदलते या व्याख्या करते हैं। ऑब्जेक्ट को सहयोग करने दें: एक `Subscription` अपने `Plan` से एक क़ीमत माँगता है और एक `Money` मान से ख़ुद को prorate करने को कहता है। invariants को ऑब्जेक्ट के अंदर लागू करें, ताकि किसी भी रास्ते से एक अमान्य स्टेट तक न पहुँचा जा सके। persistence को मॉडल से बाहर रखें: ऑब्जेक्ट को एक [डेटा मैपर](../डेटा-मैपर/) या [रिपॉज़िटरी](../रिपॉज़िटरी/) के ज़रिए लोड और सहेजें, या, टेबल से क़रीब से मेल खाने वाले मॉडल के लिए, [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) उपयोग करें।

प्रतिभागी ये हैं:

- **एंटिटी**: पहचान और एक जीवन चक्र वाले ऑब्जेक्ट, जैसे `Subscription` और `Customer`। [एंटिटी](../एंटिटी/) देखें।
- **वैल्यू ऑब्जेक्ट**: सामग्री से तुलना किए जाने वाले अपरिवर्तनीय मान, जैसे `Money` या `BillingPeriod`। [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) और [मनी](../मनी/) देखें।
- **नीतियाँ और रणनीतियाँ**: बदलने योग्य नियम, जैसे हर प्लान के लिए अलग proration नीतियाँ, अक्सर [स्ट्रैटेजी](../स्ट्रैटेजी/) से लागू।
- **persistence सीमा**: mappers या repositories जो ऑब्जेक्ट लोड और संग्रहीत करते हैं, ताकि मॉडल SQL के बारे में न जाने।
- **समन्वय परत**: एक [सर्विस लेयर](../सर्विस-लेयर/) या एप्लिकेशन सर्विस जो ऑब्जेक्ट लोड करती है, उनकी मेथड कॉल करती है, और ट्रांज़ैक्शन commit करती है।

मॉडल वह जगह है जहाँ एक बिज़नेस विशेषज्ञ की शब्दावली सीधे कोड में दिखती है। जब मूल्य निर्धारण टीम कहती है “एक रुकी हुई सब्सक्रिप्शन प्लान नहीं बदल सकती”, तो `Subscription` पर एक `changePlan` मेथड है जो रुकी होने पर मना करती है।

## संरचना

```mermaid
classDiagram
    class Subscription {
      +id
      +status
      +changePlan(plan, on) Money
      +pause()
      +renew(on) Invoice
    }
    class Plan {
      +code
      +interval
      +price: Money
      +rank
    }
    class Money {
      +amountCents
      +currency
      +add(Money) Money
      +multiply(ratio) Money
    }
    class BillingPeriod {
      +start
      +end
      +fractionRemaining(on) number
    }
    class Invoice
    Subscription --> Plan : current
    Subscription --> BillingPeriod : period
    Plan --> Money
    Subscription ..> Invoice : creates
```

`Subscription` वह एंटिटी है जो अपने जीवन चक्र के बारे में नियमों की मालिक है। यह क़ीमत प्रश्नों को `Plan` को, समय अंकगणित को `BillingPeriod` को, और मुद्रा अंकगणित को `Money` को सौंपती है। हर क्लास छोटी और केंद्रित है, और दिलचस्प व्यवहार उनके सहयोग से उभरता है। चित्र में कोई क्लास डेटाबेस के बारे में नहीं जानती।

## उदाहरण

```typescript
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}

export class Money {
  private constructor(readonly amountCents: number, readonly currency: string) {}
  static of(amountCents: number, currency: string): Money {
    if (!Number.isInteger(amountCents)) throw new DomainError("Money must be whole cents");
    return new Money(amountCents, currency);
  }
  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.of(this.amountCents - other.amountCents, this.currency);
  }
  multiply(ratio: number): Money {
    return Money.of(Math.round(this.amountCents * ratio), this.currency);
  }
  isPositive(): boolean {
    return this.amountCents > 0;
  }
  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new DomainError("Currency mismatch");
  }
}

const DAY_MS = 86_400_000;

export class BillingPeriod {
  constructor(readonly start: Date, readonly end: Date) {
    if (end <= start) throw new DomainError("Billing period must end after it starts");
  }
  fractionRemaining(on: Date): number {
    const total = (this.end.getTime() - this.start.getTime()) / DAY_MS;
    const left = Math.max(0, (this.end.getTime() - on.getTime()) / DAY_MS);
    return Math.ceil(left) / Math.round(total);
  }
  next(interval: "month" | "year"): BillingPeriod {
    const end = new Date(this.end);
    if (interval === "month") end.setUTCMonth(end.getUTCMonth() + 1);
    else end.setUTCFullYear(end.getUTCFullYear() + 1);
    return new BillingPeriod(this.end, end);
  }
}

export class Plan {
  constructor(
    readonly code: string,
    readonly interval: "month" | "year",
    readonly price: Money,
    readonly rank: number, // higher rank = more expensive tier
  ) {}
  isUpgradeFrom(other: Plan): boolean {
    return this.rank > other.rank;
  }
}

export interface InvoiceLine { description: string; amount: Money }

export class Subscription {
  private pendingPlan: Plan | null = null;

  constructor(
    readonly id: string,
    readonly customerId: string,
    private plan: Plan,
    private period: BillingPeriod,
    private status: "active" | "paused" | "canceled",
  ) {}

  get currentPlan(): Plan { return this.plan; }
  get scheduledPlan(): Plan | null { return this.pendingPlan; }

  /** Upgrades apply now and return the prorated charge; downgrades wait for renewal. */
  changePlan(newPlan: Plan, on: Date): InvoiceLine | null {
    if (this.status !== "active") throw new DomainError(`Cannot change plan while ${this.status}`);
    if (newPlan.code === this.plan.code) throw new DomainError("Already on this plan");
    if (newPlan.interval !== this.plan.interval) throw new DomainError("Switch billing interval at renewal");

    if (!newPlan.isUpgradeFrom(this.plan)) {
      this.pendingPlan = newPlan;
      return null;
    }
    const remaining = this.period.fractionRemaining(on);
    const charge = newPlan.price.subtract(this.plan.price).multiply(remaining);
    this.plan = newPlan;
    this.pendingPlan = null;
    return charge.isPositive()
      ? { description: `Upgrade to ${newPlan.code}, prorated`, amount: charge }
      : null;
  }

  pause(): void {
    if (this.status !== "active") throw new DomainError(`Cannot pause while ${this.status}`);
    this.status = "paused";
  }

  renew(on: Date): InvoiceLine {
    if (this.status !== "active") throw new DomainError(`Cannot renew while ${this.status}`);
    if (on < this.period.end) throw new DomainError("Period has not ended yet");
    if (this.pendingPlan) {
      this.plan = this.pendingPlan;
      this.pendingPlan = null;
    }
    this.period = this.period.next(this.plan.interval);
    return { description: `${this.plan.code} renewal`, amount: this.plan.price };
  }
}
```

उपयोग में मॉडल, पहले एक [सर्विस लेयर](../सर्विस-लेयर/) ऑपरेशन से और फिर एक सादे unit test से:

```typescript
interface SubscriptionRepository {
  get(id: string): Promise<Subscription>;
  save(subscription: Subscription): Promise<void>;
}
interface PlanCatalog { byCode(code: string): Promise<Plan> }
interface Billing { charge(customerId: string, line: InvoiceLine): Promise<void> }

export async function changePlan(
  deps: { subscriptions: SubscriptionRepository; plans: PlanCatalog; billing: Billing },
  subscriptionId: string,
  planCode: string,
): Promise<void> {
  const subscription = await deps.subscriptions.get(subscriptionId);
  const plan = await deps.plans.byCode(planCode);
  const charge = subscription.changePlan(plan, new Date()); // all the rules live here
  await deps.subscriptions.save(subscription);
  if (charge) await deps.billing.charge(subscription.customerId, charge);
}

// In-memory test, no database involved.
const usd = (cents: number) => Money.of(cents, "USD");
const basic = new Plan("basic", "month", usd(1_000), 1);
const pro = new Plan("pro", "month", usd(4_000), 2);
const sub = new Subscription(
  "sub_1", "cus_1", basic,
  new BillingPeriod(new Date("2026-03-01T00:00:00Z"), new Date("2026-03-31T00:00:00Z")),
  "active",
);
const line = sub.changePlan(pro, new Date("2026-03-16T00:00:00Z"));
console.assert(line?.amount.amountCents === 1_500, "half a cycle of a $30 difference");
```

एक प्लान बदलने वाला हर रास्ता, चाहे ग्राहक पोर्टल, एडमिन टूल, या एक सपोर्ट स्क्रिप्ट, `Subscription.changePlan` से होकर जाता है। यह नियम कि रुकी हुई सब्सक्रिप्शन प्लान नहीं बदल सकतीं ठीक एक जगह मौजूद है, और proration का टेस्ट माइक्रोसेकंड में चलता है। सर्विस फ़ंक्शन छोटा है क्योंकि मॉडल सोचने का काम करता है।

## कब उपयोग करें

- बिज़नेस नियम जटिल, असंख्य हैं, और एक-दूसरे से परस्पर क्रिया करते हैं: मूल्य निर्धारण, पात्रता, शेड्यूलिंग, underwriting, दावे, बिलिंग।
- वही नियम कई प्रवेश बिंदुओं से सुसंगत रूप से लागू होने चाहिए।
- नियम बार-बार बदलते हैं और आप चाहते हैं कि हर बदलाव एक जगह उतरे।
- आप बिज़नेस व्यवहार के लिए तेज़, डेटाबेस-मुक्त unit tests चाहते हैं।
- टीम मॉडलिंग में निवेश कर सकती है और उसकी बिज़नेस समझने वाले लोगों तक पहुँच है।
- सिस्टम से वर्षों तक जीने और बढ़ने की अपेक्षा है।

## कब उपयोग न करें

- एप्लिकेशन ज़्यादातर डेटा पर फ़ॉर्म है: हल्के सत्यापन के साथ create, read, update, delete। एक [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/) या [टेबल मॉड्यूल](../टेबल-मॉड्यूल/) सस्ता और स्पष्ट है।
- काम पर रिपोर्टिंग, थोक set-आधारित अपडेट, या एनालिटिक्स हावी हैं, जहाँ SQL स्वाभाविक भाषा है और ऑब्जेक्ट एक-एक करके लोड करना धीमा है।
- टीम में ऑब्जेक्ट-ओरिएंटेड डिज़ाइन अनुभव की कमी है और उसे बनाने का समय नहीं; एक ख़राब डिज़ाइन किया डोमेन मॉडल अच्छे प्रक्रियात्मक कोड से बदतर है।
- आपका “डोमेन मॉडल” getters और setters वाली क्लास होगा जबकि लॉजिक सर्विस में रहेगा। यह एक [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/) है: मैपिंग का भुगतान करें और कोई लाभ न पाएँ।
- एक अल्पकालिक प्रोटोटाइप या इंटीग्रेशन गोंद जहाँ नियमों पर कभी दोबारा नहीं जाया जाएगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर नियम एक जगह रहता है, उस डेटा के बगल में जिसका वह उपयोग करता है | डिज़ाइन, मैपिंग, और इन्फ्रास्ट्रक्चर में अधिक प्रारंभिक लागत |
| बढ़ती और परस्पर क्रिया करती जटिलता को सुंदर ढंग से संभालता है | ऑब्जेक्ट-ओरिएंटेड डिज़ाइन कौशल और डोमेन ज्ञान चाहिए |
| बिज़नेस व्यवहार मेमोरी में टेस्ट योग्य है | object-relational मैपिंग जटिलता और प्रदर्शन जाल जोड़ती है (N+1 क्वेरी, lazy loading आश्चर्य) |
| polymorphism और वैल्यू ऑब्जेक्ट सशर्त फैलाव हटाते हैं | set-आधारित ऑपरेशन और रिपोर्ट अटपटे ढंग से फ़िट होते हैं |
| कोड बिज़नेस शब्दावली बोलता है | सरल डोमेन के लिए अति-इंजीनियरिंग आसान |
| invariants को भुलक्कड़ कॉलरों द्वारा बायपास नहीं किया जा सकता | सीमाएँ न खींची जाएँ तो ऑब्जेक्ट ग्राफ़ बड़े और लोड करने में धीमे हो सकते हैं |

केंद्रीय तनाव जटिलता बनाम लागत है। Fowler तीन डोमेन लॉजिक पैटर्न को एक वक्र पर बिंदुओं के रूप में प्रस्तुत करते हैं: Transaction Script सरल लॉजिक के लिए सबसे सस्ता है, लेकिन जटिलता बढ़ने पर उसका प्रयास तेज़ी से चढ़ता है, जबकि Domain Model शुरू करने में अधिक लागत लेता है और बहुत धीरे बढ़ता है। कठिन हिस्सा यह जानना है कि आप वक्र पर कहाँ हैं। अगर आप प्रक्रियाओं में दोहराए गए नियम, कई जगहों पर एक ही type code पर स्विच करती शर्तें, या असंगत रूप से लागू नियमों से बग देखते हैं, तो डोमेन प्रक्रियाओं से बड़ा हो गया है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **persistence को बाहर रखें।** एक [डेटा मैपर](../डेटा-मैपर/) उपयोग करें (अधिकांश object-relational mappers, जैसे Hibernate, Entity Framework Core, या TypeORM का data mapper मोड) ताकि मॉडल डेटाबेस के बिना टेस्ट किया जा सके। [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) तब स्वीकार्य है जब मॉडल टेबल को क़रीब से प्रतिबिंबित करे।
- **सीमाएँ खींचें।** साथ बदलने वाले ऑब्जेक्ट को एक अकेले root वाले एक [एग्रीगेट](../एग्रीगेट/) में समूहित करें, और aggregate को एक इकाई के रूप में लोड या सहेजें। यह ऑब्जेक्ट ग्राफ़ को छोटा और ट्रांज़ैक्शन को छोटा रखता है।
- **वैल्यू ऑब्जेक्ट का उदारता से उपयोग करें।** `Money`, `BillingPeriod`, और `EmailAddress` बग की पूरी श्रेणियाँ हटाते हैं और मेथड को बिज़नेस भाषा की तरह पढ़ने योग्य बनाते हैं।
- **setters उजागर करने से बचें।** सार्वजनिक setters कॉलरों को नियम बायपास करने के लिए आमंत्रित करते हैं। इसके बजाय `pause()` और `changePlan()` जैसी इरादा-प्रकट मेथड उजागर करें।
- **सर्विस परत को पतला रखें।** एप्लिकेशन सर्विस को लोड, कॉल, और सहेजना चाहिए। अगर उनमें बिज़नेस नियमों के बारे में `if` कथन हैं, तो वे नियम शायद मॉडल में होने चाहिए।
- **क्वेरी प्रदर्शन पर नज़र रखें।** [लेज़ी लोड](../लेज़ी-लोड/) सावधानी से उपयोग करें, और स्क्रीन और रिपोर्ट के लिए केवल-पठन क्वेरी सीधे लिखें, मॉडल को बायपास करते हुए। वह विभाजन [कमांड क्वेरी रिस्पॉन्सिबिलिटी सेग्रीगेशन](../कमांड-क्वेरी-रिस्पॉन्सिबिलिटी-सेग्रीगेशन/) का शुरुआती बिंदु है।

## ज्ञात उपयोग

- Fowler की PoEAA पैटर्न का वर्णन करती है और एक राजस्व पहचान उदाहरण से उसकी Transaction Script और Table Module से तुलना करती है।
- Eric Evans की *Domain-Driven Design* एक शिपिंग और कार्गो रूटिंग उदाहरण के साथ, एक समृद्ध डोमेन मॉडल पर एक पूरा डिज़ाइन दृष्टिकोण बनाती है।
- Microsoft का eShopOnContainers संदर्भ एप्लिकेशन अपनी ऑर्डरिंग माइक्रोसर्विस को एक DDD-शैली डोमेन मॉडल के साथ लागू करता है, .NET माइक्रोसर्विस आर्किटेक्चर गाइड में प्रलेखित।
- Ruby on Rails एप्लिकेशन जो अपने Active Record मॉडल पर व्यवहार रखते हैं, पैटर्न का एक हल्का रूप हैं।

## संबंधित पैटर्न

- [ट्रांज़ैक्शन स्क्रिप्ट](../ट्रांज़ैक्शन-स्क्रिप्ट/): प्रक्रियात्मक विकल्प; सरल लॉजिक के लिए सरल, बढ़ाने में कठिन।
- [टेबल मॉड्यूल](../टेबल-मॉड्यूल/): रिकॉर्ड सेट पर हर टेबल के लिए एक क्लास; दोनों के बीच एक मध्य मार्ग।
- [एनीमिक डोमेन मॉडल](../एनीमिक-डोमेन-मॉडल/): व्यवहार से वंचित डोमेन क्लास का एंटी-पैटर्न।
- [सर्विस लेयर](../सर्विस-लेयर/): समन्वय परत जो मॉडल के आसपास ऑपरेशन और ट्रांज़ैक्शन सीमाएँ परिभाषित करती है।
- [डेटा मैपर](../डेटा-मैपर/): मॉडल को डेटाबेस से स्वतंत्र रखता है।
- [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/): स्कीमा को प्रतिबिंबित करने वाले मॉडल के लिए सरल persistence।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): aggregates लोड करने और सहेजने के लिए एक संग्रह-जैसा इंटरफ़ेस।
- [एग्रीगेट](../एग्रीगेट/), [एंटिटी](../एंटिटी/), [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): वे निर्माण खंड जिनका domain-driven design एक डोमेन मॉडल को संरचित करने के लिए उपयोग करता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 2 और 9। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Domain Model”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/domainModel.html>
- Martin Fowler, “AnemicDomainModel”, martinfowler.com, 2003। <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। <https://www.domainlanguage.com/ddd/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft, “Design a microservice domain model”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। उन्हीं लक्ष्यों पर एक फ़ंक्शनल दृष्टिकोण। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Wikipedia, “Domain model”। <https://en.wikipedia.org/wiki/Domain_model>
