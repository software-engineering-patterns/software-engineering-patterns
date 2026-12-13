---
title: इरादा प्रकट करने वाला इंटरफ़ेस
slug: इरादा-प्रकट-करने-वाला-इंटरफ़ेस
category: domain-driven-design
kind: pattern
summary: classes, operations, और parameters को domain में उनके प्रभाव और उद्देश्य के लिए नाम दें, इस बात के लिए नहीं कि वे कैसे काम करते हैं, ताकि कॉलर कार्यान्वयन पढ़े बिना उनका सही उपयोग कर सकें।
aliases:
  - इरादा-प्रकट इंटरफ़ेस
  - इंटेंशन-रिवीलिंग इंटरफ़ेस
  - Intention-Revealing Interface
  - Intention-Revealing Interfaces
  - Intention-Revealing Selector
tags:
  - supple-design
  - naming
  - api-design
  - domain-modeling
related:
  - सर्वव्यापी-भाषा
  - रहस्यमय-नाम
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - कमांड-क्वेरी-पृथक्करण
  - बताएँ-पूछें-नहीं
  - डिज़ाइन-बाय-कॉन्ट्रैक्ट
  - न्यूनतम-आश्चर्य-का-सिद्धांत
  - सूचना-छिपाना
---
# इरादा प्रकट करने वाला इंटरफ़ेस

## सारांश

एक intention-revealing interface वर्णन करता है कि एक operation क्या प्राप्त करता है और एक कॉलर उसे क्यों चाहेगा, domain की शब्दावली में, जबकि यह छिपाता है कि यह कैसे किया जाता है। `subscription.pauseUntil(date)` पढ़ने वाला developer जानता है कि क्या होगा; `subscription.update({ status: 2, resumeAt: date, flag: true })` पढ़ने वाले developer को method खोलना पड़ता है। Eric Evans ने इसे *Domain-Driven Design* में “supple design” का पहला पैटर्न बनाया, क्योंकि एक मॉडल जिसका उपयोग केवल उसका स्रोत पढ़कर किया जा सके अपना काम नहीं कर रहा।

## अन्य नाम

इरादा-प्रकट इंटरफ़ेस (Intention-Revealing Interfaces; Evans बहुवचन उपयोग करते हैं)। Kent Beck ने *Smalltalk Best Practice Patterns* में अकेले methods के स्तर पर उसी विचार का वर्णन इरादा-प्रकट selector (Intention Revealing Selector) के रूप में किया।

## उद्देश्य

client developers को अकेले उसके interface से एक domain object को समझने और सही उपयोग करने दें, ताकि मॉडल का अर्थ हर कॉल स्थल पर दृश्यमान हो और कार्यान्वयन किसी की समझ तोड़े बिना बदल सके।

## समस्या

एक subscription billing सर्विस में एक `Subscription` class है। तीन वर्षों में इसमें एक अकेला mutation method उग आया है:

```typescript
subscription.update({
  status: "paused",
  effectiveDate: resumeDate,
  prorate: false,
  keepEntitlements: true,
  skipInvoice: true,
});
```

support एक ग्राहक की subscription को दो महीने के लिए pause करना चाहता है जब वे यात्रा कर रहे हों। developer को कौन से flags पास करने चाहिए? क्या `effectiveDate` का मतलब है pause कब शुरू होता है या कब समाप्त होता है? क्या `prorate: true` के साथ `status: "paused"` एक credit जारी करता है? क्या `skipInvoice` आवश्यक है, या यह रद्दीकरण सूचना email को भी दबा देता है? पता करने का एकमात्र तरीक़ा `update` की 200 पंक्तियाँ पढ़ना है, और फिर वह invoice scheduler पढ़ना जिसे यह बुलाता है, क्योंकि वास्तविक व्यवहार दोनों पर निर्भर है।

हर कॉलर यह यात्रा करता है। कुछ अनुमान लगाते हैं। एक एकीकरण ने एक refund के इरादे से `prorate: true` के साथ `status: "canceled"` पास किया, और इसके बजाय एक credit बनाया जो एक ऐसी subscription के अगले invoice पर लागू हुआ जिसका अब कोई invoice नहीं था। code review ने इसे नहीं पकड़ा क्योंकि कॉल विश्वसनीय दिखती थी। interface ने तंत्र (status fields और flags) उजागर किया, उन इरादों के बजाय जो ग्राहकों और support कर्मचारियों के वास्तव में होते हैं: pause, resume, अवधि के अंत में रद्द, refund के साथ अभी रद्द, plan बदलें।

इरादा-प्रकट नामों के बिना, [encapsulation](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) फल देना बंद कर देता है। कार्यान्वयन सिद्धांत में छिपा है, लेकिन हर developer को object का उपयोग करने के लिए अभी भी इसे समझना होगा, इसलिए इसकी पूरी जटिलता हर किसी के दिमाग़ में रिसती है।

## संदर्भ और प्रभावी कारक

- **developers कार्यान्वयनों से कहीं अधिक interfaces पढ़ते हैं।** एक class के अधिकांश उपयोग उन लोगों द्वारा कॉल स्थलों पर होते हैं जिन्होंने इसे नहीं लिखा।
- **नाम सबसे सस्ता दस्तावेज़ीकरण हैं।** एक अच्छा नाम कोड के साथ यात्रा करता है; comments और wikis भटकते हैं।
- **generic methods लचीले लगते हैं।** विकल्पों के साथ एक `update` हर मामले को कवर करता प्रतीत होता है, और ठीक इसीलिए यह उनमें से किसी को प्रकट नहीं करता।
- **domain विशेषज्ञों के पास सटीक शब्द हैं।** “Pause”, “अवधि के अंत में रद्द”, और “downgrade” का billing टीम के लिए अलग अर्थ है। कोड या तो उन अर्थों को ले जा सकता है या धुंधला कर सकता है।
- **कार्यान्वयन विवरण बदलते हैं।** एक pause एक status flag है, एक अलग schedule पंक्ति, या एक event, यह बदलने के लिए स्वतंत्र होना चाहिए।
- **नामकरण कठिन है।** सही शब्द खोजने में domain विशेषज्ञों के साथ बातचीत लगती है, और एक ग़लत लेकिन विशिष्ट नाम एक अस्पष्ट नाम से अधिक भ्रमित कर सकता है।

## समाधान

हर सार्वजनिक तत्व (types, methods, parameters, परिणाम) को उसके प्रभाव और उद्देश्य के लिए नाम दें, domain की [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) का उपयोग करते हुए। *क्या* का वर्णन करें, कभी *कैसे* का नहीं। Evans का मार्गदर्शन कुछ व्यावहारिक आदतों के बराबर है:

- **प्रभाव बताएँ, साधन नहीं।** `setStatus(4)` के बजाय `cancelAtPeriodEnd()`; `checkDateFlag()` के बजाय `isOverdue()`।
- **हर operation को एक इरादा बनाएँ।** एक flag-चालित method को प्रति अर्थ एक operation में विभाजित करें। एक boolean parameter जो बदलता है कि एक method क्या करता है आमतौर पर दो methods होता है।
- **कोड से पहले कॉल लिखें।** Evans एक नए व्यवहार का test पहले लिखने की सलाह देते हैं, client के दृष्टिकोण से, ताकि interface इस बात से आकार ले कि इसका उपयोग कैसे होगा।
- **तंत्र को पूरी तरह encapsulate करें।** अगर कॉलरों को एक operation को सुरक्षित रूप से उपयोग करने के लिए algorithm जानना है, तो interface विफल हो गया है, चाहे कितना भी अच्छा नामित हो।
- **इरादा प्रकट करने के लिए types का भी उपयोग करें।** `ResumeDate` type का एक parameter या `CancellationQuote` type का एक परिणाम `Date` और `number` से अधिक कहता है।

प्रतिभागी हैं:

- **Domain object या सर्विस**: वह तत्व जिसका interface डिज़ाइन किया जा रहा है।
- **Client developer**: पाठक जिसे कॉल स्थल से प्रभाव समझना चाहिए।
- **Ubiquitous Language**: साझा शब्दावली जिससे नाम आते हैं।
- **Tests**: client के दृष्टिकोण से लिखे निष्पादन योग्य उदाहरण जो अर्थ को पक्का करते हैं।

इरादा-प्रकट interfaces दूसरे supple design पैटर्नों के साथ सबसे अच्छा काम करते हैं। [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/), जिसे Evans side-effect-free फ़ंक्शनों के रूप में विकसित करते हैं, स्पष्ट बनाता है कि कौन सी कॉलें state बदलती हैं। assertions, [डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/) की भावना में, उन post-conditions को बताते हैं जिनका नाम वादा करता है।

## संरचना

```mermaid
classDiagram
    class Subscription {
        +pauseUntil(resumeOn, today) void
        +resume() void
        +cancelAtPeriodEnd() void
        +quoteCancellation(policy, today) CancellationQuote
        +cancelNow(policy, today) CancellationQuote
        +changePlan(plan, timing) void
        +isActiveOn(day) boolean
        -state
        -pendingPlan
    }
    class SupportConsole {
        +handlePauseRequest()
    }
    SupportConsole --> Subscription : calls by intention
```

सार्वजनिक operations हर एक उस एक चीज़ पर map होते हैं जो एक ग्राहक या support agent चाहता है। state प्रतिनिधित्व निजी है। support console को कभी यह जानने की ज़रूरत नहीं कि pause करना एक status मान, एक schedule प्रविष्टि, या एक दबाए invoice के रूप में लागू है, क्योंकि `pauseUntil` परिणाम का वादा करता है।

## उदाहरण

यहाँ refactoring के बाद subscription है। हर method एक इरादे को नाम देता है और अपने नियम लागू करता है।

```typescript
type PlanId = "basic-monthly" | "pro-monthly" | "pro-annual";

type RefundPolicy = "prorated-refund" | "no-refund";
type PlanChangeTiming = "immediately" | "at-next-renewal";

export interface CancellationQuote {
  refundCents: number;
  endsOn: Date;
}

export class SubscriptionRuleViolation extends Error {}

type State =
  | { kind: "active" }
  | { kind: "paused"; resumeOn: Date }
  | { kind: "ending"; endsOn: Date }
  | { kind: "canceled"; endedOn: Date };

const MAX_PAUSE_DAYS = 90;
const DAY_MS = 86_400_000;

export class Subscription {
  private state: State = { kind: "active" };
  private pendingPlan: PlanId | null = null;

  constructor(
    readonly id: string,
    private plan: PlanId,
    private periodStart: Date,
    private periodEnd: Date,
    private readonly paidCents: number,
  ) {}

  pauseUntil(resumeOn: Date, today: Date): void {
    if (this.state.kind !== "active") {
      throw new SubscriptionRuleViolation(`Cannot pause a subscription that is ${this.state.kind}`);
    }
    const days = Math.ceil((resumeOn.getTime() - today.getTime()) / DAY_MS);
    if (days < 1 || days > MAX_PAUSE_DAYS) {
      throw new SubscriptionRuleViolation(`A pause must last 1 to ${MAX_PAUSE_DAYS} days`);
    }
    this.state = { kind: "paused", resumeOn };
  }

  resume(): void {
    if (this.state.kind !== "paused") {
      throw new SubscriptionRuleViolation("Only a paused subscription can be resumed");
    }
    this.state = { kind: "active" };
  }

  cancelAtPeriodEnd(): void {
    if (this.state.kind === "canceled") return; // already done; idempotent by design
    this.state = { kind: "ending", endsOn: this.periodEnd };
  }

  quoteCancellation(policy: RefundPolicy, today: Date): CancellationQuote {
    if (policy === "no-refund") return { refundCents: 0, endsOn: today };
    const total = this.periodEnd.getTime() - this.periodStart.getTime();
    const unused = Math.max(0, this.periodEnd.getTime() - today.getTime());
    return { refundCents: Math.floor((this.paidCents * unused) / total), endsOn: today };
  }

  cancelNow(policy: RefundPolicy, today: Date): CancellationQuote {
    const quote = this.quoteCancellation(policy, today);
    this.state = { kind: "canceled", endedOn: today };
    return quote;
  }

  get currentPlan(): PlanId {
    return this.plan;
  }

  get scheduledPlanChange(): PlanId | null {
    return this.pendingPlan;
  }

  changePlan(plan: PlanId, timing: PlanChangeTiming): void {
    if (this.state.kind === "canceled") {
      throw new SubscriptionRuleViolation("A canceled subscription cannot change plan");
    }
    if (timing === "immediately") {
      this.plan = plan;
      this.pendingPlan = null;
    } else {
      this.pendingPlan = plan;
    }
  }

  isActiveOn(day: Date): boolean {
    switch (this.state.kind) {
      case "active":
        return day < this.periodEnd;
      case "paused":
        return day >= this.state.resumeOn && day < this.periodEnd;
      case "ending":
        return day < this.state.endsOn;
      case "canceled":
        return day < this.state.endedOn;
    }
  }
}
```

अब कॉल स्थल पढ़ें। वे एक भी flag के बिना कहते हैं कि व्यवसाय क्या चाहता है।

```typescript
const today = new Date("2026-12-11");
const subscription = new Subscription(
  "sub_1042",
  "pro-monthly",
  new Date("2026-12-01"),
  new Date("2027-01-01"),
  2_900,
);

// Support: "pause my plan while I travel"
subscription.pauseUntil(new Date("2027-02-01"), today);

// Customer portal: show the refund before they confirm
const quote = subscription.quoteCancellation("prorated-refund", today);
console.log(`You would get ${(quote.refundCents / 100).toFixed(2)} back`);

// Sales: "upgrade them, but bill the new price from next renewal"
subscription.changePlan("pro-annual", "at-next-renewal");
```

कुछ विवरण पैटर्न को method नामों से आगे ले जाते हैं। `RefundPolicy` और `PlanChangeTiming` string literal types हैं, इसलिए एक पाठक `true` के बजाय `"at-next-renewal"` देखता है। `quoteCancellation` बिना side effects वाली एक query है, इसलिए portal `cancelNow` के commit करने से पहले इसे स्वतंत्र रूप से बुला सकता है। और आंतरिक `State` union निजी है: अगर billing बाद में pauses को एक अलग schedule table में ले जाता है, तो कोई कॉलर नहीं बदलता।

## कब उपयोग करें

- आप एक domain object, सर्विस, या module की सार्वजनिक सतह डिज़ाइन कर रहे हैं जिसे दूसरे developers बुलाएँगे।
- कॉलर नियमित रूप से यह सीखने के लिए एक कार्यान्वयन पढ़ते हैं कि इसका उपयोग कैसे करें, या लेखक से पूछते हैं कि कौन से flags पास करें।
- एक method booleans, enums, या option bags लेता है जो भिन्न व्यावसायिक operations के बीच स्विच करते हैं।
- domain विशेषज्ञ सटीक शब्दों का उपयोग करते हैं जिन्हें कोड नहीं दर्शाता, इसलिए बातचीत को अनुवाद की ज़रूरत होती है।
- आप कोड की समीक्षा कर रहे हैं और कॉल स्थल ऐसी कहानी नहीं बताते जिसे एक domain विशेषज्ञ पहचाने।
- एक bug एक विश्वसनीय दिखने वाली कॉल से आया जिसका अर्थ कॉलर के इरादे से अलग था।

## कब उपयोग न करें

- एक module के अंदर गहरे निजी helpers के लिए, जहाँ स्पष्टता अभी भी मायने रखती है लेकिन नाम बदलने की लागत कम है और एक पूर्ण domain शब्दावली अति है।
- जब domain शब्दावली अभी भी अस्थिर हो। अस्थायी नाम चुनें, लेकिन एक ऐसी API चमकाने में दिन न बिताएँ जिसकी अवधारणाएँ अगले sprint बदल जाएँगी; भाषा स्थिर होने पर फिर से देखें।
- generic infrastructure APIs के लिए जिनका उद्देश्य वास्तव में यांत्रिक है (`putObject`, `readBytes`)। तंत्र ही उनका इरादा है।
- जब एक लचीले operation को विभाजित करने से बिना domain अर्थ के दर्जनों लगभग-समान methods बनेंगे। कुछ option bags (उदाहरण के लिए search filters) ईमानदार parameters हैं, छिपे इरादे नहीं।
- एक ग़लत मॉडल को ठीक करने के विकल्प के रूप में। `update` का नाम `pauseUntil` करना मदद नहीं करता अगर object वास्तव में एक pause को सही ढंग से प्रस्तुत नहीं कर सकता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कॉल स्थल domain कथनों जैसे पढ़ते हैं और समीक्षा में आसान हैं | अच्छे नाम खोजने में समय और विशेषज्ञों के साथ बातचीत लगती है |
| कॉलरों को कार्यान्वयन समझने की ज़रूरत नहीं | अधिक, संकीर्ण methods सार्वजनिक सतह को बढ़ाते हैं |
| स्थिर इरादों के पीछे कार्यान्वयन स्वतंत्र रूप से बदल सकता है | सार्वजनिक operations का नाम बदलना कॉलरों और दूसरी टीमों में फैलता है |
| दुरुपयोग कठिन हो जाता है क्योंकि हर operation अपने नियम लागू करता है | एक विशिष्ट लेकिन ग़लत नाम एक अस्पष्ट नाम से अधिक भ्रमित कर सकता है |
| interfaces मॉडल के जीवित दस्तावेज़ीकरण का भी काम करते हैं | domain विकसित होने पर नामों को तालमेल में रखने के लिए अनुशासन चाहिए |

केंद्रीय तनाव सामान्यता और अर्थ के बीच है। एक सामान्य interface (विकल्पों के साथ एक `update`) छोटा है और हर ज़रूरत का पूर्वानुमान करता प्रतीत होता है, लेकिन यह समझ को हर कॉलर पर धकेलता है। एक अर्थपूर्ण interface (प्रति इरादा एक method) अपने डिज़ाइनर से अधिक माँगता है और इसके अधिक प्रवेश बिंदु हैं, लेकिन हर एक स्पष्ट है। domain कोड में, अर्थ पसंद करें: domain इरादों के संदर्भ में बदलता है (“अब हम 90 दिनों तक pauses की अनुमति देते हैं”), इसलिए उसी तरह व्यवस्थित एक interface उन्हीं जगहों पर बदलता है। generic, तंत्र-आकार के interfaces infrastructure के लिए रखें, जहाँ तंत्र ही उद्देश्य है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **client पहले लिखें।** method body से पहले कॉल स्थल या एक test का ख़ाका बनाएँ। अगर कॉल स्थल को समझाने के लिए एक comment चाहिए, तो नाम पूरा नहीं हुआ।
- **जब तक कर सकें नाम स्वतंत्र रूप से refactor करें।** एक codebase के अंदर, आधुनिक tooling के साथ [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) सस्ता है। सर्विस सीमाओं के पार, API को version करें और पुराने नाम को कुछ समय के लिए एक deprecated उपनाम के रूप में रखें।
- **flag arguments पर नज़र रखें।** एक boolean जो व्यवहार चुनता है method को विभाजित करने का एक मज़बूत संकेत है। literal union types एक अच्छा विकल्प हैं जब variants वास्तव में parameters हों।
- **queries को commands से अलग करें।** queries को प्रश्नों या संज्ञाओं (`isActiveOn`, `quoteCancellation`) के रूप में और commands को क्रियाओं (`cancelNow`) के रूप में नाम दें। पाठक तब जानते हैं कि दो बार बुलाना क्या सुरक्षित है।
- **परिणामों को नाम दें, केवल methods को नहीं।** `CancellationQuote` जैसे return types tuples या खाली संख्याओं से बेहतर इरादा प्रकट करते हैं।
- **गद्य में अति न करें।** `cancelSubscriptionImmediatelyAndRefundUnusedDays` एक algorithm के रूप में लिखा एक इरादा है। छोटे, domain-सटीक शब्द जीतते हैं।
- **पड़ोसियों से अलग करें।** [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) साझा शब्दावली है; यह पैटर्न interface पर उसका उपयोग करने का अनुशासन है। [रहस्यमय नाम](../रहस्यमय-नाम/) वह code smell है जिसे यह पैटर्न रोकता है। [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/) आकार देता है कि *कौन से* operations मौजूद हैं; यह पैटर्न आकार देता है कि *उनके नाम कैसे* हैं। एक [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/) कॉलों को chain करने की एक शैली है, जो इरादा प्रकट कर भी सकती है और नहीं भी।

## ज्ञात उपयोग

- केंट Beck के Smalltalk पैटर्न, जिनसे Evans ने विचार लिया, ने Smalltalk class libraries और बाद के object-oriented अभ्यास में नामकरण परंपराओं को आकार दिया।
- जावा `java.time` API (JSR 310) पुरानी `Calendar` class की परिवर्तनशील, field-setting शैली के बजाय `plusDays`, `withDayOfMonth`, और `isBefore` जैसे इरादा-प्रकट operations पसंद करती है।
- भुगतान provider APIs आमतौर पर एक status field के साथ एक अकेले update endpoint के बजाय एक भुगतान को capture, refund, और रद्द करने के लिए भिन्न operations उजागर करती हैं।

## संबंधित पैटर्न

- [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/): वे शब्द देती है जिनका इरादा-प्रकट interfaces उपयोग करते हैं।
- [रहस्यमय नाम](../रहस्यमय-नाम/): उन नामों का code smell जो इरादा छिपाते हैं।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): वह refactoring जो एक operation का नाम बदलती है और उसे उसके इरादे की ओर फिर से आकार देती है।
- [कमांड-क्वेरी पृथक्करण](../कमांड-क्वेरी-पृथक्करण/): दृश्यमान बनाता है कि कौन से operations state बदलते हैं, एक साथी supple design सिद्धांत।
- [बताएँ, पूछें नहीं](../बताएँ-पूछें-नहीं/): व्यवहार को object में ले जाता है ताकि नाम देने के लिए एक इरादा हो।
- [डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/): उन pre- और post-conditions को बताता है जिनका एक इरादा-प्रकट नाम वादा करता है।
- [न्यूनतम आश्चर्य का सिद्धांत](../न्यूनतम-आश्चर्य-का-सिद्धांत/): व्यापक सिद्धांत कि एक interface को वैसा व्यवहार करना चाहिए जैसा उसका नाम सुझाता है।
- [सूचना छिपाना](../सूचना-छिपाना/): तंत्र को छिपाता है ताकि केवल इरादा दृश्यमान हो।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 10, “Supple Design”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997।
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code”, और Change Function Declaration के लिए catalog प्रविष्टि।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, अध्याय 2, “Meaningful Names”।
- Martin Fowler, “FunctionLength”, martinfowler.com, 2016, इरादे को कार्यान्वयन से अलग करने पर। <https://martinfowler.com/bliki/FunctionLength.html>
- Wikipedia, “Self-documenting code”। <https://en.wikipedia.org/wiki/Self-documenting_code>
