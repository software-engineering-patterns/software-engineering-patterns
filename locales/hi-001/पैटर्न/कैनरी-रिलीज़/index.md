---
title: कैनरी रिलीज़
slug: कैनरी-रिलीज़
category: devops
kind: pattern
summary: एक नया संस्करण पहले production traffic के एक छोटे, निगरानी वाले टुकड़े पर roll out करें, इसकी वर्तमान संस्करण से तुलना करें, और केवल तब तक उजागर होना बढ़ाएँ जब तक metrics स्वस्थ रहें।
aliases:
  - कैनरी रिलीज़
  - कैनरी डिप्लॉयमेंट
  - कैनरींग
  - प्रगतिशील वितरण
  - Canary Release
  - Canary Deployment
  - Canarying
  - Progressive Delivery
tags:
  - deployment
  - release-engineering
  - risk-reduction
  - observability
related:
  - ब्लू-ग्रीन-डिप्लॉयमेंट
  - रोलिंग-डिप्लॉयमेंट
  - फ़ीचर-टॉगल
  - a-b-टेस्टिंग
  - ट्रैफ़िक-मिररिंग
  - सर्विस-लेवल-ऑब्जेक्टिव
  - एरर-बजट
  - सर्विस-मेश
---
# कैनरी रिलीज़

## सारांश

एक canary release वास्तविक production traffic का एक छोटा हिस्सा, अक्सर 1 से 5 प्रतिशत, एक नए संस्करण पर भेजती है जबकि बाक़ी सब वर्तमान पर रहता है। आप दोनों संस्करणों की मायने रखने वाले metrics पर तुलना करते हैं, और हिस्से को क़दम दर क़दम केवल तब तक बढ़ाते हैं जब तक नया संस्करण कम से कम पुराने जितना स्वस्थ दिखे। अगर नहीं, तो आप टुकड़े को वापस route करते हैं, और केवल उपयोगकर्ताओं के एक छोटे अंश ने कभी समस्या देखी।

## अन्य नाम

कैनरी डिप्लॉयमेंट (Canary Deployment), कैनरींग (Canarying)। tooling vendors अक्सर metric विश्लेषण द्वारा संचालित स्वचालित, बहु-चरण canaries के लिए “progressive delivery” कहते हैं। नाम [sentinel species](https://en.wikipedia.org/wiki/Sentinel_species) प्रथा से आता है जिसमें खनिक ज़हरीली गैस की शुरुआती चेतावनी के रूप में canaries को ज़मीन के नीचे ले जाते थे।

## उद्देश्य

एक ख़राब release के विस्फोट दायरे को सीमित करें इसे पहले वास्तविक traffic के एक छोटे, मापने योग्य नमूने के सामने उजागर करके, और जारी रखने के निर्णय को एक आशा के बजाय एक सबूत-आधारित तुलना में बदलें।

## समस्या

एक payments platform अपनी authorization सर्विस का एक नया संस्करण release करता है। यह [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) में हर test पास करता है, और staging वातावरण ठीक दिखता है। production में, एक card network test fixtures से थोड़े अलग प्रारूप में एक response field भेजता है, और नया parser उस network से 4 प्रतिशत authorizations अस्वीकार करता है। क्योंकि release एक साथ सभी servers पर गई, उस network का उपयोग करने वाला हर merchant एक मिनट में declines देखना शुरू करता है। on-call engineer के alert पढ़ना समाप्त करने से पहले support lines जगमगा उठती हैं।

दो तथ्य समाधान चलाते हैं। पहला, कुछ दोष केवल वास्तविक traffic के तहत दिखते हैं: वास्तविक डेटा, वास्तविक client संस्करण, वास्तविक load पैटर्न, और वास्तविक तीसरे पक्ष। कोई भी मात्रा में pre-production testing जोखिम के उस अंतिम टुकड़े को नहीं हटाती। दूसरा, एक दोष कितनी क्षति करता है यह इस पर निर्भर है कि किसी के ध्यान देने और प्रतिक्रिया करने से पहले यह कितने उपयोगकर्ताओं तक पहुँचता है। अगर नए संस्करण ने पंद्रह मिनट के लिए 2 प्रतिशत traffic serve किया होता, तो declines दोनों संस्करणों के बीच एक स्पष्ट अंतर के रूप में दिखते जबकि लेनदेनों के एक छोटे अंश को प्रभावित करते।

## संदर्भ और प्रभावी कारक

- **production हर test वातावरण से भिन्न है।** डेटा आकार, traffic मिश्रण, और निर्भरता व्यवहार पूरी तरह पुनरुत्पादित नहीं हो सकते।
- **विस्फोट दायरा लागत चलाता है।** वही दोष 100 प्रतिशत उजागर होने पर एक incident और 1 प्रतिशत पर एक फ़ुटनोट है।
- **छोटे नमूने शोरगुल वाले हैं।** traffic के 1 प्रतिशत पर, कुछ बदक़िस्मत अनुरोध एक regression जैसे दिख सकते हैं, और एक वास्तविक regression शोर में छिप सकता है।
- **गति मायने रखती है।** एक canary के चलने का हर अतिरिक्त घंटा release में देरी करता है; हर छोड़ा चरण जोखिम बढ़ाता है।
- **संस्करणों को सह-अस्तित्व में रहना होगा।** canary की अवधि के लिए, दोनों संस्करण उन्हीं डेटाबेस, caches, और queues के विरुद्ध वास्तविक traffic serve करते हैं।
- **उपयोगकर्ता असंगति नोटिस करते हैं।** अगर एक उपयोगकर्ता हर अनुरोध पर संस्करणों के बीच उछलता है, तो वे एक सुविधा को प्रकट और ग़ायब होते देख सकते हैं।

## समाधान

नए संस्करण को पुराने के साथ deploy करें, फिर एक router के ज़रिए traffic का एक छोटा प्रतिशत इस पर स्थानांतरित करें: weighted targets वाला एक load balancer, एक API gateway, या एक [सर्विस मेश](../सर्विस-मेश/)। दोनों संस्करणों से वही metrics इकट्ठा करें, canary की एक baseline से तुलना करें, और बढ़ते weights (उदाहरण के लिए 1, 5, 25, 50, 100 प्रतिशत) के एक कार्यक्रम से केवल तब आगे बढ़ें जब तुलना पास हो। अगर एक तुलना विफल होती है, तो canary weight शून्य सेट करें।

प्रतिभागी हैं:

- **Baseline**: वर्तमान संस्करण, अधिकांश traffic serve करता। Google का SRE मार्गदर्शन पूरे fleet के बजाय canary के समान आकार और आयु के एक baseline समूह से तुलना करने की सिफ़ारिश करता है, ताकि गर्म caches और लंबे uptimes तुलना को न बिगाड़ें।
- **Canary**: नया संस्करण, एक नियंत्रित टुकड़ा serve करता।
- **Traffic splitter**: weight द्वारा अनुरोधों या उपयोगकर्ताओं को baseline या canary को सौंपता है, और अधिमानतः हर उपयोगकर्ता को एक तरफ़ रखता है।
- **Canary analysis**: दोनों समूहों के बीच त्रुटि दर, latency [percentiles](https://en.wikipedia.org/wiki/Percentile), saturation, और व्यावसायिक संकेतों (स्वीकृत authorizations, दिए orders) जैसे metrics की तुलना करता है और pass, fail, या अनिर्णायक लौटाता है।
- **Promotion controller**: उस निर्णय के आधार पर rollout को आगे बढ़ाता, रोकता, या rollback करता है।

एक canary कई पड़ोसियों से संबंधित, और भिन्न, है। [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/) सारा traffic एक साथ switch करता है; एक canary इसे धीरे-धीरे ले जाता है। एक [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/) भी मिश्रित states से गुज़रता है, लेकिन इसकी गति instance प्रतिस्थापन द्वारा तय होती है, एक मापे निर्णय द्वारा नहीं, और इसका traffic हिस्सा इस बात का एक दुष्प्रभाव है कि कितने instances अद्यतन हुए। [A/B टेस्टिंग](../a-b-टेस्टिंग/) भी traffic बाँटता है, लेकिन एक product प्रश्न पूछता है (“कौन सा संस्करण उपयोगकर्ताओं से बेहतर व्यवहार कराता है?”) और दिनों तक सांख्यिकीय शक्ति चाहिए, जबकि एक canary मिनटों या घंटों में एक परिचालन प्रश्न पूछता है (“क्या नया build कम से कम उतना स्वस्थ है?”)। [ट्रैफ़िक मिररिंग](../ट्रैफ़िक-मिररिंग/) अनुरोधों की प्रतियाँ नए संस्करण को भेजता है बिना उपयोगकर्ताओं के कभी इसके responses देखे, जो और भी सुरक्षित है लेकिन उन प्रभावों में समस्याएँ प्रकट नहीं कर सकता जिन्हें mirror दबाता है।

## संरचना

```mermaid
flowchart LR
    Users[Users] --> Splitter{Traffic splitter}
    Splitter -- 95% --> Baseline[Baseline v1]
    Splitter -- 5% --> Canary[Canary v2]
    Baseline --> Metrics[(Metrics)]
    Canary --> Metrics
    Metrics --> Analysis[Canary analysis]
    Analysis -- pass --> Controller[Promotion controller]
    Analysis -- fail --> Controller
    Controller -- set weights --> Splitter
```

splitter अधिकांश traffic baseline पर और एक छोटा टुकड़ा canary पर route करता है। दोनों संस्करण द्वारा tagged वही metrics उत्सर्जित करते हैं। विश्लेषण एक अंतराल पर दोनों समूहों की तुलना करता है और controller को एक निर्णय सौंपता है, जो या तो canary weight को अगले चरण तक बढ़ाता है या इसे शून्य पर गिराता है। loop तब तक दोहराता है जब तक canary 100 प्रतिशत तक नहीं पहुँचता और baseline सेवानिवृत्त नहीं होता।

## उदाहरण

application पक्ष का एक काम है: हर metric को उसके संस्करण से tag करना ताकि दोनों समूहों की तुलना हो सके। नीचे का controller स्वचालित विश्लेषण के साथ एक चरणबद्ध canary लागू करता है। splitter अमूर्त है; व्यवहार में यह एक load balancer या service mesh में एक weighted route अद्यतन करेगा।

```typescript
// In the service: every metric carries the version label.
const VERSION = process.env.APP_VERSION ?? "unknown";

export function recordAuthorization(outcome: "approved" | "declined" | "error", latencyMs: number): void {
  metrics.increment("authorizations_total", { version: VERSION, outcome });
  metrics.observe("authorization_latency_ms", latencyMs, { version: VERSION });
}

declare const metrics: {
  increment(name: string, labels: Record<string, string>): void;
  observe(name: string, value: number, labels: Record<string, string>): void;
};
```

```typescript
interface TrafficSplitter {
  setCanaryWeight(percent: number): Promise<void>;
}

interface GroupStats {
  requests: number;
  errors: number;
  p99LatencyMs: number;
  approvalRate: number; // a business signal, not only a technical one
}

interface MetricsSource {
  stats(version: string, windowMinutes: number): Promise<GroupStats>;
}

type Verdict = "pass" | "fail" | "inconclusive";

interface CanaryPolicy {
  steps: number[];            // canary weights, ending at 100
  stepMinutes: number;
  minRequestsPerStep: number; // below this, the sample is too small to judge
  maxErrorRateDelta: number;  // absolute, for example 0.002 = 0.2 percentage points
  maxLatencyRatio: number;    // canary p99 may be at most this multiple of baseline p99
  maxApprovalRateDrop: number;
  maxInconclusive: number;
}

export function judge(baseline: GroupStats, canary: GroupStats, policy: CanaryPolicy): Verdict {
  if (canary.requests < policy.minRequestsPerStep) return "inconclusive";
  const errorRate = (s: GroupStats) => s.errors / Math.max(1, s.requests);
  if (errorRate(canary) - errorRate(baseline) > policy.maxErrorRateDelta) return "fail";
  if (canary.p99LatencyMs > baseline.p99LatencyMs * policy.maxLatencyRatio) return "fail";
  if (baseline.approvalRate - canary.approvalRate > policy.maxApprovalRateDrop) return "fail";
  return "pass";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runCanary(
  splitter: TrafficSplitter,
  source: MetricsSource,
  versions: { baseline: string; canary: string },
  policy: CanaryPolicy,
): Promise<"promoted" | "rolled-back"> {
  for (const weight of policy.steps) {
    await splitter.setCanaryWeight(weight);
    if (weight === 100) return "promoted";

    let inconclusive = 0;
    for (;;) {
      await sleep(policy.stepMinutes * 60_000);
      const [b, c] = await Promise.all([
        source.stats(versions.baseline, policy.stepMinutes),
        source.stats(versions.canary, policy.stepMinutes),
      ]);
      const verdict = judge(b, c, policy);
      console.info(`canary ${versions.canary} at ${weight}%: ${verdict}`, { baseline: b, canary: c });
      if (verdict === "pass") break;
      if (verdict === "fail" || ++inconclusive > policy.maxInconclusive) {
        await splitter.setCanaryWeight(0);
        return "rolled-back";
      }
    }
  }
  return "promoted";
}

// Usage from a deployment pipeline
declare const meshSplitter: TrafficSplitter;
declare const prometheus: MetricsSource;

const result = await runCanary(meshSplitter, prometheus, { baseline: "4.18.2", canary: "4.19.0" }, {
  steps: [1, 5, 25, 50, 100],
  stepMinutes: 10,
  minRequestsPerStep: 2_000,
  maxErrorRateDelta: 0.002,
  maxLatencyRatio: 1.2,
  maxApprovalRateDrop: 0.005,
  maxInconclusive: 2,
});
if (result === "rolled-back") process.exitCode = 1;
```

यहाँ की सीमाएँ सरल स्थिर अंतर हैं, जो एक उचित शुरुआत है। Netflix और Google के Kayenta जैसे परिपक्व canary सिस्टम कई metrics में सांख्यिकीय tests (उदाहरण के लिए [Mann–Whitney U test](https://en.wikipedia.org/wiki/Mann%E2%80%93Whitney_U_test)) उपयोग करते हैं और परिणामों को एक score में जोड़ते हैं। `approvalRate` जाँच पर ध्यान दें: एक release तकनीकी रूप से स्वस्थ हो सकती है, बिना त्रुटियों और सामान्य latency के, जबकि चुपचाप वैध भुगतानों को अस्वीकार करती है। कम से कम एक व्यावसायिक metric शामिल करें।

## कब उपयोग करें

- आप पर्याप्त traffic वाली एक सर्विस चलाते हैं कि एक 1 से 5 प्रतिशत टुकड़ा मिनटों में सार्थक metrics उत्पन्न करता है।
- एक दोष की लागत उन उपयोगकर्ताओं की संख्या के साथ बढ़ती है जिन तक यह पहुँचता है, और आप उस संख्या को सीमित करना चाहते हैं।
- आप संगत schemas और message प्रारूपों के साथ, एक ही डेटा के विरुद्ध दो संस्करण साथ-साथ चला सकते हैं।
- आपके पास प्रति-संस्करण metrics हैं और तुलना को स्वचालित कर सकते हैं, या कम से कम इसे विश्वसनीय रूप से पढ़ सकते हैं।
- pre-production testing clients, डेटा, और निर्भरताओं के वास्तविक मिश्रण को पुनरुत्पादित नहीं कर सकता।

## कब उपयोग न करें

- कम-traffic सर्विसों के लिए, जहाँ एक छोटा टुकड़ा एक regression को शोर से अलग बताने के लिए बहुत कम अनुरोध देता है। अच्छे smoke tests के साथ [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/), या synthetic load के साथ एक [डार्क लॉन्च](../डार्क-लॉन्च/) उपयोग करें।
- जब दो संस्करण सुरक्षित रूप से सह-अस्तित्व में नहीं रह सकते, उदाहरण के लिए एक साझा डेटाबेस या wire protocol में एक असंगत बदलाव।
- उन बदलावों के लिए जिनके प्रभाव प्रति संस्करण मापे नहीं जा सकते: एक migration job, एक batch report, या एक client-पक्ष बदलाव जिसकी त्रुटियाँ कभी आपके metrics तक नहीं पहुँचतीं।
- जब प्रश्न दिनों में उपयोगकर्ता व्यवहार या व्यावसायिक परिणामों के बारे में है। वह एक [A/B टेस्टिंग](../a-b-टेस्टिंग/) प्रश्न है, और canary सीमाएँ एक वैध प्रयोग नहीं।
- जब आपको विशिष्ट ग्राहकों के लिए एक विशिष्ट सुविधा release करनी है। पहले से deploy कोड पर एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक ख़राब release से क्षति को उपयोगकर्ताओं के एक छोटे हिस्से तक सीमित करता है | दो संस्करण साथ-साथ चलते हैं, इसलिए डेटा और protocols संगत होने चाहिए |
| केवल वास्तविक traffic द्वारा प्रकट दोष पकड़ता है | छोटे नमूने सांख्यिकीय रूप से कमज़ोर हैं; सीमाओं को tuning चाहिए |
| rollback एक weight बदलाव है, एक redeploy नहीं | releases अधिक समय लेती हैं: प्रति rollout दसियों मिनट से घंटे |
| एक सबूत-आधारित promotion निर्णय देता है | प्रति-संस्करण metrics, routing, और विश्लेषण tooling चाहिए |
| automation और continuous deployment के साथ अच्छा काम करता है | canary टुकड़े में उपयोगकर्ता फिर भी दोष का अनुभव करते हैं |

केंद्रीय तनाव गति और आत्मविश्वास के बीच है। हर चरण और अवलोकन का हर मिनट आत्मविश्वास जोड़ता है लेकिन release में देरी करता है, और सबसे छोटे चरण सबसे शोरगुल वाला डेटा उत्पन्न करते हैं। traffic मात्रा को तय करने देकर इसे निपटाएँ: एक स्थिर समय के बजाय प्रति चरण अनुरोधों की एक न्यूनतम संख्या की प्रतीक्षा करें, एक छोटे weight से केवल crashes पकड़ने जितनी देर शुरू करें, और अधिकांश अवलोकन एक मध्य weight पर बिताएँ जहाँ नमूना बड़ा है और उजागर होना अभी भी सीमित है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **sticky assignment उपयोग करें।** canary सदस्यता तय करने के लिए एक उपयोगकर्ता या session पहचानकर्ता को hash करें ताकि एक उपयोगकर्ता प्रति अनुरोध संस्करणों के बीच न पलटे। machines द्वारा उपभोग किए stateless APIs के लिए यादृच्छिक प्रति-अनुरोध routing ठीक है।
- **एक ताज़ा baseline के विरुद्ध तुलना करें।** canary के साथ पुराने संस्करण का एक नया instance deploy करें और उन दोनों की तुलना करें, ताकि ठंडे caches और JIT warm-up canary के विरुद्ध न गिने जाएँ।
- **त्रुटियों से अधिक देखें।** latency percentiles, saturation, crash loops, और कम से कम एक व्यावसायिक metric। जहाँ कर सकें सीमाओं को अपने [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) से जोड़ें।
- **error budget सचेत रूप से खर्च करें।** एक विफल होता canary थोड़ा [एरर बजट](../एरर-बजट/) उपभोग करता है; एक canary नीति जो कभी विफल नहीं होती शायद बहुत उदार है या सही संकेत नहीं देख रही।
- **आंतरिक उपयोगकर्ताओं से शुरू करें।** कई संगठन किसी भी बाहरी traffic से पहले कर्मचारियों को canary पर भेजते हैं (“dogfooding”)।
- **साझा दुष्प्रभावों का ध्यान रखें।** canary वास्तविक डेटा लिखता है। records दूषित करने वाला एक bug traffic हटाने से पलटता नहीं; canaries को backups और idempotent writes के साथ जोड़ें।
- **विन्यास को भी canary करें।** विन्यास बदलाव outages का एक बड़ा हिस्सा पैदा करते हैं। उन्हें कोड जैसे ही चरणबद्ध rollout से गुज़ारें।

## ज्ञात उपयोग

- गूगल की SRE workbook canarying releases को एक अध्याय समर्पित करती है, baseline तुलना और metric चयन सहित।
- नेटफ़्लिक्स और Google ने Kayenta बनाया, Spinnaker के साथ integrated एक open source स्वचालित canary विश्लेषण सर्विस।
- आर्गो रोलआउट्स और फ़्लैगर Kubernetes पर metric विश्लेषण के साथ चरणबद्ध canaries लागू करते हैं।
- इस्टियो और दूसरे service meshes canary traffic स्थानांतरण के लिए संस्करणों के बीच weighted routing का समर्थन करते हैं।
- एडब्ल्यूएस कोडडिप्लॉय Lambda functions और Amazon ECS सर्विसों के लिए canary deployment विन्यास प्रदान करता है।

## संबंधित पैटर्न

- [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/): तत्काल rollback के साथ एक साथ switch; अक्सर पहले green वातावरण पर एक canary चरण चलता है।
- [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/): मापे traffic हिस्से के बजाय instance गिनती द्वारा क्रमिक।
- [A/B टेस्टिंग](../a-b-टेस्टिंग/): परिचालन स्वास्थ्य आँकने के बजाय, सांख्यिकीय कठोरता के साथ उपयोगकर्ता व्यवहार की तुलना करने के लिए traffic बाँटता है।
- [ट्रैफ़िक मिररिंग](../ट्रैफ़िक-मिररिंग/): उपयोगकर्ताओं को बिल्कुल उजागर किए बिना traffic को नए संस्करण पर copy करता है; एक canary से पहले एक स्वाभाविक क़दम।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): एक binary के बजाय एक सुविधा को canary करता है, इसे उपयोगकर्ताओं के एक प्रतिशत के लिए सक्षम करके।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): वे सीमाएँ देता है जिनके विरुद्ध एक canary आँकता है।
- [एरर बजट](../एरर-बजट/): तय करता है कि एक release प्रक्रिया कितना जोखिम उपभोग कर सकती है।
- [सर्विस मेश](../सर्विस-मेश/): सूक्ष्म weighted routing और प्रति-संस्करण telemetry प्रदान करता है।

## संदर्भ और आगे पढ़ने के लिए

- Danilo Sato, “CanaryRelease”, martinfowler.com, 2014। <https://martinfowler.com/bliki/CanaryRelease.html>
- Alec Warner और Štěpán Davidovič, “Canarying Releases”, *The Site Reliability Workbook* का अध्याय 16, Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, और Stephen Thorne द्वारा संपादित, O'Reilly, 2018। <https://sre.google/workbook/canarying-releases/>
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010। <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Clare Liguori, “Automating safe, hands-off deployments”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/automating-safe-hands-off-deployments/>
- Kayenta, स्वचालित canary विश्लेषण, source repository। <https://github.com/spinnaker/kayenta>
- Argo Rollouts दस्तावेज़ीकरण। <https://argo-rollouts.readthedocs.io/en/stable/>
- Flagger दस्तावेज़ीकरण। <https://docs.flagger.app/>
- Istio दस्तावेज़ीकरण, “Traffic Shifting”। <https://istio.io/latest/docs/tasks/traffic-management/traffic-shifting/>
- Microsoft, “Recommendations for safe deployment practices”, Azure Well-Architected Framework। <https://learn.microsoft.com/en-us/azure/well-architected/operational-excellence/safe-deployments>
