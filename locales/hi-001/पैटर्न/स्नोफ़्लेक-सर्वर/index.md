---
title: स्नोफ़्लेक सर्वर
slug: स्नोफ़्लेक-सर्वर
category: anti-patterns
kind: anti-pattern
summary: एक server जिसका configuration समय के साथ हाथ से इतना tune किया गया है कि कोई इसे पुनरुत्पादित नहीं कर सकता, इसलिए यह नाज़ुक, अद्वितीय, और बदलने में डरावना है।
aliases:
  - स्नोफ़्लेक सर्वर
  - हिमकण सर्वर
  - पालतू सर्वर
  - नाज़ुक कलाकृति
  - Snowflake Server
  - Snowflake
  - Pet server
  - Fragile artifact
tags:
  - infrastructure
  - operations
  - configuration-management
  - devops
related:
  - फ़ीनिक्स-सर्वर
  - अपरिवर्तनीय-इन्फ्रास्ट्रक्चर
  - इन्फ्रास्ट्रक्चर-ऐज़-कोड
  - gitops
  - एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
  - एक-बार-बिल्ड-कई-बार-डिप्लॉय
  - डिप्लॉयमेंट-पाइपलाइन
  - हीरो-डेवलपर
---
# स्नोफ़्लेक सर्वर

## सारांश

एक snowflake server एक मशीन है जिसकी स्थिति वर्षों के मैन्युअल बदलावों का योग है: हाथ से install किए packages, [SSH (Secure Shell)](https://en.wikipedia.org/wiki/Secure_Shell) पर संपादित config files, एक cron job जिसे किसी ने एक घटना के दौरान जोड़ा, एक लंबे समय से भूले load test के लिए tune किया एक kernel parameter। एक हिमकण की तरह यह अद्वितीय है, और एक हिमकण की तरह यह नाज़ुक है। यह काम करता है, लेकिन कोई ठीक से नहीं बता सकता क्यों, कोई दूसरा नहीं बना सकता, और सब इसे छूने से डरते हैं। Martin Fowler ने 2012 में pattern को नाम दिया; इलाज servers को कोड में परिभाषित करना और उन्हें अक्सर फिर से बनाना है।

## अन्य नाम

स्नोफ़्लेक (snowflake), पालतू सर्वर (pet server, “pets versus cattle” उपमा से, जहाँ पालतू जानवरों का नाम रखा जाता है और उन्हें स्वस्थ किया जाता है और मवेशियों को क्रमांकित और बदला जाता है), या “नाज़ुक कलाकृति” (fragile artifact), वह शब्द जिसका *The Visible Ops Handbook* उस infrastructure के लिए उपयोग करती है जो सबसे अधिक बार टूटता है और जिसे बदलने से लोग डरते हैं। अंतर्निहित प्रक्रिया को अक्सर configuration drift कहा जाता है।

## लक्षण

- **server का एक नाम और एक व्यक्तित्व है।** लोग कहते हैं “`billing-prod-01` restarts के बारे में थोड़ा अजीब है” मानो एक सहकर्मी का वर्णन कर रहे हों।
- **कोई नहीं जानता कि यह कैसे बना।** कोई script, image, या नुस्ख़ा नहीं जो एक समान मशीन उत्पन्न करे, या जो मौजूद है वह वर्षों पुराना है।
- **staging production से मेल नहीं खाता।** bugs केवल production में दिखते हैं क्योंकि दोनों environments अलग हो गए।
- **बदलाव SSH द्वारा होते हैं।** घटनाओं के दौरान सुधार सीधे box पर लागू होते हैं और कभी कहीं वापस नहीं लिखे जाते।
- **अपग्रेड अनिश्चित काल तक टाले जाते हैं।** operating सिस्टम कई versions पीछे है क्योंकि कोई इसे patch करने की हिम्मत नहीं करता।
- **आपदा पुनर्प्राप्ति सैद्धांतिक है।** data के backups मौजूद हैं, लेकिन किसी ने मशीन को शुरू से फिर से बनाने का परीक्षण नहीं किया।
- **एक व्यक्ति server का रखवाला है।** बदलाव उस engineer की प्रतीक्षा करते हैं जो “उस box को जानता है”, [हीरो डेवलपर](../हीरो-डेवलपर/) समस्या का एक सीधा पथ।

## कारण

- **डिफ़ॉल्ट के रूप में मैन्युअल संचालन।** जब कुछ ठीक करने का सबसे तेज़ तरीका log in करना और एक file संपादित करना है, तो यही होता है, विशेष रूप से रात 3 बजे।
- **लंबे समय तक रहने वाली मशीनें।** एक server जितना लंबा रहता है, उतने अधिक एक-बार के बदलाव जमा करता है। Fowler देखते हैं कि एक script द्वारा बने servers भी बहते हैं जब तक उन्हें फिर से न बनाया जाए या निरंतर sync न किया जाए।
- **सत्य का कोई एकल स्रोत नहीं।** configuration version control के बजाय box पर रहता है, इसलिए तुलना करने के लिए कुछ नहीं।
- **downtime का डर।** फिर से बनाना जोखिम भरा लगता है, इसलिए लोग जगह पर patch करते हैं, जो फिर से बनाने को और जोखिम भरा बनाता है।
- **tooling अंतराल।** जिन टीमों ने नए servers के लिए स्वचालन अपनाया वे अक्सर सबसे पुराने, सबसे महत्वपूर्ण वालों को अछूता छोड़ देती हैं।

## परिणाम

- **धीमी, जोखिम भरी पुनर्प्राप्ति।** जब एक snowflake मरता है, इसे फिर से बनाने का मतलब पुरातत्व है: shell इतिहास पढ़ना, अन्य मशीनों से तुलना करना, और अनुमान लगाना।
- **अपुनरुत्पादनीय bugs।** व्यवहार उस स्थिति पर निर्भर करता है जो केवल उस मशीन पर मौजूद है, इसलिए समस्याओं को परीक्षण environments में पुनरुत्पादित नहीं किया जा सकता।
- **सुरक्षा जोखिम।** बिना patch के packages और भूली सर्विसें जमा होती हैं क्योंकि अपग्रेड डरावने हैं।
- **scaling अवरुद्ध है।** आप एक load balancer के पीछे एक दूसरा instance नहीं जोड़ सकते अगर आप पहले वाले को फिर से नहीं बना सकते।
- **audits विफल होते हैं।** कोई नहीं दिखा सकता कि क्या install है या क्यों, जो उन अनुपालन व्यवस्थाओं के लिए मायने रखता है जिन्हें बदलाव नियंत्रण चाहिए।

## उदाहरण

नाज़ुकता केवल operating सिस्टम में नहीं है। snowflakes पर deploy किए applications चुपचाप उनकी विचित्रताओं पर निर्भर होने लगते हैं। यहाँ एक invoicing सर्विस का हिस्सा है जो पाँच वर्षों से एक ही virtual मशीन पर चल रही है:

```typescript
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

// Added during the 2021 tax change. The file was copied onto the box by hand.
const taxOverrides = existsSync("/opt/invoicing/tax-overrides.json")
  ? JSON.parse(readFileSync("/opt/invoicing/tax-overrides.json", "utf8"))
  : {};

export function renderInvoicePdf(invoiceId: string, html: string): Buffer {
  // wkhtmltopdf 0.12.4 was installed manually; 0.12.6 changes page margins.
  return execSync(`wkhtmltopdf --quiet - /tmp/${invoiceId}.pdf && cat /tmp/${invoiceId}.pdf`, { input: html });
}

export function smtpHost(): string {
  // /etc/hosts on this machine maps "mailrelay" to the old relay's private IP address.
  return "mailrelay";
}

export function taxRateFor(region: string): number {
  return taxOverrides[region] ?? defaultRates[region] ?? 0;
}

const defaultRates: Record<string, number> = { "US-CA": 0.0725, "US-NY": 0.04 };
```

यहाँ कुछ भी वर्तमान मशीन पर विफल नहीं होता। एक नई पर ले जाने पर, सर्विस चुपचाप अपने tax overrides खो देती है, अलग margins के साथ invoices render करती है, और email नहीं भेज सकती। उनमें से कोई निर्भरता repository, deployment pipeline, या दस्तावेज़ीकरण में नहीं दिखती, इसलिए स्थानांतरण तब तक “काम करता है” जब तक ग्राहक ग़लत invoices प्राप्त न करें।

## रीफ़ैक्टर किया गया समाधान

सुधार के दो हिस्से हैं: server को कोड से पुनरुत्पादनीय बनाएँ, और application से घोषित करवाएँ कि इसे क्या चाहिए।

1. **वर्तमान स्थिति पकड़ें।** snowflake पर packages, files, users, cron प्रविष्टियाँ, और network settings की सूची बनाएँ। आश्चर्यों को निष्कर्ष मानें, तुच्छ बातें नहीं।
2. **इसे कोड के रूप में व्यक्त करें।** मशीन का वर्णन करने के लिए [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/) का उपयोग करें या, बेहतर, एक container या मशीन image जिसमें वह सब है जो सर्विस को चाहिए।
3. **application निर्भरताओं को application में ले जाएँ।** configuration deployment में है, [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/) के ज़रिए, और binaries image में हैं।
4. **अक्सर फिर से बनाएँ।** एक [फ़ीनिक्स सर्वर](../फ़ीनिक्स-सर्वर/) नियमित रूप से शुरू से फिर से बनाया जाता है ताकि बहाव जमा न हो सके। इसे आगे ले जाते हुए, [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/) कभी एक चलते server को बिल्कुल नहीं बदलता; बदलाव एक नई image के रूप में ship होते हैं।
5. **बहाव का पता लगाएँ।** अगर कुछ लंबे समय तक रहने वाली मशीनें बची हैं, तो उनकी वास्तविक स्थिति की घोषित स्थिति से निरंतर तुलना करें, वह दृष्टिकोण जिसे Fowler configuration synchronization कहते हैं और जिसे [GitOps](../gitops/) clusters के लिए स्वचालित करता है।

application की तरफ़, invoicing सर्विस अब संयोग से मौजूद files पर निर्भर होने के बजाय startup पर अपने environment को सत्यापित करती है:

```typescript
import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

interface InvoicingConfig {
  smtpHost: string;
  taxOverridesPath: string;
  pdfRendererVersion: string;
}

function loadConfig(env: NodeJS.ProcessEnv): InvoicingConfig {
  const missing = ["SMTP_HOST", "TAX_OVERRIDES_PATH", "PDF_RENDERER_VERSION"].filter((k) => !env[k]);
  if (missing.length) throw new Error(`Missing required configuration: ${missing.join(", ")}`);
  return {
    smtpHost: env.SMTP_HOST!,
    taxOverridesPath: env.TAX_OVERRIDES_PATH!,
    pdfRendererVersion: env.PDF_RENDERER_VERSION!,
  };
}

async function verifyEnvironment(config: InvoicingConfig): Promise<Record<string, number>> {
  const { stdout } = await run("wkhtmltopdf", ["--version"]);
  if (!stdout.includes(config.pdfRendererVersion)) {
    throw new Error(`Expected wkhtmltopdf ${config.pdfRendererVersion}, found: ${stdout.trim()}`);
  }
  // Tax overrides ship in the image from version control, never copied by hand.
  return JSON.parse(await readFile(config.taxOverridesPath, "utf8")) as Record<string, number>;
}

// Usage at startup: fail fast on a machine that does not match the declared environment.
const config = loadConfig(process.env);
const taxOverrides = await verifyEnvironment(config);
console.log(`Invoicing ready: smtp=${config.smtpHost}, ${Object.keys(taxOverrides).length} tax overrides`);
```

image परिभाषा renderer version को pin करती है और repository से `tax-overrides.json` कॉपी करती है; deployment तीन environment variables set करता है; और mail relay एक `/etc/hosts` प्रविष्टि के बजाय कोड में प्रबंधित एक वास्तविक DNS (Domain Name System) नाम है। वही image staging और production में चलती है, [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/) का पालन करते हुए, इसलिए environment अंतर घोषित configuration तक कम हो जाते हैं। अगर कुछ भी लापता है, सर्विस शुरू होने से मना करती है, जो चलने और ग़लत invoices उत्पन्न करने से कहीं बेहतर है।

अंतिम परीक्षण सरल है: एक परीक्षण environment में server को नष्ट करें और इसे बिना मानवीय चरणों के फिर से बनाएँ। अगर वह काम करता है, तो यह अब एक snowflake नहीं है। इसे एक समय-सारणी पर दोहराना इसे ऐसा रखता है।

## कब उपयोग करें

एक हाथ से configured server एक उचित, जानबूझकर चुनाव हो सकता है जब:

- **यह एक अल्पकालिक प्रयोग है**, जैसे एक डेटाबेस का मूल्यांकन करने के लिए एक स्पाइक, जो दिनों के भीतर हटा दिया जाएगा और कोई उपयोगकर्ता सेवा नहीं करता।
- **हार्डवेयर या लाइसेंस वास्तव में अद्वितीय है**, उदाहरण के लिए विशेष उपकरण से जुड़ी एक लैब मशीन, और स्वचालन जितना बचाता है उससे अधिक खर्च करेगा। तब भी, हर बदलाव को वर्शन कंट्रोल में प्रलेखित करें।
- **आप सीख रहे हैं।** एक बार हाथ से एक सर्वर कॉन्फ़िगर करना यह समझने का एक अच्छा तरीका है कि आपका स्वचालन बाद में क्या करेगा।

## कब उपयोग न करें

- **जब server production traffic की सेवा करता है** या ऐसा data रखता है जिस पर व्यवसाय निर्भर है।
- **जब आपको इसके एक से अधिक की ज़रूरत है**, scaling, redundancy, या अलग environments के लिए।
- **जब सिस्टम की बदलाव नियंत्रण और audit trails के लिए अनुपालन आवश्यकताएँ हैं।**
- **जब टीम बदलती है।** एक server जिसे केवल एक व्यक्ति बनाए रख सकता है एक तकनीकी के साथ-साथ एक staffing जोखिम है।
- **जब operating सिस्टम या runtime को नियमित patches चाहिए**, जो लगभग हमेशा है।

## संबंधित पैटर्न

- [फ़ीनिक्स सर्वर](../फ़ीनिक्स-सर्वर/): सीधा उपाय; servers नियमित रूप से शुरू से फिर से बनाए जाते हैं ताकि वे बह न सकें।
- [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/): एक चलते server को कभी संशोधित न करके और आगे जाता है; हर बदलाव एक नई image है।
- [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/): वह अभ्यास जो servers को version-controlled परिभाषाओं से पुनरुत्पादनीय बनाता है।
- [GitOps](../gitops/): चलते सिस्टमों को एक repository में घोषित स्थिति के साथ निरंतर मिलाता है, बहाव को स्वचालित रूप से पकड़ते हुए।
- [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/): settings को मशीन से बाहर और स्पष्ट, versioned configuration में ले जाता है।
- [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/): environments में एक artifact बहाव का एक प्रमुख स्रोत हटाता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): स्वचालित पथ को production का एकमात्र पथ बनाता है।
- [हीरो डेवलपर](../हीरो-डेवलपर/): मानवीय समकक्ष; एक snowflake server का आमतौर पर एक अकेला रखवाला होता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “SnowflakeServer”, martinfowler.com, 2012। <https://martinfowler.com/bliki/SnowflakeServer.html>
- Martin Fowler, “PhoenixServer”, martinfowler.com, 2012। <https://martinfowler.com/bliki/PhoenixServer.html>
- Kief Morris, “ImmutableServer”, martinfowler.com, 2013। <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler, “ConfigurationSynchronization”, martinfowler.com, 2012। <https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, दूसरा संस्करण, O'Reilly Media, 2020।
- Kevin Behr, Gene Kim, और George Spafford, *The Visible Ops Handbook*, IT Process Institute, 2004। “fragile artifacts” और उनके लिए बदलाव नियंत्रण प्रस्तुत करता है।
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010। infrastructure और environments को कोड के रूप में प्रबंधित करने पर।
- Wikipedia, “Infrastructure as code”। <https://en.wikipedia.org/wiki/Infrastructure_as_code>
