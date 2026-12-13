---
title: बिहेवियर-ड्रिवन डेवलपमेंट
slug: बिहेवियर-ड्रिवन-डेवलपमेंट
category: testing
kind: pattern
summary: व्यवसाय की भाषा में लिखे ठोस उदाहरणों के ज़रिए software व्यवहार पर सहमत हों, फिर उन उदाहरणों को executable specifications के रूप में स्वचालित करें।
aliases:
  - बिहेवियर-ड्रिवन डेवलपमेंट
  - व्यवहार-चालित विकास
  - बीडीडी
  - एक्ज़ीक्यूटेबल स्पेसिफ़िकेशन
  - Behavior-Driven Development
  - BDD
  - Executable Specifications
tags:
  - collaboration
  - acceptance-testing
  - specification-by-example
  - agile
related:
  - टेस्ट-ड्रिवन-डेवलपमेंट
  - गिवन-व्हेन-देन
  - सर्वव्यापी-भाषा
  - स्क्रीनप्ले-पैटर्न
  - पेज-ऑब्जेक्ट
  - टेस्ट-पिरामिड
  - फ़ेक-ऑब्जेक्ट
---
# बिहेवियर-ड्रिवन डेवलपमेंट

## सारांश

behavior-driven development (BDD) व्यावसायिक लोगों, testers, और developers के लिए ठोस उदाहरणों पर चर्चा करके, उन्हें एक संरचित सरल-भाषा स्वरूप में दर्ज करके, और उन्हें स्वचालित करके ताकि वे वास्तविक कोड के विरुद्ध चलें, इस पर सहमत होने का एक तरीक़ा है कि एक सुविधा को क्या करना चाहिए। उदाहरण एक ही समय में [acceptance tests](https://en.wikipedia.org/wiki/Acceptance_testing) और जीवंत दस्तावेज़ीकरण बन जाते हैं। BDD test-driven development के एक पुनर्कथन के रूप में शुरू हुआ और एक सहयोग अभ्यास में विकसित हुआ।

## अन्य नाम

बीडीडी (BDD)। specification by example और acceptance test-driven development (ATDD) से निकटता से संबंधित; तीनों भारी रूप से ओवरलैप करते हैं, BDD साझा भाषा और बातचीत पर सबसे अधिक भार रखता है।

## उद्देश्य

व्यवसाय के अर्थ और developers के बनाए के बीच का अंतर कम करें, ठोस उदाहरणों को साझा specification बनाकर और उस specification को executable रखकर ताकि यह कोड से भटक न सके।

## समस्या

एक होटल booking कंपनी तय करती है कि “मेहमान आगमन से 48 घंटे पहले तक मुफ़्त रद्द कर सकते हैं”। product owner वह वाक्य एक ticket में लिखता है। developer इसे `checkIn - now >= 48 hours` की एक जाँच के साथ लागू करता है। tester एक सप्ताह पहले और एक घंटा पहले का एक रद्दीकरण परखता है। सुविधा ship होती है।

फिर प्रश्न आते हैं। क्या “आगमन” booking पर छपा check-in समय (दोपहर 3 बजे) है या आगमन तिथि की आधी रात? 30 घंटे पहले रद्द करने वाले मेहमान को क्या वापस मिलता है: कुछ नहीं, या पहली रात को छोड़कर सब कुछ, जैसा call center वादा करता रहा है? Tokyo में एक मेहमान जो Lisbon में एक होटल book करता है उसका क्या; किसकी घड़ी गिनती है? हर व्यक्ति के दिमाग़ में एक अलग, उचित उत्तर था, और उनमें से कोई भी वहाँ नहीं लिखा गया जहाँ दूसरे उन्हें देख सकें। कोड में अब एक व्याख्या है, help center लेख में दूसरी, और support टीम में तीसरी।

एक-पंक्ति नियम वाली एक [user story](https://en.wikipedia.org/wiki/User_story) एक बातचीत के लिए एक placeholder है। जब बातचीत कभी नहीं होती, या ठोस उदाहरणों के बिना होती है, तो ग़लतफ़हमियाँ release के बाद दोषों के रूप में सामने आती हैं, जो उन्हें खोजने की सबसे महँगी जगह है।

## संदर्भ और प्रभावी कारक

- **प्राकृतिक-भाषा नियम अस्पष्ट हैं।** “आगमन से 48 घंटे पहले तक” तब तक सटीक लगता है जब तक आप time zones और सीमाओं के बारे में नहीं पूछते।
- **उदाहरण असहमति को तेज़ी से उजागर करते हैं।** एक अमूर्त नियम पर सहमत लोग अक्सर एक विशिष्ट मामले पर असहमत होते हैं।
- **व्यावसायिक विशेषज्ञ कोड नहीं पढ़ते।** एक specification जिसे केवल वे पढ़ सकते हैं developers के लिए बेकार है, और उल्टा भी उतना ही सत्य है।
- **दस्तावेज़ीकरण सड़ता है।** व्यवहार का वर्णन करने वाले wiki पृष्ठ release के अगले दिन पुराने हो जाते हैं जब तक कि कुछ उन्हें न जाँचे।
- **स्वचालित end-to-end tests महँगे हैं।** UI के ज़रिए स्वचालित हर उदाहरण run समय और नाज़ुकता जोड़ता है।
- **औपचारिकता लुभावनी है।** टीमें बातचीत छोड़ते हुए उपकरण और file स्वरूप अपना सकती हैं, जो सारी लागत रखता है और लाभ खो देता है।

## समाधान

तीन अभ्यासों में काम करें, जिन्हें Cucumber का दस्तावेज़ीकरण discovery, formulation, और automation नाम देता है:

1. **Discovery।** एक story बनाने से पहले, एक छोटा समूह (अक्सर एक product व्यक्ति, एक developer, और एक tester, उपनाम “the three amigos”) ठोस उदाहरणों के ज़रिए इसकी खोज करता है। हर नियम को उसे दर्शाने वाले उदाहरण मिलते हैं, और हर असहमति या अज्ञात एक प्रश्न के रूप में दर्ज होता है। example mapping, stories, नियमों, उदाहरणों, और प्रश्नों के लिए रंगीन cards के साथ, एक लोकप्रिय हल्का स्वरूप है।
2. **Formulation।** टीम मुख्य उदाहरणों को एक संरचित, domain-भाषा स्वरूप में लिखती है, सबसे आम Gherkin का [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/): संदर्भ, घटना, अपेक्षित परिणाम। शब्द व्यावसायिक domain से आते हैं, आदर्श रूप से टीम की [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) से।
3. **Automation।** developers हर step को *step definitions* के साथ कोड से जोड़ते हैं, ताकि परिदृश्य tests के रूप में चलें। वे आमतौर पर production कोड से पहले लिखे जाते हैं, इसलिए वे पहले विफल होते हैं और विकास का मार्गदर्शन करते हैं, ठीक [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/) की तरह, लेकिन व्यावसायिक व्यवहार के स्तर पर।

प्रतिभागी हैं:

- **Feature files**: specifications, सभी द्वारा पठनीय, कोड के बगल में version control में।
- **Step definitions**: पतला glue जो हर step के पाठ को application में कॉलों से map करता है।
- **Test context (“world”)**: steps के बीच साझा प्रति-परिदृश्य state, हर परिदृश्य के लिए नए सिरे से बनी।
- **Application driver**: step definitions सिस्टम तक कैसे पहुँचती हैं, आदर्श रूप से UI के बजाय एक domain या सर्विस परत के ज़रिए।
- **Runner और report**: परिदृश्य execute करता है और परिणामों को जीवंत दस्तावेज़ीकरण के रूप में प्रकाशित करता है।

Dan North ने TDD सिखाते समय यह शब्द गढ़ा, यह देखने के बाद कि शब्द “test” लोगों को ग़लत प्रश्नों की ओर ले जाता रहा। “व्यवहार” के बारे में बात करने और tests को वाक्यों के रूप में नाम देने (“should refund the full amount when...”) ने developers को इस पर ध्यान केंद्रित करने में मदद की कि कोड को क्या करना चाहिए।

## संरचना

```mermaid
flowchart LR
    Story[User story] --> Discovery[Discovery: three amigos and examples]
    Discovery --> Questions[Open questions to the business]
    Questions --> Discovery
    Discovery --> Formulation[Formulation: Gherkin scenarios]
    Formulation --> Steps[Step definitions]
    Steps --> App[Application via domain or API layer]
    App --> Report[Results as living documentation]
    Report --> Discovery
```

काम हर story के लिए बाएँ से दाएँ बहता है, लेकिन लगातार वापस loop करता है। discovery प्रश्न उत्पन्न करती है जो व्यवसाय के पास जाते हैं और अधिक उदाहरणों के रूप में लौटते हैं। formulate किए परिदृश्य application बुलाने वाली step definitions के ज़रिए स्वचालित होते हैं, और परिणाम रिपोर्ट करते हैं कि कौन से व्यवहार काम करते हैं। जब बाद में व्यवहार बदलता है, तो बातचीत परिदृश्यों से फिर शुरू होती है, जो तब तक मौजूद सिस्टम का सबसे सटीक वर्णन हैं।

## उदाहरण

रद्दीकरणों के लिए discovery सत्र ने तीन नियम उत्पन्न किए, हर एक उदाहरणों के साथ, और एक उत्तरित प्रश्न: समय-सीमाएँ booking पर check-in समय से, निरपेक्ष समय में, मापी जाती हैं। यहाँ formulation है:

```gherkin
Feature: Refunds for canceled bookings
  Guests who cancel get a refund that depends on how close to check-in they cancel.

  Rule: Cancellations 48 hours or more before check-in are refunded in full

    Example: Ana cancels three days ahead
      Given Ana has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ana cancels at "2026-07-07T09:00:00Z"
      Then Ana is refunded 420.00 USD

    Example: Exactly 48 hours ahead still counts as free cancellation
      Given Ana has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ana cancels at "2026-07-08T15:00:00Z"
      Then Ana is refunded 420.00 USD

  Rule: Later cancellations forfeit the first night

    Example: Ben cancels the evening before
      Given Ben has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ben cancels at "2026-07-09T18:00:00Z"
      Then Ben is refunded 280.00 USD

  Rule: Nothing is refunded once check-in time has passed

    Example: Cara cancels after check-in time
      Given Cara has booked 2 nights at 200.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Cara cancels at "2026-07-10T16:00:00Z"
      Then Cara is refunded 0.00 USD
```

हर उदाहरण एक व्यक्ति, एक ठोस मूल्य, और एक सटीक समय का नाम लेता है, और बहस का कारण बनने वाला सीमा मामला लिखा गया है। अकेला दूसरा उदाहरण मूल अस्पष्टता को रोक देता।

domain कोड सामान्य TypeScript है। refund नियम एक शुद्ध फ़ंक्शन में रहते हैं:

```typescript
// src/cancellation.ts
const HOUR_MS = 3_600_000;
export const FREE_CANCELLATION_HOURS = 48;

export interface Booking {
  id: string;
  guest: string;
  checkIn: Date;
  nights: number;
  nightlyRateCents: number;
  status: "confirmed" | "canceled";
}

export interface PaymentGateway {
  refund(bookingId: string, amountCents: number): Promise<void>;
}

export interface BookingRepository {
  findByGuest(guest: string): Promise<Booking | undefined>;
  save(booking: Booking): Promise<void>;
}

export function refundCents(booking: Booking, canceledAt: Date): number {
  const hoursBeforeCheckIn = (booking.checkIn.getTime() - canceledAt.getTime()) / HOUR_MS;
  if (hoursBeforeCheckIn >= FREE_CANCELLATION_HOURS) return booking.nights * booking.nightlyRateCents;
  if (hoursBeforeCheckIn > 0) return (booking.nights - 1) * booking.nightlyRateCents;
  return 0;
}

export class CancellationService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly payments: PaymentGateway,
  ) {}

  async cancel(guest: string, canceledAt: Date): Promise<number> {
    const booking = await this.bookings.findByGuest(guest);
    if (!booking || booking.status === "canceled") throw new Error(`No active booking for ${guest}`);
    const refund = refundCents(booking, canceledAt);
    if (refund > 0) await this.payments.refund(booking.id, refund);
    await this.bookings.save({ ...booking, status: "canceled" });
    return refund;
  }
}
```

automation Cucumber.js उपयोग करता है। एक custom world हर परिदृश्य के लिए एक नई सर्विस बनाता है, in-memory सहयोगियों से जुड़ी (हर एक एक [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/)), ताकि परिदृश्य एक डेटाबेस या एक भुगतान प्रदाता के बिना milliseconds में चलें:

```typescript
// features/support/world.ts
import { setWorldConstructor, World, type IWorldOptions } from "@cucumber/cucumber";
import {
  CancellationService,
  type Booking,
  type BookingRepository,
  type PaymentGateway,
} from "../../src/cancellation.js";

class InMemoryBookings implements BookingRepository {
  private readonly byGuest = new Map<string, Booking>();
  async findByGuest(guest: string) { return this.byGuest.get(guest); }
  async save(booking: Booking) { this.byGuest.set(booking.guest, booking); }
}

class RecordingPayments implements PaymentGateway {
  readonly refunds: { bookingId: string; amountCents: number }[] = [];
  async refund(bookingId: string, amountCents: number) { this.refunds.push({ bookingId, amountCents }); }
}

export class BookingWorld extends World {
  readonly bookings = new InMemoryBookings();
  readonly payments = new RecordingPayments();
  readonly cancellations = new CancellationService(this.bookings, this.payments);
  readonly refundedCents = new Map<string, number>();

  constructor(options: IWorldOptions) {
    super(options);
  }
}

setWorldConstructor(BookingWorld);
```

```typescript
// features/step_definitions/cancellation.steps.ts
import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import type { BookingWorld } from "../support/world.js";

const toCents = (amount: number) => Math.round(amount * 100);

Given(
  "{word} has booked {int} nights at {float} USD per night, checking in at {string}",
  async function (this: BookingWorld, guest: string, nights: number, rate: number, checkIn: string) {
    await this.bookings.save({
      id: `bk-${guest.toLowerCase()}`,
      guest,
      checkIn: new Date(checkIn),
      nights,
      nightlyRateCents: toCents(rate),
      status: "confirmed",
    });
  },
);

When("{word} cancels at {string}", async function (this: BookingWorld, guest: string, at: string) {
  this.refundedCents.set(guest, await this.cancellations.cancel(guest, new Date(at)));
});

Then("{word} is refunded {float} USD", function (this: BookingWorld, guest: string, amount: number) {
  assert.equal(this.refundedCents.get(guest), toCents(amount));
});
```

तीन step definitions चारों उदाहरणों की सेवा करती हैं, और नए उदाहरणों को आमतौर पर कोई नया कोड नहीं चाहिए। परिदृश्य जान-बूझकर UI को बायपास करते हैं। browser tests का एक अलग, बहुत छोटा समूह जाँचता है कि cancel बटन इस सर्विस को बुलाता है, suite को [टेस्ट पिरामिड](../टेस्ट-पिरामिड/) के अनुरूप रखते हुए।

## कब उपयोग करें

- ऐसे व्यावसायिक नियमों वाली सुविधाएँ जिनकी लोग उचित रूप से अलग व्याख्या कर सकते हैं: pricing, पात्रता, refunds, अनुपालन, workflows।
- ऐसी टीमें जहाँ product, testing, और development अलग लोग हैं जिन्हें “done” की एक साझा, जाँचने योग्य परिभाषा चाहिए।
- नियामक या संविदात्मक नियमों वाले domains, जहाँ executable उदाहरण प्रमाण और दस्तावेज़ीकरण का भी काम करते हैं।
- जब दोष बार-बार coding ग़लतियों के बजाय ग़लतफ़हमियाँ निकलते हैं।
- दीर्घजीवी सिस्टम जिनका व्यवहार लोगों के आने-जाने के साथ दस्तावेज़ित रहना चाहिए।

## कब उपयोग न करें

- जब कोई व्यावसायिक हितधारक discovery में भाग नहीं लेगा। अकेले developers द्वारा, अकेले developers के लिए लिखा Gherkin unit tests लिखने का एक धीमा तरीक़ा है।
- बिना व्यावसायिक अर्थ वाले तकनीकी व्यवहार के लिए, जैसे retry नीतियाँ, caching, या parsing किनारे मामले; सादा unit या [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/) बेहतर फिट है।
- संपूर्ण इनपुट संयोजनों के लिए। एक दर्जन उदाहरणात्मक उदाहरण एक नियम स्पष्ट करते हैं; एक table में दो सौ पंक्तियाँ इसे धुँधला करती हैं।
- जब हर परिदृश्य को browser के ज़रिए चलना हो। यह जीवंत दस्तावेज़ीकरण को एक धीमे, flaky [आइसक्रीम कोन](../आइसक्रीम-कोन/) में बदल देता है।
- छोटी टीमों पर जहाँ product owner और developer एक ही व्यक्ति हैं और नियम सरल हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोड लिखे जाने से पहले ग़लतफ़हमियाँ उजागर करता है | व्यावसायिक लोगों से नियमित समय चाहिए |
| specifications सटीक रहती हैं क्योंकि वे execute होती हैं | step-definition glue अनुरक्षित करने के लिए अतिरिक्त कोड है |
| गैर-प्रोग्रामरों द्वारा पठनीय; दस्तावेज़ीकरण का भी काम करता है | बुरी तरह लिखे परिदृश्य (UI clicks, तकनीकी विवरण) नाज़ुक और अपठनीय हैं |
| कोड और बातचीत में domain भाषा को प्रोत्साहित करता है | tooling लक्ष्य बन सकता है, उन बातचीतों को बदलकर जिनका इसे समर्थन करना था |
| done की एक स्पष्ट, साझा परिभाषा देता है | UI के ज़रिए चलने वाले परिदृश्य धीमे और flaky हैं |

केंद्रीय तनाव बातचीत और automation के बीच है। BDD का मूल्य अधिकतर discovery से आता है, किसी के कोड लिखने से पहले एक ठोस उदाहरण पर बहस करते लोगों से। लागत अधिकतर automation से आती है: step definitions, test वातावरण, और suite अनुरक्षण। बिना बात किए स्वचालित करने वाली टीमें लागत चुकाती हैं और मूल्य चूक जाती हैं। बिना स्वचालित किए बात करने वाली टीमें एक बार स्पष्टता पाती हैं और उदाहरणों को कोड से भटकते देखती हैं। परिदृश्यों को कम, घोषणात्मक, और व्यवसाय-केंद्रित रखें, और उन्हें UI के नीचे स्वचालित करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **घोषणात्मक रूप से लिखें।** “When Ana cancels at ...” इरादा वर्णित करता है; “When I click the Cancel button” एक UI वर्णित करता है जो बदलेगा। यांत्रिकी को step definitions या एक [स्क्रीनप्ले पैटर्न](../स्क्रीनप्ले-पैटर्न/) या [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/) परत में धकेलें।
- **प्रति परिदृश्य एक व्यवहार।** पाँच When steps वाला एक परिदृश्य एक script है, एक specification नहीं।
- **प्रति परिदृश्य state reset करें।** Cucumber हर परिदृश्य के लिए एक नया world बनाता है; इसे ऐसा ही रखें और साझा fixtures से बचें।
- **नियम और उदाहरण उपयोग करें, tables की दीवारें नहीं।** Gherkin का `Rule` keyword उदाहरणों को उस व्यावसायिक नियम के नीचे समूहित करता है जिसे वे दर्शाते हैं।
- **glue को पतला रखें।** step definitions शब्दों को कॉलों में अनुवादित करती हैं। step definitions में तर्क अपरीक्षित test कोड है।
- **हिस्सों को अलग करें।** [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/) एक उदाहरण के लिए एक स्वरूप है; BDD discovery, formulation, और automation का पूरा अभ्यास है। आप BDD किए बिना Given-When-Then unit tests लिख सकते हैं, और आप बिल्कुल Gherkin के बिना BDD discovery कर सकते हैं।

## ज्ञात उपयोग

- डैन नॉर्थ ने Java के लिए पहला BDD framework, JBehave, बनाया।
- ककंबर, मूल रूप से Aslak Hellesøy द्वारा Ruby में लिखा गया, ने Gherkin को लोकप्रिय बनाया और अब JavaScript और Java सहित कई भाषाओं के लिए इसके आधिकारिक कार्यान्वयन हैं।
- बिहेव (Python), Reqnroll और इसका पूर्ववर्ती SpecFlow (.NET), और Serenity BDD (Java) उसी मॉडल को लागू करते हैं।
- आरस्पेक और Jasmine ने BDD की शब्दावली (`describe`, `it`, `should`) उधार ली, जो अधिकांश JavaScript test runners में बची है।

## संबंधित पैटर्न

- [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/): BDD का जनक; TDD कोड डिज़ाइन चलाता है, BDD व्यवहार पर सहमति चलाता है।
- [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/): अधिकांश BDD टीमों द्वारा उपयोग किया जाने वाला परिदृश्य स्वरूप।
- [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/): साझा domain शब्दावली जिसमें परिदृश्य लिखे जाने चाहिए।
- [स्क्रीनप्ले पैटर्न](../स्क्रीनप्ले-पैटर्न/): automation परत को actors और tasks के इर्द-गिर्द संरचित करता है।
- [पेज ऑब्जेक्ट](../पेज-ऑब्जेक्ट/): UI यांत्रिकी छिपाता है जब परिदृश्यों को एक उपयोगकर्ता interface चलाना हो।
- [टेस्ट पिरामिड](../टेस्ट-पिरामिड/): अधिकांश स्वचालित परिदृश्यों को UI के नीचे रखता है।
- [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/): हल्के कार्यशील कार्यान्वयन जो परिदृश्यों को तेज़ चलने देते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Dan North, “Introducing BDD”, पहली बार *Better Software* पत्रिका में प्रकाशित, मार्च 2006। <https://dannorth.net/blog/introducing-bdd/>
- Gojko Adzic, *Specification by Example: How Successful Teams Deliver the Right Software*, Manning, 2011। <https://www.manning.com/books/specification-by-example>
- Matt Wynne और Aslak Hellesøy, Steve Tooke के साथ, *The Cucumber Book: Behaviour-Driven Development for Testers and Developers*, दूसरा संस्करण, Pragmatic Bookshelf, 2017। <https://pragprog.com/titles/hwcuc2/the-cucumber-book-second-edition/>
- John Ferguson Smart और Jan Molak, *BDD in Action*, दूसरा संस्करण, Manning, 2023। <https://www.manning.com/books/bdd-in-action-second-edition>
- Martin Fowler, “GivenWhenThen”, martinfowler.com, 2013। <https://martinfowler.com/bliki/GivenWhenThen.html>
- Martin Fowler, “SpecificationByExample”, martinfowler.com। <https://martinfowler.com/bliki/SpecificationByExample.html>
- Cucumber, “Behaviour-Driven Development”। <https://cucumber.io/docs/bdd/>
- Cucumber, “Gherkin Reference”। <https://cucumber.io/docs/gherkin/reference/>
- Wikipedia, “Behavior-driven development”। <https://en.wikipedia.org/wiki/Behavior-driven_development>
