---
title: मैसेजिंग गेटवे
slug: मैसेजिंग-गेटवे
category: enterprise-integration
kind: pattern
summary: सारे messaging-विशिष्ट कोड को एक छोटे, domain-विशिष्ट interface के पीछे लपेटें ताकि बाकी application साधारण methods कॉल करे और कभी चैनलों, संदेशों, या correlation को न छुए।
aliases:
  - मैसेजिंग गेटवे
  - संदेश प्रवेशद्वार
  - Messaging Gateway
  - Messaging Facade
tags:
  - messaging
  - endpoints
  - encapsulation
  - integration
related:
  - गेटवे
  - मैसेजिंग-मैपर
  - सर्विस-एक्टिवेटर
  - रिक्वेस्ट-रिप्लाई
  - कोरिलेशन-आइडेंटिफ़ायर
  - चैनल-अडैप्टर
  - मैसेज-एंडपॉइंट
  - फ़साड
---
# मैसेजिंग गेटवे

## सारांश

एक Messaging Gateway एक class है जो messaging सिस्टम को application कोड से छिपाती है। यह domain की भाषा में methods उजागर करती है, जैसे `requestCreditScore(applicant)`, और आंतरिक रूप से संदेश बनाती है, उन्हें सही चैनलों पर भेजती है, और उत्तरों की प्रतीक्षा करती है या उन्हें route करती है। बाकी application gateway के interface पर निर्भर है और नहीं जानता कि उसके पीछे एक message broker, एक HTTP कॉल, या एक test double बैठा है।

## अन्य नाम

messaging मुखौटा (messaging facade)। Spring Integration अपने कार्यान्वयन को बस एक “gateway” कहता है, और Apache Camel एक interface से बने proxies के ज़रिए वही विचार देता है।

## उद्देश्य

बाकी application से messaging सिस्टम तक पहुँच को encapsulate करें, ताकि बिज़नेस कोड domain-विशिष्ट methods कॉल करे और messaging APIs, संदेश फ़ॉर्मेट, और चैनल नामों से मुक्त रहे।

## समस्या

एक ऋण प्लेटफ़ॉर्म को एक ऋण स्वीकृत करने से पहले एक credit स्कोर चाहिए। credit bureau एकीकरण एक अलग सर्विस के रूप में चलता है जो केवल एक [message broker](https://en.wikipedia.org/wiki/Message_broker) के ज़रिए पहुँच योग्य है: आप एक reply-to पते और एक correlation ID के साथ `credit.score.requests` पर एक अनुरोध संदेश भेजते हैं, और कुछ समय बाद आपकी reply queue पर एक उत्तर आता है।

पहला कार्यान्वयन इस लॉजिक को सीधे ऋण स्वीकृति सर्विस में रखता है। `approveLoan` फ़ंक्शन एक broker कनेक्शन बनाता है, एक correlation ID बनाता है, आवेदक को bureau के JSON फ़ॉर्मेट में serialize करता है, `reply-to` header सेट करता है, प्रकाशित करता है, reply queue की सदस्यता लेता है, correlation ID से उत्तर फ़िल्टर करता है, उत्तर parse करता है, और एक timeout संभालता है। plumbing की चालीस पंक्तियाँ ऋण नीति की चार पंक्तियों को घेरती हैं।

फिर वही credit जाँच पूर्व-स्वीकृति प्रवाह में चाहिए, और plumbing कॉपी होती है। स्वीकृति नियम के एक unit test को अब एक नक़ली broker चाहिए। जब प्लेटफ़ॉर्म टीम brokers बदलती है, तो वे तीन सर्विस में नौ फ़ाइलों में broker client कॉल पाते हैं। जब bureau अपना संदेश फ़ॉर्मेट बदलता है, तो हर कॉपी को अपडेट चाहिए। कोई पहले messaging कोड पढ़े बिना ऋण नियम नहीं पढ़ सकता।

## संदर्भ और प्रभावी कारक

- **messaging APIs सामान्य और निम्न स्तर की हैं।** कनेक्शन, sessions, चैनल, headers, स्वीकृतियाँ, और serialization पूछे जा रहे बिज़नेस प्रश्न से असंबंधित हैं।
- **बिज़नेस कोड को इरादा व्यक्त करना चाहिए।** “इस आवेदक का credit स्कोर लाओ” विचार है; कोड को वैसा दिखना चाहिए।
- **Asynchrony लीक होती है।** messaging पर request-reply को correlation, timeouts, और उत्तर प्रबंधन चाहिए जिसे कॉलरों को फिर से लागू नहीं करना चाहिए।
- **टेस्ट-योग्यता मायने रखती है।** बिज़नेस लॉजिक एक broker के बिना टेस्ट योग्य होना चाहिए।
- **infrastructure बदलता है।** brokers, चैनल नाम, और संदेश फ़ॉर्मेट बिज़नेस नियमों से अलग कार्यक्रम पर बदलते हैं।
- **बहुत अधिक छिपाना ख़तरनाक है।** messaging कॉल remote हैं और धीमे या विफल हो सकते हैं। एक स्थानीय कॉल जैसा दिखने वाला interface अपने कॉलरों को भ्रमित कर सकता है।

## समाधान

एक gateway बनाएँ: एक domain-विशिष्ट interface वाली class जो एक दिए आदान-प्रदान के लिए application में messaging API को छूने वाली एकमात्र जगह है। इसकी methods domain objects लेती और लौटाती हैं। आंतरिक रूप से, यह:

1. domain objects को संदेशों में बदलती है, आमतौर पर एक [मैसेजिंग मैपर](../मैसेजिंग-मैपर/) को सौंपकर।
2. उन्हें सही headers के साथ सही चैनल पर भेजती है।
3. request-reply आदान-प्रदानों के लिए, एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) देती है, एक [रिटर्न एड्रेस](../रिटर्न-एड्रेस/) सेट करती है, मेल खाते उत्तर की प्रतीक्षा करती है, और उसे वापस एक domain object में बदलती है।
4. messaging विफलताओं (timeouts, broker त्रुटियाँ, त्रुटि उत्तर) को domain-सार्थक exceptions में अनुवाद करती है।

प्रतिभागी हैं:

- **Gateway interface**: domain-विशिष्ट methods, उन शब्दों में परिभाषित जो application समझता है। इसे एक interface (या एक TypeScript type) के रूप में परिभाषित करना आपको कार्यान्वयन बदलने देता है।
- **Messaging कार्यान्वयन**: वह class जो messaging client का उपयोग करके interface लागू करती है।
- **Messaging सिस्टम**: चैनल और उनके पीछे का broker।
- **Application कोड**: केवल interface पर निर्भर है।

Gateways दो प्रकार में आते हैं। एक **synchronous gateway** कॉलर को उत्तर लौटाता है, रोककर या, TypeScript में, एक promise लौटाकर जो उत्तर आने पर resolve होता है। एक **asynchronous gateway** भेजने के तुरंत बाद लौटता है और उत्तर बाद में एक callback, एक इवेंट, या एक अलग handler के ज़रिए पहुँचाता है। TypeScript promises इस रेखा को धुंधला करते हैं, लेकिन अंतर फिर भी timeouts के लिए और उसके लिए मायने रखता है कि क्या होता है जब उत्तर आने से पहले कॉलर चला गया हो।

एक Messaging Gateway एक [मैसेज एंडपॉइंट](../मैसेज-एंडपॉइंट/) का बाहरी, application-मुखी पक्ष है। इसका दर्पण प्रतिबिंब [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/) है, जो संदेश प्राप्त करता है और एक साधारण सर्विस method आह्वान करता है। यह messaging के लिए Fowler के [गेटवे](../गेटवे/) का एक विशेषीकरण है, और [फ़साड](../फ़साड/) का एक रिश्तेदार: यह एक जटिल उप-सिस्टम को सरल करता है। यह एक [चैनल अडैप्टर](../चैनल-अडैप्टर/) से भिन्न है, जो messaging के बारे में कुछ न जानने वाले application (अक्सर जिसे आप संशोधित नहीं कर सकते) को बाहर से एक चैनल से जोड़ता है, और एक [API गेटवे](../api-गेटवे/) से, जो बाहरी clients के लिए एक नेटवर्क-स्तर प्रवेश बिंदु है।

## संरचना

```mermaid
classDiagram
    class LoanApprovalService {
        +approve(application) Decision
    }
    class CreditBureauGateway {
        <<interface>>
        +getCreditScore(applicant) Promise~CreditScore~
    }
    class MessagingCreditBureauGateway {
        -bus MessageBus
        -pending Map
        +getCreditScore(applicant) Promise~CreditScore~
        -onReply(message)
    }
    class InMemoryCreditBureauGateway {
        +getCreditScore(applicant) Promise~CreditScore~
    }
    class MessageBus {
        <<interface>>
        +send(channel, message)
        +subscribe(channel, handler)
    }
    LoanApprovalService --> CreditBureauGateway
    CreditBureauGateway <|.. MessagingCreditBureauGateway
    CreditBureauGateway <|.. InMemoryCreditBureauGateway
    MessagingCreditBureauGateway --> MessageBus
```

ऋण स्वीकृति सर्विस केवल `CreditBureauGateway` जानती है। production में यह messaging कार्यान्वयन प्राप्त करती है, जो bus उपयोग करता है और correlation ID से keyed लंबित अनुरोधों की एक टेबल रखता है। टेस्ट में यह एक in-memory stub प्राप्त करती है। केवल messaging कार्यान्वयन कुछ भी broker-संबंधित import करता है।

## उदाहरण

नीचे का TypeScript एक synchronous request-reply gateway दिखाता है। यह एक बार एक निजी reply चैनल की सदस्यता लेता है, correlation ID से उत्तरों को लंबित अनुरोधों से मिलाता है, और एक timeout लागू करता है ताकि कॉलर कभी हमेशा प्रतीक्षा न करें।

```typescript
import { randomUUID } from "node:crypto";

// Messaging abstraction, implemented elsewhere for the actual broker.
export interface BusMessage {
  body: string;
  headers: Record<string, string>;
}
export interface MessageBus {
  send(channel: string, message: BusMessage): Promise<void>;
  subscribe(channel: string, handler: (message: BusMessage) => void): Promise<void>;
}

// Domain types and the gateway interface the application depends on.
export interface Applicant { applicantId: string; nationalId: string; dateOfBirth: string }
export interface CreditScore { score: number; band: "A" | "B" | "C" | "D"; retrievedAt: Date }

export class CreditBureauUnavailableError extends Error {}
export class ApplicantNotFoundError extends Error {}

export interface CreditBureauGateway {
  getCreditScore(applicant: Applicant): Promise<CreditScore>;
}

interface Pending {
  resolve: (score: CreditScore) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class MessagingCreditBureauGateway implements CreditBureauGateway {
  private readonly pending = new Map<string, Pending>();

  private constructor(
    private readonly bus: MessageBus,
    private readonly replyChannel: string,
    private readonly timeoutMs: number,
  ) {}

  static async create(bus: MessageBus, instanceId: string, timeoutMs = 5_000): Promise<MessagingCreditBureauGateway> {
    const gateway = new MessagingCreditBureauGateway(bus, `credit.score.replies.${instanceId}`, timeoutMs);
    await bus.subscribe(gateway.replyChannel, (m) => gateway.onReply(m));
    return gateway;
  }

  getCreditScore(applicant: Applicant): Promise<CreditScore> {
    const correlationId = randomUUID();
    return new Promise<CreditScore>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(correlationId);
        reject(new CreditBureauUnavailableError(`No credit score reply within ${this.timeoutMs} ms`));
      }, this.timeoutMs);
      this.pending.set(correlationId, { resolve, reject, timer });

      const request = {
        subject: { id: applicant.nationalId, dob: applicant.dateOfBirth },
        product: "consumer-loan",
      };
      this.bus
        .send("credit.score.requests", {
          body: JSON.stringify(request),
          headers: {
            "correlation-id": correlationId,
            "reply-to": this.replyChannel,
            "message-type": "CreditScoreRequest.v1",
          },
        })
        .catch((error: unknown) => {
          clearTimeout(timer);
          this.pending.delete(correlationId);
          reject(new CreditBureauUnavailableError(`Could not send request: ${String(error)}`));
        });
    });
  }

  private onReply(message: BusMessage): void {
    const correlationId = message.headers["correlation-id"];
    const entry = correlationId ? this.pending.get(correlationId) : undefined;
    if (!correlationId || !entry) return; // late or unknown reply; the caller already gave up
    clearTimeout(entry.timer);
    this.pending.delete(correlationId);

    const reply = JSON.parse(message.body) as
      | { status: "ok"; score: number; band: CreditScore["band"] }
      | { status: "not-found" }
      | { status: "error"; reason: string };

    if (reply.status === "ok") entry.resolve({ score: reply.score, band: reply.band, retrievedAt: new Date() });
    else if (reply.status === "not-found") entry.reject(new ApplicantNotFoundError("Bureau has no record"));
    else entry.reject(new CreditBureauUnavailableError(reply.reason));
  }
}
```

बिज़नेस कोड बिज़नेस कोड की तरह पढ़ता है:

```typescript
type Decision = { outcome: "approved" | "declined" | "manual-review"; reason: string };

export class LoanApprovalService {
  constructor(private readonly creditBureau: CreditBureauGateway) {}

  async approve(applicant: Applicant, amountCents: number): Promise<Decision> {
    try {
      const { band } = await this.creditBureau.getCreditScore(applicant);
      if (band === "A" || (band === "B" && amountCents <= 2_000_000)) return { outcome: "approved", reason: `band ${band}` };
      if (band === "D") return { outcome: "declined", reason: "band D" };
      return { outcome: "manual-review", reason: `band ${band}` };
    } catch (error) {
      if (error instanceof ApplicantNotFoundError) return { outcome: "manual-review", reason: "no credit file" };
      if (error instanceof CreditBureauUnavailableError) return { outcome: "manual-review", reason: "bureau unavailable" };
      throw error;
    }
  }
}

// In a unit test, no broker is needed.
const stubBureau: CreditBureauGateway = {
  getCreditScore: async () => ({ score: 780, band: "A", retrievedAt: new Date() }),
};
const decision = await new LoanApprovalService(stubBureau).approve(
  { applicantId: "a-1", nationalId: "123-45-6789", dateOfBirth: "1990-04-01" },
  1_500_000,
);
```

gateway messaging-स्तर के परिणामों को domain exceptions में बदलता है। `LoanApprovalService` कभी एक correlation ID, एक चैनल नाम, या एक JSON body नहीं देखती, और bureau का संदेश फ़ॉर्मेट एक class तक सीमित है। एक timeout के बाद एक देर से उत्तर crash करने के बजाय अनदेखा किया जाता है, क्योंकि कॉलर को पहले ही बताया जा चुका है कि bureau अनुपलब्ध था।

## कब उपयोग करें

- application कोड को संदेश भेजने हैं या एक messaging सिस्टम पर request-reply करना है, और आप बिज़नेस लॉजिक को messaging APIs से मुक्त चाहते हैं।
- वही messaging आदान-प्रदान कोड में कई जगहों से उपयोग होता है।
- आप एक broker के बिना बिज़नेस लॉजिक को unit test करना चाहते हैं।
- आप बिज़नेस कोड बदले बिना broker, चैनल लेआउट, या संदेश फ़ॉर्मेट बदल सकते हैं।
- आप एक asynchronous request-reply आदान-प्रदान पर एक synchronous-दिखने वाली API देना चाहते हैं, timeouts एक जगह संभाले।

## कब उपयोग न करें

- application स्वयं संदेश processors (routers, फ़िल्टर, translators) की एक pipeline है, जहाँ संदेश ही domain हैं। उन्हें छिपाना बिना लाभ के अप्रत्यक्षता जोड़ता है।
- आप application को संशोधित नहीं कर सकते, या उसे messaging से पूरी तरह अनजान रहना चाहिए। एक [चैनल अडैप्टर](../चैनल-अडैप्टर/) उसे बाहर से जोड़ता है।
- आपको संदेश प्राप्त करने और application लॉजिक आह्वान करने हैं। वह एक [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/) का काम है, gateway का आने वाला समकक्ष।
- gateway उस latency और विफलता मोड को छिपाएगा जिन्हें कॉलरों को संभालना होगा। अगर कॉलरों को जानना है कि एक ऑपरेशन asynchronous है और घंटों बाद पूरा हो सकता है, तो इसे एक मान लौटाने वाले method कॉल के रूप में छिपाने के बजाय स्पष्ट रूप से मॉडल करें।
- एक फ़्रेमवर्क पहले से एक interface से gateway बनाता है, जैसा Spring Integration और Apache Camel कर सकते हैं। plumbing हाथ से लिखने के बजाय उसे उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बिज़नेस कोड messaging plumbing से मुक्त, domain लॉजिक के रूप में पढ़ता है | लिखने, नाम देने, और बनाए रखने को एक और परत |
| messaging कोड एक जगह रहता है और एक जगह बदलता है | एक method-कॉल interface remote latency और आंशिक विफलता छिपा सकता है |
| बिज़नेस लॉजिक एक सरल stub से टेस्ट योग्य है | synchronous gateways उत्तरों की प्रतीक्षा करते समय संसाधन रोके रखते हैं |
| broker, चैनल, और फ़ॉर्मेट बदलाव स्थानीय रहते हैं | लंबित-अनुरोध स्टेट memory में रहती है और restart पर खो जाती है |
| messaging त्रुटियाँ सार्थक domain exceptions बन जाती हैं | हर आदान-प्रदान कवर करने के लिए बढ़ने वाला gateway एक god object बन जाता है |

केंद्रीय तनाव encapsulation बनाम ईमानदारी है। एक gateway ठीक इसलिए मूल्यवान है क्योंकि यह messaging विवरण छिपाता है, और ख़तरनाक जब यह इस तथ्य को छिपाता है कि एक कॉल remote, asynchronous, और विफलता-योग्य है। interface को domain-आकार का रखें और promises लौटाएँ; विशिष्ट त्रुटि टाइप के ज़रिए विफलता मोड को interface का हिस्सा बनाएँ; और हर request-reply method को एक timeout दें। लक्ष्य यह छिपाना है कि बातचीत कैसे होती है, यह नहीं कि वह होती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रति सहयोगी एक gateway।** methods को उस remote सर्विस या क्षमता से समूहित करें जिससे वे बात करते हैं (`CreditBureauGateway`, `InventoryGateway`), सभी messaging के लिए एक gateway नहीं।
- **रूपांतरण सौंपें।** domain objects और संदेश bodies के बीच mapping को एक [मैसेजिंग मैपर](../मैसेजिंग-मैपर/) में रखें ताकि gateway स्वयं आदान-प्रदान पर केंद्रित रहे।
- **प्रति इंस्टेंस एक निजी reply चैनल उपयोग करें**, या चयनात्मक उपभोग के साथ एक साझा, और हमेशा उत्तरों को एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) से मिलाएँ।
- **restarts की योजना बनाएँ।** in-memory लंबित टेबल एक प्रक्रिया के मरने पर ग़ायब हो जाती हैं। अगर उत्तर खोने नहीं चाहिए, तो अनुरोध को स्थायी रखें और उत्तरों को एक ऐसे handler से संसाधित करें जो मूल कॉलर पर निर्भर न हो, एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) की शैली में।
- **लचीलापन पैटर्न के साथ जोड़ें।** request-reply के लिए एक [टाइमआउट](../टाइमआउट/) अनिवार्य है, और gateway method के चारों ओर एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) एक मृत bureau को कॉलरों को बाँधने से रोकता है।
- **Fire-and-forget methods** को फिर भी एक promise लौटाना चाहिए जो तब settle हो जब broker ने संदेश स्वीकार कर लिया हो, ताकि कॉलर जानें कि भेजना सफल हुआ या नहीं।
- **स्वयं gateway को टेस्ट करें** एक in-memory bus के विरुद्ध जो उत्तर देर से, क्रम से बाहर, या बिल्कुल नहीं पहुँचा सके।

## ज्ञात उपयोग

- स्प्रिंग इंटीग्रेशन का messaging gateway एक जावा interface से एक proxy बनाता है; method कॉल कॉन्फ़िगर किए चैनलों पर संदेश बन जाते हैं, वैकल्पिक reply चैनलों और timeouts के साथ।
- अपाचे कैमल bean एकीकरण और proxies के ज़रिए Messaging Gateway पैटर्न सपोर्ट करता है जो interface कॉल को route आह्वानों में बदलते हैं।
- कई टीमें RabbitMQ, Apache Kafka, Amazon SQS, या Azure Service Bus के clients के चारों ओर gateway classes हाथ से लिखती हैं, जैसे ऊपर के उदाहरण में, अक्सर एक hexagonal (ports और adapters) आर्किटेक्चर के हिस्से के रूप में जहाँ gateway interface एक port है।

## संबंधित पैटर्न

- [गेटवे](../गेटवे/): एक बाहरी सिस्टम तक पहुँच encapsulate करने का Fowler का सामान्य पैटर्न; Messaging Gateway इसका messaging-विशिष्ट रूप है।
- [मैसेजिंग मैपर](../मैसेजिंग-मैपर/): domain objects को संदेशों में और उनसे बदलता है; gateways आमतौर पर एक को सौंपते हैं।
- [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/): आने वाला समकक्ष जो संदेश प्राप्त करता है और application सर्विस को कॉल करता है।
- [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/): वह संदेश आदान-प्रदान जिसे एक synchronous gateway छिपाता है।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): gateway उत्तरों को अनुरोधों से कैसे मिलाता है।
- [चैनल अडैप्टर](../चैनल-अडैप्टर/): application के ज्ञान के बिना, उसे बाहर से messaging से जोड़ता है।
- [मैसेज एंडपॉइंट](../मैसेज-एंडपॉइंट/): एक चैनल से application के कनेक्शन की सामान्य अवधारणा; एक gateway एक प्रकार का endpoint है।
- [फ़साड](../फ़साड/): एक उप-सिस्टम को सरल करने का object-oriented पैटर्न; एक gateway messaging API पर एक facade है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 10, “Messaging Endpoints”, Messaging Gateway का परिचय देता है।
- Gregor Hohpe और Bobby Woolf, “Messaging Gateway”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingGateway.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, “Gateway”। <https://martinfowler.com/eaaCatalog/gateway.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Messaging Gateways”। <https://docs.spring.io/spring-integration/reference/gateway.html>
- Apache Camel दस्तावेज़ीकरण, “Messaging Gateway”। <https://camel.apache.org/components/latest/eips/messaging-gateway.html>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Facade पैटर्न।
- Alistair Cockburn, “Hexagonal Architecture”, 2005। <https://alistair.cockburn.us/hexagonal-architecture/>
- Wikipedia, “Facade pattern”। <https://en.wikipedia.org/wiki/Facade_pattern>
