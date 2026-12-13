---
title: डार्क लॉन्च
slug: डार्क-लॉन्च
category: devops
kind: pattern
summary: नए back-end व्यवहार को production में वास्तविक उपयोगकर्ता अनुरोधों पर इसके परिणाम किसी को दिखाए बिना चलाएँ, ताकि आप सार्वजनिक launch से पहले इसका load, प्रदर्शन, और शुद्धता माप सकें।
aliases:
  - डार्क लॉन्च
  - डार्क लॉन्चिंग
  - डार्क रिलीज़
  - Dark Launch
  - Dark Launching
  - Dark Release
tags:
  - deployment
  - release-engineering
  - capacity-planning
  - risk-reduction
related:
  - फ़ीचर-टॉगल
  - ट्रैफ़िक-मिररिंग
  - कैनरी-रिलीज़
  - ब्लू-ग्रीन-डिप्लॉयमेंट
  - ब्रांच-बाय-एब्स्ट्रैक्शन
  - कंटीन्यूअस-डिलीवरी
  - एप्लिकेशन-मेट्रिक्स
  - ट्रंक-आधारित-डेवलपमेंट
---
# डार्क लॉन्च

## सारांश

एक dark launch नई कार्यक्षमता को production में ship करता है और इसे वास्तविक उपयोगकर्ता traffic से बुलाता है, लेकिन इसका output छिपाता है: उपयोगकर्ताओं को ठीक वही अनुभव मिलता है जो पहले था, जबकि नया कोड पथ पर्दे के पीछे चलता है। आप सीखते हैं कि सुविधा वास्तविक load के तहत, वास्तविक डेटा के साथ कैसे व्यवहार करती है, किसी के इसे देख पाने से बहुत पहले। जब संख्याएँ सही दिखती हैं, आप दृश्य हिस्सा चालू करते हैं।

## अन्य नाम

डार्क लॉन्चिंग (Dark Launching), डार्क रिलीज़ (Dark Release)। कुछ टीमें “shadow mode में launch करना” कहती हैं, जो [ट्रैफ़िक मिररिंग](../ट्रैफ़िक-मिररिंग/) से अतिव्याप्त होता है; अंतर नीचे बताया गया है।

## उद्देश्य

एक नई सुविधा के परिचालन जोखिम (load, latency, विफलताएँ, डेटा शुद्धता) को इसे उजागर करने के product जोखिम से अलग करें, और परिचालन जोखिम को पहले, production traffic के साथ, उपयोगकर्ताओं के अप्रभावित रहते हुए, समाप्त करें।

## समस्या

एक online retailer checkout पृष्ठ पर “ग्राहकों ने यह भी ख़रीदा” सिफ़ारिशें जोड़ने की योजना बनाता है। सिफ़ारिश engine एक नई सर्विस है जो एक बड़े मॉडल और एक product graph से query करती है। load tests में इसने आराम से प्रति सेकंड 2,000 अनुरोध संभाले। लेकिन कोई वास्तविक checkout traffic आकार नहीं जानता: promotions के दौरान उछाल, 80 items वाले carts की लंबी पूँछ, असामान्य catalogs वाले थोक खातों से carts का हिस्सा। अगर engine checkout में 400 milliseconds जोड़ता निकले, या Black Friday peak पर गिर जाए, तो retailer सबसे बुरे क्षण में पता लगाता है, ग्राहकों के सामने, marketing द्वारा पहले ही सुविधा की घोषणा कर दिए जाने के बाद।

टीम और synthetic [load tests](https://en.wikipedia.org/wiki/Load_testing) चला सकती है, लेकिन synthetic traffic हमेशा कुछ चूकता है। वे उपयोगकर्ताओं के एक छोटे हिस्से के लिए release कर सकते हैं, लेकिन फिर वे उपयोगकर्ता एक आधी-परखी सुविधा देखते हैं। वे जो चाहते हैं वह वास्तविक उजागर होने के बिना वास्तविक traffic है।

## संदर्भ और प्रभावी कारक

- **वास्तविक traffic सबसे अच्छा load test है।** इसका मिश्रण, इसके उछाल, और इसका डेटा ईमानदारी से संश्लेषित नहीं किया जा सकता।
- **उजागर होना प्रतिबद्धताएँ बनाता है।** एक बार उपयोगकर्ता एक सुविधा देख लें, इसे हटाना एक product निर्णय है, एक तकनीकी नहीं।
- **नए पथ में संसाधन लगते हैं।** इसे पृष्ठभूमि में बुलाना caller और नई सर्विस में क्षमता उपभोग करता है, और वह लागत ठीक वही है जो आप मापना चाहते हैं।
- **उपयोगकर्ता पथ धीमा नहीं होना चाहिए।** dark कॉल को उस अनुरोध में latency या विफलताएँ नहीं जोड़नी चाहिए जिसने इसे ट्रिगर किया।
- **दुष्प्रभाव ख़तरनाक हैं।** अगर नया कोड डेटा लिखता है, emails भेजता है, या cards charge करता है, तो इसे अदृश्य रूप से चलाना बहुत दृश्य हानि पहुँचा सकता है।
- **marketing और engineering समयरेखाएँ भिन्न हैं।** कोड launch तिथि से काफ़ी पहले तैयार है; सार्वजनिक घोषणा एक अलग घटना है।

## समाधान

नए कोड को production में deploy करें और इसे मौजूदा अनुरोध पथ से बुलाएँ, लेकिन इसका परिणाम दिखाने के बजाय त्यागें या चुपचाप दर्ज करें। कॉल को एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) से नियंत्रित करें, ताकि आप dark पथ ट्रिगर करने वाले अनुरोधों का अंश 1 प्रतिशत से 100 प्रतिशत तक बढ़ा सकें, और अगर यह परेशानी पैदा करे तो इसे तुरंत बंद कर सकें। dark पथ के बारे में सब कुछ मापें: latency, त्रुटि दर, caller और callee दोनों में संसाधन उपयोग, और, जहाँ संभव हो, इसके परिणाम सही हैं या नहीं। जब संख्याएँ आपको संतुष्ट करें, उपयोगकर्ता-सामने हिस्सा जोड़ें। Martin Fowler का वर्णन उस दृश्य हिस्से को अंत में बनाने का सुझाव देता है, एक Keystone Interface के पीछे: UI का एक अंतिम टुकड़ा जो, जोड़े जाने पर, पहले से चल रही कार्यक्षमता को दृश्य बनाता है।

प्रतिभागी हैं:

- **Existing request path**: उपयोगकर्ता को पहले की तरह serve करता है और response के लिए सत्य का स्रोत बना रहता है।
- **Dark path**: नई कार्यक्षमता, वास्तविक inputs के साथ बुलाई।
- **Toggle**: प्रति अनुरोध तय करता है कि dark पथ बुलाना है या नहीं, और किस sampling दर पर।
- **Isolation wrapper**: dark कॉल को अतुल्यकालिक रूप से या एक सख़्त समय सीमा के साथ चलाता है, इसकी सभी त्रुटियाँ पकड़ता है, और इसके दुष्प्रभाव दबाता है।
- **Telemetry**: dark पथ का व्यवहार दर्ज करता है, और वैकल्पिक रूप से इसके परिणामों की मौजूदा पथ के परिणामों से तुलना करता है।

यह अपने पड़ोसियों से कैसे भिन्न है:

- एक **[फ़ीचर टॉगल](../फ़ीचर-टॉगल/)** एक तंत्र है; एक dark launch इसका एक उपयोग है, toggle दृश्यता के बजाय आह्वान नियंत्रित करते हुए।
- **[ट्रैफ़िक मिररिंग](../ट्रैफ़िक-मिररिंग/)** network परत पर अनुरोधों को एक अलग deployment पर copy करता है और इसके responses त्यागता है। एक dark launch application के अंदर होता है, जो चुनता है कि क्या बुलाना है और किस डेटा के साथ, और यह आमतौर पर एक मौजूदा क्षमता के नए संस्करण के बजाय एक नई क्षमता को लक्षित करता है।
- एक **[कैनरी रिलीज़](../कैनरी-रिलीज़/)** नए संस्करण के परिणामों को उपयोगकर्ताओं के एक टुकड़े के सामने उजागर करता है। एक dark launch में, कोई उपयोगकर्ता किसी भी traffic हिस्से पर परिणाम नहीं देखता।
- **[ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/)** इससे संबंधित है कि कौन सा build traffic serve करता है। एक dark launch जो भी build live है उसके अंदर चलता है।

## संरचना

```mermaid
sequenceDiagram
    participant U as User
    participant C as Checkout service
    participant T as Toggle
    participant R as Recommendation service (dark)
    participant M as Metrics
    U->>C: POST /checkout
    C->>T: dark-launch "recommendations"?
    T-->>C: yes (sampled 10%)
    C-)R: getRecommendations(cart) in background
    C-->>U: checkout page (unchanged)
    R--)C: results or error
    C->>M: latency, errors, result size
```

checkout सर्विस उपयोगकर्ता को ठीक पहले की तरह serve करती है। जब toggle अनुरोध का नमूना लेता है, सर्विस इसकी प्रतीक्षा किए बिना dark कॉल चलाती है, सामान्य response लौटाती है, और dark कॉल के पूरा होने पर उसके साथ क्या हुआ यह दर्ज करती है। सिफ़ारिश सर्विस वास्तविक traffic देखती है; उपयोगकर्ता कुछ नया नहीं देखता।

## उदाहरण

नीचे का helper एक sampling दर, एक कठोर timeout, और पूर्ण त्रुटि अलगाव के साथ पृष्ठभूमि में एक dark कॉल चलाता है। यह latency और परिणाम दर्ज करता है, और यह वैकल्पिक रूप से dark परिणाम की live पथ के एक मान से तुलना कर सकता है।

```typescript
interface DarkLaunchToggles {
  sampleRate(feature: string): number; // 0..1, read from the toggle system on each call
}

interface DarkMetrics {
  timing(name: string, ms: number, tags: Record<string, string>): void;
  increment(name: string, tags: Record<string, string>): void;
}

interface DarkCallOptions<T> {
  feature: string;
  timeoutMs: number;
  call: (signal: AbortSignal) => Promise<T>;
  inspect?: (result: T) => Record<string, string>; // extra tags, never the raw result
}

export class DarkLauncher {
  constructor(
    private readonly toggles: DarkLaunchToggles,
    private readonly metrics: DarkMetrics,
    private readonly random: () => number = Math.random,
  ) {}

  /** Fire and forget. Never throws, never delays the caller. */
  run<T>(options: DarkCallOptions<T>): void {
    if (this.random() >= this.toggles.sampleRate(options.feature)) return;

    const started = performance.now();
    const signal = AbortSignal.timeout(options.timeoutMs);
    const tags = { feature: options.feature };

    void options
      .call(signal)
      .then((result) => {
        const extra = options.inspect?.(result) ?? {};
        this.metrics.increment("dark_launch.calls", { ...tags, ...extra, outcome: "ok" });
      })
      .catch((error: unknown) => {
        const outcome = signal.aborted ? "timeout" : "error";
        this.metrics.increment("dark_launch.calls", { ...tags, outcome });
        if (outcome === "error") console.warn(`dark launch ${options.feature} failed`, error);
      })
      .finally(() => {
        this.metrics.timing("dark_launch.latency_ms", performance.now() - started, tags);
      });
  }
}
```

यहाँ यह checkout प्रवाह में है। सिफ़ारिश client नया कोड है; checkout response किसी भी तरह इस पर निर्भर नहीं।

```typescript
interface Cart { id: string; customerId: string; lines: Array<{ sku: string; quantity: number }> }
interface Recommendation { sku: string; score: number }

interface RecommendationClient {
  forCart(cart: Cart, options: { signal: AbortSignal; dryRun: true }): Promise<Recommendation[]>;
}

declare const toggles: DarkLaunchToggles;
declare const metrics: DarkMetrics;
declare const recommendations: RecommendationClient;
declare function priceCart(cart: Cart): Promise<{ totalCents: number }>;
declare function renderCheckout(cart: Cart, totals: { totalCents: number }): string;

const dark = new DarkLauncher(toggles, metrics);

export async function checkoutPage(cart: Cart): Promise<string> {
  dark.run({
    feature: "checkout-recommendations",
    timeoutMs: 800,
    call: (signal) => recommendations.forCart(cart, { signal, dryRun: true }),
    inspect: (recs) => ({ empty: String(recs.length === 0) }),
  });

  const totals = await priceCart(cart);
  return renderCheckout(cart, totals); // unchanged: no recommendations shown yet
}
```

तीन विवरण मायने रखते हैं। `dryRun: true` flag सिफ़ारिश सर्विस को बताता है कि इस traffic से impression logs न लिखे या models अद्यतन न करे, क्योंकि किसी उपयोगकर्ता ने कुछ नहीं देखा। timeout सीमित करता है कि पृष्ठभूमि काम checkout process में कितनी देर संसाधन रख सकता है। और dark कॉल pricing काम से पहले शुरू होती है ताकि यह वास्तविक अनुरोध के साथ समवर्ती चले, जो आप तब करेंगे जब सुविधा live होगी; इसे उस स्थिति में मापना आपको वास्तविक लागत बताता है।

जब आप live जाते हैं, तो आप fire-and-forget कॉल को एक awaited कॉल (अपने [टाइमआउट](../टाइमआउट/) और fallback के साथ) से बदलते हैं और पृष्ठ में सिफ़ारिशें panel जोड़ते हैं। वह अंतिम बदलाव keystone है।

## कब उपयोग करें

- एक नई सुविधा एक मौजूदा अनुरोध पथ में महत्वपूर्ण load या latency जोड़ती है, और आपको उपयोगकर्ताओं के इस पर निर्भर होने से पहले जानना है कि कितना।
- एक नई back-end सर्विस को एक सार्वजनिक launch तिथि से पहले production पैमाने पर सिद्ध होना चाहिए।
- आप एक algorithm बदल रहे हैं और switch करने से पहले वास्तविक inputs पर नए परिणामों की पुराने से तुलना करना चाहते हैं।
- वास्तविक traffic पैटर्न (उछाल, डेटा विषमता, लंबी पूँछें) एक test वातावरण में पुनरुत्पादित करना कठिन है।
- product और engineering “कोड production में है” को “सुविधा घोषित है” से अलग करना चाहते हैं।

## कब उपयोग न करें

- जब नए पथ के ऐसे दुष्प्रभाव हैं जिन्हें आप दबा नहीं सकते, जैसे cards charge करना, messages भेजना, या dry-run mode के बिना record सिस्टमों में लिखना।
- जब caller अतिरिक्त load वहन नहीं कर सकता। एक dark launch वास्तविक क्षमता खर्च करता है; एक संतृप्त सर्विस पर यह वही outage पैदा कर सकता है जिसे रोकने के लिए यह था।
- जब आपको सीखना है कि उपयोगकर्ता कैसे प्रतिक्रिया करते हैं। कोई एक dark सुविधा नहीं देखता, इसलिए उसके लिए [A/B टेस्टिंग](../a-b-टेस्टिंग/) या एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) उपयोग करें।
- जब आप application कोड छुए बिना एक जैसे inputs के विरुद्ध एक मौजूदा सर्विस का पूरा नया संस्करण परखना चाहते हैं। [ट्रैफ़िक मिररिंग](../ट्रैफ़िक-मिररिंग/) यह infrastructure परत पर करता है।
- जब शामिल डेटा अभी कानूनी रूप से नए घटक को नहीं भेजा जा सकता, उदाहरण के लिए एक नया vendor जिसने गोपनीयता समीक्षा पास नहीं की।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| वास्तविक traffic और वास्तविक डेटा के साथ load, latency, और त्रुटियाँ सत्यापित करता है | ऐसे काम के लिए production क्षमता उपभोग करता है जिसके परिणाम फेंक दिए जाते हैं |
| उपयोगकर्ता कुछ नहीं देखते, इसलिए एक विफलता उनके लिए अदृश्य है | दुष्प्रभावों को सावधानी से अक्षम करना होगा वरना वे वास्तविक दुनिया में रिसते हैं |
| एक toggle के ज़रिए ramp और kill switch | अस्थायी कोड और toggles जोड़ता है जिन्हें बाद में हटाना होगा |
| deployment को सार्वजनिक launch से अलग करता है | केवल सिस्टम व्यवहार मापता है, उपयोगकर्ता व्यवहार नहीं |
| पुराने और नए तर्क के बीच परिणाम तुलना सक्षम करता है | पृष्ठभूमि काम फिर भी connection pools जैसे साझा संसाधनों को समाप्त कर सकता है |

केंद्रीय तनाव यथार्थवाद और सुरक्षा के बीच है। dark पथ जितनी ईमानदारी से वह प्रतिबिंबित करता है जो live सुविधा करेगी, उतना अधिक आप सीखते हैं, और साझा संसाधनों या दुष्प्रभावों के ज़रिए वास्तविक उपयोगकर्ताओं को प्रभावित करने के उतने अधिक अवसर इसके पास हैं। reads और load पर यथार्थवाद बढ़ाएँ, और writes पर इसे अस्वीकार करें: वास्तविक queries वास्तविक मात्रा में चलाएँ, लेकिन launch तक हर बाहरी रूप से दृश्य प्रभाव को एक no-op बनाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **संसाधन अलग करें।** dark client को अपना connection pool या concurrency सीमा दें ([बल्कहेड](../बल्कहेड/) देखें) ताकि एक धीमी नई सर्विस live पथ को भूखा न रख सके।
- **नमूना लें, फिर ramp करें।** 1 प्रतिशत से शुरू करें, dark पथ के साथ-साथ caller की अपनी latency देखें, और चरणों में बढ़ाएँ। toggle आपका kill switch है।
- **तर्क बदलते समय परिणामों की तुलना करें।** मौजूदा व्यवहार के एक नए कार्यान्वयन के लिए, दोनों चलाएँ, पुराना परिणाम लौटाएँ, और बेमेल log करें। GitHub की open source Scientist library ठीक इसी विचार के इर्द-गिर्द बनी है।
- **dark परिणामों को analytics से बाहर रखें।** dark traffic को tag करें ताकि dashboards, billing, और machine-learning प्रशिक्षण डेटा इसे वास्तविक न गिनें।
- **सफ़ाई की योजना बनाएँ।** launch के बाद, dark wrapper और toggle हटाएँ। Pete Hodgson के वर्गीकरण में dark-launch toggles अल्पकालिक release toggles हैं, और बासी वाले मृत कोड बन जाते हैं।
- **caller पर नज़र रखें।** एक dark launch का मुख्य जोखिम नई सर्विस का विफल होना नहीं; यह अतिरिक्त काम के कारण पुरानी सर्विस का धीमा होना है।

## ज्ञात उपयोग

- फ़ेसबुक engineers ने 2008 में Facebook Chat के dark launch का वर्णन किया: chat interface दृश्य होने से पहले chat back end को मौजूदा उपयोगकर्ताओं के पृष्ठों से वास्तविक traffic मिला।
- गिटहब की Scientist library (Ruby, दूसरी भाषाओं में ports के साथ) production में मौजूदा पथ के साथ एक उम्मीदवार कोड पथ चलाती है और बेमेल रिपोर्ट करती है, refactorings के लिए एक dark launch।
- लॉन्चडार्कली और अनलीश जैसे सुविधा प्रबंधन products, और ओपनफ़ीचर जैसे खुले मानक, वे sampling toggles प्रदान करते हैं जिन पर dark launches निर्भर हैं।

## संबंधित पैटर्न

- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): वह तंत्र जो नियंत्रित करता है कि dark पथ चलता है या नहीं और किस दर पर।
- [ट्रैफ़िक मिररिंग](../ट्रैफ़िक-मिररिंग/): infrastructure-स्तरीय समकक्ष, पूरे अनुरोधों को एक अलग deployment पर copy करता।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): एक dark launch के बाद का अगला क़दम, जब कुछ उपयोगकर्ता परिणाम देखते हैं।
- [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/): वह seam प्रस्तुत करता है जहाँ पुराने और नए कार्यान्वयन साथ-साथ चल सकते हैं।
- [बल्कहेड](../बल्कहेड/): dark पथ के संसाधन उपयोग को live पथ को हानि पहुँचाने से रोकता है।
- [एप्लिकेशन मेट्रिक्स](../एप्लिकेशन-मेट्रिक्स/): जो आप वास्तव में एक dark launch से सीखते हैं।
- [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/): dark launching अधूरी सुविधाओं को निरंतर merge और deploy होने देता है।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): व्यापक प्रथा जो deployment को release से अलग करती है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “DarkLaunching”, martinfowler.com, 2020। <https://martinfowler.com/bliki/DarkLaunching.html>
- Pete Hodgson, “Feature Toggles (aka Feature Flags)”, martinfowler.com, 2017। <https://martinfowler.com/articles/feature-toggles.html>
- Eugene Letuchy, “Facebook Chat”, Facebook Engineering note, 2008।
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010। <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Gene Kim, Jez Humble, Patrick Debois, John Willis, और Nicole Forsgren, *The DevOps Handbook*, दूसरा संस्करण, IT Revolution, 2021। dark launches पर एक कम-जोखिम release तकनीक के रूप में चर्चा करती है। <https://itrevolution.com/product/the-devops-handbook-second-edition/>
- GitHub, Scientist: “A Ruby library for carefully refactoring critical paths”। <https://github.com/github/scientist>
- Wikipedia, “Feature toggle”। <https://en.wikipedia.org/wiki/Feature_toggle>
