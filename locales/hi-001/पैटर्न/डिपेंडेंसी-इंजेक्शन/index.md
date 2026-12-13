---
title: डिपेंडेंसी इंजेक्शन
slug: डिपेंडेंसी-इंजेक्शन
category: object-oriented-design
kind: pattern
summary: किसी ऑब्जेक्ट को उसकी ज़रूरत के सहयोगी बाहर से दें, आमतौर पर उसके कंस्ट्रक्टर के ज़रिए, बजाय इसके कि वह उन्हें स्वयं बनाए या खोजे।
aliases:
  - DI
  - कंस्ट्रक्टर इंजेक्शन
  - Constructor Injection
tags:
  - inversion-of-control
  - testability
  - composition
  - decoupling
related:
  - इनवर्ज़न-ऑफ़-कंट्रोल
  - सर्विस-लोकेटर
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
  - स्ट्रैटेजी
  - एब्स्ट्रैक्ट-फ़ैक्टरी
  - टेस्ट-डबल
  - सीम
  - सिंगलटन
---
# डिपेंडेंसी इंजेक्शन

## सारांश

डिपेंडेंसी इंजेक्शन (DI) का मतलब है कि एक ऑब्जेक्ट उन ऑब्जेक्ट को प्राप्त करता है जिन पर वह निर्भर है, बजाय उन्हें बनाने या किसी ग्लोबल से लाने के। सबसे आम रूप कंस्ट्रक्टर इंजेक्शन है: क्लास अपने सहयोगियों को कंस्ट्रक्टर पैरामीटर के रूप में सूचीबद्ध करती है, और प्रोग्राम के प्रवेश बिंदु के पास एक जगह ऑब्जेक्ट ग्राफ़ बनाती है। DI को किसी फ़्रेमवर्क की ज़रूरत नहीं; एक कंटेनर सादे कंस्ट्रक्टर के ऊपर एक वैकल्पिक सुविधा है।

## अन्य नाम

DI, कंस्ट्रक्टर इंजेक्शन (Constructor Injection) (इसके सबसे आम रूप के लिए)। Martin Fowler ने 2004 के अपने लेख “Inversion of Control Containers and the Dependency Injection pattern” में यह नाम गढ़ा, इसे [इनवर्ज़न ऑफ़ कंट्रोल](../इनवर्ज़न-ऑफ़-कंट्रोल/) से अधिक विशिष्ट लेबल के रूप में चुनते हुए।

## उद्देश्य

किसी निर्भरता के उपयोग को उसके निर्माण और कॉन्फ़िगरेशन से अलग करना, ताकि एक क्लास केवल उन एब्स्ट्रैक्शन पर निर्भर हो जिन्हें वह कॉल करती है और कौन-सा कार्यान्वयन उपयोग करना है, इसका निर्णय क्लास के बाहर एक जगह रहे।

## समस्या

आपकी सब्सक्रिप्शन बिलिंग सर्विस में एक `RenewalService` है जो उन ग्राहकों से शुल्क लेती है जिनका प्लान आज नवीनीकृत होता है। पहले संस्करण ने सब कुछ स्वयं किया:

```typescript
class RenewalService {
  private readonly db = new PostgresSubscriptions(process.env.DATABASE_URL!);
  private readonly payments = new StripeLikeClient(process.env.PAYMENTS_KEY!);
  private readonly mailer = new SmtpMailer("smtp.internal", 587);

  async renewDue(): Promise<void> {
    const due = await this.db.findDueOn(new Date());
    // charge each one, email a receipt
  }
}
```

यह तब तक काम करता है जब तक आप इसे टेस्ट करने की कोशिश न करें। “अस्वीकृत कार्ड सब्सक्रिप्शन को एक ग्रेस अवधि में डाल देता है” के एक यूनिट टेस्ट को एक असली डेटाबेस, असली पेमेंट क्रेडेंशियल और एक SMTP सर्वर चाहिए, और यह आज की तारीख़ पर निर्भर है। आप क्लास संपादित किए बिना स्टेजिंग में एक सैंडबॉक्स पेमेंट प्रोवाइडर के विरुद्ध वही लॉजिक नहीं चला सकते। जब पेमेंट टीम प्रोवाइडर बदलती है, तो `new StripeLikeClient(...)` लिखने वाली हर क्लास को बदलना पड़ता है। और बाहर से कोई नहीं बता सकता कि `RenewalService` को क्या चाहिए: इसकी निर्भरताएँ फ़ील्ड इनिशियलाइज़र और एनवायरनमेंट वेरिएबल में दबी हैं।

क्लास दो काम कर रही है: नवीनीकरण नीति, और यह तय करना कि जिस दुनिया में वह चलती है वह कैसे जोड़ी जाती है। दूसरा काम ही समस्या है।

## संदर्भ और प्रभावी कारक

- **बिज़नेस लॉजिक इन्फ्रास्ट्रक्चर के बिना टेस्ट योग्य होना चाहिए।** तेज़ टेस्ट को डेटाबेस, घड़ियों, पेमेंट गेटवे और मेल के लिए [टेस्ट डबल](../टेस्ट-डबल/) चाहिए।
- **कार्यान्वयन एनवायरनमेंट के अनुसार बदलते हैं।** प्रोडक्शन, स्टेजिंग, लोकल डेवलपमेंट और टेस्ट हर एक अलग पेमेंट प्रोवाइडर, स्टोर और घड़ियाँ चाहते हैं।
- **निर्भरताएँ दिखाई देनी चाहिए।** एक पाठक, एक समीक्षक और कंपाइलर सभी को दिखना चाहिए कि एक क्लास को क्या चाहिए।
- **ऑब्जेक्ट ग्राफ़ गहरे होते हैं।** एक हैंडलर को एक सर्विस चाहिए जिसे एक रिपॉज़िटरी चाहिए जिसे एक पूल चाहिए। किसी को वह सब एक बार, सही क्रम में, सही जीवनकाल के साथ बनाना होता है।
- **जीवनकाल अलग होते हैं।** एक कनेक्शन पूल प्रोसेस के लिए साझा होता है, काम की एक इकाई एक रिक्वेस्ट के लिए जीती है, एक वैल्यू ऑब्जेक्ट हर कॉल पर बनता है।
- **वायरिंग बॉयलरप्लेट है।** बड़े एप्लिकेशन में सब कुछ हाथ से बनाना उबाऊ हो जाता है, जो टीमों को कंटेनर और उनके जादू की ओर लुभाता है।
- **इनडायरेक्शन पठनीयता की क़ीमत लेता है।** अगर “go to definition” एक इंटरफ़ेस पर पहुँचता है और कंक्रीट क्लास एक कॉन्फ़िग फ़ाइल में चुनी जाती है, तो नए लोग खो जाते हैं।

## समाधान

हर क्लास से अपनी निर्भरताओं को कंस्ट्रक्टर पैरामीटर के रूप में घोषित करवाएँ, उसे ज़रूरी सबसे संकीर्ण इंटरफ़ेस से टाइप करके। क्लास कभी व्यवहार वाले किसी सहयोगी पर `new` कॉल नहीं करती और कभी किसी ग्लोबल तक नहीं पहुँचती। फिर एप्लिकेशन के किनारे पर एक अकेली जगह ऑब्जेक्ट ग्राफ़ बनाएँ, जिसे Mark Seemann [Composition Root](https://blog.ploeh.dk/2011/07/28/CompositionRoot/) कहते हैं: `main` फ़ंक्शन, सर्वर बूटस्ट्रैप, या टेस्ट सेटअप।

प्रतिभागी हैं:

- **क्लाइंट (उपभोक्ता)**: वह क्लास जिसे सेवाएँ चाहिए, जैसे `RenewalService`।
- **सर्विस एब्स्ट्रैक्शन**: वह इंटरफ़ेस जिस पर क्लाइंट निर्भर है, जैसे `PaymentGateway`। क्लाइंट इस इंटरफ़ेस का मालिक है, जो [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) है।
- **सर्विस कार्यान्वयन**: एक कंक्रीट क्लास, जैसे एक HTTP पेमेंट क्लाइंट या एक इन-मेमोरी नकली।
- **इंजेक्टर**: वह कोड जो कार्यान्वयन बनाता है और उन्हें क्लाइंट को पास करता है। यह या तो हाथ से लिखा होता है (Pure DI) या एक DI कंटेनर।

इंजेक्शन की तीन पारंपरिक शैलियाँ हैं:

- **कंस्ट्रक्टर इंजेक्शन**: निर्भरताएँ कंस्ट्रक्टर पैरामीटर हैं। ऑब्जेक्ट अस्तित्व में आते ही पूर्ण और मान्य है। इसे प्राथमिकता दें।
- **सेटर (प्रॉपर्टी) इंजेक्शन**: निर्भरताएँ निर्माण के बाद असाइन की जाती हैं। समझदार डिफ़ॉल्ट वाली वैकल्पिक निर्भरताओं के लिए उपयोगी; जोखिम भरा क्योंकि ऑब्जेक्ट तैयार होने से पहले उपयोग हो सकता है।
- **मेथड (पैरामीटर) इंजेक्शन**: निर्भरता उस मेथड को पास की जाती है जो उसका उपयोग करता है, जब वह हर कॉल पर बदलती है तब उपयोगी (एक रिक्वेस्ट कॉन्टेक्स्ट, एक रद्दीकरण सिग्नल)।

DI [इनवर्ज़न ऑफ़ कंट्रोल](../इनवर्ज़न-ऑफ़-कंट्रोल/) प्राप्त करने का एक विशिष्ट तरीका है: निर्भरताओं को *बनाने* का नियंत्रण क्लास से बाहर चला जाता है। इसका मुख्य विकल्प [सर्विस लोकेटर](../सर्विस-लोकेटर/) है, जहाँ क्लास अब भी अपनी निर्भरताएँ माँगती है, बस एक केंद्रीय रजिस्ट्री से। DI के साथ क्लास कुछ नहीं माँगती; उसे जो चाहिए वह दिया जाता है।

## संरचना

```mermaid
classDiagram
    class RenewalService {
        -subscriptions: SubscriptionStore
        -payments: PaymentGateway
        -notifier: Notifier
        -clock: Clock
        +renewDue() Promise~RenewalReport~
    }
    class SubscriptionStore {
        <<interface>>
    }
    class PaymentGateway {
        <<interface>>
    }
    class Notifier {
        <<interface>>
    }
    class Clock {
        <<interface>>
    }
    class CompositionRoot {
        +main()
    }
    RenewalService --> SubscriptionStore
    RenewalService --> PaymentGateway
    RenewalService --> Notifier
    RenewalService --> Clock
    SubscriptionStore <|.. PostgresSubscriptionStore
    PaymentGateway <|.. HttpPaymentGateway
    Notifier <|.. EmailNotifier
    Clock <|.. SystemClock
    CompositionRoot ..> RenewalService : constructs
    CompositionRoot ..> PostgresSubscriptionStore : constructs
    CompositionRoot ..> HttpPaymentGateway : constructs
```

`RenewalService` केवल इंटरफ़ेस की ओर इशारा करती है। कंपोज़िशन रूट वह एक कंपोनेंट है जो हर कंक्रीट क्लास जानता है: वह कार्यान्वयन बनाता है और उन्हें `RenewalService` के कंस्ट्रक्टर को सौंपता है। किसी कार्यान्वयन को बदलने का मतलब है रूट को संपादित करना, सर्विस को नहीं। टेस्ट एक दूसरे कंपोज़िशन रूट की भूमिका निभाते हैं जो नकली पास करता है।

## उदाहरण

उन एब्स्ट्रैक्शन से शुरू करें जिनकी सर्विस को ज़रूरत है। वे छोटे हैं और उनका नाम इस पर रखा गया है कि सर्विस उनके साथ क्या करती है, किसी विक्रेता के नाम पर नहीं।

```typescript
interface Subscription {
  id: string;
  customerEmail: string;
  priceCents: number;
  paymentMethodId: string;
  renewsOn: string; // ISO date, YYYY-MM-DD
  status: "active" | "grace" | "canceled";
}

interface SubscriptionStore {
  findDueOn(date: string): Promise<Subscription[]>;
  markRenewed(id: string, nextRenewal: string): Promise<void>;
  markInGrace(id: string): Promise<void>;
}

type ChargeResult = { ok: true; chargeId: string } | { ok: false; reason: string };

interface PaymentGateway {
  charge(paymentMethodId: string, amountCents: number, idempotencyKey: string): Promise<ChargeResult>;
}

interface Notifier {
  send(to: string, subject: string, body: string): Promise<void>;
}

interface Clock {
  today(): string;
}

interface RenewalReport { renewed: number; failed: number }
```

सर्विस अपने कंस्ट्रक्टर के ज़रिए सब कुछ प्राप्त करती है। इसमें कंक्रीट इन्फ्रास्ट्रक्चर का कोई इम्पोर्ट नहीं है।

```typescript
const addMonth = (isoDate: string): string => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
};

export class RenewalService {
  constructor(
    private readonly subscriptions: SubscriptionStore,
    private readonly payments: PaymentGateway,
    private readonly notifier: Notifier,
    private readonly clock: Clock,
  ) {}

  async renewDue(): Promise<RenewalReport> {
    const today = this.clock.today();
    const due = await this.subscriptions.findDueOn(today);
    const report: RenewalReport = { renewed: 0, failed: 0 };

    for (const sub of due) {
      const result = await this.payments.charge(sub.paymentMethodId, sub.priceCents, `renewal:${sub.id}:${today}`);
      if (result.ok) {
        await this.subscriptions.markRenewed(sub.id, addMonth(today));
        await this.notifier.send(sub.customerEmail, "Your subscription renewed", `Receipt ${result.chargeId}`);
        report.renewed++;
      } else {
        await this.subscriptions.markInGrace(sub.id);
        await this.notifier.send(sub.customerEmail, "Payment failed", `We could not charge your card: ${result.reason}`);
        report.failed++;
      }
    }
    return report;
  }
}
```

कंपोज़िशन रूट प्रोडक्शन ग्राफ़ जोड़ता है। यह Pure DI है: कोई कंटेनर नहीं, बस कंस्ट्रक्टर। कंपाइलर हर पैरामीटर जाँचता है।

```typescript
// main.ts: the only file that knows the concrete classes.
import { PostgresSubscriptionStore } from "./infra/postgres-subscriptions.js";
import { HttpPaymentGateway } from "./infra/http-payment-gateway.js";
import { EmailNotifier } from "./infra/email-notifier.js";
import { createPool } from "./infra/db.js";

const systemClock: Clock = { today: () => new Date().toISOString().slice(0, 10) };

async function main(): Promise<void> {
  const pool = await createPool(process.env.DATABASE_URL ?? "postgres://localhost/billing");
  const renewals = new RenewalService(
    new PostgresSubscriptionStore(pool),
    new HttpPaymentGateway(process.env.PAYMENTS_URL ?? "https://payments.example", process.env.PAYMENTS_KEY ?? ""),
    new EmailNotifier({ host: "smtp.internal", port: 587 }),
    systemClock,
  );

  const report = await renewals.renewDue();
  console.log(`Renewed ${report.renewed}, failed ${report.failed}`);
  await pool.end();
}

await main();
```

एक टेस्ट बस एक अलग कंपोज़िशन रूट है। कोई मॉकिंग लाइब्रेरी नहीं, कोई मॉड्यूल पैचिंग नहीं, कोई एनवायरनमेंट वेरिएबल नहीं:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("a declined card moves the subscription into grace", async () => {
  const sub: Subscription = {
    id: "sub_1", customerEmail: "ana@example.com", priceCents: 1_200,
    paymentMethodId: "pm_declines", renewsOn: "2026-03-01", status: "active",
  };
  const graced: string[] = [];
  const sent: string[] = [];

  const service = new RenewalService(
    {
      findDueOn: async () => [sub],
      markRenewed: async () => assert.fail("should not renew"),
      markInGrace: async (id) => void graced.push(id),
    },
    { charge: async () => ({ ok: false, reason: "card_declined" }) },
    { send: async (_to, subject) => void sent.push(subject) },
    { today: () => "2026-03-01" },
  );

  const report = await service.renewDue();

  assert.deepEqual(report, { renewed: 0, failed: 1 });
  assert.deepEqual(graced, ["sub_1"]);
  assert.deepEqual(sent, ["Payment failed"]);
});
```

जब ग्राफ़ सैकड़ों क्लासों तक बढ़ता है, तो एक कंटेनर वायरिंग को स्वचालित कर सकता है। TypeScript में, InversifyJS, tsyringe और NestJS वाले जैसे कंटेनर डेकोरेटर मेटाडेटा या स्पष्ट टोकन के ज़रिए कंस्ट्रक्टर पैरामीटर टाइप पढ़ते हैं। `RenewalService` का डिज़ाइन बिल्कुल नहीं बदलता; केवल कंपोज़िशन रूट बदलता है। यही अच्छे DI की परीक्षा है: आपकी क्लासों को यह नहीं पता होना चाहिए कि कोई कंटेनर मौजूद है या नहीं।

## कब उपयोग करें

- एक क्लास किसी धीमी, अनिश्चित या बाहरी चीज़ से बात करती है: डेटाबेस, HTTP सेवाएँ, कतारें, फ़ाइल सिस्टम, घड़ी, यादृच्छिक संख्याएँ।
- आपको हर एनवायरनमेंट के लिए अलग कार्यान्वयन चाहिए (सैंडबॉक्स बनाम लाइव पेमेंट, इन-मेमोरी बनाम असली स्टोरेज)।
- आप ऐसे यूनिट टेस्ट चाहते हैं जो मिलीसेकंड में चलें और जिन्हें नेटवर्क की ज़रूरत न हो।
- एक क्लास का व्यवहार स्टार्टअप पर चुनी गई एक [स्ट्रैटेजी](../स्ट्रैटेजी/) से कॉन्फ़िगर योग्य होना चाहिए।
- आप एक स्पष्ट प्रवेश बिंदु वाला एप्लिकेशन बना रहे हैं जहाँ पूरा ऑब्जेक्ट ग्राफ़ जोड़ा जा सकता है।
- कई कंपोनेंट को एक संसाधन (एक पूल, एक कैश) का एक इंस्टेंस साझा करना चाहिए, उसे एक ग्लोबल [सिंगलटन](../सिंगलटन/) बनाए बिना।

## कब उपयोग न करें

- सहयोगी एक स्थिर, शुद्ध, इन-प्रोसेस सहायक है जैसे एक तारीख़ फ़ॉर्मेटर, एक `Money` वैल्यू टाइप, या एक पार्सिंग फ़ंक्शन। इसे इम्पोर्ट करें और कॉल करें; इसे इंजेक्ट करना पैरामीटर जोड़ता है बिना कोई ऐसी सीमा जोड़े जिसका कोई उपयोग करेगा।
- ऑब्जेक्ट एक सर्विस के बजाय एक वैल्यू या एंटिटी है। एंटिटी को उनके डेटा के साथ बनाया जाना चाहिए, उनमें रिपॉज़िटरी इंजेक्ट करके नहीं।
- एक स्क्रिप्ट या छोटे CLI टूल में हर चीज़ का एक कार्यान्वयन है और कोई टेस्ट नहीं जिसे नकली चाहिए। हार्ड-वायर्ड कोड छोटा और अधिक स्पष्ट है।
- आप एक दर्जन क्लासें प्रबंधित करने के लिए एक कंटेनर लाने को ललचा रहे हैं। एक कंपोज़िशन रूट में Pure DI तब तक सरल है जब तक वायरिंग स्वयं एक बोझ न बन जाए।
- आप निर्माण को नियंत्रित नहीं कर सकते (कुछ फ़्रेमवर्क द्वारा बनाए गए ऑब्जेक्ट)। तब उस सीमा पर एक संकीर्ण दायरे वाला [सर्विस लोकेटर](../सर्विस-लोकेटर/) व्यावहारिक विकल्प हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| निर्भरताएँ कंस्ट्रक्टर सिग्नेचर में स्पष्ट हैं | कंस्ट्रक्टर लंबे हो सकते हैं, और कंपोज़िशन रूट एक बड़ी फ़ाइल बन जाता है |
| यूनिट टेस्ट सरल नकली पास करते हैं, मॉड्यूल मॉकिंग की ज़रूरत नहीं | अधिक इंटरफ़ेस और इनडायरेक्शन; “go to definition” एक एब्स्ट्रैक्शन पर पहुँचता है |
| उपभोक्ताओं को छुए बिना कार्यान्वयन हर एनवायरनमेंट के लिए बदल सकते हैं | कंटेनर जादू जोड़ते हैं: वायरिंग एरर कंपाइल के समय के बजाय रन टाइम पर दिख सकते हैं |
| साझा संसाधन और जीवनकाल एक जगह प्रबंधित होते हैं | जीवनकाल की गलतियाँ (एक सिंगलटन द्वारा पकड़ा गया एक रिक्वेस्ट-स्कोप्ड ऑब्जेक्ट) सूक्ष्म बग हैं |
| संकीर्ण एब्स्ट्रैक्शन पर निर्भर छोटी क्लासों को प्रोत्साहित करता है | अति-उपयोग ठीक एक कार्यान्वयन वाले इंटरफ़ेस बनाता है और कोई टेस्ट नहीं जिसे दूसरे की ज़रूरत हो |

केंद्रीय तनाव स्पष्टता और सुविधा के बीच है। कंस्ट्रक्टर इंजेक्शन हर निर्भरता को दृश्य बनाता है, जो इसका मुख्य गुण है, और वह दृश्यता लंबी पैरामीटर सूचियों और एक बड़ी वायरिंग फ़ाइल के रूप में दिखती है। कंटेनर सुविधा वापस पाने के लिए वायरिंग छिपाते हैं, और ऐसा करते हुए ठीक उन्हीं निर्भरताओं को छिपा सकते हैं जिन्हें DI को उजागर करना था। जब तक वायरिंग चोट न पहुँचाए तब तक Pure DI पसंद करें, कंटेनर (अगर हो) को कंपोज़िशन रूट तक सीमित रखें, और आठ पैरामीटर वाले कंस्ट्रक्टर को एक डिज़ाइन संकेत मानें कि क्लास बहुत कुछ करती है, न कि एक लोकेटर पर स्विच करने का कारण।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कंस्ट्रक्टर इंजेक्शन को प्राथमिकता दें।** यह अमान्य स्टेट को अप्रदर्शनीय बनाता है: अपनी निर्भरताओं के बिना एक ऑब्जेक्ट मौजूद नहीं हो सकता। सेटर इंजेक्शन का उपयोग केवल वास्तव में वैकल्पिक निर्भरताओं के लिए करें, और उन्हें एक [नल ऑब्जेक्ट](../नल-ऑब्जेक्ट/) डिफ़ॉल्ट दें।
- **कंटेनर को रूट पर रखें।** अगर एप्लिकेशन क्लासें `container.resolve(...)` कॉल करती हैं, तो आपने एक DI टूल के ऊपर एक [सर्विस लोकेटर](../सर्विस-लोकेटर/) बना लिया है, उसकी छिपी निर्भरताओं के साथ।
- **जीवनकाल का ध्यान रखें।** कंटेनर आमतौर पर सिंगलटन (हर प्रोसेस में एक), स्कोप्ड (हर रिक्वेस्ट में एक) और ट्रांज़िएंट (हर बार नया) जीवनकाल देते हैं। एक स्कोप्ड निर्भरता रखने वाला सिंगलटन (एक “captive dependency”) चुपचाप एक रिक्वेस्ट की स्टेट हर रिक्वेस्ट के साथ साझा करता है।
- **रनटाइम वैल्यू के लिए फ़ैक्टरी इंजेक्ट करें।** जब किसी निर्भरता को केवल कॉल के समय ज्ञात डेटा (एक टेनेंट ID) चाहिए, तो कंटेनर के बजाय एक फ़ैक्टरी फ़ंक्शन या एक [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/) इंजेक्ट करें।
- **कॉन्फ़िगरेशन के थैले इंजेक्ट करने से बचें।** एक क्लास को जो विशिष्ट वैल्यू चाहिए वे पास करें, या एक छोटा टाइप किया हुआ सेटिंग ऑब्जेक्ट, पूरा `process.env` नहीं।
- **एक लंबे कंस्ट्रक्टर को एक स्मेल मानें।** कई पैरामीटर का आमतौर पर मतलब होता है बहुत सारी ज़िम्मेदारियाँ। क्लास को बाँटें, या सुसंगत निर्भरताओं को एक फ़साड के पीछे समूहित करें।
- **समय और यादृच्छिकता को लपेटें।** एक `Clock` या `IdGenerator` निर्भरता सस्ती है और समय-निर्भर लॉजिक को टेस्ट योग्य बनाती है; यह अक्सर लेगेसी कोड में जोड़ने लायक पहली [सीम](../सीम/) होती है।
- **TypeScript में, इंटरफ़ेस रन टाइम पर गायब हो जाते हैं।** कंटेनर अकेले एक इंटरफ़ेस टाइप को हल नहीं कर सकते, इसलिए उन्हें टोकन (सिंबल या क्लासें) और आमतौर पर `emitDecoratorMetadata` कंपाइलर विकल्प चाहिए। Pure DI इससे बच निकलता है।

## ज्ञात उपयोग

- Spring Framework का IoC कंटेनर बीन्स के कंस्ट्रक्टर और सेटर इंजेक्शन के इर्द-गिर्द बना है।
- Microsoft.Extensions.DependencyInjection ASP.NET Core और .NET जेनेरिक होस्ट का अंतर्निहित कंटेनर है, सिंगलटन, स्कोप्ड और ट्रांज़िएंट जीवनकाल के साथ।
- Angular में एक पदानुक्रमित इंजेक्टर है; कंपोनेंट और सेवाएँ कंस्ट्रक्टर या `inject()` फ़ंक्शन के ज़रिए निर्भरताएँ घोषित करती हैं।
- NestJS, एक Node.js सर्वर फ़्रेमवर्क, कंस्ट्रक्टर इंजेक्शन के ज़रिए प्रोवाइडर को कंट्रोलर और सेवाओं में हल करता है।
- Google Guice (रनटाइम, रिफ़्लेक्शन-आधारित) और Dagger (कंपाइल-समय कोड जनरेशन) व्यापक रूप से उपयोग होने वाले Java कंटेनर हैं।
- InversifyJS और Microsoft का tsyringe TypeScript एप्लिकेशन के लिए कंटेनर देते हैं।

## संबंधित पैटर्न

- [इनवर्ज़न ऑफ़ कंट्रोल](../इनवर्ज़न-ऑफ़-कंट्रोल/): व्यापक सिद्धांत; DI, IoC का वह रूप है जो निर्भरताएँ प्राप्त करने पर लागू होता है।
- [सर्विस लोकेटर](../सर्विस-लोकेटर/): मुख्य विकल्प; क्लास निर्भरताओं को धकेले जाने के बजाय उन्हें एक रजिस्ट्री से खींचती है।
- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): बताता है कि किस पर निर्भर होना है (उच्च-स्तरीय मॉड्यूल के स्वामित्व वाले एब्स्ट्रैक्शन); DI वह तरीका है जिससे उन एब्स्ट्रैक्शन को उनके कार्यान्वयन मिलते हैं।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): एक स्ट्रैटेजी आमतौर पर DI द्वारा उसके कॉन्टेक्स्ट तक पहुँचाई जाती है।
- [एब्स्ट्रैक्ट फ़ैक्टरी](../एब्स्ट्रैक्ट-फ़ैक्टरी/): जब क्लाइंट को रन टाइम पर निर्भरताएँ बनानी हों तो एक फ़ैक्टरी इंजेक्ट करें।
- [टेस्ट डबल](../टेस्ट-डबल/): DI ही नकली, स्टब और मॉक लगाना सीधा बनाता है।
- [सीम](../सीम/): एक कंस्ट्रक्टर पैरामीटर एक ऑब्जेक्ट सीम है, वह जगह जहाँ क्लास संपादित किए बिना व्यवहार बदल सकता है।
- [सिंगलटन](../सिंगलटन/): DI ग्लोबल सिंगलटन को ऐसे अकेले इंस्टेंस से बदलता है जो एक बार बनाए जाते हैं और इधर-उधर पास किए जाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “Inversion of Control Containers and the Dependency Injection pattern”, martinfowler.com, 2004। वह लेख जिसने पैटर्न का नाम रखा और उसकी तुलना Service Locator से की। <https://martinfowler.com/articles/injection.html>
- Mark Seemann और Steven van Deursen, *Dependency Injection Principles, Practices, and Patterns*, Manning, 2019। सबसे गहन विवेचन, Pure DI, जीवनकाल और एंटी-पैटर्न सहित। <https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- Mark Seemann, “Composition Root”, blog.ploeh.dk, 2011। <https://blog.ploeh.dk/2011/07/28/CompositionRoot/>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। Dependency Inversion Principle को कवर करती है।
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। दिखाती है कि कंस्ट्रक्टर को पैरामीटराइज़ करना टेस्टिंग के लिए सीम कैसे बनाता है।
- Microsoft, “Dependency injection in .NET”, Microsoft Learn। <https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection/overview>
- Angular, “Dependency injection in Angular”। <https://angular.dev/guide/di>
- Spring Framework रेफ़रेंस दस्तावेज़, “Introduction to the Spring IoC Container and Beans”। <https://docs.spring.io/spring-framework/reference/core/beans/introduction.html>
- Wikipedia, “Dependency injection”। <https://en.wikipedia.org/wiki/Dependency_injection>
