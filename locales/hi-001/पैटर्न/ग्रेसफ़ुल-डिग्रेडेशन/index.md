---
title: ग्रेसफ़ुल डिग्रेडेशन
slug: ग्रेसफ़ुल-डिग्रेडेशन
category: resilience
kind: pattern
summary: सिस्टम को ऐसे डिज़ाइन करें कि जब उसके हिस्से विफल हों या क्षमता कम पड़े, तो उसके सबसे महत्वपूर्ण फ़ंक्शन घटी गुणवत्ता या सुविधाओं के साथ काम करते रहें।
aliases:
  - सुरुचिपूर्ण अवनति
  - ग्रेसफ़ुल डिग्रेडेशन
  - Graceful Degradation
  - Degraded Mode
  - Brownout
tags:
  - fault-tolerance
  - availability
  - overload
  - product-design
related:
  - फ़ॉलबैक
  - लोड-शेडिंग
  - सर्किट-ब्रेकर
  - फ़ीचर-टॉगल
  - स्टैटिक-स्टेबिलिटी
  - प्रोग्रेसिव-एन्हांसमेंट
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - सर्विस-लेवल-ऑब्जेक्टिव
---
# ग्रेसफ़ुल डिग्रेडेशन

## सारांश

सुरुचिपूर्ण अवनति का मतलब है कि एक सिस्टम सब कुछ एक साथ विफल होने के बजाय एक नियोजित क्रम में क्षमताएँ खोता है। जब एक निर्भरता टूटती है या भार क्षमता पार करता है, तो सिस्टम अपनी कम महत्वपूर्ण सुविधाएँ बंद या सरल करता है, ताकि मूल काम (ऑर्डर लेना, video चलाना, संदेश भेजना) काम करता रहे। यह इंजीनियरों और product मालिकों द्वारा साथ मिलकर पहले से लिया एक डिज़ाइन निर्णय है, एक घटना के दौरान गढ़ी प्रतिक्रिया नहीं।

## अन्य नाम

घटा मोड (degraded mode), घटी कार्यक्षमता मोड (reduced functionality mode)। जब यह विफलता के बजाय भार से ट्रिगर होता है, तो इसे अक्सर एक brownout कहा जाता है, एक पूरे blackout से बचने के लिए जानबूझकर voltage घटाने वाले [electrical term](https://en.wikipedia.org/wiki/Brownout_(electricity)) के बाद।

## उद्देश्य

आंशिक विफलता या अधिभार के तहत आवश्यक सर्विस को संरक्षित करें, सुविधाओं को महत्व से क्रमबद्ध करके, परिभाषित करके कि हर एक घटे रूप में कैसी दिखती है, और सर्विस के स्तरों के बीच जानबूझकर और अवलोकनीय रूप से बदलकर।

## समस्या

एक ticketing site एक लोकप्रिय concert की सीटें बेचती है। बिक्री 10:00 पर खुलती है, और ट्रैफ़िक एक मिनट में अपने सामान्य स्तर का बीस गुना हो जाता है। हर पेज बहुत कुछ करता है: व्यक्तिगत इवेंट सुझाव, एक live सीट map, हाल में देखे इवेंट, typo-सहिष्णु ranking वाला एक खोज box, और एक संबंधित-merchandise panel। हर सुविधा डेटाबेस queries और सर्विस कॉलें करती है।

10:01 पर खोज cluster संतृप्त होता है, फिर recommendations सर्विस, फिर साझा डेटाबेस। हर सुविधा एक साथ धीमी होती है, क्योंकि हर एक उन्हीं संसाधनों के लिए प्रतिस्पर्धा करती है। 10:03 तक कोई ख़रीद पूरी नहीं कर सकता। पैसा कमाने वाली सुविधाएँ और पेज सजाने वाली सुविधाएँ एक इकाई के रूप में विफल हुईं, क्योंकि सिस्टम को कोई धारणा नहीं थी कि उनमें से कुछ अधिक मायने रखती हैं।

अगर टीम ने पहले से तय किया होता कि एक बिक्री के दौरान site को केवल इवेंट पेज, सीट map, और checkout चाहिए, तो वे 10:00 पर बाक़ी सब बंद कर सकते थे और उसी hardware से तीन गुना ख़रीदार परोस सकते थे।

## संदर्भ और प्रभावी कारक

- **सुविधाओं का मूल्य अलग है।** checkout आवश्यक है; recommendations होना अच्छा है। सिस्टम को अंतर पता होना चाहिए।
- **विफलताएँ आंशिक हैं।** एक वितरित सिस्टम में, कोई component आमतौर पर घटा होता है। सब-या-कुछ-नहीं व्यवहार छोटे दोषों को पूरे outages में बदलता है।
- **अधिभार एक क्षमता विफलता है।** हर request की लागत घटाना एक सर्विस को मशीनें जोड़ने जितनी प्रभावी रूप से बचा सकता है, और कहीं तेज़ी से।
- **घटे मोड शायद ही उपयोग होते हैं।** शायद ही चलाए गए कोड पथ बग-प्रवण होते हैं, इसलिए एक अवनति योजना जो कभी टेस्ट न हुई हो शायद काम न करे।
- **उपयोगकर्ता नोटिस करते हैं।** एक घटा अनुभव ईमानदार और सुसंगत होना चाहिए, टूटे widgets और कभी न रुकने वाले spinners वाला एक पेज नहीं।
- **किसी को तय करना होगा।** सुविधाएँ बंद करने के product, राजस्व, और क़ानूनी निहितार्थ हैं; इंजीनियरों को अकेले एक घटना के दौरान प्राथमिकता क्रम नहीं गढ़ना चाहिए।

## समाधान

अवनति को अपने डिज़ाइन वाली सिस्टम की एक सुविधा मानें।

1. **सुविधाओं को वर्गीकृत करें।** product मालिकों के साथ हर क्षमता को महत्वपूर्ण, अहम, या वैकल्पिक के रूप में क्रमबद्ध करें। हर एक के लिए, एक घटा रूप परिभाषित करें: cache से परोसा, सरल किया, read-only बनाया, स्थगित, या छिपाया।
2. **सर्विस स्तर परिभाषित करें।** घटे रूपों को नामित स्तरों की एक छोटी संख्या में समूहित करें, उदाहरण के लिए `normal`, `reduced`, `essential`, और `emergency`। हर स्तर सूचीबद्ध करता है कि कौन सी सुविधाएँ चालू, सरलीकृत, या बंद हैं।
3. **ट्रिगर चुनें।** स्तर संकेतों (latency, त्रुटि दर, कतार गहराई, CPU, circuit breakers से निर्भरता स्वास्थ्य) से स्वचालित रूप से और [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) जैसे operator नियंत्रणों से हाथ से बदलते हैं, जो [kill switches](https://en.wikipedia.org/wiki/Kill_switch) के रूप में उपयोग होते हैं।
4. **सुविधाओं से स्तर पूछवाएँ।** हर सुविधा एक केंद्रीय नियंत्रक से पूछती है कि क्या, और कैसे, उसे चलना चाहिए।
5. **सावधानी से उबरें।** एक समय में एक स्तर ऊपर लौटें, hysteresis के साथ, ताकि सिस्टम स्तरों के बीच न डगमगाए।

प्रतिभागी हैं:

- **अवनति नियंत्रक**: वर्तमान स्तर रखता है, संकेतों का मूल्यांकन करता है, और operator overrides लागू करता है।
- **संकेत**: स्वास्थ्य और भार माप जो स्वचालित बदलाव चलाते हैं।
- **सुविधा नीतियाँ**: प्रति-सुविधा नियम जो हर स्तर को एक व्यवहार से जोड़ते हैं।
- **Fallbacks**: प्रति-कॉल तंत्र जो घटे परिणाम बनाते हैं, [फ़ॉलबैक](../फ़ॉलबैक/) में वर्णित।
- **Operator नियंत्रण**: घटनाओं या नियोजित इवेंट के दौरान एक स्तर ज़बरदस्ती लागू करने का तरीक़ा।

सुरुचिपूर्ण अवनति कई दूसरे पैटर्नों के ऊपर बैठती है। एक [फ़ॉलबैक](../फ़ॉलबैक/) एक विफल कॉल संभालता है; सुरुचिपूर्ण अवनति पूरे सिस्टम के लिए तय करती है कि कौन सी सुविधाएँ घटाई जा सकती हैं और किस क्रम में। [लोड शेडिंग](../लोड-शेडिंग/) सर्विस के अधिभारित होने पर पूरे requests अस्वीकार करता है; सुरुचिपूर्ण अवनति हर request की लागत घटाती है ताकि कम अस्वीकार करने पड़ें। [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/) उपयोगकर्ता interface समकक्ष है जो एक बुनियादी अनुभव से शुरू करता है और browser के समर्थन करने पर सुविधाएँ जोड़ता है, जहाँ सुरुचिपूर्ण अवनति पूरे अनुभव से शुरू करती है और सिस्टम के वहन न कर सकने पर सुविधाएँ हटाती है।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Normal
    Normal --> Reduced: latency or errors above threshold
    Reduced --> Essential: still above threshold, or dependency down
    Essential --> Emergency: operator override
    Emergency --> Essential: operator releases
    Essential --> Reduced: healthy for 5 minutes
    Reduced --> Normal: healthy for 5 minutes
```

नियंत्रक संकेत बुरे होने पर जल्दी नीचे जाता है और उनके उबरने पर धीरे ऊपर लौटता है। सुविधाएँ हर request पर वर्तमान स्तर पढ़ती हैं। `normal` में, सब कुछ चलता है। `reduced` में, वैकल्पिक सुविधाएँ cache से परोसी या छिपाई जाती हैं। `essential` में, केवल मूल प्रवाह चलता है। `emergency` में, operators ने सिस्टम को उसके सबसे छोटे सुरक्षित पदचिह्न पर जमा दिया है, जैसे read-only browsing और checkout।

## उदाहरण

नीचे का नियंत्रक कुछ संकेतों का मूल्यांकन करता है, उनके सीमाएँ पार करने पर तुरंत नीचे जाता है, एक शांत अवधि के बाद एक समय में एक स्तर ऊपर जाता है, और एक operator override का सम्मान करता है।

```typescript
export const LEVELS = ["normal", "reduced", "essential", "emergency"] as const;
export type ServiceLevel = (typeof LEVELS)[number];

export interface HealthSignals {
  p99LatencyMs: number;
  errorRate: number;         // 0..1 over the last minute
  cpuUtilization: number;    // 0..1
  openCircuits: ReadonlySet<string>;
}

export interface DegradationOptions {
  latencyBudgetMs: number;
  errorRateBudget: number;
  cpuBudget: number;
  criticalDependencies: readonly string[];
  recoveryQuietPeriodMs: number;
  onChange?: (from: ServiceLevel, to: ServiceLevel, reason: string) => void;
  now?: () => number;
}

export class DegradationController {
  private level: ServiceLevel = "normal";
  private override: ServiceLevel | undefined;
  private lastBadAt = 0;
  private lastStepUpAt = 0;
  private readonly now: () => number;

  constructor(private readonly options: DegradationOptions) {
    this.now = options.now ?? Date.now;
  }

  get current(): ServiceLevel {
    return this.override ?? this.level;
  }

  atLeast(level: ServiceLevel): boolean {
    return LEVELS.indexOf(this.current) >= LEVELS.indexOf(level);
  }

  setOverride(level: ServiceLevel | undefined, operator: string): void {
    const before = this.current;
    this.override = level;
    if (before !== this.current) this.options.onChange?.(before, this.current, `override by ${operator}`);
  }

  evaluate(signals: HealthSignals): void {
    const target = this.targetFor(signals);
    const now = this.now();
    const currentIndex = LEVELS.indexOf(this.level);
    const targetIndex = LEVELS.indexOf(target.level);

    if (targetIndex > currentIndex) {
      this.lastBadAt = now;
      this.move(target.level, target.reason); // degrade immediately
    } else if (targetIndex < currentIndex) {
      const quiet = now - Math.max(this.lastBadAt, this.lastStepUpAt);
      if (quiet >= this.options.recoveryQuietPeriodMs) {
        this.lastStepUpAt = now;
        this.move(LEVELS[currentIndex - 1], "recovered"); // recover one step at a time
      }
    } else if (targetIndex > 0) {
      this.lastBadAt = now;
    }
  }

  private targetFor(s: HealthSignals): { level: ServiceLevel; reason: string } {
    const o = this.options;
    if (o.criticalDependencies.some((d) => s.openCircuits.has(d))) {
      return { level: "essential", reason: "critical dependency unavailable" };
    }
    const overBudget = [
      s.p99LatencyMs > o.latencyBudgetMs,
      s.errorRate > o.errorRateBudget,
      s.cpuUtilization > o.cpuBudget,
    ].filter(Boolean).length;
    if (overBudget >= 2) return { level: "essential", reason: "multiple budgets exceeded" };
    if (overBudget === 1) return { level: "reduced", reason: "one budget exceeded" };
    return { level: "normal", reason: "healthy" };
  }

  private move(to: ServiceLevel, reason: string): void {
    if (to === this.level) return;
    const before = this.current;
    this.level = to;
    if (before !== this.current) this.options.onChange?.(before, this.current, reason);
  }
}
```

सुविधाएँ नियंत्रक से पूछती हैं। नीचे का इवेंट पेज हर स्तर पर सीट map और ख़रीद button रखता है, `reduced` पर cached सुझाव परोसता है, और `essential` पर वैकल्पिक panels पूरी तरह गिराता है।

```typescript
const degradation = new DegradationController({
  latencyBudgetMs: 750,
  errorRateBudget: 0.02,
  cpuBudget: 0.85,
  criticalDependencies: ["inventory", "payments"],
  recoveryQuietPeriodMs: 5 * 60_000,
  onChange: (from, to, reason) => log.warn({ from, to, reason }, "service level changed"),
});

setInterval(async () => degradation.evaluate(await collectSignals()), 5_000);

interface EventPage {
  eventId: string;
  seatMap: SeatMap;
  suggestions: EventSummary[] | null;
  merchandise: Product[] | null;
  notice?: string;
}

async function renderEventPage(eventId: string, userId: string): Promise<EventPage> {
  const seatMap = await inventory.seatMap(eventId); // critical at every level

  let suggestions: EventSummary[] | null = null;
  if (!degradation.atLeast("reduced")) suggestions = await recommender.forUser(userId, eventId);
  else if (!degradation.atLeast("essential")) suggestions = await suggestionCache.popular(eventId);

  const merchandise = degradation.atLeast("reduced") ? null : await merch.forEvent(eventId);

  return {
    eventId,
    seatMap,
    suggestions,
    merchandise,
    notice: degradation.atLeast("essential")
      ? "We are experiencing very high demand. Some features are temporarily unavailable."
      : undefined,
  };
}

// During an incident or a planned on-sale, operators can force a level.
degradation.setOverride("essential", "on-call: concert on-sale 10:00");

interface SeatMap { sections: unknown[] }
interface EventSummary { id: string; title: string }
interface Product { sku: string; name: string }
declare const inventory: { seatMap(eventId: string): Promise<SeatMap> };
declare const recommender: { forUser(userId: string, eventId: string): Promise<EventSummary[]> };
declare const suggestionCache: { popular(eventId: string): Promise<EventSummary[]> };
declare const merch: { forEvent(eventId: string): Promise<Product[]> };
declare function collectSignals(): Promise<HealthSignals>;
declare const log: { warn(fields: object, message: string): void };
```

घटा पेज सुसंगत है: यह एक स्पष्ट सूचना दिखाता है, शेष सुविधाएँ पूरी तरह काम करती हैं, और कुछ भी उस सर्विस पर प्रतीक्षा नहीं करता जिसे सिस्टम पहले ही छोड़ने का निर्णय ले चुका है। कॉलें करने और परिणाम त्यागने के बजाय उन्हें पूरी तरह छोड़ना ही checkout के लिए क्षमता मुक्त करता है।

## कब उपयोग करें

- आपके उत्पाद की स्पष्ट रूप से अलग महत्व की सुविधाएँ हैं जो infrastructure साझा करती हैं।
- ट्रैफ़िक उछाल अनुमानित हैं (बिक्री, launches, प्रसारण) या अप्रत्याशित लेकिन प्रति request कम काम से बचने योग्य।
- कई निर्भरताएँ वैकल्पिक हैं और मूल प्रवाह को बेकार किए बिना विफल हो सकती हैं।
- आप उपलब्धता लक्ष्यों वाली उपयोगकर्ता-सामने सर्विसें चलाते हैं, जैसे एक [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/), जो मूल यात्रा पर मापे जाते हैं।
- operators को घटनाओं के दौरान एक तेज़, सुरक्षित लीवर चाहिए जो एक पूरे outage पेज से कम कठोर हो।

## कब उपयोग न करें

- जब हर फ़ंक्शन आवश्यक है और एक आंशिक उत्तर ग़लत है, जैसे एक भुगतान clearing सिस्टम या एक सुरक्षा नियंत्रक में; वहाँ, स्पष्ट रूप से विफल हों या failover करें।
- जब एक घटा मोड क़ानूनी, अनुबंधित, या सुरक्षा दायित्वों का उल्लंघन करेगा, जैसे क्षमता बचाने के लिए fraud जाँच या audit logging छोड़ना।
- एक या दो सुविधाओं वाले छोटे सिस्टमों में, जहाँ एकमात्र वैकल्पिक निर्भरता पर एक [फ़ॉलबैक](../फ़ॉलबैक/) पर्याप्त है और एक स्तर नियंत्रक अतिरिक्त बोझ है।
- जब टीम घटे मोड टेस्ट और अभ्यास नहीं कर सकती। एक अपरीक्षित अवनति योजना बिना योजना से बदतर विफल हो सकती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विफलता और अधिभार के तहत मूल बिज़नेस फ़ंक्शन उपलब्ध रखती है | product निर्णयों और प्राथमिकताओं पर निरंतर सहमति चाहिए |
| scale out करने से कहीं तेज़ क्षमता मुक्त करती है | घटे मोड ऐसे कोड पथ हैं जिन्हें टेस्ट, अभ्यास, और रखरखाव चाहिए |
| operators को घटनाओं के दौरान एक सुरक्षित, अभ्यास किया लीवर देती है | उपयोगकर्ता एक कमतर उत्पाद देखते हैं, जो जुड़ाव या राजस्व ख़र्च कर सकता है |
| सुविधा प्राथमिकताओं को स्पष्ट और दिखाई देने योग्य बनाती है | ख़राब समायोजित स्वचालित ट्रिगर डगमगा सकते हैं या अनावश्यक रूप से घटा सकते हैं |
| आंशिक विफलताओं को बढ़ाने के बजाय सीमित करती है | स्तरों और सुविधाओं के बीच अंतःक्रियाओं के बारे में तर्क करना कठिन हो सकता है |

केंद्रीय तनाव समृद्धि और लचीलेपन के बीच है। हर सुविधा जिसे आप बंद कर सकते हैं एक सुविधा है जिसे दो मोड में काम करना होगा, और हर स्तर जो आप जोड़ते हैं टेस्ट करने को एक और स्टेट है। स्तरों की संख्या छोटी रखें, घटना के दौरान के बजाय उससे पहले product मालिकों के साथ सुविधाओं को क्रमबद्ध करें, और संक्रमणों का अभ्यास करें। एक [गेम डे](../गेम-डे/) में चलाई गई अवनति योजना केवल एक डिज़ाइन दस्तावेज़ में मौजूद एक विस्तृत योजना से कहीं अधिक मूल्यवान है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **काम छोड़ें, उसे त्यागें नहीं।** क्षमता लाभ कॉल न करने से आता है। एक सुविधा जो चलती है और फिर अपना परिणाम छिपाती है कुछ नहीं बचाती।
- **hysteresis जोड़ें।** तेज़ी से घटाएँ और धीरे उबरें, एक समय में एक स्तर, चरणों के बीच एक शांत अवधि के साथ।
- **स्तर उजागर करें।** इसे एक metric के रूप में प्रकाशित करें, इसे [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) विवरणों में शामिल करें, और इसके बदलने पर alert करें। instance को केवल घटे होने के कारण अस्वस्थ चिह्नित न करें; घटाने का यही उद्देश्य है।
- **दायरा तय करें।** स्तर प्रति instance, प्रति क्षेत्र, या वैश्विक हो सकते हैं। वैश्विक स्तरों को एक साझा कॉन्फ़िगरेशन भंडार चाहिए और उस भंडार के अपहुँच होने पर फिर भी एक सुरक्षित स्थानीय डिफ़ॉल्ट पर गिरना चाहिए, जो नियंत्रक पर स्वयं लागू [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/) है।
- **cached और स्थिर विकल्पों को प्राथमिकता दें।** घटे रूपों को कम infrastructure पर निर्भर होना चाहिए, अधिक पर नहीं।
- **अभ्यास करें।** staging में और कम-ट्रैफ़िक windows के दौरान production में हर स्तर ज़बरदस्ती लागू करें, और पुष्टि करें कि पेज सुसंगत है और बचत वास्तविक है।

## ज्ञात उपयोग

- गूगल की SRE पुस्तक अधिभार की प्रतिक्रिया के रूप में घटे परिणाम परोसना वर्णित करती है, जैसे एक index के छोटे हिस्से को खोजना या cached डेटा उपयोग करना।
- नेटफ़्लिक्स अपनी सर्विसें ऐसे डिज़ाइन करता है कि personalization और दूसरी गैर-आवश्यक सुविधाएँ playback रोके बिना विफल हो सकें, fallbacks और circuit breakers उपयोग करते हुए।
- एडब्ल्यूएस का Well-Architected Framework सुरुचिपूर्ण अवनति के ज़रिए कठोर निर्भरताओं को नरम निर्भरताओं में बदलने की सलाह देता है।
- माइक्रोसॉफ़्ट का Azure Well-Architected Framework विश्वसनीयता के लिए अपनी आत्म-संरक्षण रणनीतियों में सुरुचिपूर्ण अवनति सूचीबद्ध करता है।
- कई retail और ticketing sites चरम बिक्री इवेंट के दौरान नियोजित “lite” मोड चलाती हैं, feature flags के ज़रिए गैर-आवश्यक सुविधाएँ बंद करते हुए।

## संबंधित पैटर्न

- [फ़ॉलबैक](../फ़ॉलबैक/): प्रति-कॉल तंत्र जो अलग सुविधाओं के लिए घटे परिणाम बनाता है।
- [लोड शेडिंग](../लोड-शेडिंग/): पूरे requests अस्वीकार करता है जब उनकी लागत घटाना पर्याप्त न हो।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): विफल होती निर्भरताओं का पता लगाता है और स्तर बदलने के लिए एक संकेत देता है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): वह तंत्र जिसे operators सुविधाएँ जल्दी बंद करने के लिए उपयोग करते हैं।
- [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/): नियंत्रण सिस्टम विफल होने पर मौजूदा स्टेट पर काम करता रहता है।
- [प्रोग्रेसिव एन्हांसमेंट](../प्रोग्रेसिव-एन्हांसमेंट/): उपयोगकर्ता interface समकक्ष जो एक बुनियादी अनुभव से ऊपर बनाता है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): instance को सर्विस से बाहर किए बिना घटी स्थिति रिपोर्ट करता है।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): परिभाषित करता है कि कौन सी यात्राएँ उपलब्ध रहनी चाहिए, जो प्राथमिकता क्रम का मार्गदर्शन करता है।

## संदर्भ और आगे पढ़ने के लिए

- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 22, “Addressing Cascading Failures”। <https://sre.google/sre-book/addressing-cascading-failures/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 21, “Handling Overload”। <https://sre.google/sre-book/handling-overload/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, और Stephen Thorne (संपादक), *The Site Reliability Workbook*, O'Reilly, 2018, अध्याय 11, “Managing Load”। <https://sre.google/workbook/managing-load/>
- AWS Well-Architected Framework, Reliability Pillar, “REL05-BP01 Implement graceful degradation to transform applicable hard dependencies into soft dependencies”। <https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_graceful_degradation.html>
- Microsoft, “Architecture strategies for self-healing and self-preservation”, Azure Well-Architected Framework। <https://learn.microsoft.com/en-us/azure/well-architected/reliability/self-preservation>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Jacob Gabrielson, “Avoiding fallback in distributed systems”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Wikipedia, “Fault tolerance”। <https://en.wikipedia.org/wiki/Fault_tolerance>
