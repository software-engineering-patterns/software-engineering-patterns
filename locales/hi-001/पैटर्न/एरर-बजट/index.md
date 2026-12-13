---
title: एरर बजट
slug: एरर-बजट
category: devops
kind: pattern
summary: आपका service level objective जितनी अविश्वसनीयता की अनुमति देता है उसे एक budget मानें जिसे टीमें बदलाव और जोखिम पर खर्च कर सकती हैं, और पहले से सहमत हों कि इसके समाप्त होने पर क्या होता है।
aliases:
  - एरर बजट
  - त्रुटि बजट
  - त्रुटि बजट नीति
  - Error Budget
  - Error Budget Policy
tags:
  - site-reliability-engineering
  - reliability
  - release-management
  - alerting
related:
  - सर्विस-लेवल-ऑब्जेक्टिव
  - गोल्डन-सिग्नल
  - कैनरी-रिलीज़
  - डिप्लॉयमेंट-पाइपलाइन
  - फ़ीचर-टॉगल
  - दोषरहित-पोस्टमॉर्टम
  - इंसिडेंट-कमांड
  - कंटीन्यूअस-डिप्लॉयमेंट
---
# एरर बजट

## सारांश

एक error budget अविश्वसनीयता की वह मात्रा है जिसकी एक [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) अनुमति देता है: 99.9% उपलब्धता उद्देश्य के साथ, अवधि में 0.1% अनुरोध विफल हो सकते हैं। हर विफलता को एक हार मानने के बजाय, टीम उस 0.1% को releases, प्रयोगों, और नियोजित रखरखाव पर खर्च करने के लिए एक budget मानती है। एक लिखित error budget नीति बताती है कि budget लगभग या पूरी तरह खर्च होने पर क्या बदलता है, आमतौर पर विश्वसनीयता ठीक होने तक जोखिम भरी releases को धीमा या रोकना।

## अन्य नाम

त्रुटि बजट नीति (Error Budget Policy), जब budget के उपभोग के साथ क्या करना है इस बारे में सहमति का उल्लेख हो।

## उद्देश्य

सुविधाएँ ship करने और एक सर्विस को विश्वसनीय रखने के बीच संघर्ष को एक साझा, मात्रात्मक नियम में बदलें, ताकि सर्विस स्वस्थ होने पर टीमें तेज़ी से चलें और जब उपयोगकर्ताओं को चोट पहुँच रही हो तो स्वचालित रूप से और बिना बातचीत के विश्वसनीयता काम पर स्थानांतरित हों।

## समस्या

एक subscription video सर्विस में एक product टीम है जो हर दिन ship करना चाहती है और एक platform टीम जो pager रखती है। तीन outages वाले एक कठिन महीने के बाद, platform टीम एक release freeze माँगती है। product विरोध करता है: outages infrastructure के कारण थे, सुविधाओं के कारण नहीं, और तिमाही के लक्ष्य ship करने पर निर्भर हैं। एक उपाध्यक्ष निर्णय लेते हैं, और दोनों टीमों को लगता है कि निर्णय मनमाना था। अगले महीने भूमिकाएँ उलटकर बहस दोहराई जाती है: सर्विस हफ़्तों से पूरी तरह स्थिर है, फिर भी एक घबराया release manager हर बदलाव के लिए दो-दिन के soak पर ज़ोर देता है।

असहमति वास्तव में तथ्यों के बारे में नहीं है। दोनों टीमें चाहती हैं कि उपयोगकर्ता ख़ुश रहें। उनमें जो कमी है वह “कितनी अविश्वसनीयता स्वीकार्य है, और हमने कितनी उपयोग की है?” का एक साझा उत्तर है। इसके बिना, हर release निर्णय उस सप्ताह सबसे ज़्यादा प्रबलता से महसूस करने वाले द्वारा चलाई गई एक बातचीत है, और विश्वसनीयता या तो अति-संरक्षित है (सबको धीमा करते हुए) या कम-संरक्षित (अगले बड़े outage तक)।

## संदर्भ और प्रभावी कारक

- **बदलाव outages का मुख्य स्रोत है।** production incidents का एक बड़ा हिस्सा एक deployment या configuration बदलाव के बाद आता है, इसलिए release गति और विश्वसनीयता जुड़ी हैं।
- **कुछ अविश्वसनीयता स्वीकार्य है।** उपयोगकर्ता शायद ही कभी 99.99% और 99.999% के बीच अंतर नोटिस करते हैं, और अतिरिक्त नौ की लागत बड़ी है। SRE पुस्तक का अध्याय “Embracing Risk” ठीक इसी कारण से error budget प्रस्तुत करता है।
- **प्रोत्साहन अलग होते हैं।** developers को सुविधाओं के लिए पुरस्कृत किया जाता है, operators को स्थिरता के लिए। एक साझा metric उन्हें फिर से संरेखित करता है।
- **निर्णय संकट से पहले लिए जाने चाहिए।** एक outage के बीच सहमत नीतियाँ डर और वरिष्ठता से आकार लेती हैं।
- **सभी विफलताएँ स्व-प्रेरित नहीं हैं।** निर्भरता outages, cloud प्रदाता incidents, और traffic उछाल भी budget खर्च करते हैं।
- **alerting को तात्कालिकता की भावना चाहिए।** एक-मिनट की झलक और एक धीमा, स्थिर रिसाव दोनों मायने रखते हैं, लेकिन अलग समय-पैमानों पर।

## समाधान

SLO से error budget गणना करें, ट्रैक करें कि SLO अवधि में इसका कितना उपभोग हुआ, और सीमाओं से एक लिखित नीति संलग्न करें।

अंकगणित सरल है। अगर उद्देश्य `SLO` है (उदाहरण के लिए 0.999), तो budget अवधि में मान्य घटनाओं का `1 - SLO` है। 30 दिनों में 5 करोड़ checkout अनुरोधों के साथ, एक 99.9% उद्देश्य 50,000 विफल अनुरोधों की अनुमति देता है। एक समय-आधारित उपलब्धता SLO के लिए, 30 दिनों में 99.9% लगभग 43 मिनट की कुल अनुपलब्धता की अनुमति देता है।

प्रतिभागी हैं:

- **SLO**: वह उद्देश्य और अवधि जिससे budget व्युत्पन्न होता है।
- **Budget tracker**: SLI से उपभोग और शेष budget निरंतर गणना करता है।
- **Burn-rate alerts**: burn rate यह है कि budget कितनी तेज़ी से खर्च हो रहा है उस दर के सापेक्ष जो इसे ठीक अवधि के अंत में समाप्त करेगी। 1 का burn rate पूरा budget ठीक एक अवधि में उपयोग करता है; 14.4 का burn rate एक 30-दिन budget को लगभग दो दिनों में समाप्त करता है। *Site Reliability Workbook* एक लंबी और एक छोटी अवधि दोनों पर मापे उच्च burn rates पर page करने, और धीमे burns के लिए tickets खोलने की अनुशंसा करती है।
- **Error budget नीति**: product स्वामी, development टीम, और SRE या operations टीम द्वारा हस्ताक्षरित एक दस्तावेज़। यह बताता है कि दी गई सीमाओं पर क्या होता है: उदाहरण के लिए, जब budget समाप्त होता है, तो इसके ठीक होने तक केवल महत्वपूर्ण सुधार और सुरक्षा patches ship होते हैं, और किसी भी एकल incident के लिए एक postmortem आवश्यक है जिसने इसका पाँचवें हिस्से से अधिक उपभोग किया।
- **Release gate**: [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) में स्वचालन जो शेष budget पढ़ता है और नीति लागू करता है।
- **Escalation पथ**: जब टीमें नीति लागू करने पर असहमत हों तो कौन तय करता है।

budget खर्च करने का लक्ष्य नहीं है। एक टीम जो लगातार अपने अधिकांश budget को अप्रयुक्त छोड़कर अवधि समाप्त करती है वह तेज़ी से release करने, जोखिम भरे प्रयोग चलाने, या इस पर पुनर्विचार करने का जोखिम उठा सकती है कि उसका SLO बहुत ढीला है या नहीं।

## संरचना

```mermaid
flowchart TB
    SLI["SLI: good / valid events"] --> Tracker[Budget tracker]
    SLO["SLO 99.9% over 30 days"] --> Tracker
    Tracker --> Burn{Burn rate}
    Burn -->|">= 14.4 over 1 h and 5 min"| Page[Page on-call]
    Burn -->|">= 6 over 6 h and 30 min"| Page
    Burn -->|">= 1 over 3 days and 6 h"| Ticket[Open a ticket]
    Tracker --> Remaining{Budget remaining}
    Remaining -->|"> 0"| Ship[Normal releases]
    Remaining -->|"<= 0"| Freeze[Policy: critical fixes only]
    Freeze --> Work[Reliability work prioritized]
```

tracker दो चीज़ें गणना करने के लिए SLI को SLO के साथ जोड़ता है। burn rate, जोड़ीदार लंबी और छोटी अवधियों पर, alerting चलाता है: तेज़ burns किसी को page करते हैं, धीमे burns एक ticket खोलते हैं। शेष budget नीति चलाता है: जब तक budget बचा है, releases सामान्य रूप से बहती हैं; जब यह खर्च हो जाता है, release gate केवल छूट प्राप्त बदलावों की अनुमति देता है और चलती अवधि के ठीक होने तक टीम की प्राथमिकताएँ विश्वसनीयता पर स्थानांतरित होती हैं।

## उदाहरण

नीचे का TypeScript एक checkout सर्विस के लिए पैटर्न के दो हिस्से लागू करता है: *Site Reliability Workbook* की सीमाओं के साथ बहु-अवधि, बहु-burn-rate alerting, और एक release gate जो टीम की error budget नीति लागू करता है।

```typescript
interface WindowCounts { valid: number; bad: number }

interface CountsSource {
  // Counts of valid and bad events for the last N minutes.
  counts(service: string, minutes: number): Promise<WindowCounts>;
}

interface BurnRule {
  severity: "page" | "ticket";
  longMinutes: number;
  shortMinutes: number;
  burnRate: number;
}

// Thresholds for a 30-day window: 2% of budget in 1 hour, 5% in 6 hours, 10% in 3 days.
const burnRules: readonly BurnRule[] = [
  { severity: "page", longMinutes: 60, shortMinutes: 5, burnRate: 14.4 },
  { severity: "page", longMinutes: 360, shortMinutes: 30, burnRate: 6 },
  { severity: "ticket", longMinutes: 4_320, shortMinutes: 360, burnRate: 1 },
];

export class ErrorBudget {
  private readonly allowedErrorRate: number;

  constructor(
    private readonly service: string,
    objective: number,
    private readonly windowMinutes: number,
    private readonly source: CountsSource,
  ) {
    if (objective <= 0 || objective >= 1) throw new Error("objective must be between 0 and 1");
    this.allowedErrorRate = 1 - objective;
  }

  async burnRate(minutes: number): Promise<number> {
    const { valid, bad } = await this.source.counts(this.service, minutes);
    if (valid === 0) return 0;
    return bad / valid / this.allowedErrorRate;
  }

  // Fraction of the window's budget still unused; negative when overspent.
  async remaining(): Promise<number> {
    const { valid, bad } = await this.source.counts(this.service, this.windowMinutes);
    const allowed = valid * this.allowedErrorRate;
    return allowed === 0 ? 1 : 1 - bad / allowed;
  }

  // Both windows must exceed the threshold: the long one proves the burn is
  // significant, the short one proves it is still happening.
  async firingAlerts(): Promise<BurnRule[]> {
    const firing: BurnRule[] = [];
    for (const rule of burnRules) {
      const [long, short] = await Promise.all([this.burnRate(rule.longMinutes), this.burnRate(rule.shortMinutes)]);
      if (long >= rule.burnRate && short >= rule.burnRate) firing.push(rule);
    }
    return firing;
  }
}
```

release gate production deployment से पहले pipeline में एक चरण के रूप में चलता है। यह टीमों द्वारा हस्ताक्षरित नीति को, छूटों सहित, encode करता है, ताकि निर्णय मंगलवार दोपहर 3 बजे और एक launch से पहले शुक्रवार शाम 6 बजे एक जैसा हो।

```typescript
type ChangeKind = "feature" | "refactor" | "bug-fix" | "security" | "reliability";

interface ReleaseRequest { service: string; version: string; kind: ChangeKind; linkedIncident?: string }
interface GateDecision { allowed: boolean; reason: string }

const exemptWhenExhausted: ReadonlySet<ChangeKind> = new Set(["security", "reliability"]);

async function releaseGate(budget: ErrorBudget, request: ReleaseRequest): Promise<GateDecision> {
  const [remaining, alerts] = await Promise.all([budget.remaining(), budget.firingAlerts()]);
  const paging = alerts.some((a) => a.severity === "page");

  if (paging && !exemptWhenExhausted.has(request.kind)) {
    return { allowed: false, reason: "Budget is burning fast right now; only security and reliability fixes may ship." };
  }
  if (remaining <= 0 && !exemptWhenExhausted.has(request.kind)) {
    const fixesIncident = request.kind === "bug-fix" && request.linkedIncident !== undefined;
    if (!fixesIncident) {
      return { allowed: false, reason: `Error budget exhausted (${Math.round(remaining * 100)}%); see the error budget policy.` };
    }
  }
  return { allowed: true, reason: `Budget remaining: ${Math.round(remaining * 100)}%` };
}

declare const metrics: CountsSource;

const checkoutBudget = new ErrorBudget("checkout", 0.999, 30 * 24 * 60, metrics);
const decision = await releaseGate(checkoutBudget, { service: "checkout", version: "2024.11.3", kind: "feature" });
if (!decision.allowed) {
  console.error(decision.reason);
  process.exitCode = 1; // fail the pipeline step
}
```

ticket नियम तीन दिनों पर 1 का burn rate उपयोग करता है: उस गति पर budget ठीक अवधि के अंत में समाप्त होता है, जो कार्य घंटों के दौरान ध्यान का हक़दार है लेकिन रात में एक page का नहीं।

## कब उपयोग करें

- आपके पास एक सार्थक SLO है जिस पर हितधारक सहमत हैं, और आप चाहते हैं कि यह केवल dashboards के बजाय निर्णय चलाए।
- development और operations release गति, freezes, या प्राथमिकताओं पर बार-बार असहमत होते हैं।
- on-call alerts शोरगुल वाले हैं, और आप केवल तब page करना चाहते हैं जब उपयोगकर्ता-दृश्य विश्वसनीयता वास्तव में जोखिम में हो।
- आप बार-बार deploy करते हैं और जब बदलाव उपयोगकर्ताओं को चोट पहुँचाना शुरू करें तो एक स्वचालित, नीति-आधारित ब्रेक चाहते हैं।
- आपको सबूत के साथ विश्वसनीयता निवेश, या घटी प्रक्रिया, को उचित ठहराना है।

## कब उपयोग न करें

- एक विश्वसनीय SLI होने से पहले। उपयोगकर्ताओं को न दर्शाने वाले एक metric से गणना किया एक budget बड़े आत्मविश्वास के साथ ग़लत व्यवहार लागू करता है।
- जब नेतृत्व नीति का सम्मान नहीं करेगा। अगर पहला समाप्त budget एक launch के लिए अनदेखा किया जाता है, तो नीति दिखावा है; पहले सहमति ठीक करें।
- इतने कम traffic वाली सर्विसों के लिए कि एक अकेला विफल अनुरोध budget उड़ा देता है। एक gate लागू करने से पहले लंबी अवधियाँ उपयोग करें, सर्विसों को एकत्रित करें, या [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/) पर निर्भर करें।
- सुरक्षा-महत्वपूर्ण सिस्टमों के लिए जहाँ विफलताओं का एक “budget” स्वीकार्य नहीं, जैसे चिकित्सा उपकरण या उड़ान नियंत्रण। उन्हें अलग आश्वासन विधियाँ चाहिए।
- टीमों के बीच एक हथियार के रूप में। अगर budget निर्णय लेने के बजाय दोष देने के लिए उपयोग किया जाता है, तो यह उस [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/) संस्कृति को तोड़ता है जिस पर यह निर्भर है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| राय-चालित release बहसों को एक पूर्व-सहमत नियम से बदलता है | केवल उतना अच्छा जितना वह SLI और SLO जिससे यह व्युत्पन्न होता है |
| उपयोगकर्ता प्रभाव के आसपास development और operations के प्रोत्साहन संरेखित करता है | जब budget बाहरी कारणों से खर्च होता है तो freezes महत्वपूर्ण सुविधाओं को रोक सकते हैं |
| विश्वसनीयता को release स्वतंत्रता से पुरस्कृत करता है | एक समय-सीमा के साथ पहले संघर्ष से बचने के लिए कार्यकारी समर्थन चाहिए |
| burn-rate alerts वास्तविक उपयोगकर्ता प्रभाव के लिए page करते हैं और शोर घटाते हैं | burn-rate गणित और बहु-अवधि alerts सीमा alerts से समझने में कठिन हैं |
| incidents की लागत को एक साझा मुद्रा में दृश्य बनाता है | टीमें अपने budget की रक्षा के लिए SLI से खेल सकती हैं |

केंद्रीय तनाव नियम और विवेक के बीच है। एक error budget का मूल्य इसकी स्वचालित, पूर्व-सहमत प्रकृति से आता है: धीमा होने के लिए किसी को बहस जीतने की ज़रूरत नहीं। फिर भी वास्तविक स्थितियों में एक cloud प्रदाता के कारण outages, एक अनुबंध से जुड़ा एक launch, या एक अकेले असामान्य traffic उछाल से उड़ा एक budget शामिल हैं। एक अच्छी नीति अपने अपवादों को पहले से नाम देकर (उदाहरण के लिए, क्या third-party outages गिने जाते हैं, और कौन एक बार का अपवाद दे सकता है) और हर अपवाद का record रखकर इसे संभालती है, ताकि बार-बार के overrides दृश्य हों और SLO या नीति की समीक्षा ट्रिगर करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **नीति लिखें और इस पर हस्ताक्षर करवाएँ।** *Site Reliability Workbook* में लक्ष्यों, ग़ैर-लक्ष्यों, सीमाओं, outage संचालन, और escalation को कवर करने वाली एक उदाहरण error budget नीति शामिल है। दबाव में एक का आविष्कार करने के बजाय इसे अनुकूलित करें।
- **तय करें कि budget क्या खर्च करता है।** अधिकांश टीमें सभी उपयोगकर्ता-दृश्य विफलताएँ गिनती हैं, कारण जो भी हो, क्योंकि उपयोगकर्ताओं को परवाह नहीं कि ग़लती किसकी थी। कुछ घोषित निर्भरता outages को बाहर रखती हैं; कोई भी विकल्प ठीक है अगर यह लिखा हो।
- **बहु-अवधि, बहु-burn-rate alerts उपयोग करें।** एक अकेली सीमा या तो तेज़ outages पर बहुत देर से या धीमे रिसावों पर बहुत बार page करती है। एक लंबी अवधि को एक छोटी के साथ जोड़ना समस्या ठीक होने के बाद alerts को जल्दी reset भी करता है।
- **freezes को विशिष्ट बनाएँ।** “सभी बदलाव रोकें” ठीक उन सुधारों को रोक सकता है जिनकी आपको ज़रूरत है। सुरक्षा patches, विश्वसनीयता काम, और rollbacks को छूट दें।
- **budget को progressive delivery में खिलाएँ।** एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) या [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) rollout जो आधार रेखा से मापने योग्य रूप से तेज़ी से budget खाता है स्वचालित रूप से रुकना चाहिए।
- **retrospectives में उपभोग की समीक्षा करें।** देखें कि किन incidents और किस प्रकार के बदलाव ने सबसे ज़्यादा budget खाया, और वहाँ निवेश करें।
- **अप्रयुक्त budget पर नज़र रखें।** हर अवधि को लगभग पूरे budget के साथ समाप्त करना सुझाता है कि SLO बहुत ढीला है, या टीम बहुत सावधान है और तेज़ी से release कर सकती है।
- **नियोजित रखरखाव को स्पष्ट रूप से संभालें।** या तो इसे जानबूझकर budget खर्च करने के लिए निर्धारित करें या SLI परिभाषा में इसे बाहर रखें, लेकिन इसे अस्पष्ट न छोड़ें।

## ज्ञात उपयोग

- गूगल SRE ने launch गति को विश्वसनीयता के विरुद्ध संतुलित करने के लिए error budgets प्रस्तुत किए, जैसा *Site Reliability Engineering* पुस्तक और workbook में वर्णित है।
- गूगल क्लाउड मॉनिटरिंग, डेटाडॉग, ग्राफ़ाना, और अन्य observability उत्पाद error budget उपभोग दिखाते हैं और SLOs पर burn-rate alerting का समर्थन करते हैं।
- स्लॉथ और पिरा जैसे open-source SLO उपकरण SLO परिभाषाओं से बहु-अवधि, बहु-burn-rate प्रोमेथियस alerting नियम उत्पन्न करते हैं।
- SRE प्रथाएँ अपनाने वाले कई संगठन workbook के उदाहरण पर आधारित आंतरिक error budget नीतियाँ प्रकाशित करते हैं।

## संबंधित पैटर्न

- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): लक्ष्य परिभाषित करता है; error budget अनुमत कमी और इसे खर्च करने की नीति है।
- [गोल्डन सिग्नल](../गोल्डन-सिग्नल/): त्रुटियाँ और latency सामान्य संकेत हैं जिनके budgets ट्रैक किए जाते हैं।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): नीति को एक release gate के रूप में लागू करने की स्वाभाविक जगह।
- [कंटीन्यूअस डिप्लॉयमेंट](../कंटीन्यूअस-डिप्लॉयमेंट/): error budgets टीमों को एक स्वचालित ब्रेक रखते हुए निरंतर deploy करते रहने देते हैं।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): सीमित करता है कि एक ख़राब release रोके जाने से पहले कितना budget खा सकती है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): आपको redeploy के बिना एक budget-जलाने वाली सुविधा बंद करने देता है।
- [इंसिडेंट कमांड](../इंसिडेंट-कमांड/): एक तेज़ burn अक्सर एक औपचारिक incident प्रतिक्रिया ट्रिगर करता है।
- [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/): नीतियाँ आमतौर पर उन incidents के लिए एक माँगती हैं जो budget का एक बड़ा हिस्सा खाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly, 2016, अध्याय 3, “Embracing Risk”। <https://sre.google/sre-book/embracing-risk/>
- वही पुस्तक, अध्याय 4, “Service Level Objectives”। <https://sre.google/sre-book/service-level-objectives/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, और Stephen Thorne (संपादक), *The Site Reliability Workbook: Practical Ways to Implement SRE*, O'Reilly, 2018, अध्याय 5, “Alerting on SLOs”। <https://sre.google/workbook/alerting-on-slos/>
- वही workbook, परिशिष्ट “Example Error Budget Policy”। <https://sre.google/workbook/error-budget-policy/>
- वही workbook, अध्याय 2, “Implementing SLOs”। <https://sre.google/workbook/implementing-slos/>
- Alex Hidalgo, *Implementing Service Level Objectives: A Practical Guide to SLIs, SLOs, and Error Budgets*, O'Reilly, 2020।
- Google Cloud blog, “SRE fundamentals: SLAs vs SLOs vs SLIs”। <https://cloud.google.com/blog/products/devops-sre/sre-fundamentals-slis-slas-and-slos>
- Wikipedia, “Site reliability engineering”। <https://en.wikipedia.org/wiki/Site_reliability_engineering>
