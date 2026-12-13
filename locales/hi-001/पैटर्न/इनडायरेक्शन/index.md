---
title: इनडायरेक्शन
slug: इनडायरेक्शन
category: grasp
kind: pattern
summary: दो कंपोनेंट के बीच एक मध्यवर्ती ऑब्जेक्ट रखें ताकि वे एक-दूसरे पर सीधे निर्भर हुए बिना सहयोग करें।
aliases:
  - अप्रत्यक्षता का स्तर
  - Level of Indirection
tags:
  - grasp
  - responsibility-assignment
  - coupling
  - object-oriented-design
related:
  - लो-कपलिंग
  - प्योर-फ़ैब्रिकेशन
  - प्रोटेक्टेड-वेरिएशन
  - अडैप्टर
  - मीडिएटर
  - फ़साड
  - मिडिल-मैन
  - डिपेंडेंसी-इनवर्ज़न-सिद्धांत
---
# इनडायरेक्शन

## सारांश

इनडायरेक्शन एक ज़िम्मेदारी एक मध्यवर्ती ऑब्जेक्ट को सौंपता है जिसका काम दो दूसरे कंपोनेंट के बीच खड़ा होना है, ताकि कोई भी दूसरे पर सीधे निर्भर न हो। ऑर्डर सर्विस एक SMS वेंडर के सॉफ़्टवेयर डेवलपमेंट किट (SDK) को कॉल करने के बजाय एक नोटिफ़ायर को कॉल करती है, और नोटिफ़ायर वेंडर को कॉल करता है। मध्यस्थ बदलाव को सोख लेता है, और लागत पढ़ने के लिए एक और कड़ी है।

## अन्य नाम

अप्रत्यक्षता का स्तर (Level of Indirection)। यह विचार Craig Larman के ज़िम्मेदारी असाइनमेंट पैटर्न के समूह [GRASP](https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)) से बहुत पुराना है। Butler Lampson ने अपने Turing Award व्याख्यान में [David Wheeler](https://en.wikipedia.org/wiki/David_Wheeler_(computer_scientist)) को इस टिप्पणी का श्रेय दिया “कंप्यूटर विज्ञान में कोई भी समस्या अप्रत्यक्षता के एक और स्तर से हल की जा सकती है” (पहले के स्रोत Roger Needham को श्रेय देते हैं)। यह अब [सॉफ़्टवेयर इंजीनियरिंग के मूलभूत प्रमेय](https://en.wikipedia.org/wiki/Fundamental_theorem_of_software_engineering) के रूप में जाना जाता है, और आमतौर पर एक हास्यपूर्ण उपप्रमेय के साथ चलता है: “अप्रत्यक्षता के बहुत अधिक स्तरों की समस्या को छोड़कर”।

## उद्देश्य

सहयोग करने वाले कंपोनेंट को उनकी बातचीत एक मध्यस्थ के ज़रिए भेजकर अलग करना, ताकि एक ओर का बदलाव (एक नया वेंडर, एक नया प्रोटोकॉल, एक नया डेटा स्रोत) दूसरी ओर न फैले।

## समस्या

एक ऑनलाइन दुकान ग्राहकों को संदेश भेजती है: ऑर्डर पुष्टि, शिपिंग अपडेट, पासवर्ड रीसेट, स्टॉक में वापसी अलर्ट। हर फ़ीचर एक अलग टीम ने बनाया, और हर टीम ने मैसेजिंग वेंडर को सीधे कॉल किया। चेकआउट मॉड्यूल ईमेल वेंडर का SDK इम्पोर्ट करता है। शिपिंग मॉड्यूल SMS वेंडर का SDK इम्पोर्ट करता है और, इसका विकल्प चुनने वाले ग्राहकों के लिए, पुश नोटिफ़िकेशन SDK। अकाउंट मॉड्यूल का अपना ईमेल कोड है जिसमें थोड़ा अलग पुनः प्रयास लूप है।

फिर एक तिमाही में तीन चीज़ें होती हैं। क़ानूनी विभाग माँगता है कि हर संदेश एक अकेली, केंद्रीय ऑप्ट-आउट सूची का सम्मान करे। SMS वेंडर क़ीमतें बढ़ाता है, और व्यवसाय दो देशों में प्रोवाइडर बदलना चाहता है। सपोर्ट एक ग्राहक को भेजे गए हर संदेश का एक लॉग माँगता है। हर बदलाव अब संदेश भेजने वाले हर मॉड्यूल को छूता है। वेंडर के टाइप (`SendMessageRequest`, इसके एरर कोड, इसके रेट-लिमिट हेडर) बिज़नेस कोड में फैले हैं। कोई निश्चित रूप से नहीं कह सकता कि कितनी जगहें SMS भेजती हैं, क्योंकि पता लगाने का एकमात्र तरीका कोड में वेंडर के पैकेज नाम की खोज है।

मॉड्यूल वेंडर से सीधे जुड़े हैं। उनके बीच कुछ भी नहीं जो एक नीति, एक बदलाव, या एक ऑडिट सोख सके।

## संदर्भ और प्रभावी कारक

- **क्लाइंट इरादा व्यक्त करना चाहते हैं, यांत्रिकी नहीं।** “इस ग्राहक को बताओ कि उसका ऑर्डर भेजा गया” वही है जिसकी चेकआउट और शिपिंग को परवाह है। वे कौन-सा वेंडर, कौन-सा चैनल और कौन-सी पुनः प्रयास नीति उपयोग करते हैं, यह किसी और का काम है।
- **प्रोवाइडर अपनी समय-सारणी पर बदलते हैं।** वेंडर क़ीमतें बढ़ाते हैं, API बंद करते हैं, और डाउन होते हैं। आंतरिक सर्विस फिर से लिखी जाती हैं।
- **क्रॉस-कटिंग नीति को रहने के लिए एक जगह चाहिए।** ऑप्ट-आउट, शांत घंटे, ऑडिटिंग और थ्रॉटलिंग हर संदेश पर लागू होते हैं। अगर हर क्लाइंट वेंडर को सीधे कॉल करता है, तो हर क्लाइंट को उन्हें लागू करना पड़ता है।
- **अनेक-से-अनेक कनेक्शन गुणा होते हैं।** पाँच भेजने वालों और तीन चैनल के साथ, सीधे कॉल पंद्रह तक कपलिंग बनाते हैं। एक मध्यस्थ उसे आठ में बदल देता है।
- **हर कड़ी की कुछ लागत है।** हर परत पढ़ने के लिए कोड, बग के लिए एक जगह, संभावित विलंब, और एक नाम जोड़ती है जो पाठकों को सीखना पड़ता है।
- **सीधे कॉल फ़ॉलो करना आसान है।** एक सीधे कॉल पर “go to definition” उस कोड पर पहुँचता है जो चलता है।

## समाधान

कंपोनेंट के बीच मध्यस्थता की ज़िम्मेदारी एक मध्यवर्ती ऑब्जेक्ट को सौंपें। क्लाइंट मध्यस्थ पर निर्भर होते हैं। मध्यस्थ प्रोवाइडर पर निर्भर होता है, या, बेहतर, उन इंटरफ़ेस पर जिन्हें प्रोवाइडर लागू करते हैं। अब जो कपलिंग पहले कंपोनेंट की हर जोड़ी में फैली थी वह एक जगह केंद्रित है, जहाँ आप उसे एक बार बदल सकते हैं।

Larman इनडायरेक्शन को GRASP पैटर्न में से एक के रूप में सूचीबद्ध करते हैं और इसे यह समस्या देते हैं “दो (या अधिक) चीज़ों के बीच सीधी कपलिंग से बचने के लिए एक ज़िम्मेदारी कहाँ सौंपें?” उनका उत्तर उस ज़िम्मेदारी को एक मध्यवर्ती ऑब्जेक्ट को देना है। मध्यस्थ अक्सर एक [प्योर फ़ैब्रिकेशन](../प्योर-फ़ैब्रिकेशन/) होता है, इस उद्देश्य के लिए ईजाद की गई एक क्लास (एक `Notifier` कुछ ऐसा नहीं जिसे एक ग्राहक पहचानेगा), लेकिन यह एक डोमेन ऑब्जेक्ट भी हो सकता है जो स्वाभाविक रूप से बीच में बैठता है।

प्रतिभागी हैं:

- **क्लाइंट**: वे कंपोनेंट जिन्हें एक सर्विस चाहिए, जैसे `CheckoutService` और `ShippingService`।
- **मध्यस्थ**: वह ऑब्जेक्ट जिससे वे बात करते हैं, जैसे `Notifier`। यह रूटिंग, नीति और अनुवाद का मालिक है।
- **प्रोवाइडर**: काम करने वाले कंपोनेंट, जैसे एक ईमेल या SMS गेटवे। आदर्श रूप से वे मध्यस्थ द्वारा परिभाषित छोटे इंटरफ़ेस के पीछे बैठते हैं।

इनडायरेक्शन एक सामान्य तंत्र है, और कई कैटलॉग पैटर्न इसके विशिष्ट आकार हैं:

- [अडैप्टर](../अडैप्टर/) ऐसी अप्रत्यक्षता है जो एक इंटरफ़ेस को दूसरे में अनुवादित करती है।
- [फ़साड](../फ़साड/) ऐसी अप्रत्यक्षता है जो एक पूरे सबसिस्टम तक पहुँच सरल बनाती है।
- [मीडिएटर](../मीडिएटर/) ऐसी अप्रत्यक्षता है जो कई साथियों का समन्वय करती है ताकि वे एक-दूसरे को रेफ़र न करें।
- [प्रॉक्सी](../प्रॉक्सी/) ऐसी अप्रत्यक्षता है जो उसी इंटरफ़ेस वाले एक ऑब्जेक्ट तक पहुँच नियंत्रित करती है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) और [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) टाइप के स्तर पर अप्रत्यक्षता जोड़ते हैं: उच्च-स्तरीय कोड एक कंक्रीट क्लास के बजाय एक इंटरफ़ेस पर निर्भर होता है।

इनडायरेक्शन को [प्रोटेक्टेड वेरिएशन](../प्रोटेक्टेड-वेरिएशन/) से उद्देश्य बनाम साधन अलग करता है। Protected Variations लक्ष्य है: एक पूर्वानुमानित बदलाव को बाकी सिस्टम को नुक़सान पहुँचाने से रोकना। इनडायरेक्शन उस तक पहुँचने के मुख्य तरीकों में से एक है। आप कुछ भी बचाए बिना अप्रत्यक्षता जोड़ सकते हैं (एक पास-थ्रू रैपर), और आप एक मध्यस्थ ऑब्जेक्ट के बिना भिन्नताओं को बचा सकते हैं (कॉन्फ़िगरेशन डेटा, एक स्थिर प्रोटोकॉल)।

## संरचना

```mermaid
classDiagram
    class CheckoutService
    class ShippingService
    class Notifier {
        +notify(customerId, message) Promise~DeliveryResult[]~
    }
    class Channel {
        <<interface>>
        +kind ChannelKind
        +send(address, message) Promise~void~
    }
    class EmailChannel
    class SmsChannel
    class PreferencesStore {
        <<interface>>
        +forCustomer(customerId) Promise~Preferences~
    }
    CheckoutService --> Notifier
    ShippingService --> Notifier
    Notifier --> Channel : routes to
    Notifier --> PreferencesStore : checks opt-outs
    Channel <|.. EmailChannel
    Channel <|.. SmsChannel
```

क्लाइंट केवल `Notifier` जानते हैं। नोटिफ़ायर ग्राहक की प्राथमिकताएँ देखता है, नीति लागू करता है, और संदेश को हर अनुमत चैनल तक भेजता है। चैनल वेंडर SDK के आसपास छोटे एडैप्टर हैं। SMS वेंडर बदलने का मतलब है एक नया `SmsChannel` कार्यान्वयन लिखना और जोड़ने की एक पंक्ति बदलना। ऑडिटिंग जोड़ने का मतलब है नोटिफ़ायर संपादित करना। कोई भी बदलाव चेकआउट या शिपिंग तक नहीं पहुँचता।

## उदाहरण

मध्यस्थ उन आकारों को परिभाषित करता है जो उसे प्रोवाइडर से चाहिए, इसलिए वेंडर टाइप कभी ऊपर नहीं रिसते:

```typescript
type ChannelKind = "email" | "sms" | "push";

interface OutboundMessage {
  template: "order-confirmed" | "order-shipped" | "password-reset" | "back-in-stock";
  subject: string;
  body: string;
  transactional: boolean; // transactional messages ignore marketing opt-outs
}

interface Preferences {
  addresses: Partial<Record<ChannelKind, string>>;
  optedOut: ReadonlySet<ChannelKind>;
}

interface PreferencesStore {
  forCustomer(customerId: string): Promise<Preferences>;
}

interface Channel {
  readonly kind: ChannelKind;
  send(address: string, message: OutboundMessage): Promise<void>;
}

interface DeliveryResult { channel: ChannelKind; ok: boolean; error?: string }
```

नोटिफ़ायर वह जगह है जहाँ नीति और रूटिंग रहती है। यह एकमात्र जगह है जो जानती है कि कौन-से चैनल मौजूद हैं:

```typescript
class Notifier {
  readonly #channels: ReadonlyMap<ChannelKind, Channel>;

  constructor(
    channels: readonly Channel[],
    private readonly preferences: PreferencesStore,
    private readonly audit: (entry: { customerId: string; template: string; results: DeliveryResult[] }) => void,
  ) {
    this.#channels = new Map(channels.map((c) => [c.kind, c]));
  }

  async notify(customerId: string, message: OutboundMessage): Promise<DeliveryResult[]> {
    const prefs = await this.preferences.forCustomer(customerId);
    const targets = [...this.#channels.values()].filter((c) => {
      const address = prefs.addresses[c.kind];
      if (!address) return false;
      return message.transactional || !prefs.optedOut.has(c.kind);
    });

    const results = await Promise.all(
      targets.map(async (channel): Promise<DeliveryResult> => {
        try {
          await channel.send(prefs.addresses[channel.kind]!, message);
          return { channel: channel.kind, ok: true };
        } catch (err) {
          return { channel: channel.kind, ok: false, error: err instanceof Error ? err.message : String(err) };
        }
      }),
    );

    this.audit({ customerId, template: message.template, results });
    return results;
  }
}
```

हर चैनल एक छोटा एडैप्टर है। यह एक वेंडर के HTTP API को लपेटता है; वेंडर बदलने का मतलब है उसी `kind` के साथ एक और क्लास लिखना:

```typescript
class HttpSmsChannel implements Channel {
  readonly kind = "sms";
  constructor(private readonly baseUrl: string, private readonly apiKey: string, private readonly sender: string) {}

  async send(address: string, message: OutboundMessage): Promise<void> {
    const response = await fetch(new URL("/v1/messages", this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ from: this.sender, to: address, text: message.body }),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`SMS vendor returned ${response.status}`);
  }
}

class ConsoleEmailChannel implements Channel {
  readonly kind = "email";
  async send(address: string, message: OutboundMessage): Promise<void> {
    console.log(`[email to ${address}] ${message.subject}`);
  }
}
```

क्लाइंट अब इरादा बताते हैं और कुछ नहीं:

```typescript
class ShippingService {
  constructor(private readonly notifier: Notifier) {}

  async markShipped(orderId: string, customerId: string, trackingUrl: string): Promise<void> {
    // ...update shipment state...
    await this.notifier.notify(customerId, {
      template: "order-shipped",
      subject: `Order ${orderId} is on its way`,
      body: `Track your parcel: ${trackingUrl}`,
      transactional: true,
    });
  }
}

const preferences: PreferencesStore = {
  forCustomer: async () => ({ addresses: { email: "sam@example.com", sms: "+15555550123" }, optedOut: new Set(["sms"]) }),
};

const notifier = new Notifier(
  [new ConsoleEmailChannel(), new HttpSmsChannel("https://sms.vendor.example", "key-from-config", "ShopCo")],
  preferences,
  (entry) => console.log("audit", JSON.stringify(entry)),
);

await new ShippingService(notifier).markShipped("ord-1001", "cust-7", "https://track.example/abc");
```

समस्या की हर आवश्यकता अब एक क्लास में आती है। केंद्रीय ऑप्ट-आउट सूची `PreferencesStore` है। वेंडर बदलाव एक नया `Channel` है। सपोर्ट लॉग `audit` कॉलबैक है। शिपिंग और चेकआउट नहीं बदले।

## कब उपयोग करें

- कई क्लाइंट एक ही बाहरी सिस्टम से बात करते हैं, और आप चाहते हैं कि उस सिस्टम के बदलने पर बदलने की एक जगह हो।
- नीति (सहमति, कोटा, ऑडिटिंग, पुनः प्रयास, टाइमआउट) एक निश्चित प्रकार के हर कॉल पर एक समान रूप से लागू होनी चाहिए।
- क्लाइंट और प्रोवाइडर एक अनेक-से-अनेक जाल बनाते हैं, और एक मध्यस्थ कनेक्शन की संख्या घटाएगा।
- एक प्रोवाइडर का इंटरफ़ेस असुविधाजनक, अस्थिर, या आपके डोमेन के लिए विदेशी है, और आप उसे एक बार अनुवादित करना चाहते हैं।
- आपको टेस्टिंग के लिए एक जोड़ चाहिए: मध्यस्थ या उसके प्रोवाइडर इंटरफ़ेस को नकली ऑब्जेक्ट से बदला जा सकता है।
- आप कोड के जीवनकाल में एक प्रोवाइडर (एक वेंडर, एक डेटाबेस, एक आंतरिक सर्विस) को बदलने की अपेक्षा करते हैं।

## कब उपयोग न करें

- मध्यस्थ कॉल को बिना बदले आगे भेजेगा। बिना नीति, अनुवाद या रूटिंग वाला एक रैपर एक [मिडिल मैन](../मिडिल-मैन/) है; उसे [मिडिल मैन हटाएँ](../मिडिल-मैन-हटाएँ/) से हटाएँ।
- एक क्लाइंट और एक प्रोवाइडर है, दोनों आपके नियंत्रण में, और किसी के बदलने का कोई संकेत नहीं। एक सीधा कॉल सरल है, और जब बदलाव दिखे तो आप बाद में अप्रत्यक्षता ला सकते हैं।
- एक गर्म रास्ते में विलंब या आवंटन लचीलेपन से अधिक मायने रखता है, और कड़ी मापने योग्य है। एक वर्चुअल कॉल सस्ता है, लेकिन एक नेटवर्क प्रॉक्सी या एक सीरियलाइज़ेशन सीमा नहीं।
- आप किसी विशिष्ट बदलाव को ध्यान में रखे बिना “लचीलेपन के लिए” परतें जोड़ रहे हैं। वह [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है, और यह हर भावी पाठक से क़ीमत वसूलता है।
- अप्रत्यक्षता उन विफलताओं को छिपाएगी जिन्हें क्लाइंट को संभालना चाहिए। अपना इंटरफ़ेस साफ़ रखने के लिए एरर निगलने वाला एक मध्यस्थ दिखाई देने वाली समस्याओं को चुप समस्याओं में बदल देता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्लाइंट और प्रोवाइडर स्वतंत्र रूप से बदलते हैं | नाम देने, खोजने और समझने के लिए एक और ऑब्जेक्ट |
| क्रॉस-कटिंग नीति एक जगह रहती है | एक कॉल फ़ॉलो करने का मतलब है परतों से होकर कूदना; “go to definition” एक इंटरफ़ेस पर पहुँच सकता है |
| अनेक-से-अनेक कपलिंग अनेक-से-एक और एक-से-अनेक में सिमट जाती हैं | अगर मध्यस्थ असंबंधित काम सोख ले तो वह एक बाधा या एक [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/) बन सकता है |
| टेस्ट डबल और प्रतिस्थापन के लिए स्वाभाविक जोड़ | हर परत विलंब जोड़ सकती है, विशेषकर प्रोसेस सीमाओं के पार |
| प्रोवाइडर टाइप और विचित्रताएँ बिज़नेस कोड से बाहर रहती हैं | खराब चुने गए मध्यस्थ इंटरफ़ेस फिर भी प्रोवाइडर विवरण रिसाते हैं, बिना लाभ के लागत देते हुए |

केंद्रीय तनाव अलगाव और सीधेपन के बीच है। अप्रत्यक्षता का हर स्तर आपको बदलाव सोखने की एक जगह देता है और पठनीयता में और कभी-कभी प्रदर्शन में क़ीमत वसूलता है। परतें तब अपनी क़ीमत चुकाती हैं जब वे असली निर्णय रखती हैं: रूटिंग, अनुवाद, नीति, या एक अस्थिर पर एक स्थिर इंटरफ़ेस। जब वे केवल आगे भेजती हैं तो वे शुद्ध लागत हैं। एक अच्छी आदत यह पूछना है कि अगर आप मध्यस्थ हटा दें तो क्या बदलेगा। अगर उत्तर है “इम्पोर्ट कथनों के अलावा कुछ नहीं”, तो उसे हटा दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **मध्यस्थ को अपने इंटरफ़ेस का मालिक बनने दें।** ऊपर `Channel` नोटिफ़ायर की ज़रूरतों से परिभाषित है, किसी वेंडर से नहीं। यह [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) है: उच्च-स्तरीय मॉड्यूल एब्स्ट्रैक्शन का मालिक है, निम्न-स्तरीय मॉड्यूल उसे लागू करते हैं।
- **हर मध्यस्थ की एक ज़िम्मेदारी रखें।** एक नोटिफ़ायर जो इनवॉइस भी फ़ॉर्मेट करता है और सेशन भी प्रबंधित करता है, एक मध्यस्थ का नाम पहने एक गॉड ऑब्जेक्ट है। जाँच के रूप में [हाई कोहेज़न](../हाई-कोहेज़न/) का उपयोग करें।
- **मध्यस्थ से होकर प्रोवाइडर टाइप न रिसाएँ।** अगर क्लाइंट को नोटिफ़ायर विफलताएँ संभालने के लिए वेंडर के एरर कोड इम्पोर्ट करने पड़ते हैं, तो कपलिंग अब भी वहाँ है। एरर को अपने टाइप में अनुवादित करें।
- **सिंक्रोनस बनाम एसिंक्रोनस जानबूझकर तय करें।** एक इन-प्रोसेस ऑब्जेक्ट सबसे हल्का रूप है। क्लाइंट और प्रोवाइडर के बीच एक क्यू मज़बूत अप्रत्यक्षता है (टाइप अलगाव के साथ समय अलगाव भी) जिसका विफलता व्यवहार बहुत अलग है।
- **परतें गिनें।** कंट्रोलर से सर्विस से मैनेजर से गेटवे से क्लाइंट से SDK एक HTTP कॉल के लिए छह कड़ियाँ हैं। हर एक का एक कारण होना चाहिए जिसे आप बता सकें।
- **मध्यस्थ पर टेस्ट करें।** अधिकांश दिलचस्प लॉजिक (रूटिंग, नीति) वहीं रहता है, इसलिए उसे नकली प्रोवाइडर के साथ टेस्ट करें, और हर प्रोवाइडर एडैप्टर को उसका अपना एक संकीर्ण अनुबंध टेस्ट दें।

## ज्ञात उपयोग

- ऑपरेटिंग सिस्टम [वर्चुअल मेमोरी](https://en.wikipedia.org/wiki/Virtual_memory) का उपयोग करते हैं: प्रोग्राम वर्चुअल पतों का उपयोग करते हैं, और पेज टेबल उन्हें भौतिक मेमोरी से मैप करती है, ताकि OS प्रोग्राम को पता चले बिना पेज खिसका, साझा और स्वैप कर सके।
- Domain Name System सर्विस नामों और IP पतों के बीच अप्रत्यक्षता जोड़ता है, ताकि सर्वर क्लाइंट बदले बिना खिसक सकें।
- [Java Database Connectivity](https://en.wikipedia.org/wiki/Java_Database_Connectivity) (JDBC) और ODBC जैसे डेटाबेस एक्सेस API एप्लिकेशन और डेटाबेस उत्पादों के बीच एक ड्राइवर इंटरफ़ेस रखते हैं।
- Larman के अपने उदाहरणों में एक `TaxCalculatorAdapter` शामिल है जो एक पॉइंट-ऑफ़-सेल सिस्टम और बाहरी टैक्स गणना उत्पादों के बीच बैठता है।
- RabbitMQ और Apache Kafka जैसे मैसेज ब्रोकर प्रोड्यूसर और कंज़्यूमर के बीच एक चैनल रखते हैं, जो उन्हें पहचान में और समय में अलग करता है।

## संबंधित पैटर्न

- [लो कपलिंग](../लो-कपलिंग/): वह लक्ष्य जिसकी इनडायरेक्शन आमतौर पर सेवा करता है; एक मध्यस्थ सीधी निर्भरताओं की संख्या और मज़बूती घटाता है।
- [प्योर फ़ैब्रिकेशन](../प्योर-फ़ैब्रिकेशन/): मध्यस्थ अक्सर एक ईजाद की गई क्लास है; Pure Fabrication समझाता है कि उसे ईजाद करना क्यों स्वीकार्य है।
- [प्रोटेक्टेड वेरिएशन](../प्रोटेक्टेड-वेरिएशन/): व्यापक सिद्धांत; इनडायरेक्शन इसके सबसे आम तंत्रों में से एक है।
- [अडैप्टर](../अडैप्टर/): अप्रत्यक्षता जिसका काम एक इंटरफ़ेस को दूसरे में अनुवादित करना है।
- [मीडिएटर](../मीडिएटर/): अप्रत्यक्षता जो कई साथियों का समन्वय करती है ताकि वे कभी एक-दूसरे को रेफ़र न करें।
- [फ़साड](../फ़साड/): अप्रत्यक्षता जो एक सबसिस्टम को एक सरल प्रवेश बिंदु देती है।
- [मिडिल मैन](../मिडिल-मैन/): केवल आगे भेजने वाली अप्रत्यक्षता की कोड गंध।
- [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/): उच्च-स्तरीय मॉड्यूल के स्वामित्व वाले एब्स्ट्रैक्शन के ज़रिए अप्रत्यक्षता।

## संदर्भ और आगे पढ़ने के लिए

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, तीसरा संस्करण, Prentice Hall, 2004। “GRASP: More Objects with Responsibilities” अध्याय Pure Fabrication, Polymorphism और Protected Variations के साथ Indirection प्रस्तुत करता है।
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Adapter, Bridge, Facade, Mediator और Proxy सभी अप्रत्यक्षता के विशेष रूप हैं।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। “Middle Man”, “Hide Delegate” और “Remove Middle Man” वर्णन करते हैं कि अप्रत्यक्षता कब मदद करती है और कब नुक़सान। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Gateway”, Catalog of Patterns of Enterprise Application Architecture में। एक ऑब्जेक्ट जो एक बाहरी सिस्टम तक पहुँच को एनकैप्सुलेट करता है। <https://martinfowler.com/eaaCatalog/gateway.html>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002। Dependency Inversion Principle और मध्यस्थों के रूप में एब्स्ट्रैक्शन का इसका उपयोग।
- Butler W. Lampson, “Principles for Computer System Design”, 1992 का Turing Award व्याख्यान, 1993 में दिया गया। अप्रत्यक्षता के बारे में टिप्पणी का श्रेय David Wheeler को देता है। <https://bwlampson.site/Slides/TuringLecture.htm>
- Wikipedia, “Indirection”। <https://en.wikipedia.org/wiki/Indirection>
- Wikipedia, “GRASP (object-oriented design)”। <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
