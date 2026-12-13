---
title: हीरो डेवलपर
slug: हीरो-डेवलपर
category: anti-patterns
kind: anti-pattern
summary: एक टीम एक ऐसे व्यक्ति पर निर्भर है जो सब कुछ जानता है और हर संकट से बचाता है, इसलिए ज्ञान, निर्णय, और delivery सभी उन पर अटक जाते हैं।
aliases:
  - हीरो डेवलपर
  - नायक डेवलपर
  - नायक संस्कृति
  - अकेला भेड़िया
  - ज्ञान का एकल बिंदु
  - Hero Developer
  - Hero culture
  - Lone wolf
  - Single point of knowledge
tags:
  - team-dynamics
  - knowledge-sharing
  - bus-factor
  - operations
related:
  - सामूहिक-कोड-स्वामित्व
  - पेयर-प्रोग्रामिंग
  - मॉब-प्रोग्रामिंग
  - रनबुक
  - दोषरहित-पोस्टमॉर्टम
  - देर-से-चल-रहे-प्रोजेक्ट-में-लोग-जोड़ना
  - डेथ-मार्च
  - मशरूम-मैनेजमेंट
---
# हीरो डेवलपर

## सारांश

एक hero developer वह एक व्यक्ति है जिसके बिना एक टीम काम नहीं कर सकती: एकमात्र जो billing engine को समझता है, जिसे हर गंभीर घटना के लिए page किया जाता है, और जो चुपचाप रात 2 बजे चीज़ें फिर से लिखता है ताकि release निकल जाए। टीम उनकी प्रशंसा करती है और उन पर निर्भर रहती है, और वह निर्भरता एक संरचनात्मक कमज़ोरी बन जाती है। काम hero के पीछे कतार में लगता है, ज्ञान एक दिमाग़ में रहता है, और टीम का [bus factor](https://en.wikipedia.org/wiki/Bus_factor) एक तक गिर जाता है। सुधार ज्ञान और स्वामित्व को जानबूझकर फैलाना है, और रोकथाम पर बचावों को पुरस्कृत करना बंद करना है।

## अन्य नाम

नायक संस्कृति (hero culture), अकेला भेड़िया (lone wolf), ज्ञान का एकल बिंदु (single point of knowledge), या “Brent समस्या”, Gene Kim, Kevin Behr, और George Spafford की *[The Phoenix Project](https://en.wikipedia.org/wiki/The_Phoenix_Project)* में अतिभारित engineer Brent के नाम पर, जिसकी भागीदारी हर बदलाव और outage के लिए आवश्यक लगती है। संबंधित माप को “bus factor” या “truck factor” कहा जाता है: उन लोगों की संख्या जिन्हें एक project के रुकने से पहले ग़ायब होना होगा।

## लक्षण

- **हर critical path पर एक नाम।** tickets “जब Sam के पास समय हो” की प्रतीक्षा करते हैं। घटना समयरेखाएँ हर प्रमुख outage में उसी व्यक्ति को शामिल होते दिखाती हैं।
- **केंद्रित version-control इतिहास।** महत्वपूर्ण modules के लिए, एक लेखक ने लगभग सारा कोड लिखा और लगभग हर बदलाव की समीक्षा करता है।
- **जनजातीय ज्ञान।** deployment चरण, production विचित्रताएँ, और magic constants का अर्थ लिखा नहीं है; आप “बस Sam से पूछें”।
- **छुट्टियाँ releases के आसपास निर्धारित होती हैं।** या hero छुट्टी से संदेशों का उत्तर देता है, क्योंकि कुछ हमेशा टूटता है।
- **देर-रात के बचाव मनाए जाते हैं।** स्थिति reports और all-hands बैठकें launch बचाने के लिए hero को धन्यवाद देती हैं, और कोई नहीं पूछता कि launch को बचाने की ज़रूरत क्यों पड़ी।
- **अन्य सीखना बंद कर देते हैं।** junior developers hero के क्षेत्रों से बचते हैं, और hero को चीज़ें समझाने से ठीक करना तेज़ लगता है।

## कारण

- **आग बुझाने को पुरस्कृत करना।** संगठन नाटकीय बचावों को देखते हैं और शायद ही कभी उस शांत काम को देखते हैं जो आग रोकता है। लोग उस पर प्रतिक्रिया करते हैं जिसे पहचाना जाता है।
- **लचीलेपन पर गति।** समय-सीमा दबाव में, हर कठिन समस्या को सबसे तेज़ व्यक्ति को route करना स्थानीय रूप से इष्टतम और वैश्विक रूप से नाज़ुक है।
- **मज़बूत कोड स्वामित्व।** जब हर module एक व्यक्ति का “है”, कोई और इसकी गहराई से समीक्षा नहीं करता या इसे आत्मविश्वास से नहीं बदलता।
- **hero के अपने प्रोत्साहन।** अपरिहार्य होना नौकरी की सुरक्षा जैसा लगता है और प्रतिष्ठा अर्जित करता है। कुछ heroes बिना इरादे के ज्ञान पकड़े रहते हैं; कुछ जानबूझकर करते हैं।
- **लापता दस्तावेज़ीकरण और स्वचालन।** अगर deploy करने के लिए बारह मैन्युअल चरण चाहिए जिन्हें केवल एक व्यक्ति जानता है, तो वह व्यक्ति deployment सिस्टम है।
- **कम staffing और व्यवधान।** एक hero जो हमेशा बाधित होता है कभी सिखाने का समय नहीं पाता, जो उन्हें बाधित रखता है।

## परिणाम

- **throughput पर एक बाधा।** hero की ज़रूरत वाला काम एक कतार में प्रतीक्षा करता है। *The Phoenix Project* में, Brent के ज़रिए route किया काम एक केंद्रीय कारण है कि IT संगठन deliver नहीं कर सकता।
- **नाज़ुकता।** बीमारी, एक इस्तीफ़ा, या एक छुट्टी delivery को रोक सकती है या outages को लंबा कर सकती है।
- **burnout।** लगातार व्यवधान, pages, और बचाव hero को थका देते हैं, और उसके बाद होने वाला प्रस्थान वह जोखिम है जिससे सब डरते थे।
- **छिपा डिज़ाइन ऋण।** एक व्यक्ति द्वारा बनाए और बनाए रखे सिस्टम एक व्यक्ति के मानसिक model को प्रतिबिंबित करते हैं, अक्सर अप्रलेखित और बाक़ी codebase से असंगत।
- **रुकी टीम वृद्धि।** अन्य कभी कठिन समस्याओं को संभालने का अनुभव नहीं पाते, इसलिए निर्भरता समय के साथ गहरी होती है।
- **विकृत अनुमान।** योजनाएँ hero की गति मानती हैं; जब काम किसी और के पास जाता है, तो इसमें बहुत अधिक समय लगता है।

## उदाहरण

यहाँ एक payments टीम की एक deployment script है। यह चलती है, लेकिन केवल इसलिए कि एक engineer जानता है कि इसके escape hatches का कब और कैसे उपयोग करना है।

```typescript
import { execSync } from "node:child_process";

// Ask Sam before running. Do NOT run on Fridays.
export function deploy(env: string, skipMigrations = false, force = false): void {
  if (env === "prod" && !force) {
    // Sam checks the ledger reconciliation dashboard by hand first.
    throw new Error("Check with Sam");
  }
  if (!skipMigrations) {
    execSync(`./migrate.sh ${env}`, { stdio: "inherit" });
  }
  // The 90-second sleep works around a cache warm-up race only Sam has debugged.
  execSync("sleep 90");
  execSync(`kubectl rollout restart deployment/payments -n ${env}`, { stdio: "inherit" });
  // If settlement-worker lags, Sam bumps BATCH_SIZE in the console and restarts it.
}
```

हर टिप्पणी ज्ञान के एक टुकड़े को चिह्नित करती है जो Sam के दिमाग़ में रहता है: “dashboard जाँचें” का क्या मतलब है, `skipMigrations` कब सुरक्षित है, sleep क्यों मौजूद है, और जब worker पिछड़ता है तो क्या करना है। जब Sam एक settlement घटना के दौरान बीमार थे, on-call engineer ने उन चरणों को फिर से बनाने के लिए chat इतिहास पढ़ने में चार घंटे बिताए।

## रीफ़ैक्टर किया गया समाधान

आप इसे hero को हटाकर ठीक नहीं करते। आप इसे hero के ज्ञान को साझा, जाँचे, दोहराने योग्य अभ्यास में बदलकर ठीक करते हैं, और संगठन जो पुरस्कृत करता है उसे बदलकर। *The Phoenix Project* में, बदलाव तब शुरू होता है जब Brent को व्यवधानों से बचाया जाता है और उनका ज्ञान पकड़ा जाता है ताकि अन्य काम कर सकें।

1. **एकाग्रता मापें।** authorship और समीक्षा data, on-call इतिहास, और घटना channels में किसे tag किया जाता है देखें।
2. **ज्ञान को कोड में encode करें।** “Sam से पूछें” जाँचों को स्वचालित पूर्व-शर्तों से बदलें जो स्वयं को समझाती हैं।
3. **एक [रनबुक](../रनबुक/) लिखें** शेष मानवीय चरणों के लिए, और hero के अलावा किसी से इसका पालन करवाएँ।
4. **hero-स्वामित्व वाले क्षेत्रों पर pair और mob करें।** [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/) और [मॉब प्रोग्रामिंग](../मॉब-प्रोग्रामिंग/) मौन ज्ञान स्थानांतरित करते हैं जो दस्तावेज़ीकरण नहीं कर सकता।
5. **on-call और समीक्षाओं को घुमाएँ।** hero एक समीक्षक और coach बनता है, पहला प्रतिक्रियाकर्ता नहीं।
6. **[सामूहिक कोड स्वामित्व](../सामूहिक-कोड-स्वामित्व/) अपनाएँ।** टीम में कोई भी समीक्षा के साथ किसी भी module को बदल सकता है।
7. **रोकथाम को पुरस्कृत करें।** उस व्यक्ति को पहचानें जिसने नाज़ुक चरण को स्वचालित किया, केवल उसे नहीं जिसने इसे आधी रात को ठीक किया। एक [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/) कहानी को “किसने हमें बचाया” से “हमें बचाने की ज़रूरत क्यों पड़ी” पर ले जाने में मदद करता है।

Sam के साथ कुछ हफ़्तों की pairing के बाद deployment script:

```typescript
interface PreflightCheck { name: string; run(env: string): Promise<{ ok: boolean; detail: string }> }
interface Deployer { migrate(env: string): Promise<void>; waitForCacheWarm(env: string): Promise<void>; rollout(env: string): Promise<void> }

const runbook = "https://wiki.example.com/runbooks/payments-deploy";

export async function deploy(env: "staging" | "prod", checks: PreflightCheck[], deployer: Deployer): Promise<void> {
  for (const check of checks) {
    const result = await check.run(env);
    if (!result.ok) {
      throw new Error(`Preflight "${check.name}" failed: ${result.detail}. See ${runbook}#${check.name}`);
    }
  }
  await deployer.migrate(env);           // migrations are backward compatible, so always safe to run
  await deployer.waitForCacheWarm(env);  // polls the readiness endpoint instead of sleeping 90 seconds
  await deployer.rollout(env);
}

// What Sam used to check by eye, as code anyone can read and run.
export const ledgerReconciled = (fetchUnmatched: (env: string) => Promise<number>): PreflightCheck => ({
  name: "ledger-reconciled",
  async run(env) {
    const unmatched = await fetchUnmatched(env);
    return { ok: unmatched === 0, detail: `${unmatched} unmatched ledger entries` };
  },
});

export const noOpenSettlementBatch = (openBatches: (env: string) => Promise<string[]>): PreflightCheck => ({
  name: "no-open-settlement-batch",
  async run(env) {
    const open = await openBatches(env);
    return { ok: open.length === 0, detail: open.length ? `open batches: ${open.join(", ")}` : "none" };
  },
});

// Usage in the CI pipeline, run by whoever is on the release rotation.
await deploy("prod", [ledgerReconciled(async () => 0), noOpenSettlementBatch(async () => [])], {
  migrate: async (env) => console.log(`migrating ${env}`),
  waitForCacheWarm: async (env) => console.log(`cache warm in ${env}`),
  rollout: async (env) => console.log(`rolled out ${env}`),
});
```

जाँचें अब वह कहती हैं जो Sam जानते थे, विफलताएँ runbook से link करती हैं, और cache race एक magic देरी के बजाय एक तत्परता संकेत को poll करके संभाली जाती है। settlement-worker tuning एक autoscaling नियम और एक runbook प्रविष्टि बन गई। Sam अभी भी सिस्टम को सबसे अच्छा जानते हैं, लेकिन deployments को अब Sam की ज़रूरत नहीं, और अगली घटना को जो भी on call है वह संभाल सकता है।

## कब उपयोग करें

एक अकेले विशेषज्ञ पर निर्भर रहना एक उचित, अस्थायी चुनाव हो सकता है जब:

- **टीम बहुत छोटी है**, जैसे दो इंजीनियरों वाला एक प्रारंभिक स्टार्टअप, जहाँ विशेषज्ञता अपरिहार्य है। तब भी, महत्वपूर्ण प्रक्रियाएँ लिखें।
- **एक वास्तविक आपातकाल को अभी सबसे योग्य व्यक्ति चाहिए।** विशेषज्ञ को घटना का नेतृत्व करने दें, एक दूसरे व्यक्ति के साथ जो साथ चलकर देखे और नोट्स ले।
- **काम अल्पकालिक और अलग है**, जैसे एक बार का माइग्रेशन या एक प्रोटोटाइप जो फेंक दिया जाएगा, इसलिए ज्ञान को कार्य से अधिक जीवित रहने की ज़रूरत नहीं।
- **आप जानबूझकर एक विशेषज्ञ ला रहे हैं** (एक क्रिप्टोग्राफ़ी या डेटाबेस विशेषज्ञ) एक सीमित जुड़ाव के लिए, ज्ञान हस्तांतरण डिलिवरेबल के हिस्से के रूप में।

## कब उपयोग न करें

- **जब सिस्टम व्यवसाय-महत्वपूर्ण और दीर्घकालिक है।** payments, authentication, या data pipelines पर एक का bus factor एक परिचालन जोखिम है।
- **जब एक ही व्यक्ति को बार-बार page किया जाता है।** वह एक staffing और डिज़ाइन समस्या है, एक व्यक्तिगत ताक़त नहीं।
- **जब काम एक व्यक्ति के पीछे कतार में लगता है।** टीम का throughput एक calendar द्वारा सीमित है।
- **जब hero burnout के संकेत दिखाता है** या छोड़ने का ज़िक्र किया है।
- **जब onboarding धीमा है क्योंकि “केवल Sam जानते हैं”।** हर नया कर्मचारी लागत चुकाता है।

## संबंधित पैटर्न

- [सामूहिक कोड स्वामित्व](../सामूहिक-कोड-स्वामित्व/): वह अभ्यास जो एकल-व्यक्ति स्वामित्व का सीधे प्रतिकार करता है।
- [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/) और [मॉब प्रोग्रामिंग](../मॉब-प्रोग्रामिंग/): मौन ज्ञान स्थानांतरित करने के सबसे प्रभावी तरीके।
- [रनबुक](../रनबुक/): परिचालन जानकारी को उन चरणों में बदलता है जिनका कोई भी पालन कर सके।
- [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/): ध्यान को वीर पुनर्प्राप्ति से प्रणालीगत कारणों पर ले जाता है।
- [देर से चल रहे प्रोजेक्ट में लोग जोड़ना](../देर-से-चल-रहे-प्रोजेक्ट-में-लोग-जोड़ना/): एक देर से project पर नवागंतुक hero पर सबसे अधिक निर्भर होते हैं, बाधा को गहरा करते हुए।
- [डेथ मार्च](../डेथ-मार्च/): hero संस्कृति अक्सर death-march projects के अंदर दिखती है और उन्हें समझ के बिंदु से आगे चलाए रखती है।
- [मशरूम मैनेजमेंट](../मशरूम-मैनेजमेंट/): लोगों को डिज़ाइन से अनजान रखना; hero संस्कृति संयोग से एक समान जानकारी असंतुलन उत्पन्न करती है।

## संदर्भ और आगे पढ़ने के लिए

- Gene Kim, Kevin Behr, और George Spafford, *The Phoenix Project: A Novel About IT, DevOps, and Helping Your Business Win*, IT Revolution Press, 2013। अपरिहार्य engineer Brent की कहानी। <https://itrevolution.com/product/the-phoenix-project/>
- Gene Kim, Jez Humble, Patrick Debois, और John Willis, *The DevOps Handbook*, IT Revolution Press, 2016। ज्ञान फैलाने, toil स्वचालित करने, और व्यक्तियों पर निर्भरता कम करने पर।
- Wikipedia, “Bus factor”। <https://en.wikipedia.org/wiki/Bus_factor>
- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999; Cynthia Andres के साथ दूसरा संस्करण, 2004। टीम अभ्यासों के रूप में collective code ownership और pair programming प्रस्तुत करता है।
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly Media, 2016। toil और on-call भार पर अध्याय। <https://sre.google/sre-book/eliminating-toil/>
- Matthew Skelton और Manuel Pais, *Team Topologies*, IT Revolution, 2019। टीम संज्ञानात्मक भार पर और टीमों को इस तरह डिज़ाइन करने पर कि काम व्यक्तियों के ज़रिए न गुज़रे। <https://teamtopologies.com/book>
- Tom DeMarco और Timothy Lister, *Peopleware: Productive Projects and Teams*, Dorset House, 1987। टिकाऊ गति और overtime संस्कृतियों की लागत पर।
