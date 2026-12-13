---
title: केऑस इंजीनियरिंग
slug: केऑस-इंजीनियरिंग
category: testing
kind: pattern
summary: सावधान, नियंत्रित प्रयोग चलाएँ जो एक चलते सिस्टम में वास्तविक-दुनिया विफलताएँ डालते हैं ताकि पता चले कि क्या यह वास्तव में उन्हें झेलता है, इससे पहले कि एक outage आपके लिए पता लगाए।
aliases:
  - केऑस इंजीनियरिंग
  - अव्यवस्था अभियांत्रिकी
  - केऑस टेस्टिंग
  - लचीलापन प्रयोग
  - Chaos Engineering
  - Chaos Testing
  - Resilience Experimentation
tags:
  - resilience
  - production-testing
  - fault-injection
  - site-reliability-engineering
related:
  - गेम-डे
  - सर्विस-लेवल-ऑब्जेक्टिव
  - सर्किट-ब्रेकर
  - फ़ॉलबैक
  - टाइमआउट
  - ग्रेसफ़ुल-डिग्रेडेशन
  - सर्विस-वर्चुअलाइज़ेशन
  - कैनरी-रिलीज़
---
# केऑस इंजीनियरिंग

## सारांश

chaos engineering एक सिस्टम पर प्रयोग करने का अनुशासन है ताकि यह आत्मविश्वास बने कि यह production में अशांत परिस्थितियों को झेल सकता है। आप मापने योग्य शब्दों में परिभाषित करते हैं कि “सामान्य” कैसा दिखता है, एक परिकल्पना बनाते हैं कि कोई विफलता होने के दौरान सामान्य जारी रहेगा, उस विफलता को वास्तविक सिस्टम के एक छोटे, नियंत्रित टुकड़े में डालते हैं, और एक अंतर देखते हैं। एक अंतर एक कमज़ोरी है जो आपने रात 3 बजे के बजाय अपने schedule पर पाई।

## अन्य नाम

केऑस टेस्टिंग (Chaos testing), लचीलापन प्रयोग (resilience experimentation), और (चीज़ें जान-बूझकर तोड़ने की संकीर्ण तकनीक के लिए) [fault injection](https://en.wikipedia.org/wiki/Fault_injection)। Netflix, जहाँ अभ्यास का नामकरण हुआ, ने Chaos Monkey जैसे व्यक्तिगत उपकरण लोकप्रिय बनाए जिन्हें कभी-कभी पूरा अनुशासन समझ लिया जाता है।

## उद्देश्य

यह देखकर कि वास्तविक सिस्टम यथार्थवादी दोषों के तहत कैसे व्यवहार करता है, प्रणालीगत कमज़ोरियाँ (अनुपस्थित timeouts, अपरीक्षित fallbacks, छिपी निर्भरताएँ, retry तूफ़ान, क्षमता खाइयाँ) सामने लाएँ, जबकि उपयोगकर्ताओं पर प्रभाव सीमित रखें।

## समस्या

आपके storefront ने वह सब किया है जो लचीलापन साहित्य सुझाता है। product पृष्ठ recommendations सर्विस को एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) के ज़रिए एक [टाइमआउट](../टाइमआउट/) और एक [फ़ॉलबैक](../फ़ॉलबैक/) के साथ बुलाता है जो व्यक्तिगत चयनों के बजाय best-sellers दिखाता है। कोड की समीक्षा हुई, unit tests पास होते हैं, और एक अनुकरणित धीमी निर्भरता के साथ एक integration test पुष्टि करता है कि fallback चलता है।

फिर recommendations सर्विस production में वास्तव में ख़राब होती है। पता चलता है कि कोड में timeout 800 milliseconds है, लेकिन एक service mesh sidecar timed-out कॉलों को तीन बार retry करता है, इसलिए हर पृष्ठ तीन सेकंड से काफ़ी अधिक प्रतीक्षा करता है। breaker कभी नहीं खुलता क्योंकि sidecar विफलताओं को छिपाता है। fallback best-sellers एक cache से पढ़ता है जो, पता चलता है, स्वयं recommendations सर्विस द्वारा गर्म किया जाता है। पृष्ठ latency चढ़ती है, web परत का thread pool संतृप्त होता है, और checkout, जो वह pool साझा करता है, इसके साथ गिर जाता है।

हर व्यक्तिगत घटक ने डिज़ाइन के अनुसार व्यवहार किया। विफलता उनके बीच की अंतःक्रियाओं में, कोड के बाहर configuration में, और एक ऐसी निर्भरता में रहती थी जिसे किसी ने आरेख पर नहीं बनाया था। अलगाव में चलने वाला कोई test इसे नहीं खोज सकता था, क्योंकि जो विफल हुआ वह समग्र सिस्टम था, वास्तविक traffic के तहत, वास्तविक वातावरण में।

## संदर्भ और प्रभावी कारक

- **जटिल सिस्टम उभरते तरीक़ों से विफल होते हैं।** एक वितरित सिस्टम में, व्यवहार सर्विसों, infrastructure, configuration, और load की परस्पर क्रिया पर निर्भर है। एक बार में एक घटक के बारे में तर्क करना इसे चूकता है।
- **production अलग है।** production में traffic मिश्रण, डेटा मात्रा, network topology, sidecars, और autoscaling नीतियाँ शायद ही कभी staging से मेल खाती हैं।
- **प्रयोगों की कुछ लागत है।** एक live सिस्टम में विफलता डालना वास्तविक उपयोगकर्ता प्रभाव का जोखिम लेता है, और उस जोखिम को सीमित होना चाहिए।
- **आत्मविश्वास को प्रमाण चाहिए।** “हमारे पास एक fallback है” एक विश्वास है; “हमने 5% traffic के लिए recommendations काट दीं और conversion नहीं हिला” प्रमाण है।
- **संगठन जान-बूझकर चीज़ें तोड़ने का विरोध करते हैं।** भरोसे, सुरक्षा उपायों, और नेतृत्व समर्थन के बिना, प्रयोग पहले डर के बाद रद्द हो जाते हैं।
- **दोष जल्दी खोजना सस्ता है।** engineers की निगरानी में एक नियोजित प्रयोग में मिली कमज़ोरी की लागत एक peak-traffic घटना के दौरान मिली उसी कमज़ोरी से कहीं कम है।

## समाधान

लचीलेपन को एक अनुभवजन्य प्रश्न मानें और इसका उत्तर [scientific method](https://en.wikipedia.org/wiki/Scientific_method) से दें। Principles of Chaos Engineering loop का वर्णन करते हैं:

1. **steady state परिभाषित करें** एक मापने योग्य output के रूप में जो उपयोगकर्ता अनुभव दर्शाता है, जैसे प्रति मिनट orders, सफल checkout दर, या p99 पृष्ठ latency। CPU graphs के बजाय व्यावसायिक-स्तर metrics को प्राथमिकता दें।
2. **परिकल्पना करें** कि steady state एक नियंत्रण समूह और एक प्रायोगिक समूह दोनों में जारी रहेगी।
3. **variables डालें** जो वास्तविक-दुनिया घटनाएँ दर्शाते हैं: instance समाप्ति, जोड़ी latency, गिरे packets, त्रुटियाँ लौटाती एक निर्भरता, एक region का अँधेरा होना, एक घड़ी विचलन, एक भरी disk।
4. **परिकल्पना को खंडित करने का प्रयास करें** प्रायोगिक समूह की नियंत्रण समूह से तुलना करके।

अभ्यास सुरक्षा उपाय जोड़ता है जो loop को वास्तविक सिस्टमों पर चलाने के लिए पर्याप्त सुरक्षित बनाते हैं:

- **blast radius न्यूनतम करें।** traffic के एक छोटे अंश, एक instance, या आंतरिक उपयोगकर्ताओं से शुरू करें, और केवल आत्मविश्वास बढ़ने पर विस्तार करें।
- **abort शर्तें पहले से परिभाषित करें।** अगर आपके [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) से जुड़ी एक त्रुटि दर या latency सीमा पार होती है, तो तुरंत और स्वचालित रूप से डालना बंद करें।
- **अंततः production में चलाएँ।** स्पष्ट समस्याएँ निकालने के लिए staging में शुरू करें, लेकिन पहचानें कि सबसे मूल्यवान खोजें वास्तविक वातावरण से आती हैं।
- **स्वचालित करें और दोहराएँ।** सिस्टम बदलने के साथ एक बार का प्रयोग पुराना हो जाता है। निरंतर प्रयोग लचीलेपन में regressions उसी तरह पकड़ते हैं जैसे tests व्यवहार में regressions पकड़ते हैं।

प्रतिभागी हैं:

- **प्रयोग परिभाषा**: परिकल्पना, steady-state metric, दोष, लक्ष्य दायरा, अवधि, और abort शर्तें।
- **Fault injector**: वह तंत्र जो विफलता का कारण बनता है, infrastructure स्तर पर (instances समाप्त करना, network latency जोड़ना) या application स्तर पर (एक अनुरोध-दायरे वाला hook जो कॉलों को देरी या विफल करता है)।
- **Steady-state probe**: नियंत्रण और प्रायोगिक समूहों के लिए metrics query करता है।
- **प्रयोग controller**: दोष शुरू करता है, probe देखता है, उल्लंघन पर abort करता है, अंत में दोष रोकता है, और परिणाम दर्ज करता है।
- **मनुष्य**: वह टीम जो प्रयोग डिज़ाइन करती है, इसे देखती है, और खोजों को सुधारों में बदलती है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Experiment controller
    participant M as Metrics
    participant F as Fault injector
    participant S as Production system
    C->>M: Measure steady state (control and experiment groups)
    C->>F: Enable fault for experiment group only
    F->>S: Inject latency or errors in a small slice
    loop Every few seconds until duration ends
        C->>M: Compare experiment group to control
        alt Abort condition breached
            C->>F: Disable fault immediately
        end
    end
    C->>F: Disable fault
    C->>C: Record result, confirm or refute hypothesis
```

controller कभी एक अकेले snapshot पर भरोसा नहीं करता। यह प्रायोगिक समूह की उसी समय उसी traffic से लिए एक नियंत्रण समूह से तुलना करता है, ताकि एक सामान्य दैनिक गिरावट को दोष का प्रभाव न समझा जाए। दोष हमेशा पलटने योग्य और हमेशा दायरे में होता है, और abort पथ प्रयोग चलने से पहले परखा जाता है।

## उदाहरण

infrastructure-स्तर दोष (instances समाप्त करना, network latency जोड़ना) आमतौर पर platform उपकरणों द्वारा डाले जाते हैं और configuration में वर्णित होते हैं। यहाँ दिखाया application-पक्ष टुकड़ा एक अनुरोध-दायरे वाला fault hook है, जो आपको traffic के एक सटीक समूह को लक्षित करने देता है, और एक छोटा controller जो स्वचालित abort के साथ एक प्रयोग चलाता है।

```typescript
export type Fault =
  | { kind: "latency"; dependency: string; delayMs: number }
  | { kind: "error"; dependency: string; status: number };

export interface ActiveExperiment {
  id: string;
  fault: Fault;
  cohortPercent: number; // share of requests in the experiment group
  endsAt: number;
}

// Shared registry, updated by the controller (for example through a config service).
export const faultRegistry = { active: undefined as ActiveExperiment | undefined };

function inCohort(requestId: string, percent: number): boolean {
  let hash = 0;
  for (const ch of requestId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return hash % 10_000 < percent * 100;
}

export class FaultInjectedError extends Error {
  constructor(public readonly status: number, dependency: string) {
    super(`chaos experiment: injected ${status} for ${dependency}`);
  }
}

// Wraps every outbound call to a named dependency.
export async function withFaults<T>(dependency: string, requestId: string, call: () => Promise<T>): Promise<T> {
  const exp = faultRegistry.active;
  if (exp && exp.fault.dependency === dependency && Date.now() < exp.endsAt && inCohort(requestId, exp.cohortPercent)) {
    const { fault } = exp;
    if (fault.kind === "error") throw new FaultInjectedError(fault.status, dependency);
    const delayMs = fault.delayMs;
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return call();
}
```

product पृष्ठ अपनी वास्तविक कॉल के इर्द-गिर्द hook उपयोग करता है। और कुछ नहीं बदलता, इसलिए प्रयोग production जैसे ही timeout, breaker, और fallback का अभ्यास करता है।

```typescript
interface Product { sku: string; name: string }

async function recommendationsFor(customerId: string, requestId: string): Promise<Product[]> {
  try {
    return await withFaults("recommendations", requestId, async () => {
      const res = await fetch(`https://recs.internal.example.com/v1/customers/${customerId}/picks`, {
        signal: AbortSignal.timeout(800),
      });
      if (!res.ok) throw new Error(`recommendations returned ${res.status}`);
      return (await res.json()) as Product[];
    });
  } catch {
    return bestSellersFromLocalCache(); // fallback that must not depend on recommendations
  }
}

declare function bestSellersFromLocalCache(): Product[];
```

controller परिकल्पना को कोड में बदलता है: समूहों के बीच checkout सफलता की तुलना करें, abort करें जब प्रायोगिक समूह नियंत्रण से एक सहमत अंतर से अधिक नीचे गिरे।

```typescript
interface CohortMetrics { checkoutSuccessRate: number; p99LatencyMs: number; requests: number }

interface MetricsProbe {
  sample(experimentId: string, windowSeconds: number): Promise<{ control: CohortMetrics; experiment: CohortMetrics }>;
}

interface ExperimentPlan {
  id: string;
  hypothesis: string;
  fault: Fault;
  cohortPercent: number;
  durationMs: number;
  maxSuccessRateDrop: number; // abort if experiment is this far below control, for example 0.01
  maxP99LatencyMs: number;
  minRequests: number;        // do not judge on too little traffic
}

type Outcome = "hypothesis-held" | "hypothesis-refuted" | "aborted";

export async function runExperiment(plan: ExperimentPlan, probe: MetricsProbe, log = console.log): Promise<Outcome> {
  const endsAt = Date.now() + plan.durationMs;
  faultRegistry.active = { id: plan.id, fault: plan.fault, cohortPercent: plan.cohortPercent, endsAt };
  log(`[${plan.id}] started: ${plan.hypothesis}`);
  let worstDrop = 0;
  try {
    while (Date.now() < endsAt) {
      await new Promise((r) => setTimeout(r, 10_000));
      const { control, experiment } = await probe.sample(plan.id, 60);
      if (experiment.requests < plan.minRequests) continue;
      const drop = control.checkoutSuccessRate - experiment.checkoutSuccessRate;
      worstDrop = Math.max(worstDrop, drop);
      log(`[${plan.id}] drop=${drop.toFixed(4)} p99=${experiment.p99LatencyMs}ms`);
      // Abort early on a clear breach; a smaller drop just refutes the hypothesis.
      if (drop > plan.maxSuccessRateDrop * 2 || experiment.p99LatencyMs > plan.maxP99LatencyMs) {
        log(`[${plan.id}] abort condition breached, stopping`);
        return "aborted";
      }
    }
    return worstDrop > plan.maxSuccessRateDrop ? "hypothesis-refuted" : "hypothesis-held";
  } finally {
    faultRegistry.active = undefined; // always remove the fault, whatever happened
    log(`[${plan.id}] fault removed`);
  }
}

const outcome = await runExperiment(
  {
    id: "recs-latency-2026-12",
    hypothesis: "Checkout success is unaffected when recommendations add 3 s of latency for 2% of requests",
    fault: { kind: "latency", dependency: "recommendations", delayMs: 3_000 },
    cohortPercent: 2,
    durationMs: 15 * 60_000,
    maxSuccessRateDrop: 0.005,
    maxP99LatencyMs: 2_500,
    minRequests: 500,
  },
  prometheusProbe,
);
console.log(outcome);

declare const prometheusProbe: MetricsProbe;
```

समस्या खंड के storefront के विरुद्ध चलाने पर, यह प्रयोग एक मिनट के भीतर abort होगा: प्रायोगिक समूह की p99 latency 2.5 सेकंड से बहुत आगे कूदती है क्योंकि sidecar retries देरी को कई गुना करते हैं। यह एक सफल प्रयोग है। इसने एक मिनट से कम के लिए 2% traffic को प्रभावित करते हुए कमज़ोरी खोजी, और यह आपको ठीक बताता है कि क्या ठीक करना है: mesh retry नीति को application timeout के साथ संरेखित करें, और fallback को एक ऐसा cache दें जो उस सर्विस पर निर्भर न हो जिसे यह बदलता है।

## कब उपयोग करें

- आपका सिस्टम इतना वितरित है कि विफलताएँ ऐसी अंतःक्रियाओं से उभरती हैं जिनके बारे में आप घटक-दर-घटक तर्क नहीं कर सकते।
- आपने लचीलापन तंत्र (timeouts, breakers, fallbacks, failover, autoscaling) बनाए हैं और प्रमाण चाहते हैं कि वे वास्तविक वातावरण में काम करते हैं।
- आपके पास अच्छी observability है: उपयोगकर्ता अनुभव दर्शाने वाले metrics, ऐसे विभाजित कि आप लगभग वास्तविक समय में समूहों की तुलना कर सकें।
- आपके पास एक घटना इतिहास है जो विफलता के वही वर्ग दोहराते दिखाता है, और आप अगले को खोजना चाहते हैं इससे पहले कि वह आपको खोजे।
- आप एक ज्ञात तनाव घटना (एक बिक्री शिखर, एक region migration) की तैयारी कर रहे हैं और उन विफलता मोड का पूर्वाभ्यास करना चाहते हैं जिनसे आप डरते हैं।
- आपका संगठन पहले से [गेम डे](../गेम-डे/) अभ्यास करता है और सीखने को निरंतर और स्वचालित बनाना चाहता है।

## कब उपयोग न करें

- जब आप पहले से जानते हैं कि सिस्टम गिर जाएगा। पहले ज्ञात कमज़ोरी ठीक करें; एक प्रयोग जो वह पुष्टि करता है जिसकी सब अपेक्षा करते हैं कुछ नहीं सिखाता और उपयोगकर्ताओं को चोट पहुँचाता है।
- जब आप steady state नहीं माप सकते। उपयोगकर्ता-सामने metrics और समूह तुलना के बिना, आप कुछ सीखे बिना चीज़ें तोड़ रहे हैं।
- जब दोष रोकने का आपके पास कोई तेज़, परखा तरीक़ा नहीं। एक दोष जिसे आप सेकंडों में नहीं हटा सकते एक घटना है, एक प्रयोग नहीं।
- मुट्ठी भर निर्भरताओं वाले एक छोटे monolith के लिए, जहाँ [सर्विस वर्चुअलाइज़ेशन](../सर्विस-वर्चुअलाइज़ेशन/) के साथ सामान्य integration tests उन विफलता मोड को कवर करते हैं जो मायने रखते हैं।
- सुरक्षा-महत्वपूर्ण या भारी विनियमित production वातावरणों में जहाँ कोई भी प्रेरित गिरावट अस्वीकार्य है, जब तक कि प्रयोग डिज़ाइन और अनुमोदन इसका स्पष्ट रूप से हिसाब न रखें।
- जब टीम या संगठन इसका समर्थन नहीं करता। एक पहला प्रयोग जो किसी दूसरी टीम के on-call engineer को चौंकाता है कार्यक्रम समाप्त कर सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| ऐसी प्रणालीगत कमज़ोरियाँ खोजता है जिन्हें घटक tests नहीं खोज सकते | जान-बूझकर वास्तविक उपयोगकर्ता प्रभाव का जोखिम लेता है, चाहे कितना भी सीमित |
| लचीलेपन के बारे में धारणाओं के बजाय प्रमाण उत्पन्न करता है | परिपक्व observability और समूह-स्तर metrics चाहिए |
| fallbacks और failover पथों का अभ्यास करता है जो वरना केवल घटनाओं में चलते हैं | अच्छे प्रयोग डिज़ाइन करने के लिए tooling, सुरक्षा उपाय, और engineering समय चाहिए |
| विफलता से टीम की परिचितता बनाता है, घटना प्रतिक्रिया सुधारता है | लापरवाही से लाने पर संगठनात्मक घर्षण और डर बना सकता है |
| निरंतर प्रयोग लचीलापन regressions पकड़ते हैं | एक टिकी परिकल्पना केवल यह सिद्ध करती है कि यह दोष, इस पैमाने पर, आज, झेलने योग्य था |

केंद्रीय तनाव सीखना बनाम जोखिम है। सबसे मूल्यवान प्रयोग production में, यथार्थवादी पैमाने पर, यथार्थवादी दोषों के साथ चलते हैं, जो ठीक वहीं है जहाँ वे सबसे अधिक चोट पहुँचा सकते हैं। chaos engineering इस तनाव को छोटे blast radii, स्वचालित abort शर्तों, नियंत्रण-समूह तुलना, और क्रमिक विस्तार से हल करता है, ताकि आप एक छोटे, स्पष्ट, और सहमत जोखिम के बदले बड़ी मात्रा में सीख ख़रीदें। अगर आप जोखिम को छोटा और स्पष्ट नहीं बना सकते, तो अभी प्रयोग न चलाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **ज्ञात घटनाओं से शुरू करें।** एक दोष वर्ग दोहराएँ जिसने आपको पहले चोट पहुँचाई, पुष्टि करें कि सुधार टिकता है, फिर उन दोषों की ओर बढ़ें जो आपने नहीं देखे।
- **प्रयोगों की घोषणा करें।** प्रकाशित करें कि क्या, कहाँ, और कब चलता है, और dashboards पर टिप्पणी करें। on-call engineers को कभी एक प्रयोग को एक घटना नहीं समझना चाहिए, या उल्टा।
- **पहले abort पथ परखें।** staging में abort शर्त जान-बूझकर ट्रिगर करें और मापें कि दोष को ग़ायब होने में कितना समय लगता है।
- **पूरे hosts के बजाय समूह लक्ष्यीकरण को प्राथमिकता दें** जब आपको सूक्ष्म नियंत्रण चाहिए। एक स्थिर अनुरोध या उपयोगकर्ता पहचानकर्ता द्वारा keyed अनुरोध-स्तर injection सटीक blast radii और साफ़ नियंत्रण समूह देता है।
- **error budget का सम्मान करें।** abort सीमाओं को अपने [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) से जोड़ें और जब error budget लगभग ख़र्च हो जाए तो प्रयोग रोकें।
- **निष्क्रिय होने पर दोष कोड को hot path से बाहर रखें।** hook एक सस्ती जाँच होनी चाहिए जो कुछ नहीं करती जब तक कोई प्रयोग सक्रिय न हो, और इसे आपके control plane के बाहर से सक्रिय करना असंभव होना चाहिए।
- **पड़ोसियों को अलग करें।** एक [गेम डे](../गेम-डे/) एक निर्धारित, लोगों-केंद्रित अभ्यास है जो अक्सर chaos tooling उपयोग करता है; chaos engineering चालू, परिकल्पना-चालित अभ्यास है। [सर्विस वर्चुअलाइज़ेशन](../सर्विस-वर्चुअलाइज़ेशन/) एक test वातावरण में एक निर्भरता अनुकरण में दोष डालता है, जो सस्ता और सुरक्षित है लेकिन केवल-production अंतःक्रियाएँ प्रकट नहीं कर सकता। load testing पूछता है कि सिस्टम कितना traffic ले सकता है; chaos engineering पूछता है कि क्या होता है जब इसके हिस्से टूटते हैं।
- **खोजों को backlog में डालें।** अपनी परिकल्पना का खंडन करने वाला प्रयोग केवल तभी मूल्यवान है जब कोई कमज़ोरी ठीक करे और पुष्टि के लिए प्रयोग फिर से चलाए।

## ज्ञात उपयोग

- नेटफ़्लिक्स ने Chaos Monkey बनाया, जो यादृच्छिक रूप से production instances समाप्त करता है, और बाद में लक्षित, समूह-आधारित प्रयोगों के लिए Simian Army और Chaos Automation Platform (ChAP) बनाए।
- अमेज़न वेब सर्विसेज़ AWS संसाधनों के विरुद्ध नियंत्रित प्रयोग चलाने के लिए AWS Fault Injection Service देती है।
- माइक्रोसॉफ़्ट Azure संसाधनों और virtual machines के विरुद्ध दोष प्रयोगों के लिए Azure Chaos Studio देता है।
- ग्रेमलिन एक वाणिज्यिक केऑस इंजीनियरिंग मंच प्रदान करता है; केऑस मेश (Chaos Mesh) और लिटमसकेऑस (LitmusChaos) कुबेरनेटीज़ के लिए क्लाउड नेटिव कंप्यूटिंग फ़ाउंडेशन की मुक्त-स्रोत परियोजनाएँ हैं।
- गूगल का Disaster Recovery Testing (DiRT) कार्यक्रम पूरी कंपनी में बड़े पैमाने के विफलता अभ्यास चलाता है।

## संबंधित पैटर्न

- [गेम डे](../गेम-डे/): विफलता प्रतिक्रिया का एक नियोजित टीम अभ्यास; chaos engineering इसके पीछे का निरंतर, प्रायोगिक अभ्यास है।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): steady state और abort सीमाएँ परिभाषित करता है।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): प्रयोगों का एक आम विषय; chaos सत्यापित करता है कि यह तब trip करता है जब करना चाहिए।
- [फ़ॉलबैक](../फ़ॉलबैक/): प्रयोग जाँचते हैं कि fallbacks वास्तव में काम करते हैं और विफल निर्भरता साझा नहीं करते।
- [टाइमआउट](../टाइमआउट/): latency injection परतों के पार timeout configuration का सबसे सीधा test है।
- [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/): वह व्यवहार जो एक अच्छी तरह डिज़ाइन किया सिस्टम chaos engineering द्वारा डाले दोषों के तहत दिखाता है।
- [सर्विस वर्चुअलाइज़ेशन](../सर्विस-वर्चुअलाइज़ेशन/): tests में अनुकरणित निर्भरताओं में दोष डालता है, एक सस्ता और सुरक्षित पूरक।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): एक छोटे समूह को बदलाव के सामने लाने और इसकी एक नियंत्रण समूह से तुलना करने का विचार साझा करता है।

## संदर्भ और आगे पढ़ने के लिए

- Ali Basiri, Niosha Behnam, Ruud de Rooij, Lorin Hochstein, Luke Kosewski, Justin Reynolds, और Casey Rosenthal, “Chaos Engineering”, *IEEE Software*, vol. 33, no. 3, 2016।
- “Principles of Chaos Engineering”। <https://principlesofchaos.org/>
- Casey Rosenthal और Nora Jones, *Chaos Engineering: System Resiliency in Practice*, O'Reilly, 2020।
- Jesse Robbins, Kripa Krishnan, John Allspaw, और Tom Limoncelli, “Resilience Engineering: Learning to Embrace Failure”, *ACM Queue*, vol. 10, no. 9, 2012।
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Netflix, Chaos Monkey दस्तावेज़ीकरण। <https://netflix.github.io/chaosmonkey/>
- Microsoft, “What is Azure Chaos Studio?”, Microsoft Learn। <https://learn.microsoft.com/en-us/azure/chaos-studio/chaos-studio-overview>
- Wikipedia, “Chaos engineering”। <https://en.wikipedia.org/wiki/Chaos_engineering>
