---
title: साइडकार
slug: साइडकार
category: cloud
kind: pattern
summary: एक application के हर instance के साथ एक सहायक प्रक्रिया तैनात करें, उसका जीवनचक्र, host, और संसाधन साझा करते हुए, ताकि स्वयं application बदले बिना cross-cutting क्षमताएँ जोड़ी जा सकें।
aliases:
  - साइडकार
  - सहायक कंटेनर
  - साइडकार कंटेनर
  - Sidecar
  - Sidecar container
  - Sidekick
tags:
  - containers
  - kubernetes
  - distributed-systems
  - cross-cutting-concerns
related:
  - एम्बेसडर
  - अडैप्टर-कंटेनर
  - सर्विस-मेश
  - एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
  - लॉग-एग्रीगेशन
  - माइक्रोसर्विस-चेसिस
  - डेकोरेटर
  - सरोकारों-का-पृथक्करण
---
# साइडकार

## सारांश

एक साइडकार एक सहायक प्रक्रिया है जो आपके application के बगल में चलती है, प्रति application instance एक सहायक, उसी scheduling इकाई में। यह application का host, नेटवर्क, और भंडारण साझा करती है, उसके साथ शुरू और बंद होती है, और एक क्षमता जोड़ती है जिसका application मालिक नहीं बनना चाहता: logs भेजना, कॉन्फ़िगरेशन sync करना, TLS समाप्त करना, credentials ताज़ा करना। application अपने काम पर केंद्रित रहता है, और सहायक दूसरी भाषा में लिखा, दूसरी टीम के स्वामित्व में, और अपने schedule पर अपग्रेड हो सकता है।

## अन्य नाम

साइडकार container (sidecar container), सहायक (sidekick)। नाम एक मोटरसाइकिल साइडकार से आता है: bike से जुड़ा, जहाँ भी वह जाए वहाँ यात्रा करता, लेकिन एक अलग सीट।

## उद्देश्य

सहायक फ़ीचरों को एक अलग प्रक्रिया या container में रखकर एक application का विस्तार और संवर्धन करें जो application के साथ स्थित हो और उसका जीवनचक्र साझा करे, उन फ़ीचरों को अलग, फिर से उपयोग योग्य, और स्वतंत्र रूप से तैनात करने योग्य रखते हुए।

## समस्या

मान लीजिए आपकी pricing सर्विस को अपना कॉन्फ़िगरेशन चाहिए: प्रति region कर दरें, सक्रिय छूट codes, मुद्रा पूर्णांकन नियम। मान एक केंद्रीय कॉन्फ़िगरेशन सर्विस में रहते हैं, दिन में कई बार बदलते हैं, और एक मिनट के भीतर हर चल रहे instance तक पहुँचने चाहिए। pricing टीम polling कोड, caching, validation, और फिर load करने का लॉजिक सर्विस में लिखती है। फिर Python में लिखी खोज सर्विस को वही चाहिए, और उसकी टीम इसे फिर लिखती है। Java में checkout सर्विस इसे तीसरी बार करती है, एक सूक्ष्म bug के साथ जो प्रक्रिया के अपडेट के बीच मारे जाने पर disk पर आधी-लिखी फ़ाइलें छोड़ता है।

इस बीच, operations टीम चाहती है कि हर सर्विस एक ही प्रारूप में केंद्रीय भंडार पर logs भेजे और फिर से तैनात किए बिना TLS प्रमाणपत्र घुमाना चाहती है। इनमें से हर एक एक cross-cutting चिंता है जिसकी हर सर्विस को ज़रूरत है और किसी सर्विस का बिज़नेस लॉजिक परवाह नहीं करता। उन्हें हर application के अंदर रखना उन्हें उस application की भाषा, release चक्र, और संसाधन बजट से बाँधता है, और इसका मतलब है कि कॉन्फ़िगरेशन loader के एक सुधार के लिए कंपनी की हर सर्विस का एक release चाहिए।

उन्हें एक साझा, केंद्रीय सर्वर पर ले जाना भी काम नहीं करता: कॉन्फ़िगरेशन loading और log संग्रह को instance की फ़ाइलों और नेटवर्क तक स्थानीय पहुँच चाहिए, और एक केंद्रीय component एक bottleneck और विफलता का एक साझा बिंदु बन जाएगा।

## संदर्भ और प्रभावी कारक

- **cross-cutting चिंताएँ दोहराती हैं।** logging, कॉन्फ़िगरेशन, प्रमाणपत्र, और proxying सर्विसों में एक जैसे दिखते हैं लेकिन प्रति भाषा फिर से लागू होते हैं।
- **स्थानीयता आवश्यक है।** कई सहायकों को application की स्थानीय disk, loopback नेटवर्क, या प्रक्रिया namespace चाहिए, इसलिए उन्हें उसी host पर चलना होगा।
- **टीमें और release चक्र भिन्न हैं।** platform टीम log भेजने की मालिक है; product टीम pricing की मालिक है। उनके releases को जोड़ना दोनों को धीमा करता है।
- **संसाधनों का अलग हिसाब होना चाहिए।** आप चाहते हैं कि सहायक का CPU और memory सीमित हो ताकि वह application को भूखा न रख सके, और उल्टा।
- **विफलताएँ सीमित होनी चाहिए।** एक crash हुआ log shipper web सर्वर को साथ नहीं गिराना चाहिए।
- **हर सहायक की लागत है।** प्रति instance एक अतिरिक्त प्रक्रिया सैकड़ों pods में वास्तविक memory, CPU, और परिचालन बोझ में गुणा होती है।

## समाधान

सहायक क्षमता को अपनी प्रक्रिया (व्यवहार में, अपनी container image) के रूप में पैकेज करें और उसकी एक कॉपी application के हर instance के बगल में, उसी atomic scheduling समूह के अंदर, तैनात करें। [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) में वह समूह एक pod है; virtual machines पर यह एक सह-स्थापित daemon है। एक pod में containers एक नेटवर्क namespace साझा करते हैं, इसलिए वे `localhost` पर एक-दूसरे तक पहुँचते हैं, और वे volumes साझा कर सकते हैं, इसलिए वे फ़ाइलें आदान-प्रदान कर सकते हैं।

प्रतिभागी हैं:

- **मुख्य application**: बिज़नेस मूल्य देने वाली सर्विस। यह सामान्य रूप से फ़ाइलें पढ़ती है, ports पर सुनती है, और logs लिखती है।
- **साइडकार**: सहायक। यह साझा volume पढ़ता या लिखता है, स्थानीय ट्रैफ़िक proxy करता है, या application पर नज़र रखता है, और उसके लिए बाहरी दुनिया से बात करता है।
- **साझा संसाधन**: नेटवर्क namespace, साझा volumes, और कभी-कभी प्रक्रिया namespace, जो दोनों के बीच के चैनल हैं।
- **Scheduling इकाई**: pod या host समूह जो सुनिश्चित करता है कि जोड़ी एक साथ रखी, शुरू, और बंद हो।

Brendan Burns और David Oppenheimer, जिन्होंने 2016 में containers के लिए पैटर्न वर्णित किया, सहायक को उसके अपने container में रखने के पाँच लाभ गिनाते हैं: यह संसाधन हिसाब की एक अलग इकाई है, पैकेजिंग की एक अलग इकाई (ताकि एक अलग टीम उसकी मालिक हो सके), फिर से उपयोग की एक इकाई (एक log shipper logs लिखने वाले किसी भी application की सेवा करता है), एक विफलता सीमा, और तैनाती की एक इकाई जिसे स्वतंत्र रूप से अपग्रेड और rollback किया जा सकता है। वे उस अंतिम लाभ की लागत भी बताते हैं: टेस्ट matrix को production में दिख सकने वाले वर्ज़नों के हर संयोजन को ढकना होगा।

साइडकार सामान्य पैटर्न है। दो विशेषीकरणों को अपने नाम मिलते हैं: [एम्बेसडर](../एम्बेसडर/) application की बाहरी कॉलों को दुनिया तक proxy करता है, और [अडैप्टर कंटेनर](../अडैप्टर-कंटेनर/) application के outputs को दुनिया के लिए एक मानक आकार में अनुवादित करता है। application का संवर्धन करने वाली कोई भी दूसरी चीज़, जैसे कॉन्फ़िगरेशन sync, प्रमाणपत्र घुमाव, या log भेजना, बस एक साइडकार है।

## संरचना

```mermaid
flowchart LR
    Src[("Configuration service")]
    subgraph Pod["Pod (shared network and volumes)"]
        Side["Config-sync sidecar"] -- "atomic write" --> Vol[("Shared volume /shared/config")]
        Vol -- "watch and reload" --> App["Pricing service"]
    end
    Src -- "poll with ETag" --> Side
    Client["Callers"] --> App
```

साइडकार कॉन्फ़िगरेशन सर्विस को poll करता है, जो प्राप्त करता है उसे सत्यापित करता है, और उसे atomically एक volume में लिखता है जिसे दोनों containers mount करते हैं। pricing सर्विस उस फ़ाइल पर नज़र रखती है और बदलने पर अपनी in-memory settings फिर load करती है। सर्विस कभी कॉन्फ़िगरेशन सर्विस से बात नहीं करती, कभी उसका प्रमाणीकरण नहीं संभालती, और कभी जानने की ज़रूरत नहीं कि उसे कैसे poll किया जाता है। अगर साइडकार विफल होता है, तो application अंतिम अच्छी फ़ाइल पर चलता रहता है, और प्लेटफ़ॉर्म साइडकार restart करता है।

## उदाहरण

नीचे का साइडकार एक केंद्रीय सर्विस से एक साझा volume तक एक JSON कॉन्फ़िगरेशन दस्तावेज़ sync करता है। यह अपरिवर्तित डेटा फिर से download करने से बचने के लिए HTTP सशर्त requests (`ETag` के साथ `If-None-Match`) उपयोग करता है, विकृत JSON प्रकाशित करने से मना करता है, और एक अस्थायी फ़ाइल और `rename` के ज़रिए लिखता है ताकि application कभी आधी-लिखी फ़ाइल न पढ़े।

```typescript
// config-sync-sidecar.ts: a reusable sidecar, configured per application through environment variables.
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const SOURCE_URL = process.env.CONFIG_SOURCE_URL ?? "https://config.internal.example.com/v1/apps/pricing";
const TARGET_FILE = process.env.CONFIG_TARGET_FILE ?? "/shared/config/pricing.json";
const INTERVAL_MS = Number(process.env.SYNC_INTERVAL_MS ?? 15_000);

let lastEtag: string | undefined;

async function syncOnce(): Promise<"updated" | "unchanged"> {
  const response = await fetch(SOURCE_URL, {
    headers: lastEtag ? { "if-none-match": lastEtag } : {},
    signal: AbortSignal.timeout(5_000),
  });
  if (response.status === 304) return "unchanged";
  if (!response.ok) throw new Error(`Config source answered ${response.status}`);

  const text = await response.text();
  JSON.parse(text); // never publish a document the application cannot parse

  await mkdir(path.dirname(TARGET_FILE), { recursive: true });
  const tempFile = `${TARGET_FILE}.${process.pid}.tmp`;
  await writeFile(tempFile, text, "utf-8");
  await rename(tempFile, TARGET_FILE); // atomic within one filesystem
  lastEtag = response.headers.get("etag") ?? undefined;
  return "updated";
}

for (;;) {
  try {
    if ((await syncOnce()) === "updated") console.log(JSON.stringify({ event: "config-updated", file: TARGET_FILE }));
  } catch (error) {
    // Keep the last good file; the application keeps serving.
    console.error(JSON.stringify({ event: "config-sync-failed", error: String(error) }));
  }
  await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
}
```

pricing सर्विस केवल जानती है कि उसका कॉन्फ़िगरेशन एक फ़ाइल है। यह सामग्री स्वयं सत्यापित करती है (साइडकार syntax जाँचता है; केवल application schema जानता है) और अगर नया अमान्य है तो पिछला वर्ज़न रखती है।

```typescript
// pricing-config.ts, inside the pricing service
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

export interface PricingConfig {
  currency: string;
  vatRateByRegion: Record<string, number>;
  discountPercentByCode: Record<string, number>;
}

function parsePricingConfig(text: string): PricingConfig {
  const value = JSON.parse(text) as Partial<PricingConfig>;
  if (typeof value.currency !== "string" || !value.vatRateByRegion || !value.discountPercentByCode) {
    throw new Error("Pricing config is missing required fields");
  }
  return value as PricingConfig;
}

export class PricingConfigStore {
  private constructor(private readonly filePath: string, private current: PricingConfig) {}

  static async open(filePath: string): Promise<PricingConfigStore> {
    const store = new PricingConfigStore(filePath, parsePricingConfig(await readFile(filePath, "utf-8")));
    // Watch the directory: rename swaps the file, which ends a watch on the old one.
    watch(path.dirname(filePath), (_event, name) => {
      if (name === path.basename(filePath)) void store.reload();
    });
    return store;
  }

  get config(): PricingConfig {
    return this.current;
  }

  private async reload(): Promise<void> {
    try {
      this.current = parsePricingConfig(await readFile(this.filePath, "utf-8"));
      console.log("Pricing config reloaded");
    } catch (error) {
      console.error("Rejected new pricing config, keeping previous version", error);
    }
  }
}

const store = await PricingConfigStore.open("/shared/config/pricing.json");

export function priceWithVat(netCents: number, region: string, discountCode?: string): number {
  const { vatRateByRegion, discountPercentByCode } = store.config;
  const discount = discountCode ? (discountPercentByCode[discountCode] ?? 0) : 0;
  const discounted = Math.round(netCents * (1 - discount / 100));
  return Math.round(discounted * (1 + (vatRateByRegion[region] ?? 0)));
}
```

परिनियोजन में, pod दोनों containers और हर एक में `/shared/config` पर mounted एक `emptyDir` volume सूचीबद्ध करता है। साइडकार को कॉन्फ़िगरेशन सर्विस URL और credentials मिलते हैं; pricing सर्विस को दोनों में से कुछ नहीं। साइडकार को एक मूल sidecar container (`restartPolicy: Always` वाला एक init container, Kubernetes 1.28 में लाया गया और 1.29 से डिफ़ॉल्ट रूप से सक्षम) के रूप में घोषित करना गारंटी देता है कि यह pricing सर्विस से पहले शुरू हो, ताकि `PricingConfigStore.open` चलने पर पहली फ़ाइल मौजूद हो। पुराने clusters पर, एक readiness gate जोड़ें या application से फ़ाइल के लिए संक्षेप में प्रतीक्षा करवाएँ।

## कब उपयोग करें

- अलग भाषाओं में कई सर्विसों को वही सहायक क्षमता चाहिए, और आप एक कार्यान्वयन चाहते हैं।
- क्षमता को application तक स्थानीय पहुँच चाहिए: उसकी फ़ाइलें, उसका loopback नेटवर्क, या उसकी प्रक्रियाएँ।
- एक अलग टीम क्षमता की मालिक है और उसे स्वतंत्र रूप से release करना चाहती है।
- आपको एक ऐसे application में व्यवहार जोड़ना है जिसे आप संशोधित नहीं कर सकते, जैसे एक तृतीय-पक्ष binary या एक पुरानी सर्विस।
- आप चाहते हैं कि सहायक का संसाधन उपयोग और विफलताएँ application से अलग हों।

## कब उपयोग न करें

- क्षमता application लॉजिक से कसकर बँधी है या in-process डेटा चाहती है; एक library या framework module सरल और तेज़ है।
- अंतर-प्रक्रिया संचार ऐसी latency जोड़ेगा जिसे application एक गर्म पथ पर वहन नहीं कर सकता।
- application छोटा, एकल-भाषा, और एक टीम द्वारा रखा गया है; एक साझा library या एक [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/) कम चलती मशीनरी के साथ वही फिर से उपयोग देता है।
- सहायक को application से स्वतंत्र रूप से scale होना चाहिए (उदाहरण के लिए, एक भारी batch अनुवादक)। इसके बजाय उसे अपनी सर्विस के रूप में चलाएँ।
- आप प्रति pod दर्जनों साइडकार चला रहे होंगे। उस बिंदु पर memory बोझ और startup समन्वय आमतौर पर एक node-स्तर agent (Kubernetes में एक DaemonSet) या एक [सर्विस मेश](../सर्विस-मेश/) माँगते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| cross-cutting फ़ीचर एक बार लिखे और भाषाओं में फिर से उपयोग होते हैं | प्रति instance एक अतिरिक्त प्रक्रिया, बेड़े में गुणा |
| स्वतंत्र release, rollback, और स्वामित्व | app और साइडकार के वर्ज़न संयोजन टेस्ट matrix गुणा करते हैं |
| संसाधन सीमाएँ और विफलताएँ प्रति container अलग हैं | startup और बंद होने के क्रम को स्पष्ट संचालन चाहिए |
| उन applications के लिए काम करता है जिन्हें आप बदल नहीं सकते | फ़ाइलों या loopback के ज़रिए संचार एक फ़ंक्शन कॉल से धीमा है |
| application कोड को बिज़नेस लॉजिक पर केंद्रित रखता है | debugging दो प्रक्रियाओं, दो log धाराओं, और दो images में फैलती है |

केंद्रीय तनाव अलगाव और बोझ के बीच है। हर साइडकार आपको एक साफ़ सीवन ख़रीदता है: अलग कोड, अलग टीम, अलग तैनाती, अलग विफलता। हर सीवन memory, latency, और समन्वय भी ख़र्च करती है, और वे लागतें pods की संख्या से गुणा होती हैं। साइडकार उन चिंताओं के लिए चुनें जो वास्तव में कई सर्विसों को काटती हैं और स्थानीयता चाहती हैं, और application और साइडकार के बीच का interface संकरा और स्थिर रखें: एक फ़ाइल प्रारूप, एक स्थानीय port, एक log पथ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक संकरा अनुबंध डिज़ाइन करें।** साझा volume पथ, फ़ाइल प्रारूप, या स्थानीय port एक API है। उसे एक की तरह version करें।
- **जीवनचक्र स्पष्ट रूप से संभालें।** जहाँ उपलब्ध हो मूल sidecar समर्थन उपयोग करें ताकि साइडकार पहले शुरू और अंत में बंद हों। batch jobs के लिए, सुनिश्चित करें कि एक लंबा चलने वाला साइडकार job को पूरा होने से न रोके।
- **हर container के लिए संसाधन requests और सीमाएँ सेट करें।** एक लालची साइडकार application को भूखा रख सकता है, और उसकी सीमाओं को उसके वास्तविक चरम को दर्शाना चाहिए, एक अनुमान को नहीं।
- **सुरुचिपूर्ण ढंग से घटें।** साइडकार के विफल होने पर application को अंतिम अच्छी स्थिति पर चलते रहना चाहिए, जैसा ऊपर के उदाहरण में।
- **node-व्यापी काम के लिए node-स्तर agents पसंद करें।** एक host पर हर container से logs एकत्र करना अक्सर प्रति pod एक साइडकार के बजाय प्रति node एक agent से सस्ता है।
- **अकेले और साथ दोनों टेस्ट करें।** साइडकार को एक stub स्रोत के विरुद्ध और application को एक स्थैतिक फ़ाइल के विरुद्ध टेस्ट करें, फिर उस वर्ज़न जोड़ी के लिए एक संयुक्त smoke test चलाएँ जिसे आप तैनात करेंगे।

## ज्ञात उपयोग

- बर्न्स और Oppenheimer Google में सामान्य दो साइडकार वर्णित करते हैं: एक “logsaver” जो एक web सर्वर के स्थानीय logs को cluster भंडारण में stream करता है, और एक सामग्री syncer जो एक git repository या content management system से एक web सर्वर की disk भरता है। Kubernetes परियोजना की git-sync image दूसरे का एक सार्वजनिक उदाहरण है।
- फ़्लुएंट Bit और Fluentd अक्सर logging साइडकार के रूप में तैनात होते हैं जब node-स्तर संग्रह संभव नहीं।
- इस्टियो और Linkerd एक [सर्विस मेश](../सर्विस-मेश/) बनाने के लिए हर pod में एक proxy साइडकार inject करते हैं।
- डैपर प्रति application एक साइडकार चलाता है जो स्थानीय HTTP और gRPC पर स्टेट प्रबंधन, pub/sub, और सर्विस invocation उजागर करता है।
- ओपनटेलीमेट्री Collector application से स्थानीय रूप से telemetry प्राप्त करने और export करने के लिए एक साइडकार के रूप में चल सकता है।

## संबंधित पैटर्न

- [एम्बेसडर](../एम्बेसडर/): remote सर्विसों तक बाहरी connections proxy करने में विशेषीकृत एक साइडकार।
- [अडैप्टर कंटेनर](../अडैप्टर-कंटेनर/): application के outputs को एक मानक प्रारूप में प्रस्तुत करने में विशेषीकृत एक साइडकार।
- [सर्विस मेश](../सर्विस-मेश/): हर pod में proxy साइडकार, एक केंद्रीय control plane द्वारा प्रबंधित।
- [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/): कॉन्फ़िगरेशन को build के बाहर रखता है; एक config-sync साइडकार इसे पहुँचाने का एक तरीक़ा है।
- [लॉग एग्रीगेशन](../लॉग-एग्रीगेशन/): वह गंतव्य जिसे एक log-भेजने वाला साइडकार भरता है।
- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): in-process विकल्प, एक साझा framework जो हर सर्विस के अंदर वही cross-cutting फ़ीचर देता है।
- [डेकोरेटर](../डेकोरेटर/): object-स्तर समरूप, एक component को बदले बिना व्यवहार जोड़ने के लिए लपेटना।
- [सरोकारों का पृथक्करण](../सरोकारों-का-पृथक्करण/): वह सिद्धांत जिसे एक साइडकार प्रक्रिया स्तर पर लागू करता है।

## संदर्भ और आगे पढ़ने के लिए

- Brendan Burns और David Oppenheimer, “Design patterns for container-based distributed systems”, 8th USENIX Workshop on Hot Topics in Cloud Computing (HotCloud 16), 2016। <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns, *Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*, O'Reilly Media, 2018, अध्याय 2, “The Sidecar Pattern”।
- Microsoft, “Sidecar pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/sidecar>
- Brendan Burns, “The Distributed System ToolKit: Patterns for Composite Containers”, Kubernetes blog, 2015। <https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- Kubernetes दस्तावेज़ीकरण, “Sidecar Containers”। <https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/>
- Kubernetes दस्तावेज़ीकरण, “Pods”। <https://kubernetes.io/docs/concepts/workloads/pods/>
- Chris Richardson, “Pattern: Sidecar”, microservices.io। <https://microservices.io/patterns/deployment/sidecar.html>
- Istio दस्तावेज़ीकरण, “Architecture”। <https://istio.io/latest/docs/ops/deployment/architecture/>
