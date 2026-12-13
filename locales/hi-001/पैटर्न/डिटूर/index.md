---
title: डिटूर
slug: डिटूर
category: enterprise-integration
kind: pattern
summary: एक बदलने योग्य router जो, एक नियंत्रण चैनल के ज़रिए चालू होने पर, संदेशों को उनके सामान्य गंतव्य पर जारी रखने से पहले सत्यापन, logging, या debugging जैसे अतिरिक्त चरणों से भेजता है।
aliases:
  - डिटूर
  - चक्करदार मार्ग
  - Detour
tags:
  - messaging
  - system-management
  - routing
  - debugging
related:
  - कंट्रोल-बस
  - वायर-टैप
  - कंटेंट-आधारित-राउटर
  - मैसेज-राउटर
  - पाइप-और-फ़िल्टर
  - रूटिंग-स्लिप
  - फ़ीचर-टॉगल
  - मैसेज-फ़िल्टर
---
# डिटूर

## सारांश

एक Detour एक संदेश प्रवाह में रखा गया एक router है जिसके दो पथ हैं: सामान्य गंतव्य तक एक सीधा पथ, और अतिरिक्त चरणों से होकर एक लंबा पथ जो हर संदेश का उसी गंतव्य से फिर मिलने से पहले निरीक्षण, सत्यापन, या संशोधन करता है। कौन सा पथ उपयोग होता है यह बाहर से नियंत्रित एक switch पर निर्भर है, आमतौर पर एक [कंट्रोल बस](../कंट्रोल-बस/) के ज़रिए, न कि संदेश की सामग्री पर। आप जाँच या रक्षा के लिए detour चालू करते हैं, और पूरी गति बहाल करने के लिए बंद।

## उद्देश्य

संचालकों को एक चलते संदेश प्रवाह में मांग पर सत्यापन, debugging, या टेस्ट instrumentation जैसे अतिरिक्त प्रसंस्करण चरण डालने, और उन्हें फिर से हटाने दें, किसी भी ओर के घटकों को फिर से deploy किए या बदले बिना।

## समस्या

आपकी pricing सर्विस `PriceChanged` संदेश प्रकाशित करती है जो एक translator से होकर एक storefront catalog में बहते हैं। एक release के बाद, मुट्ठी भर उत्पाद शून्य क़ीमतें दिखाने लगते हैं। translator के logs साफ़ हैं और pricing टीम ज़ोर देती है कि उनका output सही है। आप दोनों घटकों के बीच हर संदेश सत्यापित करना, विफल होने वालों को log करना, और संदिग्धों को एक इंसान के देखने के लिए रोकना चाहते हैं।

आप वह सत्यापन स्थायी रूप से जोड़ सकते थे, लेकिन एक कभी-कभार की समस्या हल करने के लिए वह हर संदेश पर, हमेशा, latency और पैसे ख़र्च करता है। आप debugging कोड के साथ एक patched translator deploy कर सकते थे, लेकिन वह उसी घटक को बदलता है जिसकी आप जाँच कर रहे हैं और एक release चक्र लेता है। आप एक [वायर टैप](../वायर-टैप/) जोड़ सकते थे, लेकिन एक tap केवल संदेशों की कॉपी करता है; वह एक ख़राब क़ीमत को storefront तक पहुँचने से नहीं रोक सकता।

आप जो चाहते हैं वह एक bypass है जिसे आप runtime पर खोल और बंद कर सकें: जाँच करते समय अतिरिक्त जाँचों से route करें, फिर पूरा होने पर फिर से सीधे route करें।

## संदर्भ और प्रभावी कारक

- **अतिरिक्त चरणों की कुछ लागत है।** सत्यापन, logging, और enrichment latency, compute, और कभी licensing लागत जोड़ते हैं। आप हर संदेश पर स्थायी रूप से वह भुगतान नहीं करना चाहते।
- **समस्याएँ रुक-रुक कर होती हैं।** आपको अतिरिक्त चरण तब चाहिए जब कुछ ग़लत हो, एक टेस्ट के दौरान, या एक जोखिम भरी अवधि के दौरान, हर समय नहीं।
- **घटकों को देखे जाने के लिए नहीं बदलना चाहिए।** debugging जोड़ने के लिए निर्माता या उपभोक्ता को संपादित करना उसी व्यवहार को बदलता है जिसे आप समझने की कोशिश कर रहे हैं।
- **केवल निरीक्षण पर्याप्त नहीं हो सकता।** कभी आपको संदेशों को केवल देखना नहीं, रोकना या ठीक करना होगा।
- **बदलना तेज़ और सुरक्षित होना चाहिए।** detour चालू या बंद करना सेकंड लेना चाहिए और संदेश खोने या डुप्लिकेट नहीं करने चाहिए।
- **दोनों पथ एक ही जगह समाप्त होने चाहिए।** उपभोक्ताओं को यह नहीं पता चलना चाहिए कि एक संदेश ने detour लिया, कुछ अतिरिक्त latency के अलावा।

## समाधान

प्रेषक और प्राप्तकर्ता के बीच दो output चैनलों वाला एक router डालें। Hohpe और Woolf इसे एक संदर्भ-आधारित router के रूप में वर्णित करते हैं: इसका निर्णय बाहर से सेट स्टेट पर निर्भर है, संदेश में क्या है उस पर नहीं।

- **बंद** स्टेट में, router हर संदेश को अपरिवर्तित मूल गंतव्य चैनल पर आगे भेजता है।
- **चालू** स्टेट में, router हर संदेश को एक detour चैनल पर भेजता है। उस पथ पर घटक संदेश का निरीक्षण या संशोधन करते हैं, और अंततः उसे उसी गंतव्य पर भेजते हैं।

प्रतिभागी हैं:

- **Detour router**: एक [मैसेज राउटर](../मैसेज-राउटर/) जिसका routing निर्णय संदेश के बजाय एक switch पढ़ता है।
- **Switch**: router की स्टेट, [कंट्रोल बस](../कंट्रोल-बस/) के ज़रिए बदली जाती है।
- **Detour पथ**: एक या अधिक फ़िल्टर, [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) के रूप में व्यवस्थित, जो सत्यापन, logging, enrichment, या टेस्ट चरण करते हैं।
- **गंतव्य चैनल**: दोनों पथों द्वारा साझा।

detour पथ वह सब कुछ कर सकता है जो एक फ़िल्टर कर सकता है: एक schema सत्यापित करना और विफलताओं को एक quarantine चैनल पर route करना, निदान headers जोड़ना, एक race को दोहराने के लिए संदेशों को धीमा करना, या ज्ञात-ख़राब डेटा पर एक अस्थायी सुधार लागू करना।

## संरचना

```mermaid
flowchart LR
    P[Pricing service] --> IN[(prices.raw)]
    IN --> D{Detour router}
    CB[Control Bus] -. on / off .-> D
    D -->|off| OUT[(prices.catalog)]
    D -->|on| V[Validate prices]
    V --> L[Log and annotate]
    L --> OUT
    V -->|invalid| Q[(prices.quarantine)]
    OUT --> S[Storefront catalog]
```

सामान्य रूप से router हर क़ीमत बदलाव सीधे `prices.catalog` पर भेजता है। जब एक संचालक Control Bus पर “detour on” भेजता है, तो router अपना output सत्यापन चरण पर बदल देता है। मान्य संदेश log, टिप्पणी किए, और उसी `prices.catalog` चैनल पर आगे भेजे जाते हैं; अमान्य वाले एक quarantine चैनल पर जाते हैं। storefront दोनों मामलों में `prices.catalog` से उपभोग करता है और नहीं जानता कि detour मौजूद है।

## उदाहरण

यह TypeScript detour router अपना switch एक छोटे स्टेट धारक से पढ़ता है जिसे एक नियंत्रण एजेंट अपडेट करता है। detour पथ चरणों की एक सूची है, जिनमें से हर एक संदेश को पास, संशोधित, या मोड़ सकता है।

```typescript
interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

interface PriceChanged {
  sku: string;
  priceCents: number;
  currency: string;
  effectiveFrom: string;
}

type StepResult<T> = { action: "continue"; message: Message<T> } | { action: "divert"; channel: Channel<T>; reason: string };
type DetourStep<T> = (message: Message<T>) => Promise<StepResult<T>>;

export class DetourSwitch {
  private enabled = false;
  private enabledBy?: string;
  private expiresAt?: number;

  turnOn(operator: string, durationMs: number): void {
    this.enabled = true;
    this.enabledBy = operator;
    this.expiresAt = Date.now() + durationMs;
  }

  turnOff(): void {
    this.enabled = false;
    this.enabledBy = undefined;
    this.expiresAt = undefined;
  }

  get isOn(): boolean {
    if (this.enabled && this.expiresAt !== undefined && Date.now() > this.expiresAt) this.turnOff();
    return this.enabled;
  }

  get owner(): string | undefined {
    return this.enabledBy;
  }
}

export class DetourRouter<T> {
  constructor(
    private readonly destination: Channel<T>,
    private readonly steps: readonly DetourStep<T>[],
    private readonly detourSwitch: DetourSwitch,
  ) {}

  async route(message: Message<T>): Promise<void> {
    if (!this.detourSwitch.isOn) {
      await this.destination.send(message);
      return;
    }
    let current: Message<T> = {
      ...message,
      headers: { ...message.headers, "x-detour": "on", "x-detour-owner": this.detourSwitch.owner ?? "unknown" },
    };
    for (const step of this.steps) {
      const result = await step(current);
      if (result.action === "divert") {
        await result.channel.send({ ...current, headers: { ...current.headers, "x-divert-reason": result.reason } });
        return;
      }
      current = result.message;
    }
    await this.destination.send(current);
  }
}
```

pricing जाँच के लिए इसे जोड़ना। सत्यापन चरण शून्य या ऋणात्मक क़ीमतों को quarantine पर मोड़ता है, और एक logging चरण दर्ज करता है कि क्या पास हुआ।

```typescript
declare const catalogChannel: Channel<PriceChanged>;
declare const quarantineChannel: Channel<PriceChanged>;
declare function onControlCommand(handler: (cmd: { kind: string; operator: string; minutes?: number }) => void): void;
declare function consume(queue: string, handler: (m: Message<PriceChanged>) => Promise<void>): void;

const validatePrice: DetourStep<PriceChanged> = async (message) => {
  const { priceCents, currency } = message.body;
  if (!Number.isInteger(priceCents) || priceCents <= 0) {
    return { action: "divert", channel: quarantineChannel, reason: `non-positive price ${priceCents}` };
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { action: "divert", channel: quarantineChannel, reason: `bad currency ${currency}` };
  }
  return { action: "continue", message };
};

const logPrice: DetourStep<PriceChanged> = async (message) => {
  console.info(JSON.stringify({ event: "detour-pass", id: message.id, sku: message.body.sku, price: message.body.priceCents }));
  return { action: "continue", message };
};

const priceDetour = new DetourSwitch();
const router = new DetourRouter(catalogChannel, [validatePrice, logPrice], priceDetour);

onControlCommand((cmd) => {
  if (cmd.kind === "price-detour-on") priceDetour.turnOn(cmd.operator, (cmd.minutes ?? 60) * 60_000);
  if (cmd.kind === "price-detour-off") priceDetour.turnOff();
});

consume("prices.raw", (message) => router.route(message));
```

व्यवहार में दो विवरण मायने रखते हैं। switch अपने आप समाप्त होता है, इसलिए एक detour जिसे कोई बंद करना भूल गया वह एक स्थायी, बिना मालिक की सत्यापन परत नहीं बनता। और detour लेने वाला हर संदेश एक `x-detour` header और उसे सक्षम करने वाले संचालक का नाम ढोता है, इसलिए downstream logs स्पष्ट करते हैं कि कौन से संदेश अलग तरह से संभाले गए और क्यों।

## कब उपयोग करें

- आपको किसी को भी फिर से deploy किए बिना दो घटकों के बीच एक production समस्या की जाँच करनी है।
- आप एक जोखिम भरी अवधि के दौरान अस्थायी सत्यापन या सफ़ाई चाहते हैं, जैसे एक साझेदार के अपना संदेश फ़ॉर्मेट बदलने के बाद के पहले घंटे।
- आप ऐसे टेस्ट परिदृश्य चलाते हैं जिन्हें केवल टेस्ट सक्रिय रहते अतिरिक्त चरण चाहिए, जैसे विलंब डालना या संदेश दर्ज करना।
- अतिरिक्त प्रसंस्करण को संदेशों को रोकने या संशोधित करने में सक्षम होना चाहिए, जो एक [वायर टैप](../वायर-टैप/) नहीं कर सकता।
- संचालकों के पास पहले से एक [कंट्रोल बस](../कंट्रोल-बस/) या एक समान runtime switch तंत्र है।

## कब उपयोग न करें

- आपको केवल संदेश देखने हैं। एक [वायर टैप](../वायर-टैप/) मुख्य पथ को छुए बिना ट्रैफ़िक को एक साइड चैनल पर कॉपी करता है, जो सुरक्षित है और कोई latency नहीं जोड़ता।
- पथ को संदेश में क्या है उस पर निर्भर होना चाहिए, जैसे ऑर्डर टाइप या क्षेत्र। वह एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) है, एक बाहरी switch के बजाय संदेश डेटा से चालित।
- अतिरिक्त चरण हमेशा चलने चाहिए। उन्हें एक बदलने योग्य detour के बजाय pipeline का एक स्थायी हिस्सा बनाएँ।
- हर संदेश को चरणों की अपनी सूची ढोनी चाहिए। वह एक [रूटिंग स्लिप](../रूटिंग-स्लिप/) है।
- फिर से क्रमबद्ध होना मायने रखता है और detour पथ सीधे पथ से बहुत धीमा है। चालू करना बाद के संदेशों को पहले वालों से आगे निकलने दे सकता है; कार्यान्वयन टिप्पणियाँ देखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| फिर से deploy किए बिना runtime पर निदान या सुरक्षात्मक चरण जोड़ता है | router हमेशा पथ में है, बंद होने पर भी, एक छोटा hop जोड़ते हुए |
| संदेशों को केवल देखने के बजाय रोक, ठीक, या टिप्पणी कर सकता है | detour पर संदेश सीधे पथ के संदेशों से आगे निकल या पीछे रह सकते हैं |
| न प्रेषक बदलता है न प्राप्तकर्ता | एक भूला हुआ detour अदस्तावेज़ित, स्थायी प्रसंस्करण बन जाता है |
| अतिरिक्त चरणों की लागत को उनकी ज़रूरत तक सीमित रखता है | व्यवहार एक runtime switch पर निर्भर करता है, जो तर्क और ऑडिट को जटिल बनाता है |
| संचालन के लिए एक Control Bus के साथ स्वाभाविक जोड़ी | detour चरण production में चलते हैं और मुख्य पथ जितने विश्वसनीय होने चाहिए |

केंद्रीय तनाव लचीलेपन और पूर्वानुमेयता के बीच है। एक detour संचालकों को एक शक्तिशाली लीवर देता है: production संदेशों को कैसे संसाधित करता है उसे live बदलना, बिना release के। वही लीवर का मतलब है सिस्टम का व्यवहार उस स्टेट पर निर्भर है जो source control में नहीं। detours को दृश्यमान और अल्पकालिक रखें: उन्हें मालिक और समाप्ति समय दें, हर switch को एक ऑडिट log में दर्ज करें, और लंबा पथ लेने वाले संदेशों पर टिप्पणी करें। अगर एक detour हफ़्तों तक चालू रहता है, तो वह अब एक detour नहीं; उसके चरणों को code review के ज़रिए नियमित pipeline में बढ़ाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **switch के पार क्रम।** जब आप detour चालू करते हैं, तो सीधे पथ पर पहले से मौजूद संदेश detour से गए संदेशों के बाद पहुँच सकते हैं, या बंद करने पर इसके उलट। अगर क्रम मायने रखता है, तो switch करने से पहले router ख़ाली करें, या गंतव्य पर एक [रीसीक्वेंसर](../रीसीक्वेंसर/) रखें।
- **एक वितरित router में switch स्टेट।** अगर कई router इंस्टेंस एक ही चैनल का उपभोग करते हैं, तो उन सभी को switch बदलाव देखना होगा। command को एक publish-subscribe नियंत्रण चैनल पर प्रसारित करें और एक छोटी खिड़की स्वीकार करें जिसमें इंस्टेंस असहमत हों।
- **मोड़े गए संदेशों को चिह्नित करें।** quarantine किए संदेशों को कारण और ठीक होने पर फिर से चलाने लायक़ पर्याप्त संदर्भ चाहिए।
- **बंद पथ को तुच्छ रखें।** बंद पथ बिना parsing के एक सीधा आगे भेजना होना चाहिए, ताकि उपयोग में न होने पर router नगण्य लागत जोड़े।
- **अगर आपके पास है तो एक feature flag सर्विस उपयोग करें।** switch को messaging पर आने की ज़रूरत नहीं; एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) सिस्टम वही भूमिका निभा सकता है, जब तक वह बदलने में तेज़ और ऑडिट किया हो।
- **दोनों पथ टेस्ट करें।** टेस्ट में वही संदेश चालू और बंद दोनों से चलाएँ और गंतव्य output की तुलना करें।

## ज्ञात उपयोग

- अपाचे कैमल समर्थित enterprise integration patterns की अपनी सूची में System Management के तहत Detour सूचीबद्ध करता है। एक Camel route में आप उसे एक Choice से बना सकते हैं जिसकी शर्त एक runtime flag पढ़ती है।
- इस्टियो जैसे service meshes कोड बदलावों के बजाय runtime कॉन्फ़िगरेशन के आधार पर HTTP ट्रैफ़िक को अलग पथों से route करते हैं, जो पैटर्न का एक request-response समरूप है।
- Hohpe और Woolf की पुस्तक अपने System Management अध्याय में Wire Tap और Control Bus के साथ Detour पर चर्चा करती है।

## संबंधित पैटर्न

- [कंट्रोल बस](../कंट्रोल-बस/): एक detour चालू और बंद करने का सामान्य तरीक़ा।
- [वायर टैप](../वायर-टैप/): पथ बदले बिना निरीक्षण के लिए संदेशों की कॉपी करता है; जब आपको केवल देखना हो तब उपयोग करें।
- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): संदेश सामग्री से एक पथ चुनता है; एक Detour बाहरी स्टेट से चुनता है।
- [मैसेज राउटर](../मैसेज-राउटर/): सामान्य पैटर्न जिसे एक Detour विशिष्ट करता है।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): detour पथ की संरचना।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): पथों को वैश्विक रूप से बदलने के बजाय चरणों की सूची हर संदेश से जोड़ता है।
- [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/): detour पथ पर एक आम चरण, अवांछित संदेशों को गिराते या मोड़ते हुए।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): एक सामान्य runtime switch, अक्सर detour के switch को लागू करने का एक व्यावहारिक तरीक़ा।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 11, “System Management”, Detour का परिचय देता है। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Detour”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Detour.html>
- Gregor Hohpe और Bobby Woolf, “Control Bus”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Gregor Hohpe और Bobby Woolf, “Introduction to System Management”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementIntro.html>
- Apache Camel दस्तावेज़ीकरण, “Enterprise Integration Patterns”। <https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Pete Hodgson, “Feature Toggles (aka Feature Flags)”, martinfowler.com, 2017। <https://martinfowler.com/articles/feature-toggles.html>
