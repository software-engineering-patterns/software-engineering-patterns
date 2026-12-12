---
title: एक्सटेंशन इंटरफ़ेस
slug: एक्सटेंशन-इंटरफ़ेस
category: object-oriented-design
kind: pattern
summary: किसी कंपोनेंट को कई अलग इंटरफ़ेस एक्सपोर्ट करने दें और क्लाइंट को रन टाइम पर उस एक को माँगने दें जिसकी उन्हें ज़रूरत है, ताकि कंपोनेंट मौजूदा क्लाइंट को तोड़े बिना नई क्षमताएँ बढ़ा सके।
aliases:
  - एक्सटेंशन इंटरफ़ेस
  - Extension Interface
tags:
  - posa
  - components
  - interface-design
  - versioning
related:
  - एक्सटेंशन-ऑब्जेक्ट
  - इंटरफ़ेस-पृथक्करण-सिद्धांत
  - रोल-ऑब्जेक्ट
  - अडैप्टर
  - प्लगइन
  - कंपोनेंट-कॉन्फ़िगरेटर
  - सेपरेटेड-इंटरफ़ेस
  - ओपन-क्लोज़्ड-सिद्धांत
---
# एक्सटेंशन इंटरफ़ेस

## सारांश

एक्सटेंशन इंटरफ़ेस के साथ, एक कंपोनेंट एक लगातार बढ़ता इंटरफ़ेस प्रस्तुत नहीं करता। यह कई छोटे इंटरफ़ेस प्रस्तुत करता है, हर एक एक भूमिका या क्षमता का वर्णन करता है, और एक रूट इंटरफ़ेस जिसके ज़रिए एक क्लाइंट पूछता है “क्या तुम इसे सपोर्ट करते हो?” और या तो वह इंटरफ़ेस या एक स्पष्ट “नहीं” पाता है। नई क्षमताएँ नए इंटरफ़ेस के रूप में आती हैं, पुराने इंटरफ़ेस कभी नहीं बदलते, और क्लाइंट केवल उन हिस्सों पर निर्भर होते हैं जिनका वे उपयोग करते हैं। Microsoft का [Component Object Model](https://en.wikipedia.org/wiki/Component_Object_Model) (COM), `IUnknown::QueryInterface` के साथ, सबसे प्रसिद्ध उदाहरण है।

## उद्देश्य

किसी कंपोनेंट द्वारा कई इंटरफ़ेस एक्सपोर्ट होने देना, ताकि जब डेवलपर कंपोनेंट की कार्यक्षमता को विस्तारित या संशोधित करें तो इंटरफ़ेस फूलें नहीं और क्लाइंट कोड न टूटे। यह *Pattern-Oriented Software Architecture, Volume 2* (POSA2) के शब्दों के क़रीब है।

## समस्या

मान लीजिए आपका कॉमर्स प्लेटफ़ॉर्म एक `PaymentProvider` इंटरफ़ेस के पीछे कई पेमेंट प्रोवाइडर जोड़ता है। शुरू में इसमें दो मेथड थे: `authorize` और `capture`। फिर कार्ड प्रोसेसर ने रिफ़ंड जोड़े, इसलिए `refund` इंटरफ़ेस में शामिल हुआ। फिर सब्सक्रिप्शन, इसलिए `createSubscription` और `cancelSubscription`। फिर विवाद संचालन। फिर 3-D Secure चुनौतियाँ।

अब बारह मेथड हैं, और अधिकांश प्रोवाइडर उनमें से केवल कुछ लागू करते हैं। दो यूरोपीय बाज़ारों में उपयोग किया जाने वाला बैंक-ट्रांसफ़र प्रोवाइडर सब्सक्रिप्शन या विवाद नहीं कर सकता, इसलिए उसकी क्लास `new Error("not supported")` फेंकने वाले मेथड से भरी है। कॉलर टाइप से नहीं बता सकते कि कौन-से मेथड काम करेंगे; वे प्रोडक्शन में पता लगाते हैं। बैक ऑफ़िस में रिफ़ंड स्क्रीन एक बैंक ट्रांसफ़र के लिए `provider.refund` कॉल करती है और एक एक्सेप्शन पाती है जिसे सपोर्ट एजेंट नहीं समझता।

संस्करण प्रबंधन और भी बुरा है। कार्ड प्रोसेसर एक रिफ़ंड API जारी करता है जो कारण कोड के साथ आंशिक रिफ़ंड सपोर्ट करता है। `refund(paymentId)` को `refund(paymentId, amount, reason)` में बदलना हर कॉलर और हर प्रोवाइडर को एक साथ तोड़ता है। उसके बगल में `refundV2` जोड़ना इंटरफ़ेस को और भी बदसूरत बनाता है। एक बड़े इंटरफ़ेस में हर बदलाव हर कार्यान्वयन और हर क्लाइंट में फैलता है, जो ठीक वही है जिसके विरुद्ध [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/) चेतावनी देता है।

## संदर्भ और प्रभावी कारक

- **कंपोनेंट बढ़ते हैं।** प्रोवाइडर, ड्राइवर और सर्विस अपनी पहली रिलीज़ के बाद क्षमताएँ हासिल करते रहते हैं।
- **हर कार्यान्वयन हर क्षमता को सपोर्ट नहीं करता।** एक मोटा इंटरफ़ेस नकली कार्यान्वयनों को मजबूर करता है जो रन टाइम पर विफल होते हैं।
- **प्रकाशित इंटरफ़ेस स्थिर रहने चाहिए।** किसी इंटरफ़ेस के विरुद्ध बने क्लाइंट को कंपोनेंट के विकसित होने पर काम करते रहना चाहिए।
- **क्लाइंट न्यूनतम निर्भरताएँ चाहते हैं।** एक रिफ़ंड स्क्रीन को रिफ़ंड पर निर्भर होना चाहिए, सब्सक्रिप्शन और विवादों पर नहीं।
- **क्षमताएँ रन टाइम पर खोज योग्य होनी चाहिए।** कौन-सा प्रोवाइडर उपयोग में है, और वह क्या सपोर्ट करता है, अक्सर कॉन्फ़िगरेशन के बाद ही पता चलता है।
- **खोज की एक लागत है।** हर क्वेरी एक रन-टाइम जाँच है जो कंपाइलर आपके लिए नहीं कर सकता, और हर इंटरफ़ेस नाम देने और दस्तावेज़ित करने के लिए एक और टाइप है।

## समाधान

कंपोनेंट की कार्यक्षमता को अलग एक्सटेंशन इंटरफ़ेस में बाँटें, हर एक एक भूमिका के आसपास सुसंगत। हर कंपोनेंट को एक रूट इंटरफ़ेस दें जिसका एकमात्र आवश्यक ऑपरेशन अपने पहचानकर्ता द्वारा माँगा गया एक्सटेंशन इंटरफ़ेस लौटाना है, या रिपोर्ट करना कि वह सपोर्ट नहीं है। क्लाइंट रूट से (या किसी भी एक्सटेंशन इंटरफ़ेस से, जो रूट तक पहुँच भी देता है) शुरू करते हैं, अपनी ज़रूरी क्षमता के लिए क्वेरी करते हैं, और उसका उपयोग करते हैं। जब कंपोनेंट को एक नई या बदली हुई क्षमता चाहिए, तो आप एक नए पहचानकर्ता के साथ एक नया एक्सटेंशन इंटरफ़ेस जोड़ते हैं और मौजूदा को अछूता छोड़ते हैं।

प्रतिभागी हैं:

- **कंपोनेंट**: कार्यान्वयन, जो कई एक्सटेंशन इंटरफ़ेस साकार कर सकता है।
- **एक्सटेंशन इंटरफ़ेस**: छोटे, भूमिका-विशिष्ट इंटरफ़ेस जैसे `Charges`, `Refunds` और `Subscriptions`। एक बार प्रकाशित होने के बाद, वे नहीं बदलते।
- **रूट इंटरफ़ेस**: क्वेरी ऑपरेशन (और, POSA2 के संस्करण में, रेफ़रेंस गिनती जैसे जीवनचक्र ऑपरेशन) जिसे हर कंपोनेंट सपोर्ट करता है।
- **इंटरफ़ेस पहचानकर्ता**: हर एक्सटेंशन इंटरफ़ेस के लिए अनूठी कुंजियाँ। COM [वैश्विक रूप से अनूठे पहचानकर्ता](https://en.wikipedia.org/wiki/Universally_unique_identifier) (GUID) का उपयोग करता है; TypeScript में, एक टाइप किया हुआ टोकन अच्छा काम करता है।
- **कंपोनेंट फ़ैक्टरी**: कंपोनेंट बनाती है और क्लाइंट को एक शुरुआती इंटरफ़ेस लौटाती है।
- **क्लाइंट**: एक्सटेंशन इंटरफ़ेस के लिए क्वेरी करता है और उनका उपयोग करता है, “सपोर्ट नहीं” मामले को स्पष्ट रूप से संभालते हुए।

TypeScript में, आप हर पहचानकर्ता को एक फ़ैंटम टाइप पैरामीटर देकर खोज को टाइप-सुरक्षित रख सकते हैं, ताकि `Refunds` टोकन के साथ क्वेरी करने पर क्लाइंट कोड में बिना कास्ट के `Refunds | undefined` लौटे।

## संरचना

```mermaid
classDiagram
    class ComponentRoot {
        <<interface>>
        +queryExtension(id) Extension
        +supportedExtensions() string[]
    }
    class Charges {
        <<interface>>
        +authorize(request)
        +capture(authorizationId)
    }
    class Refunds {
        <<interface>>
        +refund(paymentId)
    }
    class PartialRefunds {
        <<interface>>
        +refundAmount(paymentId, cents, reason)
    }
    class Subscriptions {
        <<interface>>
        +subscribe(plan)
    }
    class CardProcessor
    class BankTransferProvider
    ComponentRoot <|.. CardProcessor
    ComponentRoot <|.. BankTransferProvider
    CardProcessor ..> Charges : provides
    CardProcessor ..> Refunds : provides
    CardProcessor ..> PartialRefunds : provides
    CardProcessor ..> Subscriptions : provides
    BankTransferProvider ..> Charges : provides
    BankTransferProvider ..> Refunds : provides
```

दोनों प्रोवाइडर रूट इंटरफ़ेस लागू करते हैं। कार्ड प्रोसेसर चार एक्सटेंशन इंटरफ़ेस देता है, बैंक-ट्रांसफ़र प्रोवाइडर दो। जिस क्लाइंट को आंशिक रिफ़ंड चाहिए वह `PartialRefunds` माँगता है; कार्ड प्रोसेसर उसे लौटाता है, बैंक-ट्रांसफ़र प्रोवाइडर कुछ नहीं लौटाता, और क्लाइंट अपना फ़ॉलबैक रास्ता लेता है। मूल `Refunds` इंटरफ़ेस अब भी अपरिवर्तित मौजूद है, इसलिए पुराने क्लाइंट काम करते रहते हैं।

## उदाहरण

पहले, पहचानकर्ता और रूट इंटरफ़ेस। `ExtensionId<T>` टाइप इंटरफ़ेस टाइप रखता है, इसलिए क्वेरी कंपाइलर द्वारा जाँची जाती हैं।

```typescript
export interface ExtensionId<T> {
  readonly key: symbol;
  readonly name: string;
  readonly __type?: T; // phantom: never set, only used for type inference
}

export function defineExtension<T>(name: string): ExtensionId<T> {
  return { key: Symbol(name), name };
}

export interface ComponentRoot {
  queryExtension<T>(id: ExtensionId<T>): T | undefined;
  supportedExtensions(): string[];
}

/** Helper base class: components register what they provide once, in the constructor. */
export abstract class ExtensibleComponent implements ComponentRoot {
  private readonly provided = new Map<symbol, { name: string; impl: unknown }>();

  protected provide<T>(id: ExtensionId<T>, impl: T): void {
    this.provided.set(id.key, { name: id.name, impl });
  }

  queryExtension<T>(id: ExtensionId<T>): T | undefined {
    return this.provided.get(id.key)?.impl as T | undefined;
  }

  supportedExtensions(): string[] {
    return [...this.provided.values()].map((p) => p.name);
  }
}
```

अगला, प्रकाशित एक्सटेंशन इंटरफ़ेस। ध्यान दें कि आंशिक रिफ़ंड एक बदले हुए `Refunds` के बजाय एक नए इंटरफ़ेस के रूप में आते हैं:

```typescript
export interface Charges {
  authorize(request: { orderId: string; amountCents: number; currency: string }): Promise<{ authorizationId: string }>;
  capture(authorizationId: string): Promise<{ paymentId: string }>;
}

export interface Refunds {
  refund(paymentId: string): Promise<{ refundId: string }>;
}

export type RefundReason = "duplicate" | "fraudulent" | "requested_by_customer";

export interface PartialRefunds {
  refundAmount(paymentId: string, amountCents: number, reason: RefundReason): Promise<{ refundId: string }>;
}

export interface Subscriptions {
  subscribe(customerId: string, planId: string): Promise<{ subscriptionId: string }>;
  cancel(subscriptionId: string): Promise<void>;
}

export const ChargesExt = defineExtension<Charges>("payments.charges/1");
export const RefundsExt = defineExtension<Refunds>("payments.refunds/1");
export const PartialRefundsExt = defineExtension<PartialRefunds>("payments.partial-refunds/1");
export const SubscriptionsExt = defineExtension<Subscriptions>("payments.subscriptions/1");
```

अलग क्षमताओं वाले दो कंपोनेंट। हर एक केवल वही लागू करता है जो वह वास्तव में कर सकता है, “not supported” फेंकने वाले किसी मेथड के बिना:

```typescript
class CardProcessor extends ExtensibleComponent {
  constructor(private readonly api: CardApiClient) {
    super();
    this.provide(ChargesExt, {
      authorize: (r) => this.api.post("/authorizations", r),
      capture: (id) => this.api.post(`/authorizations/${id}/capture`, {}),
    });
    this.provide(RefundsExt, { refund: (paymentId) => this.api.post("/refunds", { paymentId }) });
    this.provide(PartialRefundsExt, {
      refundAmount: (paymentId, amountCents, reason) => this.api.post("/refunds", { paymentId, amountCents, reason }),
    });
    this.provide(SubscriptionsExt, {
      subscribe: (customerId, planId) => this.api.post("/subscriptions", { customerId, planId }),
      cancel: async (id) => { await this.api.post(`/subscriptions/${id}/cancel`, {}); },
    });
  }
}

class BankTransferProvider extends ExtensibleComponent {
  constructor(private readonly bank: BankGateway) {
    super();
    this.provide(ChargesExt, {
      authorize: async (r) => ({ authorizationId: await this.bank.createMandate(r.orderId, r.amountCents) }),
      capture: async (id) => ({ paymentId: await this.bank.collect(id) }),
    });
    this.provide(RefundsExt, { refund: async (paymentId) => ({ refundId: await this.bank.reverse(paymentId) }) });
  }
}

interface CardApiClient { post<T>(path: string, body: object): Promise<T> }
interface BankGateway {
  createMandate(orderId: string, amountCents: number): Promise<string>;
  collect(mandateId: string): Promise<string>;
  reverse(paymentId: string): Promise<string>;
}
```

जिस क्लाइंट को एक क्षमता चाहिए वह उसे माँगता है और अनुपस्थिति को जानबूझकर संभालता है। बैक-ऑफ़िस रिफ़ंड फ़्लो आंशिक रिफ़ंड को प्राथमिकता देता है, पूरी राशि लौटाए जाने पर पूर्ण रिफ़ंड पर लौटता है, और अन्यथा एक मैन्युअल कार्य खोलता है:

```typescript
async function refundFromBackOffice(
  provider: ComponentRoot,
  payment: { id: string; amountCents: number },
  refundCents: number,
  reason: RefundReason,
): Promise<string> {
  const partial = provider.queryExtension(PartialRefundsExt);
  if (partial) {
    return (await partial.refundAmount(payment.id, refundCents, reason)).refundId;
  }

  const full = provider.queryExtension(RefundsExt);
  if (full && refundCents === payment.amountCents) {
    return (await full.refund(payment.id)).refundId;
  }

  return openManualRefundTask(payment.id, refundCents, reason);
}

declare function openManualRefundTask(paymentId: string, cents: number, reason: RefundReason): Promise<string>;
declare const providers: Record<string, ComponentRoot>;

// The admin UI only shows the "Partial refund" button where it will work.
const canPartiallyRefund = providers["sepa-transfer"]?.queryExtension(PartialRefundsExt) !== undefined;
```

जब कार्ड प्रोसेसर बाद में मेटाडेटा वाला एक रिफ़ंड API जोड़ता है, तो आप `payments.partial-refunds/2` को एक नए पहचानकर्ता और इंटरफ़ेस के रूप में प्रकाशित करते हैं। जो कंपोनेंट उसे सपोर्ट करते हैं वे दोनों संस्करण देते हैं; क्लाइंट तैयार होने पर अपग्रेड करते हैं।

## कब उपयोग करें

- किसी कंपोनेंट की क्षमताएँ समय के साथ बढ़ती हैं और आपको पहले के संस्करणों के विरुद्ध बने क्लाइंट को नहीं तोड़ना चाहिए।
- एक ही कंपोनेंट टाइप के अलग कार्यान्वयन कार्यक्षमता के अलग उपसमूहों को सपोर्ट करते हैं।
- क्लाइंट कंपोनेंट से स्वतंत्र रूप से विकसित होते हैं (तीसरे पक्ष के ड्राइवर, प्रोवाइडर या एक्सटेंशन) और उन्हें रन टाइम पर क्षमताएँ खोजनी पड़ती हैं।
- आप एक बाइनरी या क्रॉस-भाषा कंपोनेंट मॉडल डिज़ाइन कर रहे हैं, जहाँ इंटरफ़ेस ऐसे अनुबंध हैं जिन्हें साथ में फिर से कंपाइल नहीं किया जा सकता।
- एक इंटरफ़ेस ऐसे मेथड से भरे एक “मोटे इंटरफ़ेस” में बदल रहा है जिनका कुछ कार्यान्वयन सम्मान नहीं कर सकते।

## कब उपयोग न करें

- सभी कार्यान्वयन एक ही ऑपरेशन सपोर्ट करते हैं। एक अकेला, सुसंगत इंटरफ़ेस सरल है और कंपाइलर द्वारा पूरी तरह जाँचा जाता है।
- आप हर क्लाइंट और हर कार्यान्वयन को नियंत्रित करते हैं और उन्हें साथ बदल सकते हैं। इंटरफ़ेस का संस्करण बनाने के बजाय उसे रीफ़ैक्टर करें।
- आप कंपोनेंट के सहयोग के बिना, बाहर से मौजूदा ऑब्जेक्ट में व्यवहार जोड़ना चाहते हैं। वह [एक्सटेंशन ऑब्जेक्ट](../एक्सटेंशन-ऑब्जेक्ट/) है, जहाँ एक्सटेंशन अलग से जोड़े और प्रबंधित किए जाते हैं।
- किसी ऑब्जेक्ट को संदर्भ के आधार पर अपने जीवनकाल में अलग भूमिकाएँ लेनी हैं। [रोल ऑब्जेक्ट](../रोल-ऑब्जेक्ट/) भूमिकाओं को जुड़े हुए ऑब्जेक्ट के रूप में स्पष्ट रूप से मॉडल करता है।
- असली ज़रूरत एक अकेले क्लाइंट के लिए एक इंटरफ़ेस को दूसरे में बदलना है। एक [अडैप्टर](../अडैप्टर/) का उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| मौजूदा इंटरफ़ेस कभी नहीं बदलते, इसलिए पुराने क्लाइंट काम करते रहते हैं | क्लाइंट को रन टाइम पर “सपोर्ट नहीं” संभालना पड़ता है, जिसके लिए कंपाइलर मजबूर नहीं कर सकता |
| कार्यान्वयन केवल वही देते हैं जो वे वास्तव में सपोर्ट करते हैं | नाम देने, दस्तावेज़ित करने और संस्करण बनाने के लिए अधिक इंटरफ़ेस और पहचानकर्ता |
| क्लाइंट केवल उन क्षमताओं पर निर्भर हैं जिनका वे उपयोग करते हैं | क्वेरी करना अप्रत्यक्षता और एक छोटी रन-टाइम लागत जोड़ता है |
| क्षमताएँ खोज योग्य हैं, अनुकूली UI और फ़ॉलबैक सक्षम करते हुए | क्वेरी किए या दस्तावेज़ पढ़े बिना किसी कंपोनेंट की पूरी सतह देखना कठिन है |
| कंपोनेंट और क्लाइंट के स्वतंत्र विकास को सपोर्ट करता है | पहचान नियम (क्या दो बार क्वेरी करने पर वही ऑब्जेक्ट लौटता है?) परिभाषित और पालन किए जाने चाहिए |

केंद्रीय तनाव स्टैटिक सुरक्षा और स्वतंत्र विकास के बीच है। एक अकेला इंटरफ़ेस कंपाइलर को हर कॉल जाँचने देता है, और तब अच्छा काम करता है जब सब कुछ साथ भेजा जाए। एक्सटेंशन इंटरफ़ेस उस जाँच का कुछ हिस्सा छोड़ते हैं, बदले में ऐसे कंपोनेंट और क्लाइंट पाते हुए जो अलग समय-सारणी पर विकसित हो सकते हैं। जितनी हो सके उतनी सुरक्षा वापस पाने के लिए टाइप किए गए पहचानकर्ताओं का उपयोग करें, और एक्सटेंशन इंटरफ़ेस की संख्या को कार्यान्वयनों के बीच वास्तविक भिन्नता के अनुपात में रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रकाशित इंटरफ़ेस को अपरिवर्तनीय मानें।** किसी इंटरफ़ेस को प्रकाशित करने के बाद बदलना पैटर्न को विफल करता है। इसके बजाय एक नया पहचानकर्ता जोड़ें, और नाम में एक संस्करण रखें।
- **क्वेरी नियम परिभाषित करें।** COM निर्दिष्ट करता है कि क्वेरी रिफ़्लेक्सिव, सममित और सकर्मक हैं, और रूट के लिए क्वेरी करना हमेशा वही पहचान लौटाता है। अपने कंपोनेंट मॉडल के लिए समकक्ष नियम लिखें।
- **स्ट्रिंग नहीं, टाइप किए गए टोकन का उपयोग करें।** एक फ़ैंटम-टाइप वाला पहचानकर्ता, जैसा उदाहरण में, टोकन को इंटरफ़ेस से बाँधता है ताकि कॉलर को कास्ट की ज़रूरत न हो।
- **एक क्षमता सूची दें।** `supportedExtensions()` एडमिन टूल, डायग्नोस्टिक्स और टेस्ट में मदद करता है, हालाँकि क्लाइंट को फिर भी सूची पार्स करने के बजाय क्वेरी करनी चाहिए।
- **जीवनचक्र पर विचार करें।** POSA2 के रूट इंटरफ़ेस में रेफ़रेंस गिनती शामिल है ताकि कंपोनेंट जानें कि उन्हें कब नष्ट किया जा सकता है। गार्बेज-कलेक्टेड भाषाओं में आप आमतौर पर इसे छोड़ सकते हैं, लेकिन कनेक्शन रखने वाले कंपोनेंट को फिर भी एक स्पष्ट `dispose` चाहिए हो सकता है।
- **खोज को गर्म लूप से बाहर रखें।** एक बार क्वेरी करें, रेफ़रेंस रखें, और उसका कई बार उपयोग करें।
- **मैट्रिक्स टेस्ट करें।** हर क्लाइंट के लिए, क्षमता सपोर्ट करने वाले एक कंपोनेंट और न करने वाले एक के साथ टेस्ट करें, ताकि फ़ॉलबैक रास्ता चले।

## ज्ञात उपयोग

- Microsoft COM, जहाँ हर इंटरफ़ेस `IUnknown` से व्युत्पन्न होता है और `QueryInterface` GUID द्वारा दूसरे इंटरफ़ेस लौटाता है; POSA2 COM को प्राथमिक ज्ञात उपयोग के रूप में उद्धृत करता है।
- CORBA Component Model (CCM), जिसके कंपोनेंट कई “facets” उजागर करते हैं जिनके बीच क्लाइंट घूमते हैं।
- Eclipse का `IAdaptable` इंटरफ़ेस, जिसका `getAdapter(Class)` मेथड एक माँगा गया टाइप लागू करने वाला ऑब्जेक्ट या `null` लौटाता है।
- OpenGL और Vulkan एक्सटेंशन तंत्र, जो एप्लिकेशन को किसी नामित एक्सटेंशन का उपयोग करने से पहले यह क्वेरी करने देते हैं कि ड्राइवर उसे सपोर्ट करता है या नहीं।
- Language Server Protocol का क्षमता मोलभाव, जिसमें क्लाइंट और सर्वर घोषित करते हैं कि वे कौन-से वैकल्पिक फ़ीचर सपोर्ट करते हैं।

## संबंधित पैटर्न

- [एक्सटेंशन ऑब्जेक्ट](../एक्सटेंशन-ऑब्जेक्ट/): बाहर से ऑब्जेक्ट में एक्सटेंशन जोड़ता है और उन्हें अलग से प्रबंधित करता है; एक्सटेंशन इंटरफ़ेस स्वयं कंपोनेंट द्वारा दिया जाता है।
- [इंटरफ़ेस पृथक्करण सिद्धांत](../इंटरफ़ेस-पृथक्करण-सिद्धांत/): एक मोटे इंटरफ़ेस को भूमिका इंटरफ़ेस में बाँटने के पीछे का सिद्धांत।
- [रोल ऑब्जेक्ट](../रोल-ऑब्जेक्ट/): संदर्भ-विशिष्ट भूमिकाओं को एक कोर ऑब्जेक्ट से जुड़े अलग ऑब्जेक्ट के रूप में मॉडल करता है।
- [अडैप्टर](../अडैप्टर/): एक एक्सटेंशन इंटरफ़ेस कभी-कभी कंपोनेंट के कोर पर एक आंतरिक एडैप्टर के रूप में लागू होता है।
- [प्लगइन](../प्लगइन/) और [कंपोनेंट कॉन्फ़िगरेटर](../कंपोनेंट-कॉन्फ़िगरेटर/): ऐसे कंपोनेंट लोड करते हैं जिनकी क्षमताएँ क्लाइंट फिर एक्सटेंशन इंटरफ़ेस के ज़रिए खोजते हैं।
- [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/): इंटरफ़ेस को उनके कार्यान्वयनों से अलग एक पैकेज में प्रकाशित करता है, जो स्वतंत्र रूप से संस्करणित एक्सटेंशन इंटरफ़ेस के अनुकूल है।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): नई क्षमताएँ प्रकाशित इंटरफ़ेस को संशोधित किए बिना, नए इंटरफ़ेस के रूप में जोड़ी जाती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। मानक Extension Interface विवरण। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Don Box, *Essential COM*, Addison-Wesley, 1998। `IUnknown`, `QueryInterface` और इंटरफ़ेस-आधारित कंपोनेंट डिज़ाइन की गहरी व्याख्या।
- Microsoft, “IUnknown::QueryInterface(REFIID,void**)”, Win32 दस्तावेज़। <https://learn.microsoft.com/en-us/windows/win32/api/unknwn/nf-unknwn-iunknown-queryinterface(q)>
- Microsoft, “The Component Object Model”। <https://learn.microsoft.com/en-us/windows/win32/com/the-component-object-model>
- Erich Gamma, “Extension Object”, Robert C. Martin, Dirk Riehle और Frank Buschmann (संपादक), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998 में। बाहरी रूप से एक्सटेंशन जोड़ने का नज़दीकी रूप से संबंधित पैटर्न।
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002। Interface Segregation Principle पर चर्चा करती है।
- Eclipse दस्तावेज़, “IAdaptable”। <https://help.eclipse.org/latest/topic/org.eclipse.platform.doc.isv/reference/api/org/eclipse/core/runtime/IAdaptable.html>
- Wikipedia, “Component Object Model”। <https://en.wikipedia.org/wiki/Component_Object_Model>
