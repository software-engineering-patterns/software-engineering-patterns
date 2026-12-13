---
title: फ़ीनिक्स सर्वर
slug: फ़ीनिक्स-सर्वर
category: devops
kind: pattern
summary: servers को नियमित रूप से नष्ट करें और उनकी परिभाषाओं से फिर से बनाएँ, ताकि भटकाव मिट जाए और फिर से बनाने की क्षमता निरंतर सिद्ध हो।
aliases:
  - फ़ीनिक्स सर्वर
  - फ़ीनिक्स
  - सर्वर पुनर्चक्रण
  - Phoenix Server
  - Phoenix
  - Server Recycling
tags:
  - devops
  - configuration-management
  - reliability
  - security
related:
  - अपरिवर्तनीय-इन्फ्रास्ट्रक्चर
  - इन्फ्रास्ट्रक्चर-ऐज़-कोड
  - स्नोफ़्लेक-सर्वर
  - केऑस-इंजीनियरिंग
  - ऑटोस्केलिंग
  - रोलिंग-डिप्लॉयमेंट
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - गेम-डे
---
# फ़ीनिक्स सर्वर

## सारांश

एक phoenix server एक server है जिसे नियमित रूप से जलाकर शुरू से फिर से बनाया जाता है, इसकी source परिभाषा से, केवल कुछ टूटने पर नहीं बल्कि एक कार्यक्रम पर। फिर से बनाना पिछले पुनर्निर्माण के बाद से घुसे हर अदर्ज बदलाव को मिटाता है, और इसे अक्सर करना साबित करता है कि आप अभी भी फिर से बना सकते हैं। नाम उस पौराणिक पक्षी से आता है जो अपनी राख से फिर उठता है।

## अन्य नाम

फ़ीनिक्स (Phoenix), सर्वर पुनर्चक्रण (Server Recycling), या instance rotation। cloud प्रदाता इसे एक “maximum instance lifetime” या “node auto-upgrade” setting के रूप में उजागर करते हैं।

## उद्देश्य

servers के विनाश और पुनर्निर्माण को एक दुर्लभ आपातकाल के बजाय एक बार-बार, नियमित, स्वचालित घटना बनाकर विन्यास भटकाव रोकें और पुनर्प्राप्ति योग्यता सत्यापित करें।

## समस्या

एक analytics कंपनी report-generation servers का एक cluster चलाती है। वे विन्यास प्रबंधन कोड में परिभाषित हैं और तीन साल पहले सभी इससे बनाए गए थे। तब से, कोड साप्ताहिक फिर से लागू किया गया है। सब मानते हैं कि servers कोड से मेल खाते हैं।

वे नहीं खाते। उन तीन वर्षों के दौरान, किसी ने एक PDF rendering bug ठीक करने के लिए हाथ से एक font package install किया। एक incident के दौरान एक kernel parameter tune किया गया। अस्थायी files साफ़ करने वाला एक cron job छह में से दो hosts पर जोड़ा गया। विन्यास उपकरण ने कभी नोटिस नहीं किया, क्योंकि यह केवल उन संसाधनों को जाँचता है जिन्हें प्रबंधित करने को कहा गया; यह बाक़ी सब के बारे में चुप है।

फिर एक host मर जाता है। टीम कोड से एक प्रतिस्थापन बनाती है, और यह production में विफल होता है: PDFs ग़लत fonts के साथ render होते हैं, और इसकी disk एक दिन में भर जाती है। कोई नहीं जानता क्यों, क्योंकि ज्ञान पुराने hosts पर रहता था और उनके साथ मर गया। टीम एक outage के दौरान सीखती है कि उनकी परिभाषाएँ अधूरी थीं। एक server जितना लंबा जीता है, उतने अधिक ऐसे आश्चर्य जमा होते हैं, और “कोड क्या कहता है” और “वास्तव में क्या चलता है” के बीच अंतर उतना बड़ा होता है।

## संदर्भ और प्रभावी कारक

- **विन्यास उपकरण केवल वही देखते हैं जो वे प्रबंधित करते हैं।** विन्यास फिर से लागू करना प्रबंधित संसाधनों में भटकाव ठीक करता है और बाक़ी को अनदेखा करता है, जैसा Martin Fowler अपने मूल वर्णन में बताते हैं।
- **फिर से बनाने की क्षमता चुपचाप क्षय होती है।** एक पुनर्निर्माण पथ जिसका कभी अभ्यास नहीं होता किसी के नोटिस किए बिना टूटता है: एक mirror से एक package हटाया जाता है, एक base image अप्रचलित होती है, एक bootstrap script एक host पर निर्भर है जो सेवानिवृत्त हो चुका।
- **लंबे जीवित servers जोखिम जमा करते हैं।** memory leaks, भरी disks, बासी certificates, और unpatched kernels सभी uptime के साथ बदतर होते हैं।
- **हमलावरों को स्थायित्व पसंद है।** एक समझौता किया server जो वर्षों जीता है एक घुसपैठिए को वर्ष देता है। छोटे जीवनकाल खिड़की छोटी करते हैं।
- **प्रतिस्थापन बाधित करता है।** हर पुनर्निर्माण in-memory caches और connections गिराता है, और एक लापरवाह recycler क्षमता गिरा सकता है।
- **हर server सस्ते में फिर से नहीं बनाया जा सकता।** stateful सिस्टमों को पुनर्निर्माण से बचने के लिए डेटा चाहिए।

## समाधान

हर server के लिए एक अधिकतम आयु सेट करें और इसे स्वचालित रूप से लागू करें। जब एक server अपनी आयु सीमा तक पहुँचता है, इसे सेवा से बाहर करें, नष्ट करें, और provisioning सिस्टम को वर्तमान परिभाषाओं से एक प्रतिस्थापन बनाने दें। इन पुनर्निर्माणों को समय में फैलाएँ ताकि किसी भी क्षण क्षमता का केवल एक छोटा अंश बदला जा रहा हो।

क्योंकि प्रतिस्थापन परिभाषा से शुरू होता है, कोड में न पकड़ी कोई भी चीज़ ग़ायब हो जाती है। पहले कुछ पुनर्चक्रण अंतराल उजागर कर सकते हैं: यही बात है। हर अंतराल परिभाषा में ठीक होता है, server पर नहीं, और अगली पीढ़ी सुधार विरासत में पाती है। कुछ समय बाद, परिभाषा पूर्ण है क्योंकि अधूरी परिभाषाएँ पकड़ी जाती रहती हैं।

प्रतिभागी हैं:

- **Server definition**: image, template, या विन्यास कोड जो एक server का पूरी तरह वर्णन करता है। आमतौर पर [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/) से प्रबंधित।
- **Provisioner**: एक autoscaling group, instance group, या orchestrator जो परिभाषा से नए बनाकर servers की वांछित संख्या चलती रखता है।
- **Recycler**: एक निर्धारित job या अंतर्निहित platform सुविधा जो अपनी आयु सीमा से आगे के servers चुनती है और उन्हें सेवानिवृत्त करती है।
- **Disruption budget**: एक नियम जो सीमित करता है कि एक साथ कितनी क्षमता सेवानिवृत्त हो सकती है, और जो सर्विस अस्वस्थ होने पर पुनर्चक्रण रोकता है।
- **External state**: डेटा, sessions, और logs जो server के बाहर रहते हैं ताकि वे इसके विनाश से बचें।

## संरचना

```mermaid
sequenceDiagram
    participant Sched as Scheduler
    participant Rec as Recycler
    participant LB as Load balancer
    participant Old as Old server
    participant Prov as Provisioner
    participant New as New server
    Sched->>Rec: hourly tick
    Rec->>Rec: find servers older than max age, check budget
    Rec->>LB: deregister old server
    LB-->>Old: drain connections
    Rec->>Old: terminate
    Prov->>New: build from current definition
    New->>LB: register after passing health checks
```

हर tick पर, recycler अपनी अधिकतम आयु से आगे के servers खोजता है। यह disruption budget जाँचता है: क्या सर्विस स्वस्थ है, और क्या पर्याप्त क्षमता पहले से सेवा में है? अगर हाँ, तो यह सबसे पुराने server को अपंजीकृत करता है, इसे drain होने देता है, और समाप्त करता है। provisioner अनुपस्थित क्षमता देखता है और वर्तमान परिभाषा से एक नया server बनाता है, जो [health checks](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) पास करने पर पंजीकृत होता है। फिर recycler अगला ले सकता है।

## उदाहरण

अधिकांश platforms building blocks प्रदान करते हैं (एक autoscaling group जो समाप्त instances बदलता है, draining के साथ एक load balancer), इसलिए जो हिस्सा आप लिखते हैं वह recycler की नीति है। यह TypeScript recycler एक कार्यक्रम पर चलता है। यह प्रति run प्रति group अधिकतम एक server सेवानिवृत्त करता है, कभी एक server सेवानिवृत्त नहीं करता जब group क्षमता से कम या अस्वस्थ हो, और दर्ज करता है कि हर server क्यों पुनर्चक्रित हुआ।

```typescript
export interface Server {
  id: string;
  group: string;
  launchedAt: Date;
  healthy: boolean;
}

export interface ServerGroup {
  name: string;
  desiredCapacity: number;
  maxAgeMs: number;
}

export interface Platform {
  listGroups(): Promise<ServerGroup[]>;
  listServers(group: string): Promise<Server[]>;
  deregister(server: Server): Promise<void>;          // removes from load balancer, waits for draining
  terminate(server: Server): Promise<void>;           // provisioner builds the replacement
}

export interface RecycleDecision {
  group: string;
  serverId?: string;
  action: "recycled" | "skipped";
  reason: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class PhoenixRecycler {
  constructor(
    private readonly platform: Platform,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async runOnce(): Promise<RecycleDecision[]> {
    const decisions: RecycleDecision[] = [];
    for (const group of await this.platform.listGroups()) {
      decisions.push(await this.recycleOne(group));
    }
    return decisions;
  }

  private async recycleOne(group: ServerGroup): Promise<RecycleDecision> {
    const servers = await this.platform.listServers(group.name);
    const healthy = servers.filter((s) => s.healthy);

    // Disruption budget: only recycle from a full, healthy group, one server at a time.
    if (healthy.length < group.desiredCapacity) {
      return { group: group.name, action: "skipped", reason: `${healthy.length}/${group.desiredCapacity} healthy` };
    }

    const now = this.now().getTime();
    const expired = servers
      .filter((s) => now - s.launchedAt.getTime() > group.maxAgeMs)
      .sort((a, b) => a.launchedAt.getTime() - b.launchedAt.getTime());

    const oldest = expired[0];
    if (!oldest) return { group: group.name, action: "skipped", reason: "no server past max age" };

    await this.platform.deregister(oldest);
    await this.platform.terminate(oldest);
    const ageDays = ((now - oldest.launchedAt.getTime()) / DAY_MS).toFixed(1);
    return { group: group.name, serverId: oldest.id, action: "recycled", reason: `age ${ageDays} days` };
  }
}
```

इसे हर घंटे चलाने वाला job छोटा है। हर निर्णय log करना आपको पुनर्निर्माणों का एक [ऑडिट ट्रेल](../ऑडिट-ट्रेल/) देता है, और प्रति group सबसे पुराने server की आयु पर एक metric आपको बताता है कि पुनर्चक्रण साथ चल रहा है या नहीं।

```typescript
const recycler = new PhoenixRecycler(cloudPlatform);

const decisions = await recycler.runOnce();
for (const d of decisions) {
  console.info(JSON.stringify({ event: "phoenix.decision", ...d }));
}

const recycled = decisions.filter((d) => d.action === "recycled").length;
metrics.gauge("phoenix.recycled_per_run", recycled);

declare const cloudPlatform: Platform;
declare const metrics: { gauge(name: string, value: number): void };
```

सात-दिन की अधिकतम आयु, एक प्रति घंटा कार्यक्रम, और प्रति run प्रति group एक server के साथ, बीस servers का एक group हर सप्ताह पूरी तरह फिर से बनता है, और पुनर्चक्रण के कारण कभी एक से अधिक server rotation से बाहर नहीं होता। अगर नए servers health checks विफल करते हैं, तो group क्षमता से नीचे गिरता है और recycler अपने आप रुकता है जब तक कोई परिभाषा ठीक नहीं करता।

## कब उपयोग करें

- servers लंबे जीवित हैं और विन्यास फिर से लागू करके अनुरक्षित हैं, और आपको संदेह है कि वे अब अपनी परिभाषाओं से मेल नहीं खाते।
- आप निरंतर सबूत चाहते हैं कि हर server कोड से फिर से बनाया जा सकता है, इससे पहले कि एक outage आपके लिए इसे परखे।
- सुरक्षा नीति नियमित patching माँगती है, और एक ताज़ा patched base से फिर से बनाना जगह पर patch करने से आसान है।
- आप सीमित करना चाहते हैं कि एक घुसपैठिया एक समझौता किए host पर कितनी देर टिक सकता है।
- आप [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/) की ओर बढ़ रहे हैं और एक सीढ़ी चाहिए जो मौजूदा विन्यास उपकरणों के साथ काम करे।

## कब उपयोग न करें

- एकल-instance stateful सिस्टमों के लिए जहाँ फिर से बनाने का मतलब डेटा बहाल करना है। उन्हें replication और नियोजित failover से संभालें, एक पुनर्चक्रण timer से नहीं।
- जब फिर से बनाने में इतना समय लगता है कि पुनर्चक्रण क्षमता को ध्यान देने योग्य रूप से घटाता है, और आप अतिरिक्त गुंजाइश वहन नहीं कर सकते।
- जब workloads लंबे चलने वाले jobs या connections रखते हैं जिन्हें drain या फिर से शुरू नहीं किया जा सकता; पहले वह ठीक करें, वरना पुनर्चक्रण त्रुटियों का एक स्रोत बन जाता है।
- अगर आपकी परिभाषाएँ अधूरी होने के लिए ज्ञात हैं और सर्विस नाज़ुक है। पहले एक staging वातावरण पुनर्चक्रित करें, अंतराल खोजें, फिर इसे production में चालू करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भटकाव मिटाता है, प्रबंधित संसाधनों के बाहर बदलावों सहित | हर पुनर्निर्माण caches, connections, और गर्म state गिराता है |
| निरंतर साबित करता है कि servers कोड से फिर से बनाए जा सकते हैं | अतिरिक्त क्षमता और एक मज़बूत provisioning पथ चाहिए |
| manual काम के बिना base-image patches उठाता है | परिभाषा अंतरालों को production incidents के रूप में सामने ला सकता है |
| किसी भी समझौते का जीवन छोटा करता है | संचालित और निगरानी करने के लिए एक scheduler और budget तर्क जोड़ता है |
| uptime-संबंधित क्षय (leaks, भरी disks) को नियंत्रण में रखता है | पुनर्निर्माणों के बीच भटकाव नहीं रोकता, केवल इसकी आयु सीमित करता है |

केंद्रीय तनाव स्थिरता और ताज़गी के बीच है। एक server जिसे कभी छुआ नहीं जाता उस दिन तक स्थिर लगता है जब तक यह बदला नहीं जाता और अपुनरुत्पादनीय निकलता है। साप्ताहिक फिर से बनाया एक server लगातार छोटी बाधाओं की क़ीमत पर निरंतर समस्याएँ झाड़ता है। phoenix दाँव यह है कि बार-बार छोटी बाधाएँ दुर्लभ बड़ी बाधाओं से सस्ती हैं। अधिकतम आयु यह पूछकर चुनें कि आप अज्ञात भटकाव को कितनी देर सहन कर सकते हैं, और पुनर्चक्रण को इतना कोमल बनाएँ कि टीम के बाहर कोई इसे नोटिस न करे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **phoenix अपरिवर्तनीयता नहीं है।** एक phoenix server अपने जीवन के दौरान अभी भी विन्यास updates पा सकता है; यह बस लंबा नहीं जीता। [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/) शुरू के बाद किसी भी बदलाव को मना करता है। Kief Morris अपरिवर्तनीय servers को phoenix servers का तार्किक निष्कर्ष बताते हैं। दोनों उपयोग करें: एक अधिकतम आयु के साथ अपरिवर्तनीय servers।
- **जहाँ मौजूद हों platform सुविधाएँ उपयोग करें।** कई autoscaling सर्विसें एक अधिकतम instance जीवनकाल प्रदान करती हैं, और managed Kubernetes सर्विसें node auto-upgrades प्रदान करती हैं जो nodes बदलते हैं। अपना recycler केवल उसके लिए लिखें जो उनमें नहीं।
- **एक disruption budget का सम्मान करें।** कभी पुनर्चक्रित न करें जब group क्षमता से नीचे हो, और त्रुटि दरें बढ़ने पर पूरी तरह रुकें। Kubernetes PodDisruptionBudgets pods के लिए वही विचार encode करते हैं।
- **gracefully drain करें।** load balancer से अपंजीकृत करें और समाप्ति से पहले उड़ान में अनुरोधों की प्रतीक्षा करें; workers को jobs समाप्त या checkpoint करने का एक संकेत दें।
- **सबसे पुरानी आयु की निगरानी करें।** alert करें जब कोई server अपनी अधिकतम आयु को एक अंतर से पार करे। इसका मतलब है पुनर्चक्रण अटका है, अक्सर क्योंकि नए servers ऊपर आने में विफल होते हैं।
- **chaos engineering से अलग करें।** [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/) लचीलापन परखने के लिए servers को यादृच्छिक रूप से मारता है; phoenix पुनर्चक्रण परिभाषाओं को परखने और ताज़ा करने के लिए उन्हें एक कार्यक्रम पर मारता है। दोनों अलग दिशाओं से वही आत्मविश्वास बनाते हैं।
- **non-production में शुरू करें।** एक लंबे जीवित वातावरण का पहला पुनर्चक्रण अदस्तावेज़ित हाथ के संपादन प्रकट करता है; आप उन्हें staging में खोजना चाहते हैं।

## ज्ञात उपयोग

- अमेज़न EC2 Auto Scaling एक अधिकतम instance जीवनकाल का समर्थन करता है जो एक विन्यस्त अवधि के बाद instances बदलता है।
- गूगल Kubernetes Engine node auto-upgrades cluster nodes को एक अद्यतन image से बने नए nodes से बदलते हैं।
- नेटफ़्लिक्स का Chaos Monkey production instances को यादृच्छिक रूप से समाप्त करता है; Martin Fowler का मूल वर्णन इसे एक संबंधित प्रथा के रूप में इंगित करता है।
- यह शब्द थॉटवर्क्स से आता है: Fowler इसे एक आंतरिक चर्चा सूची पर गढ़ने का श्रेय अपने सहकर्मी Kornelis Sietsma को देते हैं।

## संबंधित पैटर्न

- [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/): मज़बूत गारंटी; phoenix servers भटकाव का जीवनकाल सीमित करते हैं, अपरिवर्तनीय servers भटकाव को मना करते हैं।
- [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/): वे परिभाषाएँ देता है जिनसे हर पुनर्निर्माण शुरू होता है।
- [स्नोफ़्लेक सर्वर](../स्नोफ़्लेक-सर्वर/): वह anti-pattern जिसे phoenix servers जला देते हैं।
- [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/): निर्धारित के बजाय यादृच्छिक विनाश, भटकाव के बजाय लचीलेपन पर लक्षित।
- [ऑटोस्केलिंग](../ऑटोस्केलिंग/): provisioning तंत्र जो हर पुनर्चक्रण के बाद क्षमता फिर से बनाता है।
- [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/): वही एक-एक-करके प्रतिस्थापन, आयु के बजाय एक release द्वारा ट्रिगर।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): recycler को बताता है कि एक नया server कब तैयार है और कब रुकना है।
- [गेम डे](../गेम-डे/): एक नियोजित अभ्यास जो जानबूझकर recovery परखता है, जहाँ phoenix पुनर्चक्रण इसे निरंतर परखता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “PhoenixServer”, martinfowler.com, 2012। मूल वर्णन। <https://martinfowler.com/bliki/PhoenixServer.html>
- Martin Fowler, “SnowflakeServer”, martinfowler.com, 2012। <https://martinfowler.com/bliki/SnowflakeServer.html>
- Kief Morris, “ImmutableServer”, martinfowler.com, 2013। <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler, “ConfigurationSynchronization”, martinfowler.com, 2012। <https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, दूसरा संस्करण, O'Reilly Media, 2020।
- AWS, “Replace Auto Scaling instances based on maximum instance lifetime”, Amazon EC2 Auto Scaling User Guide। <https://docs.aws.amazon.com/autoscaling/ec2/userguide/asg-max-instance-lifetime.html>
- Netflix, Chaos Monkey दस्तावेज़ीकरण। <https://netflix.github.io/chaosmonkey/>
- Jez Humble और David Farley, *Continuous Delivery*, Addison-Wesley, 2010। <https://martinfowler.com/books/continuousDelivery.html>
