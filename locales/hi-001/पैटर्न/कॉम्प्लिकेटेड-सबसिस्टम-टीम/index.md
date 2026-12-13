---
title: कॉम्प्लिकेटेड-सबसिस्टम टीम
slug: कॉम्प्लिकेटेड-सबसिस्टम-टीम
category: organizational
kind: pattern
summary: एक टीम जो सिस्टम के एक ऐसे हिस्से की स्वामी है जिसे गहरे विशेषज्ञ ज्ञान की ज़रूरत है, इसे एक सरल interface के ज़रिए उजागर करती है ताकि stream-aligned टीमें इसमें महारत हासिल किए बिना इसका उपयोग कर सकें।
aliases:
  - कॉम्प्लिकेटेड-सबसिस्टम टीम
  - जटिल उपप्रणाली टीम
  - विशेषज्ञ घटक टीम
  - Complicated-Subsystem Team
  - Specialist Component Team
tags:
  - organization
  - team-topology
  - specialization
  - ownership
related:
  - स्ट्रीम-अलाइन्ड-टीम
  - प्लेटफ़ॉर्म-टीम
  - एनेबलिंग-टीम
  - कोर-डोमेन
  - बाउंडेड-कॉन्टेक्स्ट
  - एंटी-करप्शन-लेयर
  - इनवर्स-कॉनवे-मैन्यूवर
---
# कॉम्प्लिकेटेड-सबसिस्टम टीम

## सारांश

एक complicated-subsystem टीम एक ऐसे घटक की स्वामी है जिसकी आंतरिक कार्यप्रणाली को दुर्लभ, विशेषज्ञ विशेषज्ञता चाहिए: एक pricing अनुकूलन engine, एक video codec, एक fraud-detection मॉडल, एक tax गणना engine, एक real-time trading algorithm। यह उस जटिलता को एक स्पष्ट interface के पीछे छिपाती है। stream-aligned टीमें subsystem को एक सर्विस के रूप में उपयोग करती हैं, जो विशेषज्ञ ज्ञान को उनके पहले से भरे दिमाग़ों से बाहर रखता है।

## अन्य नाम

विशेषज्ञ घटक टीम (Specialist component team)। नाम Matthew Skelton और Manuel Pais की *Team Topologies* से आता है। यह जानबूझकर एक संकीर्ण प्रकार की component टीम है: संकीर्णता ही मुद्दा है।

## उद्देश्य

सिस्टम के एक वास्तव में जटिल हिस्से को विशेषज्ञों के एक छोटे समूह के साथ अलग करके जो इसकी गहराई से स्वामी हो सके, और इसे एक स्थिर, सरल interface के ज़रिए बाकी सिस्टम से जोड़कर stream-aligned टीमों पर [cognitive load](https://en.wikipedia.org/wiki/Cognitive_load) घटाएँ।

## समस्या

एक grocery delivery कंपनी में ordering, dispatch, और driver अनुभव के लिए stream-aligned टीमें हैं। dispatch को routes चाहिए: आज के orders, drivers, vans, और delivery windows को देखते हुए, कौन सी van कहाँ जाती है, किस क्रम में? वह time windows के साथ एक vehicle routing समस्या है, एक कठिन अनुकूलन समस्या। अच्छे समाधानों को operations research विशेषज्ञता, सावधान benchmarking, और निरंतर tuning चाहिए।

शुरू में dispatch टीम बाकी सब के साथ routing की स्वामी है: drivers सौंपना, ग्राहकों को सूचित करना, विफल deliveries संभालना। यह एक operations research विशेषज्ञ की भर्ती करती है। विशेषज्ञ एक solver बनाते हैं जो काम करता है, लेकिन टीम पर कोई और इसे नहीं समझता। टीम की sprint योजना ग्राहक-सामने सुविधाओं और एक अलग लय पर चलने वाले solver अनुसंधान के बीच बँटी है। जब विशेषज्ञ छुट्टी पर जाते हैं, एक solver bug एक सप्ताह के लिए सभी route बदलावों को रोक देता है। जब विशेषज्ञ जाते हैं, टीम solver को जमा देती है, और व्यवसाय बढ़ने के साथ route गुणवत्ता धीरे-धीरे गिरती है।

विपरीत कदम भी लुभावना है: हर तकनीकी परत को अपनी component टीम में बाँटें। वह handoff-भारी संगठन फिर से बनाता है जिसे stream-aligned टीमों को बदलना था। समस्या बाकी सब को खंडित किए बिना कठिन चीज़ को अलग करना है।

## संदर्भ और प्रभावी कारक

- **कुछ ज्ञान गहरा और दुर्लभ है।** गणित, signal processing, machine learning, नियामक गणना, और real-time सिस्टमों में महारत हासिल करने में वर्षों लगते हैं।
- **stream-aligned टीमों का संज्ञानात्मक भार सीमित है।** पहले से एक व्यावसायिक धारा की स्वामी टीम में एक विशेषज्ञ domain जोड़ना इसे अतिभारित करता है।
- **विशेषज्ञों को साथी चाहिए।** एक feature टीम के अंदर एक अकेले विशेषज्ञ के पास उनके काम की समीक्षा करने वाला कोई नहीं होता और वे विफलता का एक अकेला बिंदु हैं।
- **विशेषज्ञ काम की एक अलग लय है।** अनुसंधान और benchmarking feature sprints में सफ़ाई से फ़िट नहीं होते।
- **हर अतिरिक्त टीम एक सीमा जोड़ती है।** हर नई टीम handoffs और interfaces बनाती है, इसलिए विशेषज्ञ टीमें दुर्लभ और उचित होनी चाहिए।
- **interfaces सरल रहने चाहिए।** एक subsystem जिसे बुलाने के लिए गहरा ज्ञान चाहिए उसने किसी का भार नहीं घटाया।

## समाधान

विशेषज्ञों की एक छोटी टीम बनाएँ जो जटिल हिस्से की शुरू से अंत तक स्वामी हो, और उनके मुख्य उत्पाद को एक सरल, स्थिर interface बनाएँ।

- **इसे जटिलता से उचित ठहराएँ, पुन: उपयोग से नहीं।** टीम का कारण यह है कि subsystem को विशेषज्ञ ज्ञान चाहिए। साझा, सामान्य infrastructure [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) का है। केवल पुन: प्रयोज्य कोड एक complicated-subsystem टीम को उचित नहीं ठहराता।
- **इसे एक सर्विस के रूप में उजागर करें।** stream-aligned टीमें subsystem का एक API या library के ज़रिए, X-as-a-Service परस्पर क्रिया मोड में उपभोग करती हैं। उन्हें यह जानने की ज़रूरत नहीं कि solver, मॉडल, या engine कैसे काम करता है।
- **interface बनते समय सहयोग करें।** शुरू में, विशेषज्ञ टीम और मुख्य उपभोक्ता टीम सही inputs, outputs, और विफलता व्यवहार खोजने के लिए निकटता से काम करती हैं (सहयोग मोड)। फिर वे X-as-a-Service पर स्विच करती हैं।
- **टीम को छोटा और केंद्रित रखें।** प्रति टीम एक subsystem। अगर टीम असंबंधित घटक जमा करना शुरू करती है, तो यह एक सामान्य component टीम में बदल रही है।
- **संचालन का भी स्वामित्व रखें।** टीम अपने subsystem को production में चलाती है, अपने service level objectives के साथ।

प्रतिभागी हैं:

- **Complicated-subsystem टीम**: विशेषज्ञ जो subsystem के स्वामी हैं।
- **Subsystem**: जटिल घटक, जैसे एक solver, मॉडल, या engine।
- **Interface**: एक छोटा, प्रलेखित, versioned अनुबंध जो जटिलता छिपाता है।
- **उपभोक्ता stream-aligned टीमें**: एक या अधिक टीमें जो अपनी धाराएँ वितरित करने के लिए subsystem उपयोग करती हैं।

## संरचना

```mermaid
flowchart LR
    subgraph Dispatch[Dispatch stream-aligned team]
        DS[Dispatch service]
        FB[Fallback: nearest-neighbor heuristic]
    end
    subgraph Routing[Routing complicated-subsystem team]
        API[Route planning API v2]
        SOLVER[VRP solver, tuning, benchmarks]
    end
    DS -- X-as-a-Service --> API
    API --> SOLVER
    DS -. on timeout .-> FB
    DE[Driver experience team] -- X-as-a-Service --> API
```

dispatch टीम orders, vans, और time windows के साथ एक छोटा API बुलाती है, और routes प्राप्त करती है। API के पीछे, routing टीम solver, इसकी tuning, और इसके benchmarks की स्वामी है। driver अनुभव टीम एक driver के देर होने पर एक अकेले route की फिर से योजना बनाने के लिए वही API उपयोग करती है। अगर solver बहुत धीमा है, dispatch एक सरल heuristic पर वापस जाती है जिसकी यह स्वामी है, इसलिए subsystem महत्वपूर्ण है लेकिन विफलता का एक अकेला बिंदु नहीं।

## उदाहरण

interface वह जगह है जहाँ यह पैटर्न जीता या मरता है। यहाँ routing टीम का प्रकाशित अनुबंध और client है। ध्यान दें कि interface क्या उजागर नहीं करता: solver विकल्प, खोज parameters, दूरी matrices। यह व्यावसायिक अवधारणाएँ स्वीकार करता है और व्यावसायिक अवधारणाएँ लौटाता है।

```typescript
// @acme/route-planning: published by the routing team.
export interface Stop {
  orderId: string;
  location: { lat: number; lng: number };
  window: { from: string; to: string }; // ISO timestamps
  serviceMinutes: number;
}

export interface Vehicle {
  vehicleId: string;
  depot: { lat: number; lng: number };
  capacityCrates: number;
  shift: { from: string; to: string };
}

export interface PlanRequest {
  stops: Stop[];
  vehicles: Vehicle[];
  crates: Record<string, number>; // orderId -> crate count
  deadlineMs: number;             // how long the caller is willing to wait
}

export interface PlannedRoute {
  vehicleId: string;
  orderIds: string[]; // in visiting order
  etas: string[];
  totalKm: number;
}

export interface PlanResult {
  routes: PlannedRoute[];
  unassigned: string[];
  quality: "optimal" | "good" | "best-effort";
}

export class RoutePlanningClient {
  constructor(private readonly baseUrl: string) {}

  async plan(request: PlanRequest): Promise<PlanResult> {
    const response = await fetch(`${this.baseUrl}/v2/plans`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      // Leave the solver the time the caller asked for, plus network slack.
      signal: AbortSignal.timeout(request.deadlineMs + 500),
    });
    if (response.status === 422) {
      const { problems } = (await response.json()) as { problems: string[] };
      throw new RangeError(`Unplannable request: ${problems.join("; ")}`);
    }
    if (!response.ok) throw new Error(`Route planning failed: HTTP ${response.status}`);
    return (await response.json()) as PlanResult;
  }
}
```

dispatch टीम इसे vehicle routing algorithms के किसी ज्ञान के बिना उपयोग करती है। यह अपने fallback की स्वामी है, क्योंकि routing अनुपलब्ध होने पर क्या करना है यह एक dispatch निर्णय है, routing निर्णय नहीं।

```typescript
// dispatch-service/planDay.ts: owned by the dispatch team.
import { RoutePlanningClient, type PlanRequest, type PlanResult, type Stop, type Vehicle } from "@acme/route-planning";

const routing = new RoutePlanningClient("https://route-planning.internal.example.com");

export async function planDay(stops: Stop[], vehicles: Vehicle[], crates: Record<string, number>): Promise<PlanResult> {
  const request: PlanRequest = { stops, vehicles, crates, deadlineMs: 20_000 };
  try {
    return await routing.plan(request);
  } catch (error) {
    if (error instanceof RangeError) throw error; // bad input: fix it, do not hide it
    console.warn("route planning unavailable, using nearest-neighbor fallback", error);
    return nearestNeighborFallback(stops, vehicles);
  }
}

function nearestNeighborFallback(stops: Stop[], vehicles: Vehicle[]): PlanResult {
  // Deliberately simple: round-robin stops sorted by window start. Good enough for a bad day.
  const sorted = [...stops].sort((a, b) => a.window.from.localeCompare(b.window.from));
  const routes = vehicles.map((v) => ({ vehicleId: v.vehicleId, orderIds: [] as string[], etas: [] as string[], totalKm: 0 }));
  if (routes.length === 0) return { routes: [], unassigned: stops.map((s) => s.orderId), quality: "best-effort" };
  sorted.forEach((stop, i) => {
    const route = routes[i % routes.length];
    route.orderIds.push(stop.orderId);
    route.etas.push(stop.window.from);
  });
  return { routes, unassigned: [], quality: "best-effort" };
}
```

यह विभाजन हर टीम को ध्यान केंद्रित करने देता है। routing टीम dispatch में किसी बदलाव के बिना अपना solver बदल सकती है, traffic डेटा जोड़ सकती है, या ईंधन उपयोग के लिए tune कर सकती है, जब तक अनुबंध टिका रहे। dispatch टीम metaheuristics के बारे में सीखे बिना फिर से डिज़ाइन कर सकती है कि drivers कैसे सौंपे जाते हैं। `quality` field और `deadlineMs` parameter एकमात्र जगहें हैं जहाँ solver की प्रकृति रिसती है, और दोनों उपभोक्ता की परवाह वाले शब्दों में व्यक्त हैं।

## कब उपयोग करें

- एक घटक को ऐसी विशेषज्ञता चाहिए जो अधिकांश engineers के पास नहीं और वे काम पर उचित रूप से नहीं सीख सकते, जैसे गणितीय अनुकूलन, machine learning मॉडल, audio या video processing, cryptography, या जटिल नियामक गणना।
- विशेषज्ञ काम एक stream-aligned टीम को अतिभारित कर रहा है या इसकी धारा को धीमा कर रहा है।
- एक या दो विशेषज्ञ feature टीमों के अंदर अलग-थलग हैं और विफलता के अकेले बिंदु बन गए हैं।
- subsystem को एक ऐसे interface के पीछे छिपाया जा सकता है जो इसके कार्यान्वयन से कहीं सरल है।
- subsystem इसे उपयोग करने वाली धाराओं से एक अलग लय पर बदलता है, उदाहरण के लिए अनुसंधान और benchmarking चक्रों के ज़रिए।

## कब उपयोग न करें

- घटक केवल साझा या पुन: प्रयोज्य है, जटिल नहीं। साझा infrastructure एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) का है; साझा libraries किसी भी टीम की हो सकती हैं।
- आप प्रति तकनीकी परत एक टीम चाहते हैं (एक database टीम, एक frontend टीम)। वह handoffs फिर से प्रस्तुत करता है और इस पैटर्न का विपरीत है।
- विशेषज्ञ ज्ञान stream-aligned टीमों को हफ़्तों में सिखाया जा सकता है। एक [एनेबलिंग टीम](../एनेबलिंग-टीम/) सस्ती है और एक नई सीमा से बचाती है।
- subsystem का interface सरल नहीं बनाया जा सकता, इसलिए हर उपभोक्ता को अभी भी internals समझने होंगे। पहले सीमा पर पुनर्विचार करें।
- जटिल हिस्सा कंपनी का [कोर डोमेन](../कोर-डोमेन/) है और एक अकेली धारा का है। इसे उस stream-aligned टीम की ज़िम्मेदारी बनाने और टीम में आवश्यक विशेषज्ञों को स्टाफ़ करने पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विशेषज्ञ जटिलता को stream-aligned टीमों से बाहर रखता है | बनाए रखने के लिए एक टीम सीमा और एक interface जोड़ता है |
| विशेषज्ञों को साथी, समीक्षा, और एक स्थायी लय देता है | subsystem बदलावों के लिए उपभोक्ता दूसरी टीम के roadmap पर निर्भर हैं |
| subsystem को एक स्थिर अनुबंध के पीछे स्वतंत्र रूप से विकसित होने देता है | एक सामान्य-उद्देश्य component टीम में भटक सकता है जो बहुत अधिक की स्वामी है |
| प्रमुख-व्यक्ति जोखिम घटाता है | विशेषज्ञ इस बात से संपर्क खो सकते हैं कि subsystem कैसे उपयोग होता है |
| subsystem की गुणवत्ता, प्रदर्शन, और संचालन का स्पष्ट स्वामित्व | स्टाफ़ करना कठिन; विशेषज्ञता परिभाषा से दुर्लभ है |

केंद्रीय तनाव अलगाव और प्रवाह के बीच है। जटिलता को अलग करना stream-aligned टीमों की मदद करता है, लेकिन हर नई टीम सीमा समन्वय जोड़ती है। इस टीम प्रकार का उपयोग कम करें, केवल जहाँ ज्ञान वास्तव में विशेष हो, और interface को इतना सरल रखें कि इसका उपभोग करना इसे समझने से कहीं कम खर्च करे। जब उपभोक्ताओं को हर बदलाव के लिए subsystem टीम के साथ समन्वय करना पड़े, तो सीमा ग़लत जगह है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अनुबंध को व्यावसायिक शब्दों में डिज़ाइन करें।** inputs और outputs ऐसी चीज़ें होनी चाहिए जिन्हें उपभोक्ता पहले से समझते हैं। कार्यान्वयन विवरण केवल तब रिसने दें जब वे उपभोक्ता के लिए मायने रखते हों, और फिर उन्हें उपभोक्ता शब्दों में नाम दें।
- **interface को version करें।** विशेषज्ञ टीमें आंतरिक रूप से तेज़ी से पुनरावृत्ति करती हैं; उपभोक्ताओं को स्थिरता चाहिए। versioned APIs प्रकाशित करें और जानबूझकर अप्रचलित करें।
- **उपभोक्ताओं को अपने fallbacks का स्वामी होने दें।** subsystem टीम नहीं जान सकती कि subsystem अनुपलब्ध होने पर हर धारा को क्या करना चाहिए। [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) जैसे पैटर्न उपभोक्ताओं को subsystem के मॉडल को अपने [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) से बाहर रखने में मदद करते हैं।
- **विशेषज्ञों को उपयोगकर्ताओं के निकट रखें।** कभी-कभी विशेषज्ञों को उपभोक्ता टीमों में घुमाएँ, या उन्हें योजना में शामिल करें, ताकि subsystem वास्तविक समस्याएँ हल करे।
- **सार्वजनिक रूप से benchmark करें।** गुणवत्ता metrics (route लंबाई, मॉडल precision, गणना सटीकता) प्रकाशित करें ताकि उपभोक्ता subsystem को सुधरते देख सकें और regressions पकड़ सकें।
- **गिनती पर नज़र रखें।** अगर आपके संगठन में कई complicated-subsystem टीमें हैं, तो उनमें से कुछ संभवतः छद्म वेश में component टीमें हैं।

## ज्ञात उपयोग

- *टीम टोपोलॉजीज़* (2019) complicated-subsystem टीम को चार मूलभूत टीम प्रकारों में से एक के रूप में परिभाषित करती है, video processing codecs, गणितीय मॉडल, real-time trade reconciliation, और face recognition engines जैसे उदाहरणों का हवाला देते हुए।
- मार्टिन फ़ाउलर का *Team Topologies* का 2023 का सारांश इन टीमों को गहरे विशेषज्ञ ज्ञान वाले घटकों को संभालने वाली के रूप में वर्णित करता है।
- product टीमों के लिए prediction APIs (fraud scores, recommendations, माँग पूर्वानुमान) प्रकाशित करने वाली machine learning मॉडल टीमें आमतौर पर इस आकार का पालन करती हैं।

## संबंधित पैटर्न

- [स्ट्रीम-अलाइन्ड टीम](../स्ट्रीम-अलाइन्ड-टीम/): subsystem की उपभोक्ता, जिसका बोझ हल्का करने के लिए यह टीम मौजूद है।
- [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/): stream-aligned टीमों को सेवाएँ भी प्रदान करती है, लेकिन गहरी विशेषज्ञ के बजाय व्यापक, सामान्य क्षमताओं के लिए।
- [एनेबलिंग टीम](../एनेबलिंग-टीम/): सीखने योग्य ज्ञान स्थानांतरित करती है; एक complicated-subsystem टीम ऐसा ज्ञान रखती है जो स्थानांतरित करने के लिए बहुत गहरा है।
- [कोर डोमेन](../कोर-डोमेन/): कभी-कभी जटिल हिस्सा core domain है, जो बदलता है कि आप इसे कैसे स्टाफ़ करते हैं।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): एक subsystem आमतौर पर अपने मॉडल के साथ अपना bounded context बनाता है।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): उपभोक्ताओं को subsystem के आंतरिक मॉडल से बचाता है।
- [इनवर्स कॉनवे मैन्यूवर](../इनवर्स-कॉनवे-मैन्यूवर/): जानबूझकर टीम डिज़ाइन जिसमें यह टीम प्रकार एक विकल्प है।

## संदर्भ और आगे पढ़ने के लिए

- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- Team Topologies, “Key Concepts”। <https://teamtopologies.com/key-concepts>
- Martin Fowler, “Team Topologies”, martinfowler.com, 2023। <https://martinfowler.com/bliki/TeamTopologies.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003।
- Melvin E. Conway, “How Do Committees Invent?”, *Datamation*, अप्रैल 1968। <https://www.melconway.com/Home/Committees_Paper.html>
- David L. Parnas, “On the Criteria to Be Used in Decomposing Systems into Modules”, *Communications of the ACM*, 1972। <https://doi.org/10.1145/361598.361623>
- Wikipedia, “Vehicle routing problem”। <https://en.wikipedia.org/wiki/Vehicle_routing_problem>
