---
title: स्टैटिक स्टेबिलिटी
slug: स्टैटिक-स्टेबिलिटी
category: resilience
kind: pattern
summary: एक सिस्टम को ऐसे डिज़ाइन करें कि जब एक निर्भरता विफल हो तो वह ठीक वही करता रहे जो वह पहले से कर रहा था, बदलाव करने, एक control plane को कॉल करने, या एक विशेष पुनर्प्राप्ति मोड में जाने की ज़रूरत के बिना।
aliases:
  - स्थैतिक स्थिरता
  - स्टैटिक स्टेबिलिटी
  - स्थैतिक रूप से स्थिर डिज़ाइन
  - Static Stability
  - Statically Stable Design
tags:
  - availability
  - cloud
  - control-plane
  - fault-isolation
related:
  - ग्रेसफ़ुल-डिग्रेडेशन
  - फ़ॉलबैक
  - फ़ेलओवर
  - स्टेडी-स्टेट
  - सेल-आधारित-आर्किटेक्चर
  - बल्कहेड
  - कैश-असाइड
  - एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
---
# स्टैटिक स्टेबिलिटी

## सारांश

एक स्थैतिक रूप से स्थिर सिस्टम अपनी किसी निर्भरता के विफल होने पर सामान्य रूप से काम करता रहता है, सामना करने के लिए कुछ भी बदलने की ज़रूरत के बिना। क्षमता पहले से प्रावधानित है, कॉन्फ़िगरेशन पहले से स्थानीय है, और request पथ में कुछ भी विफल हिस्से की प्रतीक्षा नहीं करता। विफलता-समय का व्यवहार रोज़ के व्यवहार जैसा ही है, इसलिए कोई शायद ही चलाया गया पुनर्प्राप्ति पथ नहीं जो एक घटना के बीच आपको चौंका सके।

## अन्य नाम

स्थैतिक रूप से स्थिर डिज़ाइन (statically stable design)। यह शब्द अमेज़न वेब सर्विसेज़ से आता है, जहाँ इसे अमेज़न बिल्डर्स लाइब्रेरी और एडब्ल्यूएस वेल-आर्किटेक्टेड फ़्रेमवर्क में उपयोग किया जाता है (सर्वोत्तम प्रथा REL11-BP05, जिसका अर्थ है “द्वि-मोडीय व्यवहार रोकने के लिए स्थैतिक स्थिरता उपयोग करें”)।

## उद्देश्य

एक विफलता के दौरान *कार्य* करने की ज़रूरत हटाएँ। एक outage झेलने के लिए सिस्टम को जो भी करना होगा (क्षमता जोड़ना, कॉन्फ़िगरेशन लाना, एक नया पथ चुनना), उसे पहले से, लगातार करें, ताकि outage को उसकी ज़रूरत न हो।

## समस्या

एक ऑर्डर-पूर्ति सर्विस तय करती है कि कौन सा गोदाम हर ऑर्डर ship करता है। नियम एक कॉन्फ़िगरेशन सर्विस में रहते हैं: regions गोदामों पर map होते हैं, गोदामों के cut-off समय हैं, कुछ अस्थायी रूप से अक्षम हैं। हर पूर्ति instance startup पर कॉन्फ़िगरेशन सर्विस से routing नियम माँगता है और उन्हें पाँच मिनट cache करता है।

एक ही दोपहर दो चीज़ें ग़लत होती हैं। पहली, कॉन्फ़िगरेशन सर्विस की एक ख़राब तैनाती होती है और वह त्रुटियाँ लौटाने लगती है। हर पूर्ति instance का cache पाँच मिनट के भीतर समाप्त होता है, हर lookup एक विफल remote कॉल में बदलता है, और ऑर्डर routing रुकती है। दूसरी, एक [availability zone](https://en.wikipedia.org/wiki/Availability_zone) (एक cloud region के भीतर एक अलग data center) गिरता है, पूर्ति बेड़े का एक तिहाई साथ ले जाते हुए। autoscaling group बचे zones में प्रतिस्थापन instances शुरू करने की कोशिश करता है, लेकिन cloud प्रदाता का instance-launch API वही करने वाले हर दूसरे ग्राहक के भारी भार में है, और नए instances को प्रकट होने में चालीस मिनट लगते हैं। जब वे boot होते हैं, तो वे शुरू नहीं हो सकते, क्योंकि startup को कॉन्फ़िगरेशन सर्विस चाहिए।

दोनों मामलों में सिस्टम के पास विफलता की एक योजना थी, और योजना को सबसे बुरे संभव क्षण पर कुछ करना ज़रूरी था: एक निर्भरता को कॉल करना जो स्वयं क्षतिग्रस्त थी, या क्षमता प्रावधानित करना जब बाकी सब क्षमता प्रावधानित कर रहे थे। पुनर्प्राप्ति पथ रोज़ के पथ से संचालन का एक अलग मोड था, और वही टूटा।

## संदर्भ और प्रभावी कारक

- **control planes data planes से कम उपलब्ध हैं।** संसाधन बनाने, कॉन्फ़िगर करने, और scale करने वाले सिस्टम ([control plane](https://en.wikipedia.org/wiki/Control_plane)) ट्रैफ़िक परोसने वाले सिस्टमों (data plane) से अधिक जटिल हैं और अधिक बार बदलते हैं। वे वही सिस्टम भी हैं जिन तक सब एक घटना के दौरान पहुँचते हैं।
- **पुनर्प्राप्ति क्रियाएँ सहसंबद्ध हैं।** जब एक zone विफल होता है, तो उसका हर tenant एक साथ प्रतिक्रिया करता है। जिस क्षमता को आप प्रतिक्रियात्मक रूप से पाने की योजना बनाते हैं वह शायद वहाँ न हो।
- **शायद ही उपयोग कोड पथ अपरीक्षित हैं।** साल में एक बार चलने वाला एक fallback वास्तविक भार के तहत, वास्तविक डेटा के साथ, कोड के वर्तमान वर्ज़न द्वारा नहीं चलाया गया।
- **द्वि-मोडीय व्यवहार ख़तरनाक है।** एक सिस्टम जो सामान्य रूप से एक तरह और तनाव के तहत दूसरी तरह व्यवहार करता है दूसरे मोड में झुक सकता है और मूल विफलता को बढ़ा सकता है।
- **पूर्व-प्रावधान पैसा ख़र्च करता है।** एक zone खोने के लिए पर्याप्त निष्क्रिय क्षमता रखना, या हर instance पर एक पूरा dataset कॉपी करना, एक वास्तविक ख़र्च है।
- **बासी अक्सर ठीक है।** कई निर्णयों के लिए, दस मिनट पहले का कॉन्फ़िगरेशन बिल्कुल कोई कॉन्फ़िगरेशन न होने से कहीं बेहतर है।

## समाधान

हर उस निर्भरता की पहचान करें जिसकी विफलता आपके सिस्टम को जो वह कर रहा है उसे बदलने के लिए मजबूर करेगी, और चीज़ों को ऐसे व्यवस्थित करें कि बदलाव अनावश्यक हो। तीन तकनीकें अधिकांश काम करती हैं।

- **जिस विफलता की आप अपेक्षा करते हैं उसके लिए पूर्व-प्रावधान करें।** अगर आप तीन zones में चलते हैं और एक खोना झेलना चाहते हैं, तो हर zone में इतनी क्षमता चलाएँ कि दो zones पूरा भार उठा सकें: प्रति zone चरम का 50 प्रतिशत, या कुल 150 प्रतिशत। अंतर पूरा करने के लिए autoscaling या एक control plane कॉल पर निर्भर न हों।
- **data plane को control plane से स्वतंत्र रखें।** कॉन्फ़िगरेशन और स्टेट को परोसने वाले components तक धकेलें, अंतिम ज्ञात अच्छी कॉपी स्थानीय रूप से संग्रहित करें (memory में और disk पर), और उससे परोसें। तब एक control plane outage का मतलब “कुछ देर कोई बदलाव नहीं” है, “कोई सर्विस नहीं” नहीं।
- **active-standby के बजाय active-active पसंद करें।** अगर हर replica पहले से ट्रैफ़िक परोस रही है, तो एक खोना एक भार बदलाव है, एक मोड बदलाव नहीं। एक standby जिसे एक outage के दौरान पदोन्नत, गर्म, या फिर से कॉन्फ़िगर करना हो एक पुनर्प्राप्ति पथ है जो विफल हो सकता है।

प्रतिभागी हैं:

- **Data plane**: requests परोसने वाले components। उन्हें केवल स्थानीय स्टेट का उपयोग करके परोसते रहने में सक्षम होना चाहिए।
- **Control plane**: data plane को बदलने वाले components (तैनातियाँ, scaling, कॉन्फ़िगरेशन)। इसकी विफलता को सिस्टम को अपनी जगह जमा देना चाहिए, रोकना नहीं।
- **अंतिम ज्ञात अच्छी स्थिति**: data plane को जो चाहिए उसकी एक पूरी, सत्यापित स्थानीय कॉपी, लगातार ताज़ा, restarts के पार सहेजी।
- **पूर्व-प्रावधानित गुंजाइश**: आरक्षित रखी क्षमता ताकि एक दोष क्षेत्र खोने के लिए नए संसाधनों की ज़रूरत न हो।

स्थैतिक स्थिरता को इसके पड़ोसियों से भ्रमित करना आसान है। [फ़ॉलबैक](../फ़ॉलबैक/) और [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/) कुछ विफल होने पर अलग व्यवहार पर स्विच करते हैं; स्थैतिक स्थिरता यह सुनिश्चित करने की कोशिश करती है कि स्विच करने को कुछ न हो। [फ़ेलओवर](../फ़ेलओवर/) विफलता के समय ट्रैफ़िक को एक standby पर ले जाता है; स्थैतिक स्थिरता पसंद करती है कि standby पहले से परोस रहा था। [स्टेडी स्टेट](../स्टेडी-स्टेट/), Michael Nygard की *Release It!* से, मानव हस्तक्षेप के बिना अनिश्चित काल तक चलने के बारे में है (logs शुद्ध करना, caches सीमित करना), एक संबंधित लेकिन अलग लक्ष्य। और एक [कैश-असाइड](../कैश-असाइड/) cache जो एक miss पर लाता है विफलता के समय फिर भी स्रोत पर निर्भर है; एक स्थैतिक रूप से स्थिर कॉपी पूरा dataset रखती है।

## संरचना

```mermaid
flowchart TB
    subgraph CP[Control plane]
        Cfg[Routing config service]
    end
    subgraph AZ1[Zone A: 50% of peak]
        F1[Fulfillment instances] --- S1[(Local snapshot)]
    end
    subgraph AZ2[Zone B: 50% of peak]
        F2[Fulfillment instances] --- S2[(Local snapshot)]
    end
    subgraph AZ3[Zone C: 50% of peak]
        F3[Fulfillment instances] --- S3[(Local snapshot)]
    end
    Cfg -. "periodic full snapshot (async)" .-> F1
    Cfg -. "periodic full snapshot (async)" .-> F2
    Cfg -. "periodic full snapshot (async)" .-> F3
    LB[Load balancer] --> F1
    LB --> F2
    LB --> F3
```

Requests load balancer से सभी तीन zones में पूर्ति instances तक बहते हैं, और हर instance अपने स्थानीय snapshot से उत्तर देता है। कॉन्फ़िगरेशन सर्विस पृष्ठभूमि में पूरे snapshots धकेलती या परोसती है; अगर यह विफल होती है, तो बिंदीदार रेखाएँ शांत हो जाती हैं और request पथ पर कुछ भी नोटिस नहीं करता। अगर एक zone विफल होता है, तो बचे दो zones पहले से पूरे भार के लिए पर्याप्त क्षमता रखते हैं, इसलिए कुछ भी शुरू नहीं करना पड़ता।

## उदाहरण

यह TypeScript component पूर्ति सर्विस के routing नियम रखता है। request पथ (`warehousesFor`) synchronous और पूरी तरह स्थानीय है। ताज़ा करना पृष्ठभूमि में होता है, हर बार पूरा snapshot लाता है (निरंतर काम का एक रूप जो एक नियम बदलने या किसी के न बदलने पर एक जैसा व्यवहार करता है), अपनाने से पहले सत्यापित करता है, और disk पर सहेजता है ताकि एक restart हुआ instance कॉन्फ़िगरेशन सर्विस के बंद होने पर भी परोस सके।

```typescript
import { readFile, rename, writeFile } from "node:fs/promises";

export interface RoutingSnapshot {
  version: number;
  generatedAt: string;
  routes: Record<string, string[]>; // region -> warehouse IDs in preference order
}

function isRoutingSnapshot(value: unknown): value is RoutingSnapshot {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Partial<RoutingSnapshot>;
  return (
    typeof v.version === "number" &&
    typeof v.generatedAt === "string" &&
    typeof v.routes === "object" && v.routes !== null &&
    Object.values(v.routes).every((ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string"))
  );
}

export interface StableRoutingOptions {
  fetchSnapshot: (signal: AbortSignal) => Promise<unknown>;
  cachePath: string;
  refreshIntervalMs: number;
  fetchTimeoutMs: number;
  minRegions: number; // refuse snapshots that look truncated
}

export class StableRoutingTable {
  private snapshot: RoutingSnapshot | undefined;
  private lastSuccessfulRefresh = 0;

  constructor(private readonly options: StableRoutingOptions) {}

  /** Loads the last known good copy, then tries the control plane once. */
  async initialize(): Promise<void> {
    this.snapshot = await this.loadFromDisk();
    await this.refresh();
    if (!this.snapshot) throw new Error("no routing snapshot on disk or from the config service");
  }

  /** Background refresh; failures leave the current snapshot in place. */
  startRefreshing(signal: AbortSignal): void {
    const timer = setInterval(() => void this.refresh(), this.options.refreshIntervalMs);
    signal.addEventListener("abort", () => clearInterval(timer), { once: true });
  }

  /** The data plane: local, synchronous, never calls the control plane. */
  warehousesFor(region: string): readonly string[] {
    if (!this.snapshot) throw new Error("routing table not initialized");
    return this.snapshot.routes[region] ?? this.snapshot.routes["default"] ?? [];
  }

  get stalenessMs(): number {
    return Date.now() - this.lastSuccessfulRefresh;
  }

  private async refresh(): Promise<void> {
    try {
      const candidate = await this.options.fetchSnapshot(AbortSignal.timeout(this.options.fetchTimeoutMs));
      if (!isRoutingSnapshot(candidate)) throw new Error("malformed routing snapshot");
      if (Object.keys(candidate.routes).length < this.options.minRegions) {
        throw new Error(`snapshot has only ${Object.keys(candidate.routes).length} regions`);
      }
      if (this.snapshot && candidate.version < this.snapshot.version) return; // never move backward
      this.snapshot = candidate;
      this.lastSuccessfulRefresh = Date.now();
      await this.saveToDisk(candidate);
    } catch (error) {
      console.warn("routing refresh failed; keeping last known good snapshot", error);
    }
  }

  private async loadFromDisk(): Promise<RoutingSnapshot | undefined> {
    try {
      const parsed: unknown = JSON.parse(await readFile(this.options.cachePath, "utf8"));
      return isRoutingSnapshot(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  }

  private async saveToDisk(snapshot: RoutingSnapshot): Promise<void> {
    const temporary = `${this.options.cachePath}.tmp`;
    await writeFile(temporary, JSON.stringify(snapshot));
    await rename(temporary, this.options.cachePath); // atomic replace
  }
}
```

पैटर्न का क्षमता आधा अंकगणित है, और इसे encode करने लायक़ है ताकि कोई एक लागत समीक्षा में गुंजाइश को “अनुकूलित” न कर दे।

```typescript
/** Instances needed per zone so that losing some zones still leaves enough for peak load. */
export function instancesPerZone(peakRps: number, rpsPerInstance: number, zones: number, zonesLost = 1): number {
  if (zones <= zonesLost) throw new Error("cannot survive losing every zone");
  const totalNeeded = Math.ceil(peakRps / rpsPerInstance);
  return Math.ceil(totalNeeded / (zones - zonesLost));
}

// 3,000 requests/s at peak, 100 per instance, 3 zones: 15 per zone (45 total, 150%).
const perZone = instancesPerZone(3_000, 100, 3);
```

पूर्ति सर्विस में routing table का उपयोग ऐसा दिखता है। ध्यान दें कि request handler में control plane के स्वामित्व वाली किसी भी चीज़ पर कोई `await` नहीं।

```typescript
interface Order { id: string; shippingRegion: string }
declare function reserveAt(warehouseId: string, order: Order): Promise<boolean>;
declare function recordMetric(name: string, value: number): void;

const routing = new StableRoutingTable({
  fetchSnapshot: async (signal) => (await fetch("https://config.internal/routing/v1/snapshot", { signal })).json(),
  cachePath: "/var/lib/fulfillment/routing.json",
  refreshIntervalMs: 30_000,
  fetchTimeoutMs: 5_000,
  minRegions: 20,
});

await routing.initialize();
const stop = new AbortController();
routing.startRefreshing(stop.signal);
setInterval(() => recordMetric("routing.staleness_ms", routing.stalenessMs), 10_000);
recordMetric("fulfillment.instances_per_zone_target", perZone);

export async function routeOrder(order: Order): Promise<string> {
  for (const warehouseId of routing.warehousesFor(order.shippingRegion)) {
    if (await reserveAt(warehouseId, order)) return warehouseId;
  }
  throw new Error(`no warehouse could take order ${order.id}`);
}
```

जब कॉन्फ़िगरेशन सर्विस विफल होती है, तो `routing.staleness_ms` चढ़ता है और एक alert fire होता है, लेकिन ऑर्डर अंतिम अच्छे नियमों के साथ route होते रहते हैं। जब एक zone विफल होता है, तो दूसरे दो पहले से भार उठाते हैं। जब किसी भी outage के दौरान एक instance restart होता है, तो यह disk से अपना snapshot पढ़ता है और तुरंत परोसता है।

## कब उपयोग करें

- आपकी सर्विस एक control plane, कॉन्फ़िगरेशन सर्विस, या metadata भंडार पर निर्भर है जो request पथ के महत्वपूर्ण उपलब्धता बजट में नहीं।
- आप कई दोष क्षेत्रों (zones, regions, racks) में चलते हैं और क्षमता के लिए हाथ-पाँव मारे बिना एक खोना झेलना चाहते हैं।
- आज पुनर्प्राप्ति autoscaling, एक failover script, या एक operator कार्रवाई पर निर्भर है जो ठीक तब होगी जब बाकी सब वही कर रहे होंगे।
- थोड़ा बासी कॉन्फ़िगरेशन या metadata मिनटों या घंटों के लिए स्वीकार्य है।
- सर्विस आधारभूत है, इसलिए उसका outage कई दूसरों में cascade होगा।

## कब उपयोग न करें

- डेटा को सही होने के लिए ताज़ा होना चाहिए: प्राधिकरण निरसन, खाता शेष, अंतिम इकाई पर इन्वेंटरी गिनती। बासी डेटा परोसना एक शुद्धता bug है; मज़बूत सुसंगतता के लिए डिज़ाइन करें और उपलब्धता लागत स्वीकार करें।
- dataset हर परोसने वाले node पर कॉपी करने के लिए बहुत बड़ा या बहुत संवेदनशील है। [सेल-आधारित आर्किटेक्चर](../सेल-आधारित-आर्किटेक्चर/) पर विचार करें ताकि हर cell एक छोटा टुकड़ा रखे।
- स्थायी गुंजाइश की लागत उसके रोके outage की लागत से अधिक है, जैसे व्यावसायिक घंटों के दौरान उपयोग एक आंतरिक उपकरण।
- सिस्टम प्रारंभिक है और तेज़ी से बदल रहा है। पहले सरल [फ़ेलओवर](../फ़ेलओवर/) या [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/) अपनाएँ, और निर्भरता graph स्थिर होने पर स्थैतिक स्थिरता में निवेश करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई विशेष विफलता मोड नहीं: पुनर्प्राप्ति पथ रोज़ का पथ है, लगातार चलाया | स्थायी गुंजाइश (अक्सर 50 प्रतिशत या अधिक) हर दिन पैसा ख़र्च करती है |
| control plane outages और सहसंबद्ध क्षमता कमियाँ झेलता है | outages के दौरान बासी कॉन्फ़िगरेशन या metadata परोसता है |
| तेज़ पुनर्प्राप्ति, क्योंकि कुछ भी प्रावधानित या पदोन्नत नहीं करना | स्थानीय कॉपियों को validation, versioning, और सुरक्षित सहेजना चाहिए |
| सशर्त fallback लॉजिक से तर्क करने और टेस्ट करने में आसान | ख़राब कॉन्फ़िगरेशन भी फैलता और टिकता है; आपको rollback का एक तरीक़ा चाहिए |
| cells और zones के साथ जोड़ने पर विस्फोट दायरा सीमित करता है | request पथों से control plane कॉलें बाहर रखने का अनुशासन चाहिए |

केंद्रीय तनाव दक्षता और पूर्वानुमेयता के बीच है। इस पैटर्न की हर तकनीक एक विफलता के दौरान निर्णय लेने से बचने के लिए पहले से संसाधन ख़र्च करती है (निष्क्रिय क्षमता, दोहराया डेटा, निरंतर ताज़ा ट्रैफ़िक)। यह एक अच्छे दिन बर्बादी है और एक बुरे दिन बिल्कुल सही। AWS Builders' Library तर्क देती है कि यह इसके लायक़ है क्योंकि तनाव के तहत मोड बदलने वाले सिस्टम उस मोड में विफल होने की प्रवृत्ति रखते हैं, और क्योंकि जिन क्षणों में आपको सबसे अधिक कार्य करने की ज़रूरत है वही क्षण हैं जब कार्य करना सबसे कठिन है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **request पथ का audit करें।** एक request की हर remote कॉल सूचीबद्ध करें। एक control plane, metadata सर्विस, या कॉन्फ़िगरेशन भंडार पर कोई भी कॉल तब तक एक स्थैतिक स्थिरता bug है जब तक अन्यथा सिद्ध न हो।
- **अपनाने से पहले सत्यापित करें।** एक कटा या ख़ाली snapshot जो एक अच्छे को बदलता है कोई अपडेट न होने से बदतर है। आकार, schemas, और वर्ज़न जाँचें, और कभी पीछे न जाएँ।
- **अंतिम ज्ञात अच्छी कॉपी सहेजें।** in-memory caches restart पर ग़ायब होते हैं, जो ठीक तब है जब आपको उनकी ज़रूरत है। atomically लिखें (अस्थायी फ़ाइल, फिर rename)।
- **बासीपन पर alert करें।** चुपचाप बासी डेटा परोसना ही वह तरीक़ा है जिससे एक दो-घंटे का control plane outage एक दो-दिन का कॉन्फ़िगरेशन विचलन बनता है। एक बासीपन metric जारी करें।
- **जहाँ व्यावहारिक हो निरंतर काम करें।** बदलाव सूचनाओं पर प्रतिक्रिया करने के बजाय एक निश्चित schedule पर पूरा snapshot लाने का मतलब है कि सिस्टम सामान्य और असामान्य परिस्थितियों में एक जैसा व्यवहार करता है। निरंतर काम पर Colm MacCárthaigh का Builders' Library लेख देखें।
- **निर्भरताएँ हटाकर टेस्ट करें।** एक [गेम डे](../गेम-डे/) में या [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/) के साथ, कॉन्फ़िगरेशन सर्विस अवरुद्ध करें और एक zone के instances समाप्त करें, और पुष्टि करें कि त्रुटि दरें और latency नहीं बदलतीं।
- **control plane के बिना instances शुरू करें।** boot-समय निर्भरताएँ एक सामान्य अंतराल हैं: सर्विस अपनी config सर्विस के बिना ठीक चलती है, लेकिन उसके बिना शुरू नहीं हो सकती।

## ज्ञात उपयोग

- अमेज़न EC2 अपने control plane (instances शुरू और संशोधित करना) को अपने data plane (instances और networking चलाना) से अलग करता है, इसलिए control plane के क्षतिग्रस्त होने पर चल रहे instances काम करते रहते हैं।
- एडब्ल्यूएस Well-Architected Framework एक zone विफलता के दौरान scaling पर भरोसा करने के बजाय Availability Zones में क्षमता का पूर्व-प्रावधान सुझाता है।
- क्यूबरनेटीज़ nodes API सर्वर के अनुपलब्ध होने पर अपने मौजूदा pods चलाते रहते हैं; cluster बदल नहीं सकता, लेकिन परोसता रहता है।
- एनवॉय proxies management सर्वर (xDS control plane) तक न पहुँच पाने पर अपना अंतिम प्राप्त कॉन्फ़िगरेशन रखते हैं।
- डीएनएस resolvers जो RFC 8767 लागू करते हैं authoritative सर्वरों तक न पहुँच पाने पर समाप्त cached records परोसते हैं।

## संबंधित पैटर्न

- [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/): विफलता के तहत कार्यक्षमता घटाता है; स्थैतिक स्थिरता बिल्कुल कोई बदलाव न होने का लक्ष्य रखती है।
- [फ़ॉलबैक](../फ़ॉलबैक/): विफलता के समय एक विकल्प पर स्विच करता है, ठीक वही मोड बदलाव जिससे स्थैतिक स्थिरता बचती है।
- [फ़ेलओवर](../फ़ेलओवर/): प्राथमिक विफल होने पर एक standby पर जाता है; एक active-active, पूर्व-प्रावधानित डिज़ाइन failover को एक ग़ैर-घटना बनाता है।
- [स्टेडी स्टेट](../स्टेडी-स्टेट/): एक सिस्टम को बिना हस्तक्षेप अनिश्चित काल तक चलाता रखता है; पूरक।
- [सेल-आधारित आर्किटेक्चर](../सेल-आधारित-आर्किटेक्चर/): सीमित करता है कि हर स्थैतिक रूप से स्थिर इकाई को कितना डेटा और क्षमता रखनी होगी।
- [बल्कहेड](../बल्कहेड/): संसाधनों को अलग करता है ताकि एक विफलता दूसरों को ख़ाली न कर सके।
- [कैश-असाइड](../कैश-असाइड/): एक माँग पर cache जिसे एक miss पर फिर भी अपना स्रोत चाहिए, एक पूरे स्थानीय snapshot के विपरीत।
- [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/): कॉन्फ़िगरेशन कहाँ से आता है; स्थैतिक स्थिरता तय करती है कि उसकी अनुपस्थिति कैसे झेलें।

## संदर्भ और आगे पढ़ने के लिए

- Becky Weiss और Mike Furr, “Static stability using Availability Zones”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/static-stability-using-availability-zones/>
- Amazon Web Services, “REL11-BP05 Use static stability to prevent bimodal behavior”, AWS Well-Architected Framework, Reliability Pillar। <https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_withstand_component_failures_static_stability.html>
- Amazon Web Services, “Static stability”, *AWS Fault Isolation Boundaries* whitepaper। <https://docs.aws.amazon.com/whitepapers/latest/aws-fault-isolation-boundaries/static-stability.html>
- Jacob Gabrielson, “Avoiding fallback in distributed systems”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Colm MacCárthaigh, “Reliability, constant work, and a good cup of coffee”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/reliability-and-constant-work/>
- D. Lawrence, W. Kumari, और P. Sood, “Serving Stale Data to Improve DNS Resiliency”, RFC 8767, IETF, 2020। <https://www.rfc-editor.org/rfc/rfc8767>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
