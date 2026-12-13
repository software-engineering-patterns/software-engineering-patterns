---
title: अपरिवर्तनीय इन्फ्रास्ट्रक्चर
slug: अपरिवर्तनीय-इन्फ्रास्ट्रक्चर
category: devops
kind: pattern
summary: कभी एक चलते server को न बदलें; हर बदलाव के लिए एक नई, परखी image बनाएँ और पुराने servers को इससे शुरू किए servers से बदलें।
aliases:
  - अपरिवर्तनीय इन्फ्रास्ट्रक्चर
  - इम्यूटेबल इन्फ्रास्ट्रक्चर
  - अपरिवर्तनीय सर्वर
  - अपरिवर्तनीय डिप्लॉयमेंट
  - Immutable Infrastructure
  - Immutable Server
  - Immutable Deployment
tags:
  - devops
  - deployment
  - cloud
  - reliability
related:
  - इन्फ्रास्ट्रक्चर-ऐज़-कोड
  - फ़ीनिक्स-सर्वर
  - एक-बार-बिल्ड-कई-बार-डिप्लॉय
  - ब्लू-ग्रीन-डिप्लॉयमेंट
  - रोलिंग-डिप्लॉयमेंट
  - स्नोफ़्लेक-सर्वर
  - अपरिवर्तनीय-ऑब्जेक्ट
  - gitops
---
# अपरिवर्तनीय इन्फ्रास्ट्रक्चर

## सारांश

immutable infrastructure के साथ, एक server शुरू होने के बाद कभी संशोधित नहीं होता। हर बदलाव, चाहे एक नया application संस्करण, एक operating system patch, या एक विन्यास tweak हो, एक नई machine image उत्पन्न करता है जिसे परखा जाता है और फिर ताज़ा servers शुरू करके और पुराने नष्ट करके roll out किया जाता है। एक चलते server की सामग्री ठीक वही है जो इसकी image कहती है, इसके पूरे जीवन के लिए।

## अन्य नाम

अपरिवर्तनीय सर्वर (Immutable Server), वह नाम जो Kief Morris ने 2013 में martinfowler.com पर उपयोग किया (इसे गढ़ने का श्रेय Ben Butler-Cole को देते हुए)। अपरिवर्तनीय डिप्लॉयमेंट (Immutable Deployment) भी, और container settings में बस “image फिर से बनाएँ, pod फिर से deploy करें”।

## उद्देश्य

server image को बदलाव की इकाई बनाकर विन्यास भटकाव और अपरीक्षित जगह पर बदलाव हटाएँ, ताकि production में जो चलता है वह ठीक वही हो जो बनाया और परखा गया।

## समस्या

एक payments टीम एक load balancer के पीछे बीस virtual machines चलाती है। deployments एक विन्यास प्रबंधन उपकरण उपयोग करते हैं जो हर machine से जुड़ता है, packages upgrade करता है, नया application build copy करता है, और सर्विस फिर से शुरू करता है। अधिकांश दिन यह काम करता है।

फिर एक मंगलवार, package mirror run के बीच में time out हो जाता है। बारह machines में नई OpenSSL library है, आठ में पुरानी। बारह में से तीन सर्विस फिर से शुरू करने में विफल रहीं क्योंकि एक निर्भरता की post-install script ने input माँगा। उपकरण आंशिक सफलता रिपोर्ट करता है। अगले घंटे के लिए, fleet संस्करणों का एक मिश्रण है जिसे किसी test वातावरण ने कभी नहीं चलाया, और ग्राहक रुक-रुक कर TLS handshake त्रुटियाँ देखते हैं जो केवल कुछ hosts पर होती हैं।

अच्छे दिनों पर भी, हर machine सूक्ष्म रूप से भिन्न है। हर एक ने updates का एक अलग क्रम चलाया है, `/tmp` में बची files का एक अलग समूह है, और एक अलग आकार की log directory है। एक engineer ने एक बार दो hosts पर files हटाकर और एक पर एक kernel parameter tune करके एक disk-full incident ठीक किया। इनमें से कुछ भी विन्यास कोड में नहीं। महीनों में, fleet [स्नोफ़्लेक सर्वर](../स्नोफ़्लेक-सर्वर/) के एक समूह की ओर भटकता है, और जगह पर updates ठीक इसलिए अधिक जोखिम भरे बनते हैं क्योंकि कोई उस आरंभिक state को नहीं जानता जिस पर वे लागू हो रहे हैं।

## संदर्भ और प्रभावी कारक

- **जगह पर बदलाव एक अज्ञात state से शुरू होता है।** एक update script एक साफ़ machine के विरुद्ध परखी जाती है, फिर महीनों के इतिहास वाली एक के विरुद्ध चलाई जाती है।
- **आंशिक विफलता कठिन मामला है।** बीच में विफल होने वाला एक update एक machine को ऐसी state में छोड़ता है जो न पुरानी है न नई।
- **provisioning सस्ता और तेज़ है।** cloud platforms और container orchestrators पर, एक नया instance शुरू करने में सेकंड से मिनट लगते हैं।
- **rollback तुच्छ होना चाहिए।** एक जगह पर बदलाव को पलटने का मतलब एक और जगह पर बदलाव चलाना है; एक प्रतिस्थापन को पलटने का मतलब पिछली image की ओर इशारा करना है।
- **कुछ चीज़ें बनी रहनी चाहिए।** डेटाबेस, upload की files, और logs किसी भी एक server से अधिक जीते हैं।
- **debugging आदतें विरोध करती हैं।** engineers log in करके चीज़ों को live ठीक करने के आदी हैं, और सुबह 3 बजे एक outage इसे ललचाने वाला बनाता है।

## समाधान

server image को एक build artifact मानें। जब एक server के बारे में कुछ भी बदलना हो, तो इसकी परिभाषा बदलें, शुरू से एक नई image बनाएँ, उस image को परखें, और नए instances शुरू करके और पुराने सेवानिवृत्त करके इसे deploy करें। चलते servers को कोई package upgrades, कोई विन्यास pushes, और कोई हाथ के संपादन नहीं मिलते। अगर कुछ ग़लत है, तो आप परिभाषा ठीक करते हैं और एक और image roll out करते हैं।

यह एक server *क्या है* को इससे साफ़ अलग करने पर मजबूर करता है कि यह *क्या रखता है*। प्रतिस्थापन से बचने वाली कोई भी चीज़ (application डेटा, उपयोगकर्ता uploads, logs, metrics) बाहरी सर्विसों में जाती है: managed डेटाबेस, object storage, log aggregation। वातावरण के अनुसार भिन्न कोई भी चीज़ [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/) के ज़रिए शुरू समय पर डाली जाती है, ताकि वही image हर जगह चले, जैसा [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/) माँगता है। server स्वयं फेंकने योग्य बन जाता है।

प्रतिभागी हैं:

- **Image definition**: कोड जो वर्णन करता है कि image कैसे बनाएँ (एक Packer template, एक Dockerfile, एक image builder recipe), version control में रखा।
- **Image builder**: एक versioned, अद्वितीय रूप से पहचानी image (एक machine image ID या एक container image digest) उत्पन्न करता है।
- **Image registry**: images और उनके test परिणाम संग्रहीत करती है, ताकि deployment किसी भी अपरीक्षित चीज़ को अस्वीकार कर सके।
- **Fleet manager**: एक autoscaling group, एक managed instance group, या एक container orchestrator जो एक दी image से instances शुरू करता है।
- **Rollout controller**: नए instances शुरू करता है, स्वास्थ्य की प्रतीक्षा करता है, traffic स्थानांतरित करता है, और पुराने instances समाप्त करता है।
- **External state stores**: डेटाबेस, object storage, और log pipelines जो instances से अधिक जीते हैं।

## संरचना

```mermaid
flowchart LR
    Def[Image definition in Git] --> Build[Image builder]
    Build --> Img[Image v42]
    Img --> Test[Automated tests]
    Test -->|passed| Reg[(Image registry)]
    Reg --> Roll[Rollout controller]
    Roll -->|start| New[Instances from v42]
    Roll -->|drain and terminate| Old[Instances from v41]
    LB[Load balancer] --> New
    New --> Data[(External data stores)]
    Old --> Data
```

image परिभाषा में एक बदलाव एक build ट्रिगर करता है। परिणामी image परखी जाती है और registry में दर्ज होती है। rollout controller नई image से instances launch करता है, उनके health checks पास करने तक प्रतीक्षा करता है, traffic उन पर ले जाता है, फिर पुरानी image के instances को drain करके समाप्त करता है। डेटा instances के बाहर रहता है, इसलिए कोई भी पीढ़ी इसकी स्वामी नहीं। rollback का मतलब पिछली image ID के साथ वही rollout चलाना है।

## उदाहरण

infrastructure स्वयं (image builds, autoscaling groups) Packer जैसे उपकरणों और एक [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/) परिभाषा से विन्यस्त होता है। नीचे का TypeScript वह rollout controller है जिसे एक deployment job चलाता है। यह अपरीक्षित images अस्वीकार करता है, किसी चलते instance को संशोधित किए बिना एक fleet बदलता है, और बस switch पूरा न करके rollback करता है।

```typescript
export interface ImageRecord {
  imageId: string;          // for example "ami-0a1b2c3d" or "sha256:..."
  sourceCommit: string;
  builtAt: Date;
  testsPassed: boolean;
}

export interface InstanceGroup {
  groupId: string;
  imageId: string;
  instanceIds: string[];
}

export interface ImageRegistry {
  find(imageId: string): Promise<ImageRecord | undefined>;
}

export interface Fleet {
  current(service: string): Promise<InstanceGroup | undefined>;
  launchGroup(service: string, imageId: string, size: number): Promise<InstanceGroup>;
  waitUntilHealthy(group: InstanceGroup, timeoutMs: number): Promise<boolean>;
  routeTraffic(service: string, groupId: string): Promise<void>;
  drainAndTerminate(group: InstanceGroup): Promise<void>;
}

export class UntestedImageError extends Error {
  constructor(imageId: string) {
    super(`Image ${imageId} has no passing test record; refusing to deploy`);
    this.name = "UntestedImageError";
  }
}

export type RolloutResult =
  | { outcome: "replaced"; previousImageId?: string; newGroupId: string }
  | { outcome: "unchanged"; reason: string }
  | { outcome: "aborted"; reason: string };

export async function rollOut(
  service: string,
  imageId: string,
  size: number,
  deps: { registry: ImageRegistry; fleet: Fleet; log: (msg: string) => void },
): Promise<RolloutResult> {
  const { registry, fleet, log } = deps;

  const image = await registry.find(imageId);
  if (!image?.testsPassed) throw new UntestedImageError(imageId);

  const old = await fleet.current(service);
  if (old?.imageId === imageId) return { outcome: "unchanged", reason: "already running this image" };

  // Never touch the old instances: build a complete new generation beside them.
  const next = await fleet.launchGroup(service, imageId, size);
  log(`${service}: launched ${next.instanceIds.length} instances from ${imageId}`);

  const healthy = await fleet.waitUntilHealthy(next, 10 * 60_000);
  if (!healthy) {
    // The old generation is still serving; discarding the new one is the rollback.
    await fleet.drainAndTerminate(next);
    return { outcome: "aborted", reason: `${imageId} failed health checks` };
  }

  await fleet.routeTraffic(service, next.groupId);
  log(`${service}: traffic now on ${next.groupId}`);

  if (old) await fleet.drainAndTerminate(old);
  return { outcome: "replaced", previousImageId: old?.imageId, newGroupId: next.groupId };
}
```

एक सुरक्षा patch ठीक वही पथ उपयोग करता है जो एक सुविधा release। pipeline patched base के साथ image फिर से बनाती है, tests चलाती है, और controller को बुलाती है:

```typescript
const result = await rollOut("payments-api", "ami-0f3e9c1d2b7a64e58", 20, {
  registry: imageRegistry,
  fleet: autoscalingFleet,
  log: (msg) => console.info(msg),
});

if (result.outcome === "aborted") {
  await notifyOnCall(`payments-api rollout aborted: ${result.reason}`);
  process.exitCode = 1;
}

declare const imageRegistry: ImageRegistry;
declare const autoscalingFleet: Fleet;
declare function notifyOnCall(message: string): Promise<void>;
```

ध्यान दें कि क्या अनुपस्थित है: कहीं भी कोई “package अद्यतन करें” या “file copy करें” चरण नहीं। केवल क्रियाएँ launch, route, और terminate हैं।

## कब उपयोग करें

- आपका platform images से जल्दी नए instances शुरू कर सकता है: cloud virtual machines, containers, या serverless functions।
- आप एक load balancer के पीछे परस्पर बदलने योग्य, stateless application servers के fleets चलाते हैं।
- आपने आंशिक deployments, hosts के बीच संस्करण विषमता, या servers के बीच अस्पष्ट अंतरों से कष्ट सहा है।
- आप चाहते हैं कि rollback तेज़ और उबाऊ हो: पिछली image फिर से deploy करें।
- सुरक्षा को एक स्पष्ट सूची चाहिए कि ठीक कौन सा software कहाँ चलता है।

## कब उपयोग न करें

- stateful एकल-instance सिस्टमों के लिए, जैसे एक स्व-प्रबंधित डेटाबेस primary, जहाँ प्रतिस्थापन का मतलब हर बार एक डेटा migration या failover है। अपरिवर्तनीयता को stateless परत पर लागू करें और stateful परत को सावधानी से प्रबंधित करें।
- जब images को बनाने और परखने में घंटे लगते हैं और आपको दिन में कई तत्काल सुधार चाहिए; पहले pipeline ठीक करें, वरना जगह पर patch करने का दबाव जीत जाएगा।
- धीमे provisioning वाले physical hardware पर, जहाँ एक machine बदलने में दिन लगते हैं। वहाँ [Configuration Synchronization](https://martinfowler.com/bliki/ConfigurationSynchronization.html) उपयोग करें और इसके बजाय समय-समय पर फिर से बनाएँ।
- जब application स्थानीय disk पर महत्वपूर्ण state रखता है और अभी इसे बाहर नहीं निकाल सकता।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई भटकाव नहीं: हर instance अपनी image से ठीक मेल खाता है | हर बदलाव, चाहे कितना भी छोटा, को एक पूर्ण image build और rollout चाहिए |
| आंशिक विफलताएँ पुरानी पीढ़ी को serve करते छोड़ती हैं | सभी state, logs, और विन्यास को बाहर निकालना ज़रूरी है |
| rollback पिछली image फिर से deploy करना है | image storage और build pipelines में समय और पैसा लगता है |
| images परखे artifacts हैं, इसलिए production वही चलाता है जो परखा गया | live debugging कठिन है; आप बस log in करके ठीक नहीं कर सकते |
| कहाँ क्या चलता है इसकी स्पष्ट सूची और उद्गम | हर प्रतिस्थापन पर लंबे जीवित connections और caches खो जाते हैं |

केंद्रीय तनाव एक सीधे सुधार की गति और एक परखे प्रतिस्थापन की सुरक्षा के बीच है। एक चलते server पर एक config file संपादित करने में एक मिनट लगता है; एक image बनाने, परखने, और roll out करने में बीस लग सकते हैं। immutable infrastructure दाँव लगाता है कि बीस-मिनट का पथ हर बार इसके लायक है, क्योंकि यह “इस host पर काम करता है लेकिन उस पर नहीं” विफलताओं की एक पूरी श्रेणी हटाता है। दाँव तभी सफल होता है जब image pipeline तेज़ और विश्वसनीय हो। अगर यह धीमी है, तो लोग जगह पर patch करने के तरीक़े खोज लेंगे, और आपके पास दोनों दृष्टिकोणों की लागतें होंगी और किसी के लाभ नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **दरवाज़ा बंद करें।** production instances पर interactive login अक्षम या audit करें। निदान के लिए break-glass पहुँच की अनुमति दें, और किसी भी instance को जिसमें किसी ने log in किया दूषित मानें: बाद में इसे बदलें।
- **images को बनाने में तेज़ बनाएँ।** उन्हें परतों में रखें: operating system और hardening वाली एक base image, साप्ताहिक फिर से बनाई; ऊपर एक application image, हर commit पर फिर से बनाई।
- **विन्यास शुरू पर डालें।** environment variables, एक विन्यास सर्विस, या mounted files एक image को हर वातावरण के लिए वैध रखते हैं।
- **एक rollout रणनीति चुनें।** उदाहरण पूरे groups की अदला-बदली करता है, जो एक [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/) है। instances को batches में बदलना एक [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/) है। दोनों immutable infrastructure में फिट होते हैं।
- **logs को box से बाहर भेजें।** अगर एक log केवल एक instance पर मौजूद है, तो यह instance के साथ ग़ायब हो जाता है।
- **पुरानी images कुछ समय रखें।** rollback करने के लिए पर्याप्त पिछली images रखें, और बाक़ी को garbage-collect करें।
- **इसे Phoenix Server से भ्रमित न करें।** [फ़ीनिक्स सर्वर](../फ़ीनिक्स-सर्वर/) भटकाव मिटाने के लिए एक कार्यक्रम पर servers फिर से बनाता है; immutable infrastructure पहले स्थान पर भटकाव को मना करता है। वे एक साथ अच्छा काम करते हैं: अपरिवर्तनीय servers जो नियमित रूप से पुनर्चक्रित भी होते हैं एक application release की प्रतीक्षा किए बिना base-image patches उठाते हैं।
- **कोड-स्तरीय चचेरा भाई।** [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/) एक program में मानों पर वही विचार लागू करता है: बदलें, संशोधित न करें।

## ज्ञात उपयोग

- कुबेरनेटीज़ पर deploy किए डॉकर containers default रूप से इस मॉडल का पालन करते हैं: एक pod की image में एक बदलाव नए pods बनाता है और पुराने समाप्त करता है।
- नेटफ़्लिक्स ने हर application release के लिए Amazon Machine Images बनाईं और उन्हें नए autoscaling groups के रूप में deploy किया, एक दृष्टिकोण जो बाद में इसके Spinnaker delivery platform में साकार हुआ।
- हैशीकॉर्प Packer एक अकेले template से कई clouds के लिए machine images बनाता है।
- एडब्ल्यूएस EC2 Auto Scaling instance refresh एक group में instances को एक अद्यतन launch template से launch किए instances से बदलता है।
- बॉटलरॉकेट और फ़्लैटकार कंटेनर लिनक्स जैसे container-अनुकूलित operating systems read-only, image-आधारित सिस्टमों के रूप में ship होते हैं जो पूरी image बदलकर अद्यतन होते हैं।

## संबंधित पैटर्न

- [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/): images और fleets परिभाषित करता है; अपरिवर्तनीयता तय करती है कि वे बदले जाते हैं, संपादित नहीं।
- [फ़ीनिक्स सर्वर](../फ़ीनिक्स-सर्वर/): आवधिक पुनर्निर्माण; बिल्कुल संशोधित न करने का पूरक, और उससे कमज़ोर।
- [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/): application build पर लागू वही artifact-promotion अनुशासन।
- [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/) और [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/): एक पीढ़ी को अगली से बदलने के लिए rollout रणनीतियाँ।
- [स्नोफ़्लेक सर्वर](../स्नोफ़्लेक-सर्वर/): वह anti-pattern जिसे यह रोकता है।
- [GitOps](../gitops/): यह घोषित करने का एक सामान्य तरीक़ा कि कौन सा image संस्करण चलना चाहिए।
- [अपरिवर्तनीय ऑब्जेक्ट](../अपरिवर्तनीय-ऑब्जेक्ट/): program मानों के स्तर पर वही सिद्धांत।

## संदर्भ और आगे पढ़ने के लिए

- Kief Morris, “ImmutableServer”, martinfowler.com, 2013। <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler, “PhoenixServer”, martinfowler.com, 2012। <https://martinfowler.com/bliki/PhoenixServer.html>
- Martin Fowler, “ConfigurationSynchronization”, martinfowler.com, 2012। <https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, दूसरा संस्करण, O'Reilly Media, 2020।
- Chad Fowler, “Trash Your Servers and Burn Your Code: Immutable Infrastructure and Disposable Components”, blog post, 2013। इस दृष्टिकोण के लिए एक शुरुआती, व्यापक रूप से उद्धृत तर्क।
- Jez Humble और David Farley, *Continuous Delivery*, Addison-Wesley, 2010। <https://martinfowler.com/books/continuousDelivery.html>
- HashiCorp, Packer दस्तावेज़ीकरण। <https://developer.hashicorp.com/packer/docs>
- AWS, “Use an instance refresh to update instances in an Auto Scaling group”, Amazon EC2 Auto Scaling User Guide। <https://docs.aws.amazon.com/autoscaling/ec2/userguide/asg-instance-refresh.html>
