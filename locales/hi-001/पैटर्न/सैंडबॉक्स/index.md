---
title: सैंडबॉक्स
slug: सैंडबॉक्स
category: security
kind: pattern
summary: अविश्वसनीय या जोखिम भरे कोड को एक सीमित वातावरण के अंदर चलाएँ जिसकी files, network, system calls, memory, और समय तक पहुँच सीमित है, ताकि वह जो भी करे, क्षति बक्से के अंदर रहे।
aliases:
  - सैंडबॉक्स
  - सैंडबॉक्सिंग
  - परिरोधन
  - जेल
  - Sandbox
  - Sandboxing
  - Confinement
  - Jail
tags:
  - isolation
  - untrusted-code
  - containment
  - least-privilege
related:
  - प्रिविलेज-सेपरेशन
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - कैपेबिलिटी-आधारित-सुरक्षा
  - डिफ़ेंस-इन-डेप्थ
  - बल्कहेड
  - फ़ेल-सेफ़-डिफ़ॉल्ट
  - प्लगइन
  - आउटपुट-एन्कोडिंग
---
# सैंडबॉक्स

## सारांश

एक sandbox उस कोड को चलाता है जिस पर आप पूरी तरह भरोसा नहीं करते (एक ग्राहक की script, एक document parser, एक browser tab, एक third-party plugin) एक ऐसे वातावरण के अंदर जो प्रतिबंधित करता है कि यह क्या छू सकता है। sandbox तय करता है कि कोड कौन सी files, network endpoints, system calls, और CPU और memory की कितनी मात्रा उपयोग कर सकता है, और यह उस निर्णय को कोड के बाहर से लागू करता है। अगर कोड दुर्भावनापूर्ण है या उसका शोषण होता है, तो हमलावर बक्से पर नियंत्रण पाता है, आपके सिस्टम पर नहीं।

## अन्य नाम

सैंडबॉक्सिंग (sandboxing), परिरोधन (confinement), जेल (jail; FreeBSD jails और पुराने `chroot` “jail” से)।

## उद्देश्य

उस कोड के प्रभावों को सीमित करें जो शत्रुतापूर्ण या bug भरा हो सकता है, उसे संसाधनों और अनुमतियों के एक स्पष्ट रूप से सीमित समूह के साथ execute करके, एक ऐसे तंत्र द्वारा लागू जिसे कोड बंद नहीं कर सकता।

## समस्या

एक marketplace platform की कल्पना करें जहाँ विक्रेता pricing को अनुकूलित करने के लिए छोटे JavaScript फ़ंक्शन लिखते हैं: “10% छूट जब cart में मेरी दुकान से तीन या अधिक items हों”, “मंगलवार को Canada के लिए मुफ़्त shipping”। विक्रेताओं को यह पसंद है। पहला कार्यान्वयन उनके कोड को pricing सर्विस के अंदर `new Function(source)` से चलाता है।

हफ़्तों के भीतर, pricing सर्विस में समस्याएँ हैं। एक विक्रेता के नियम में एक आकस्मिक अनंत loop है, और उनके उत्पादों को छूने वाला हर checkout pod के मारे जाने तक लटका रहता है। एक दूसरा नियम एक विशाल array आवंटित करता है और प्रक्रिया की memory समाप्त हो जाती है, हर दूसरे विक्रेता के checkouts को साथ ले डूबते हुए। फिर एक सुरक्षा शोधकर्ता एक नियम जमा करता है जो `process.env` पढ़ता है, डेटाबेस password और भुगतान provider की API key पाता है, और उन्हें `fetch` से अपने नियंत्रण वाले एक server पर वापस post कर देता है।

टीम अगला Node का `vm` module आज़माती है, जो कोड को एक अलग global संदर्भ में चलाता है। Node.js दस्तावेज़ीकरण स्पष्ट कहता है कि `vm` module एक सुरक्षा तंत्र नहीं है, और constructor श्रृंखलाओं के ज़रिए कुछ प्रसिद्ध चालें फिर भी host के `process` object तक पहुँच जाती हैं। कोड उसी प्रक्रिया में है, उसी memory और उन्हीं operating system अधिकारों के साथ, इसलिए एक भाषा-स्तरीय बाड़ ही एक विक्रेता और भुगतान keys के बीच खड़ी है।

## संदर्भ और प्रभावी कारक

- **कोड को चलना होगा।** feature बंद करना या हर script की हाथ से समीक्षा करना पैमाने पर नहीं चलता, और व्यावसायिक मूल्य ग्राहक कोड चलाने में है।
- **अलगाव को इरादे के विरुद्ध टिकना होगा।** आकस्मिक bugs को सीमित करना आसान है; एक दृढ़ हमलावर सबसे कमज़ोर परत की जाँच करता है, स्वयं भाषा runtime के bugs सहित।
- **मज़बूत सीमाओं की लागत overhead है।** प्रति execution एक virtual machine बहुत सुरक्षित और शुरू होने में धीमी है। in-process चलाना तेज़ है और सुरक्षित करना लगभग असंभव।
- **sandboxed कोड को कुछ क्षमताएँ चाहिए।** एक pricing नियम को cart चाहिए; एक PDF renderer को इनपुट file और output लिखने की एक जगह चाहिए। बहुत कम पहुँच इसे बेकार बनाती है।
- **संसाधन सुरक्षा का हिस्सा हैं।** एक बक्सा जो आपके secrets नहीं पढ़ सकता लेकिन हर CPU core खा सकता है फिर भी आपको गिरा देता है।
- **हर परत में bugs हैं।** kernels, runtimes, और hypervisors सभी में escape भेद्यताएँ रही हैं, जो एक से अधिक को एक-के-ऊपर-एक रखने का तर्क देती हैं।

## समाधान

अविश्वसनीय कोड को एक अलग सुरक्षा domain में execute करें जिसकी अनुमतियाँ कोड शुरू होने से पहले सेट होती हैं और किसी ऐसी चीज़ द्वारा लागू होती हैं जिस तक कोड नहीं पहुँच सकता। इसे इनपुट का एक स्पष्ट, न्यूनतम समूह दें, एक प्रतिबंधित output एकत्र करें, और जो कुछ भी वापस आता है उसे अविश्वसनीय डेटा मानें।

एक sandbox के कई आयाम हैं, और एक वास्तविक sandbox उन सभी को संबोधित करता है:

- **अलगाव सीमा**: क्या कोड को host से अलग करता है। विकल्प भाषा runtimes (एक WebAssembly module, एक V8 isolate) से namespaces और [seccomp](https://en.wikipedia.org/wiki/Seccomp) system call filters वाली operating system प्रक्रियाओं तक, user-space kernels (gVisor) वाले containers और हल्की virtual machines (Firecracker) तक हैं।
- **क्षमताएँ**: विशिष्ट files, network गंतव्य, environment variables, और APIs जिन्हें कोड उपयोग कर सकता है। डिफ़ॉल्ट रूप से अस्वीकार करें, स्पष्ट रूप से दें।
- **संसाधन सीमाएँ**: CPU समय, वास्तविक समय, memory, file आकार, प्रक्रिया गिनती, और output आकार।
- **संचार चैनल**: host और sandbox के बीच एक संकीर्ण, संरचित interface, जैसे standard input और output पर JSON, host वापस आने वाले को सत्यापित करते हुए।
- **जीवनचक्र**: प्रति execution एक ताज़ा sandbox, या कम से कम प्रति tenant, ताकि एक रन अगले के लिए जाल न छोड़ सके।

प्रतिभागी हैं:

- **Host**: आपका भरोसेमंद application, जो इनपुट तैयार करता है, sandbox शुरू करता है, समय-सीमाएँ लागू करता है, और outputs सत्यापित करता है।
- **Sandbox**: सीमित वातावरण और वह तंत्र जो इसकी सीमाएँ लागू करता है।
- **अतिथि**: अविश्वसनीय कोड।
- **Broker** (वैकल्पिक): एक भरोसेमंद घटक जो हर अनुरोध जाँचने के बाद अतिथि की ओर से विशिष्ट विशेषाधिकार प्राप्त क्रियाएँ करता है।

एक sandbox [प्रिविलेज सेपरेशन](../प्रिविलेज-सेपरेशन/) से संबंधित है, और उससे अलग है। विशेषाधिकार पृथक्करण आपके अपने program को एक विशेषाधिकार प्राप्त हिस्से और एक अविशेषाधिकार प्राप्त हिस्से में विभाजित करता है ताकि उजागर कोड में एक bug विशेषाधिकारों का उपयोग न कर सके। एक sandbox कोड को, अक्सर किसी और के, स्पष्ट सीमाओं वाले एक बक्से में सीमित करता है। वे स्वाभाविक रूप से जुड़ते हैं: Chromium की renderer प्रक्रिया एक विशेषाधिकार-पृथक child है जो एक operating system sandbox के अंदर भी चलती है। एक [बल्कहेड](../बल्कहेड/) लचीलेपन के लिए संसाधन pools को अलग करता है, सुरक्षा के लिए नहीं; एक sandbox अपेक्षा करता है कि अंदर का कोड हमला करेगा।

## संरचना

```mermaid
flowchart LR
    subgraph Host[Pricing service: trusted]
        H[Rule executor]
    end
    subgraph Box[Sandbox: fresh per run]
        G[Seller rule]
    end
    H -- JSON input on stdin --> G
    G -- JSON result on stdout --> H
    H -. deadline, kill .-> Box
    Box -. no network, read-only fs, no secrets, CPU and memory caps .-> Limits[(Kernel enforcement)]
```

pricing सर्विस cart को JSON के रूप में sandbox पर लिखती है, एक timer शुरू करती है, और अधिकतम कुछ kilobytes output पढ़ती है। sandbox का कोई network namespace नहीं है, यह केवल runtime और runner script की एक केवल-पढ़ने प्रति देखता है, इसका environment ख़ाली है, और यह CPU और memory सीमाओं के तहत चलता है। अगर नियम हमेशा के लिए loop करता है, तो समय-सीमा बीतने पर host बक्से को मार देता है। अगर नियम दुर्भावनापूर्ण है, तो उसे चुराने लायक कुछ नहीं मिलता और इसे कहीं भेजने का कोई तरीक़ा नहीं।

## उदाहरण

यह TypeScript कोड host पक्ष है। यह bubblewrap (एक छोटा Linux उपकरण जो namespaces से एक sandbox बनाता है) के अंदर एक Node.js runner शुरू करता है, CPU और file-आकार सीमाओं के लिए `prlimit`, एक वास्तविक-समय समय-सीमा, एक output सीमा, और परिणाम के सत्यापन के साथ। यह एक merged-`/usr` Linux वितरण मानता है।

```typescript
import { spawn } from "node:child_process";

export interface Cart { lines: { sku: string; sellerId: string; quantity: number; unitPriceCents: number }[]; country: string }
export interface Adjustment { sku: string; discountCents: number; reason: string }

export class SandboxError extends Error {
  constructor(message: string, public readonly kind: "timeout" | "crash" | "output") {
    super(message);
    this.name = "SandboxError";
  }
}

const RUNNER_DIR = "/opt/rules-runner"; // contains runner.mjs, owned by root, read-only

function sandboxArgs(): string[] {
  return [
    "--cpu=2", "--fsize=1048576", "--nofile=32", "--", // prlimit: CPU seconds, max file size, open files
    "bwrap",
    "--unshare-all",               // new user, PID, network, IPC, UTS, and cgroup namespaces
    "--die-with-parent", "--new-session", "--cap-drop", "ALL",
    "--ro-bind", "/usr", "/usr",
    "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib64", "/lib64", "--symlink", "usr/bin", "/bin",
    "--ro-bind", RUNNER_DIR, "/runner",
    "--proc", "/proc", "--dev", "/dev", "--tmpfs", "/tmp",
    "--chdir", "/tmp",
    "/usr/bin/node", "--max-old-space-size=64", "/runner/runner.mjs",
  ];
}

export async function runPricingRule(ruleSource: string, cart: Cart, timeoutMs = 1_000): Promise<Adjustment[]> {
  const child = spawn("prlimit", sandboxArgs(), {
    env: {},                         // no secrets cross the boundary
    stdio: ["pipe", "pipe", "pipe"],
  });

  const MAX_OUTPUT = 16_384;
  let stdout = "";
  let overflow = false;
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
    stdout += chunk;
    if (stdout.length > MAX_OUTPUT) { overflow = true; child.kill("SIGKILL"); }
  });
  child.stderr.resume(); // drain; a real system would keep a bounded tail for diagnostics

  const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
  child.stdin.end(JSON.stringify({ ruleSource, cart }));

  const exitCode = await new Promise<number | null>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => resolve(code));
  }).finally(() => clearTimeout(timer));

  if (overflow) throw new SandboxError("Rule produced too much output", "output");
  if (exitCode === null) throw new SandboxError(`Rule exceeded ${timeoutMs} ms`, "timeout");
  if (exitCode !== 0) throw new SandboxError(`Rule exited with code ${exitCode}`, "crash");
  return parseAdjustments(stdout, cart);
}

// Output from the box is untrusted input: validate shape and business limits.
function parseAdjustments(raw: string, cart: Cart): Adjustment[] {
  let data: unknown;
  try { data = JSON.parse(raw); } catch { throw new SandboxError("Rule returned invalid JSON", "output"); }
  if (!Array.isArray(data) || data.length > cart.lines.length) throw new SandboxError("Unexpected result shape", "output");

  return data.map((item: unknown): Adjustment => {
    const a = item as Partial<Adjustment>;
    const line = cart.lines.find((l) => l.sku === a.sku);
    if (!line || typeof a.discountCents !== "number" || !Number.isInteger(a.discountCents)) {
      throw new SandboxError("Invalid adjustment", "output");
    }
    const maxDiscount = line.unitPriceCents * line.quantity;
    return {
      sku: line.sku,
      discountCents: Math.min(Math.max(0, a.discountCents), maxDiscount),
      reason: typeof a.reason === "string" ? a.reason.slice(0, 80) : "Seller promotion",
    };
  });
}
```

checkout कोड एक sandbox विफलता को “कोई विक्रेता छूट नहीं” मानता है और आगे बढ़ता है, ताकि एक टूटा नियम एक ख़रीद को रोक न सके:

```typescript
declare function loadRule(sellerId: string): Promise<string | undefined>;
declare const log: { warn(msg: string, data: object): void };

export async function sellerAdjustments(cart: Cart): Promise<Adjustment[]> {
  const sellers = [...new Set(cart.lines.map((l) => l.sellerId))];
  const results = await Promise.all(sellers.map(async (sellerId) => {
    const source = await loadRule(sellerId);
    if (!source) return [];
    const ownLines = { ...cart, lines: cart.lines.filter((l) => l.sellerId === sellerId) }; // each seller sees only its own items
    try {
      return await runPricingRule(source, ownLines);
    } catch (error) {
      if (error instanceof SandboxError) {
        log.warn("seller rule failed", { sellerId, kind: error.kind });
        return []; // fail safe: no discount
      }
      throw error;
    }
  }));
  return results.flat();
}
```

infrastructure बाहरी परतें जोड़ता है। pricing सर्विस स्वयं control groups (cgroups) द्वारा लागू memory सीमा वाले एक container में चलती है, इसलिए एक भागता V8 heap दो बार सीमित है। सख़्त ज़रूरतों वाले एक platform पर, आप bubblewrap को Firecracker जैसी एक microVM या gVisor जैसे एक user-space kernel से बदलेंगे, एक ऊँची start-up लागत पर, और वही host-पक्ष कोड रखेंगे।

## कब उपयोग करें

- आप ग्राहकों, tenants, या जनता द्वारा लिखा कोड चलाते हैं: plugins, scripting features, notebooks, serverless फ़ंक्शन, continuous integration jobs।
- आप जटिल, हमलावर-नियंत्रित स्वरूपों (images, fonts, PDFs, office documents, archives) को parse करते हैं, जहाँ parsers में memory-भ्रष्टाचार bugs आम हैं।
- आप एक browser में अविश्वसनीय सामग्री render करते हैं, जैसे `sandbox` attribute वाले एक iframe में उपयोगकर्ता HTML, या third-party widgets।
- आप third-party निर्भरताएँ या उपकरण चलाते हैं जिनकी आपूर्ति श्रृंखला की आप पूरी तरह पुष्टि नहीं कर सकते, और उन्हें एक संकीर्ण काम तक सीमित कर सकते हैं।
- आपको कठोर प्रति-tenant संसाधन सीमाएँ चाहिए ताकि एक tenant का workload दूसरों को भूखा न रख सके।

## कब उपयोग न करें

- जब कोड आपका अपना, भरोसेमंद है, और बस कम अधिकार चाहिए। एक पूरा sandbox बनाने के बजाय विशेषाधिकार छोड़ें या program को [प्रिविलेज सेपरेशन](../प्रिविलेज-सेपरेशन/) से विभाजित करें।
- जब अतिथि को वैध रूप से संवेदनशील डेटा तक व्यापक पहुँच चाहिए। अंदर keys वाला एक बक्सा कुछ भी सुरक्षित नहीं करता; फिर से डिज़ाइन करें ताकि एक broker संवेदनशील हिस्सा करे।
- जब प्रति-कॉल latency बजट sandbox की start-up लागत से कसे हैं और आप sandboxes को सुरक्षित रूप से pool या फिर से उपयोग नहीं कर सकते।
- अपने कोड को patch करने और समीक्षा करने के प्रतिस्थापन के रूप में। एक sandbox क्षति सीमित करता है; यह असुरक्षित कोड को सही नहीं बनाता।
- जब Node का `vm` module या एक घर में बना expression evaluator जैसा एक भाषा-स्तरीय तंत्र एकमात्र सीमा है। एक वास्तविक अलगाव परत या एक जान-बूझकर छोटी, गैर-Turing-पूर्ण नियम भाषा उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| exploits और bugs को बिना मूल्यवान पहुँच वाले एक बक्से तक सीमित करता है | प्रति execution start-up, memory, और संचार overhead |
| आपको अविश्वसनीय उपयोगकर्ताओं को शक्तिशाली विस्तारशीलता देने देता है | एक सही sandbox बनाना कठिन है; हर परत में नियमित रूप से escapes पाए जाते हैं |
| संसाधन सीमाएँ लागू करता है, दूसरे tenants की सुरक्षा करते हुए | प्रतिबंध वैध उपयोग मामलों को तोड़ते हैं और सावधान समायोजन चाहते हैं |
| गहराई में बचाव के लिए दूसरी परतों के साथ अच्छी तरह जुड़ता है | एक sandbox के अंदर debugging कठिन है: कोई network नहीं, कम उपकरण, सीमित logs |
| संकीर्ण host interface audit करना आसान है | परिचालन जटिलता: अनुरक्षित करने के लिए kernel features, images, और runtimes |

केंद्रीय तनाव अलगाव शक्ति और लागत के बीच है। in-process अलगाव तेज़ और नाज़ुक है; virtual machines मज़बूत और भारी हैं; प्रक्रियाएँ और containers बीच में बैठते हैं। वह सीमा चुनें जो मेल खाए कि कोड कितना शत्रुतापूर्ण हो सकता है और host कितना मूल्यवान है, फिर एक दूसरी परत जोड़ें, क्योंकि हर sandbox तकनीक का escape bugs का इतिहास है। हमेशा मानें कि अतिथि पहले से समझौता किया हुआ है, और interface को ऐसे डिज़ाइन करें कि एक समझौता किया अतिथि एक ख़राब उत्तर लौटाने से बुरा कुछ न कर सके।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **डिफ़ॉल्ट रूप से अस्वीकार करें।** कुछ नहीं से शुरू करें (कोई network नहीं, कोई files नहीं, कोई environment नहीं) और केवल वह जोड़ें जो अतिथि को चाहिए। हर दी गई क्षमता एक संभावित escape मार्ग है।
- **secrets कभी अंदर पास न करें।** कोई environment variables नहीं, कोई mounted credentials नहीं, इनपुट में कोई tokens नहीं। अगर अतिथि को एक API कॉल करनी है, तो host पक्ष पर एक broker को अनुरोध जाँचने के बाद कॉल करनी चाहिए।
- **सब कुछ सीमित करें।** CPU, वास्तविक समय, memory, disk, output आकार, प्रक्रिया गिनती, और file descriptors। समय-सीमा के बिना एक sandbox एक denial-of-service वाहक है।
- **output को शत्रुतापूर्ण मानें।** परिणाम का आकार सत्यापित करें और व्यावसायिक सीमाएँ लागू करें, जैसा `parseAdjustments` करता है। render करते समय इसे escape करें; [आउटपुट एन्कोडिंग](../आउटपुट-एन्कोडिंग/) देखें।
- **ताज़ा instances को प्राथमिकता दें।** tenants के पार एक sandbox फिर से उपयोग करना एक tenant को अगले के लिए state (files, globals, ज़हरीले caches) छोड़ने देता है। अगर आप गति के लिए pool करते हैं, तो पूरी तरह reset करें और tenants के पार कभी साझा न करें।
- **तंत्रों को परतों में रखें।** namespaces को seccomp filters, एक अविशेषाधिकार प्राप्त उपयोगकर्ता, केवल-पढ़ने file systems, और संसाधन सीमाओं के साथ जोड़ें। उदाहरण के लिए Chromium प्रति platform कई operating system तंत्रों को परतों में रखता है।
- **सुरक्षित विफल हों।** जब sandbox विफल हो या समय समाप्त हो, तो रूढ़िवादी पथ लें (कोई छूट नहीं, कुछ render न करें, file अस्वीकार करें), जैसा [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/) सिफ़ारिश करता है।
- **escapes और विसंगतियों की निगरानी करें।** प्रति tenant kills, timeouts, और अस्वीकृत system calls log करें; एक उछाल या तो एक bug है या एक हमला।

## ज्ञात उपयोग

- वेब browsers renderer प्रक्रियाओं को operating system sandboxes में अलग करते हैं; Chromium के डिज़ाइन दस्तावेज़ इसकी broker और target प्रक्रियाओं का विस्तार से वर्णन करते हैं।
- एचटीएमएल `iframe` `sandbox` attribute और Content Security Policy एक पृष्ठ के अंदर अविश्वसनीय वेब सामग्री को सीमित करते हैं।
- वेबअसेंबली modules को host तक बिना परिवेशी पहुँच के एक memory-सुरक्षित sandbox में चलाता है; WASI system क्षमताएँ स्पष्ट रूप से देता है।
- क्लाउडफ़्लेयर Workers ग्राहक कोड को V8 isolates में चलाते हैं, अतिरिक्त प्रक्रिया-स्तरीय बचावों के साथ परतदार।
- एडब्ल्यूएस Lambda फ़ंक्शनों को Firecracker microVMs में चलाता है; Google का gVisor containers के लिए एक user-space kernel देता है।
- डेनो file, network, और environment पहुँच को तब तक अस्वीकार करता है जब तक `--allow-net` जैसे flags से न दी जाए।
- ओपनबीएसडी के `pledge` और `unveil` और Linux का seccomp एक program को start-up के बाद स्वयं को sandbox करने देते हैं।
- जावा का Security Manager, जो कभी applets को sandbox करने के लिए उपयोग होता था, JEP 411 द्वारा हटाने के लिए अप्रचलित किया गया, एक अनुस्मारक कि भाषा-अंतर्गत sandboxes को सही करना कितना कठिन है।

## संबंधित पैटर्न

- [प्रिविलेज सेपरेशन](../प्रिविलेज-सेपरेशन/): आपके अपने program को विभाजित करता है ताकि उजागर हिस्सा विशेषाधिकारों के बिना चले; अविशेषाधिकार प्राप्त हिस्सा अक्सर sandboxed भी होता है।
- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): वह सिद्धांत जिसे एक sandbox यांत्रिक रूप से लागू करता है।
- [कैपेबिलिटी-आधारित सुरक्षा](../कैपेबिलिटी-आधारित-सुरक्षा/): एक मॉडल जहाँ कोड केवल उन प्राधिकारों का उपयोग कर सकता है जो उसे स्पष्ट रूप से सौंपे गए हैं, जो WASI और Deno के पहुँच देने का तरीक़ा है।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): sandboxes कई परतों में से एक होने के लिए डिज़ाइन किए गए हैं।
- [बल्कहेड](../बल्कहेड/): हमलावरों के बजाय अधिभार के विरुद्ध लचीलेपन के लिए संसाधनों को अलग करता है।
- [फ़ेल-सेफ़ डिफ़ॉल्ट](../फ़ेल-सेफ़-डिफ़ॉल्ट/): host क्या करता है जब sandbox विफल होता है।
- [प्लगइन](../प्लगइन/): एक विस्तार तंत्र जिसके plugins, अविश्वसनीय होने पर, एक sandbox में चलने चाहिए।
- [आउटपुट एन्कोडिंग](../आउटपुट-एन्कोडिंग/): render होने पर बक्से से जो निकलता है उसे संभालता है।

## संदर्भ और आगे पढ़ने के लिए

- Ian Goldberg, David Wagner, Randi Thomas, और Eric A. Brewer, “A Secure Environment for Untrusted Helper Applications: Confining the Wily Hacker”, Proceedings of the 6th USENIX UNIX Security Symposium, 1996। <https://www.usenix.org/legacy/publications/library/proceedings/sec96/goldberg.html>
- Robert Wahbe, Steven Lucco, Thomas E. Anderson, और Susan L. Graham, “Efficient Software-Based Fault Isolation”, Proceedings of the 14th ACM Symposium on Operating Systems Principles (SOSP), 1993।
- Adam Barth, Collin Jackson, Charles Reis, और Google Chrome Team, “The Security Architecture of the Chromium Browser”, Stanford तकनीकी रिपोर्ट, 2008। <https://seclab.stanford.edu/websec/chromium/chromium-security-architecture.pdf>
- The Chromium Projects, “Sandbox” डिज़ाइन दस्तावेज़। <https://chromium.googlesource.com/chromium/src/+/main/docs/design/sandbox.md>
- Linux kernel दस्तावेज़ीकरण, “Seccomp BPF (SECure COMPuting with filters)”। <https://www.kernel.org/doc/html/latest/userspace-api/seccomp_filter.html>
- Node.js दस्तावेज़ीकरण, “VM (executing JavaScript)”। <https://nodejs.org/api/vm.html>
- Deno दस्तावेज़ीकरण, “Security and permissions”। <https://docs.deno.com/runtime/fundamentals/security/>
- Poul-Henning Kamp और Robert N. M. Watson, “Jails: Confining the omnipotent root”, Proceedings of the 2nd International System Administration and Networking Conference (SANE), 2000।
- Wikipedia, “Sandbox (computer security)”। <https://en.wikipedia.org/wiki/Sandbox_(computer_security)>
