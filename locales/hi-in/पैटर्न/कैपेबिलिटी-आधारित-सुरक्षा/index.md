---
title: कैपेबिलिटी-आधारित सुरक्षा
slug: कैपेबिलिटी-आधारित-सुरक्षा
category: security
kind: pattern
summary: पहचानों को पहुँच सूचियों के विरुद्ध जाँचने के बजाय, ऐसे जाली न बनाए जा सकने वाले references देकर प्राधिकार दें जो एक संसाधन को नामित भी करते हैं और उसका उपयोग करने का अधिकार भी रखते हैं।
aliases:
  - क्षमता-आधारित सुरक्षा
  - कैपेबिलिटी-बेस्ड सिक्योरिटी
  - ऑब्जेक्ट-कैपेबिलिटी मॉडल
  - Capability-Based Security
  - Capabilities
  - Object-capability model
  - Ocap
tags:
  - authorization
  - access-control
  - least-privilege
  - operating-systems
related:
  - न्यूनतम-विशेषाधिकार-का-सिद्धांत
  - वैले-की
  - सैंडबॉक्स
  - एक्सेस-टोकन
  - प्रॉक्सी
  - डिपेंडेंसी-इंजेक्शन
  - डेलिगेटेड-ऑथराइज़ेशन
  - रिलेशनशिप-आधारित-एक्सेस-कंट्रोल
---
# कैपेबिलिटी-आधारित सुरक्षा

## सारांश

capability-based security में, एक capability एक जाली न बनाया जा सकने वाला token है जो एक संसाधन का नाम भी देता है और उस पर विशिष्ट अधिकार भी देता है। कोड केवल उस पर कार्य कर सकता है जिसके लिए उसके पास capabilities हैं, और यह capabilities केवल निर्माण से, निर्माण पर दिए जाने से, या एक संदेश में प्राप्त करके पाता है। पहुँचने के लिए कोई global namespace नहीं और संसाधन पर कोई “कौन पूछ रहा है?” जाँच नहीं: कब्ज़ा ही प्राधिकार है। विचार 1966 में Dennis और Van Horn से आता है और Mark S. Miller और अन्य द्वारा object-capability मॉडल में विकसित किया गया।

## अन्य नाम

क्षमताएँ (Capabilities), [object-capability model](https://en.wikipedia.org/wiki/Object-capability_model) (ocap), क्षमता-आधारित पता निर्धारण (capability-based addressing)। Unix file descriptors, Fuchsia handles, और हस्ताक्षरित URLs रोज़मर्रा की capabilities हैं, भले ही कोई उन्हें ऐसा न कहे।

## उद्देश्य

हर घटक के पास प्राधिकार को स्पष्ट, न्यूनतम, और अनुरेखण योग्य बनाएँ, उसे जान-बूझकर पास किए references से बाँधकर, ताकि एक घटक उस प्राधिकार का दुरुपयोग न कर सके जो उसे कभी दिया नहीं गया और किसी और की ओर से प्राधिकार का उपयोग करने के लिए धोखा न खा सके।

## समस्या

एक कार्यालय network में एक print सर्विस billing directory में लिखने की अनुमति के साथ चलती है, क्योंकि यह हर job के लिए `/billing/usage.log` में एक पंक्ति जोड़ती है। उपयोगकर्ता एक वैकल्पिक job रिपोर्ट के लिए एक output path के साथ jobs जमा करते हैं। एक उपयोगकर्ता एक job जमा करता है जिसका रिपोर्ट path `/billing/usage.log` है। print सर्विस कुछ विशेष नहीं जाँचती: इसके पास वहाँ लिखने की अनुमति है, इसलिए open सफल होता है, और उपयोगकर्ता ने अभी billing records को एक job रिपोर्ट से अधिलेखित कर दिया है।

यह [confused deputy problem](https://en.wikipedia.org/wiki/Confused_deputy_problem) है, जिसका वर्णन Norm Hardy ने 1988 में ठीक इसी दोष वाली एक compiler सर्विस के बारे में किया। deputy दो स्रोतों से प्राधिकार रखता है (अपना, billing के लिए, और उपयोगकर्ता का, रिपोर्ट के लिए) और सिस्टम नहीं बता सकता कि वह किसका उपयोग करना चाहता था, क्योंकि पहुँच नियंत्रण देखता है कि प्रक्रिया कौन है, न कि वह एक file क्यों खोल रही है। हर access control list जाँच पूछती है “क्या इस विषय की अनुमति है?”, और deputy को हमेशा अनुमति है।

वही पैटर्न आधुनिक कोड में दिखता है। आंतरिक network तक पहुँच वाला एक server-side image fetcher एक उपयोगकर्ता द्वारा दिया URL लाता है, और यह cloud metadata endpoint निकलता है। प्रक्रिया की पूरी file system पहुँच दिया एक build plugin `~/.ssh` पढ़ता है। तिथियाँ स्वरूपित करने के लिए import की गई एक third-party npm निर्भरता sockets खोल सकती है और environment variables पढ़ सकती है क्योंकि प्रक्रिया में सब कुछ [ambient authority](https://en.wikipedia.org/wiki/Ambient_authority) का एक pool साझा करता है।

## संदर्भ और प्रभावी कारक

- **सूक्ष्म स्तर पर न्यूनतम विशेषाधिकार।** हर घटक, यहाँ तक कि हर कॉल, के पास केवल वह प्राधिकार होना चाहिए जो उसे चाहिए ([न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/) देखें)।
- **परिवेशी प्राधिकार सुविधाजनक है।** global file systems, global network पहुँच, और singleton clients उपयोग में आसान हैं और कोड की हर पंक्ति को प्रक्रिया की सारी शक्ति देते हैं।
- **प्रत्यायोजन आसान और संकीर्ण होना चाहिए।** एक सहयोगी को एक file तक पहुँच देने के लिए एक administrator या एक नए role की ज़रूरत नहीं होनी चाहिए।
- **नामकरण और प्राधिकार साथ होते हैं।** जब एक अनुरोध कहता है कि किस object पर कार्य करना है और अलग से अनुमति के लिए कॉलर की पहचान पर निर्भर है, तो एक deputy को ग़लत object की ओर इशारा किया जा सकता है।
- **निरस्तीकरण।** capabilities कॉपी और आगे पास की जा सकती हैं; उन्हें वापस लेने के लिए डिज़ाइन चाहिए।
- **“X तक कौन पहुँच सकता है?” का audit** कठिन है जब प्राधिकार एक केंद्रीय सूची में बैठने के बजाय references के ज़रिए बहता है।

## समाधान

“कॉलर की पहचान को एक सूची के विरुद्ध जाँचें” को “कॉलर को एक reference प्रस्तुत करना होगा जो पहले से अधिकार रखता है” से बदलें। object-capability मॉडल के नियम, जैसा Miller ने सारांशित किया, हैं:

- **जाली न बनाए जा सकने वाले references।** एक capability का अनुमान नहीं लगाया जा सकता, एक integer से निर्मित नहीं किया जा सकता, या दूसरे type से cast नहीं किया जा सकता। एक memory-safe भाषा में, एक object reference एक है। एक network के पार, एक capability एक अनुमान न लगाया जा सकने वाला token या एक cryptographically हस्ताक्षरित है।
- **जुड़ाव जुड़ाव पैदा करता है।** एक घटक एक capability केवल object बनाकर, निर्माण पर प्राप्त करके (इसकी endowment), एक संदेश में प्राप्त करके, या स्वयं object होकर पा सकता है। कोई global lookup नहीं।
- **कोई परिवेशी प्राधिकार नहीं।** वातावरण में कुछ भी (global file system, global network) एक capability के बिना पहुँच योग्य नहीं।
- **क्षीणन।** आप एक capability को एक दूसरे object में लपेट सकते हैं जो कम operations (केवल-पढ़ने), संकीर्ण दायरा (एक directory), या एक समय सीमा उजागर करता है, और wrapper दे सकते हैं।
- **अप्रत्यक्षता द्वारा निरस्तीकरण।** वास्तविक object के बजाय एक forwarder (एक caretaker) दें; forwarder को निष्क्रिय करना हर प्रति को रद्द कर देता है।

प्रतिभागी हैं:

- **संसाधन**: संरक्षित किया जा रहा object, file, या सर्विस।
- **Capability**: एक reference जो संसाधन को नामित करता है और उस पर अधिकार रखता है।
- **धारक**: कोड जो capability रखता है और इसे invoke या आगे पास कर सकता है।
- **क्षीणक**: एक wrapper जो एक capability के प्राधिकार का एक उपसमूह उजागर करता है।
- **Caretaker**: एक रद्द करने योग्य forwarder जिसे देने वाला निष्क्रिय कर सकता है।
- **Powerbox या composition root**: भरोसेमंद कोड जो startup पर capabilities बनाता है और उन्हें घटकों में जोड़ता है, बहुत कुछ एक [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) container की तरह।

## संरचना

```mermaid
flowchart LR
    Root[Composition root holds full authority] -->|creates| Store[(Document store)]
    Root -->|attenuates| RO[Read-only view of /reports]
    Root -->|wraps in| CT[Revocable caretaker]
    RO --> CT
    CT -->|passed at construction| Plugin[Report renderer plugin]
    Root -->|passes own billing log capability| Printer[Print service]
    User[User request] -->|passes capability to output file| Printer
    Root -.->|revoke| CT
```

केवल composition root व्यापक प्राधिकार के साथ शुरू होता है। यह अविश्वसनीय plugin के लिए एक संकीर्ण, केवल-पढ़ने, रद्द करने योग्य दृश्य बनाता है, जो कुछ और नामित नहीं कर सकता। print सर्विस अपनी billing log capability root से प्राप्त करती है और output file capability उपयोगकर्ता से प्राप्त करती है, इसलिए यह अब इस बारे में भ्रमित नहीं हो सकती कि कौन सा प्राधिकार उपयोग करना है: यह रिपोर्ट को उस reference के ज़रिए लिखती है जो उपयोगकर्ता ने इसे दिया, और उपयोगकर्ता इसे billing log का reference नहीं दे सकता क्योंकि उपयोगकर्ता के पास कभी एक नहीं था।

## उदाहरण

TypeScript object references भाषा जो लागू करती है उसकी सीमाओं के भीतर capabilities हैं। यह उदाहरण एक reporting सर्विस के लिए एक छोटी capability परत बनाता है: एक file store capability, एक क्षीण केवल-पढ़ने directory दृश्य, एक रद्द करने योग्य caretaker, और एक print सर्विस जो भ्रमित नहीं हो सकती।

```typescript
export interface ReadableFile {
  readonly name: string;
  read(): Promise<string>;
}

export interface WritableFile extends ReadableFile {
  write(content: string): Promise<void>;
  append(content: string): Promise<void>;
}

export interface Directory {
  list(): Promise<string[]>;
  open(name: string): Promise<WritableFile>;
}

export interface ReadOnlyDirectory {
  list(): Promise<string[]>;
  open(name: string): Promise<ReadableFile>;
}

// The root capability: an in-memory store standing in for a real file system.
export class InMemoryDirectory implements Directory {
  readonly #files = new Map<string, string>();

  async list(): Promise<string[]> {
    return [...this.#files.keys()];
  }

  async open(name: string): Promise<WritableFile> {
    if (name.includes("/") || name.includes("..")) throw new Error("Names are relative to this directory");
    const files = this.#files;
    if (!files.has(name)) files.set(name, "");
    return {
      name,
      read: async () => files.get(name) ?? "",
      write: async (content) => void files.set(name, content),
      append: async (content) => void files.set(name, (files.get(name) ?? "") + content),
    };
  }
}

// Attenuation: expose only reading. The wrapper never leaks the writable object.
export function readOnly(dir: Directory): ReadOnlyDirectory {
  return Object.freeze({
    list: () => dir.list(),
    open: async (name: string): Promise<ReadableFile> => {
      const file = await dir.open(name);
      return Object.freeze({ name: file.name, read: () => file.read() });
    },
  });
}

// Revocation: a caretaker forwards calls until its owner revokes it.
export function revocable(dir: ReadOnlyDirectory): { capability: ReadOnlyDirectory; revoke: () => void } {
  let target: ReadOnlyDirectory | null = dir;
  const live = (): ReadOnlyDirectory => {
    if (!target) throw new Error("Capability revoked");
    return target;
  };
  return {
    capability: Object.freeze({
      list: () => live().list(),
      open: (name: string) => live().open(name),
    }),
    revoke: () => {
      target = null;
    },
  };
}
```

अब घटक। print सर्विस अपनी billing capability रखती है और रिपोर्ट गंतव्य को एक capability के रूप में प्राप्त करती है, कभी एक path के रूप में नहीं। plugin केवल वह प्राप्त करता है जो उसे चाहिए।

```typescript
interface PrintJob {
  jobId: string;
  pages: number;
  reportTo?: WritableFile; // the requester's capability, not a path string
}

export class PrintService {
  constructor(private readonly billingLog: WritableFile) {}

  async print(job: PrintJob): Promise<void> {
    // ...send pages to the printer
    await this.billingLog.append(`${new Date().toISOString()} ${job.jobId} ${job.pages}\n`);
    await job.reportTo?.write(`Job ${job.jobId} printed ${job.pages} pages\n`);
  }
}

export class ReportRendererPlugin {
  constructor(private readonly reports: ReadOnlyDirectory) {}

  async renderIndex(): Promise<string> {
    const names = await this.reports.list();
    return names.map((n) => `<li>${n}</li>`).join("");
  }
}

// Composition root: the only place that holds broad authority.
const billingDir = new InMemoryDirectory();
const reportsDir = new InMemoryDirectory();
const userHome = new InMemoryDirectory();

const printer = new PrintService(await billingDir.open("usage.log"));
const { capability: pluginView, revoke: revokePlugin } = revocable(readOnly(reportsDir));
const plugin = new ReportRendererPlugin(pluginView);

// A user can only pass a capability they hold, such as a file in their own home directory.
await printer.print({ jobId: "job-311", pages: 12, reportTo: await userHome.open("job-311.txt") });

console.log(await plugin.renderIndex());
revokePlugin(); // the plugin is being uninstalled
await plugin.renderIndex().catch((e: Error) => console.warn(e.message)); // "Capability revoked"
```

billing directory किसी भी उपयोगकर्ता अनुरोध से पहुँच योग्य नहीं, इसलिए कोई अनुरोध उसे नामित नहीं कर सकता। निजी class fields (`#files`) और जमे wrappers धारकों को एक क्षीणक के इर्द-गिर्द अंदर के object तक पहुँचने से रोकते हैं। हालाँकि, गारंटी केवल भाषा सीमा जितनी मज़बूत है: उसी Node.js प्रक्रिया में कोई भी module अभी भी `fs` module `import` कर सकता है और इस सबको दरकिनार कर सकता है। उस परिवेशी प्राधिकार को हटाने के लिए Hardened JavaScript (SES और इसकी `Compartment` API), WASI के साथ WebAssembly, या प्रक्रिया अलगाव की ज़रूरत है।

## कब उपयोग करें

- आप अविश्वसनीय या अर्ध-विश्वसनीय कोड (plugins, extensions, third-party निर्भरताएँ, उपयोगकर्ता scripts) चलाते हैं और इसे ठीक वे संसाधन देना चाहते हैं जो इसे चाहिए।
- एक सर्विस अपने प्राधिकार के साथ कॉलरों की ओर से कार्य करती है, और confused deputy हमले एक जोखिम हैं (server-side request forgery, विशेषाधिकार प्राप्त स्थानों में path traversal)।
- उपयोगकर्ताओं को एक विशिष्ट object तक पहुँच आसानी से प्रत्यायोजित करनी है, जैसे share links, pre-signed upload URLs, या file descriptor passing के साथ।
- आप एक operating system, runtime, या sandbox डिज़ाइन करते हैं, जहाँ capabilities एक छोटा, विश्लेषण योग्य सुरक्षा kernel देती हैं।
- आप least privilege को कोड संरचना में व्यक्त करना चाहते हैं, ताकि एक constructor के parameters ठीक प्रलेखित करें कि एक घटक क्या प्रभावित कर सकता है।

## कब उपयोग न करें

- administrators को एक केंद्रीय सूची से “इस संसाधन तक कौन पहुँच सकता है?” का उत्तर देना है, और अनुपालन इसकी माँग करता है। capabilities उस प्रश्न को कठिन बनाती हैं; [रोल-आधारित एक्सेस कंट्रोल](../रोल-आधारित-एक्सेस-कंट्रोल/) या [रिलेशनशिप-आधारित एक्सेस कंट्रोल](../रिलेशनशिप-आधारित-एक्सेस-कंट्रोल/) उपयोग करें, संभवतः उनके निर्णयों से capabilities बनाते हुए।
- आपका platform जाली बनाने या परिवेशी पहुँच को नहीं रोक सकता (कोई भी कोड कोई भी file या socket खोल सकता है)। ऐसे वातावरण में capability अनुशासन एक उपयोगी परंपरा है, एक लागू सीमा नहीं।
- आपको एक network के पार एक bearer token की हर प्रति का तत्काल, गारंटीकृत निरस्तीकरण चाहिए, और आप अप्रत्यक्षता नहीं जोड़ सकते। लीक capabilities समाप्त होने तक वैध रहती हैं।
- पहुँच नियम उपयोग समय पर संदर्भ (दिन का समय, device स्थिति) पर भारी रूप से निर्भर हैं। [एट्रिब्यूट-आधारित एक्सेस कंट्रोल](../एट्रिब्यूट-आधारित-एक्सेस-कंट्रोल/) प्रति अनुरोध उसका मूल्यांकन करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| नामकरण को प्राधिकार से बाँधकर confused deputy समस्याएँ समाप्त करता है | हर reference ट्रैक किए बिना “X तक कौन पहुँच सकता है?” का उत्तर देना कठिन है |
| न्यूनतम विशेषाधिकार कोड संरचना और constructor parameters से निकलता है | एक platform चाहिए जो जाली बनाना रोके और परिवेशी प्राधिकार हटाए |
| प्रत्यायोजन आसान है: reference पास करें, या एक क्षीण wrapper | निरस्तीकरण को जान-बूझकर अप्रत्यक्षता (caretakers, समाप्ति) चाहिए |
| अच्छी तरह जुड़ता है: अविश्वसनीय घटक ठीक वही पाते हैं जो उन्हें दिया जाता है | लीक network capabilities (tokens, URLs) उन्हें रखने वाले किसी के द्वारा भी उपयोग योग्य हैं |
| operating systems और runtimes में छोटा, विश्लेषण योग्य भरोसेमंद आधार | कई टीमों के लिए अपरिचित, और मौजूदा APIs परिवेशी पहुँच मानती हैं |

केंद्रीय तनाव विकेंद्रीकृत प्रत्यायोजन और केंद्रीकृत निरीक्षण के बीच है। capabilities घटकों और उपयोगकर्ताओं के लिए ठीक वह साझा करना आसान और सुरक्षित बनाती हैं जो वे चाहते हैं, बिना किसी administrator के, और वही स्वतंत्रता का मतलब है कि कोई केंद्रीय table सूचीबद्ध नहीं करती कि किसके पास क्या है। जिन सिस्टमों को दोनों चाहिए वे आमतौर पर उन्हें परतों में रखते हैं: एक केंद्रीय policy (roles, संबंध) तय करती है कि कौन एक capability पा सकता है, और capabilities उस निर्णय को उपयोग के बिंदु तक ले जाती हैं, छोटे जीवनकाल और निरस्तीकरण के लिए caretakers के साथ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **network capabilities को entropy या signatures चाहिए।** अपारदर्शी tokens के लिए कम से कम 128 bits की यादृच्छिकता उपयोग करें, या capabilities को एक समाप्ति और सटीक अधिकारों के साथ हस्ताक्षरित करें (जैसा एक [वैले की](../वैले-की/) में हस्ताक्षरित URLs करते हैं)। कभी क्रमिक पहचानकर्ता उपयोग न करें।
- **URLs के ज़रिए लापरवाही से लीक न करें।** capability URLs logs, browser इतिहास, और `Referer` headers में पहुँचते हैं। जीवनकाल छोटे रखें और एक प्रतिबंधात्मक referrer policy सेट करें।
- **capabilities पास करें, नाम नहीं।** APIs जो एक path string स्वीकार करती हैं और इसे सर्विस के अपने प्राधिकार से खोलती हैं confused deputy को फिर से बनाती हैं। इसके बजाय एक खुला handle, एक सीमित client, या एक token स्वीकार करें।
- **सीमा पर क्षीण करें।** अविश्वसनीय कोड को केवल-पढ़ने, एकल-directory, दर-सीमित, या समय-सीमित दृश्य दें, [प्रॉक्सी](../प्रॉक्सी/) objects के रूप में बने जो अंतर्निहित object उजागर नहीं करते।
- **निरस्तीकरण की पहले से योजना बनाएँ** caretakers या समाप्ति के साथ; इसे बाद में कच्चे references में नहीं जोड़ा जा सकता।
- **platform के प्रवर्तन का उपयोग करें।** Node.js में, object references एक परंपरा हैं, क्योंकि कोई भी module `fs` import कर सकता है। वास्तविक सीमाएँ Hardened JavaScript compartments, WASI, पास किए file descriptors वाली अलग प्रक्रियाओं, या एक [सैंडबॉक्स](../सैंडबॉक्स/) से आती हैं।
- **प्राधिकार परखें, केवल व्यवहार नहीं।** tests में assert करें कि एक केवल-पढ़ने दृश्य के साथ बनाए एक घटक में लिखने वाला कोई method नहीं, और कि रद्द caretakers throw करते हैं।

## ज्ञात उपयोग

- यूनिक्स file descriptors capabilities हैं: एक बार खुलने पर, एक descriptor Unix domain sockets (`SCM_RIGHTS`) पर प्रक्रियाओं के बीच पास किया और बिना आगे की path जाँचों के उपयोग किया जा सकता है।
- कैप्सिकम, FreeBSD में, applications को sandbox करने के लिए capability मोड और file descriptors पर सूक्ष्म अधिकार जोड़ता है।
- एसईएल4 microkernel और KeyKOS और EROS सिस्टम सारी पहुँच capabilities के ज़रिए नियंत्रित करते हैं।
- फ़्यूशिया का Zircon kernel kernel objects तक सारी पहुँच को अधिकारों वाले handles के रूप में प्रस्तुत करता है जिन्हें दोहराए जाने पर घटाया जा सकता है।
- वेबअसेंबली System Interface (WASI) modules को केवल वे directories और sockets देता है जो host उनके लिए पहले से खोलता है।
- हार्डन्ड JavaScript (SES) और E programming भाषा object-capability मॉडल को programming भाषाओं पर लागू करते हैं।
- अमेज़न S3 में pre-signed URLs और Azure Storage में shared access signatures एकल objects के लिए network capabilities हैं।

## संबंधित पैटर्न

- [न्यूनतम विशेषाधिकार का सिद्धांत](../न्यूनतम-विशेषाधिकार-का-सिद्धांत/): capabilities निर्माण से least privilege को डिफ़ॉल्ट बनाती हैं।
- [वैले की](../वैले-की/): एक हस्ताक्षरित, सीमित, समाप्त होने वाला URL एक storage object के लिए एक network capability है।
- [सैंडबॉक्स](../सैंडबॉक्स/): वह अलगाव जो परिवेशी प्राधिकार हटाता है ताकि capabilities संसाधनों तक एकमात्र पथ बन जाएँ।
- [एक्सेस टोकन](../एक्सेस-टोकन/): एक सीमित bearer token एक API के लिए एक capability है; वही लीक और निरस्तीकरण चिंताएँ लागू होती हैं।
- [प्रॉक्सी](../प्रॉक्सी/): क्षीणक और caretakers सुरक्षा proxies हैं।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): constructors के ज़रिए सहयोगियों को पास करना डिज़ाइन पर लागू object-capability endowment नियम है।
- [डेलिगेटेड ऑथराइज़ेशन](../डेलिगेटेड-ऑथराइज़ेशन/): OAuth अनुदान एक उपयोगकर्ता के प्राधिकार से capability-जैसे tokens बनाते हैं।
- [रिलेशनशिप-आधारित एक्सेस कंट्रोल](../रिलेशनशिप-आधारित-एक्सेस-कंट्रोल/): सूची-आधारित विकल्प; प्राधिकार ले जाए जाने के बजाय केंद्रीय रूप से देखा जाता है।

## संदर्भ और आगे पढ़ने के लिए

- Jack B. Dennis और Earl C. Van Horn, “Programming Semantics for Multiprogrammed Computations”, *Communications of the ACM*, खंड 9, अंक 3, 1966। <https://doi.org/10.1145/365230.365252>
- Norm Hardy, “The Confused Deputy (or why capabilities might have been invented)”, *ACM SIGOPS Operating Systems Review*, खंड 22, अंक 4, 1988। <https://doi.org/10.1145/54289.871709>
- Mark S. Miller, “Robust Composition: Towards a Unified Approach to Access Control and Concurrency Control”, PhD शोध प्रबंध, Johns Hopkins University, 2006। <http://www.erights.org/talks/thesis/>
- Mark S. Miller, Ka-Ping Yee, और Jonathan Shapiro, “Capability Myths Demolished”, Technical Report SRL2003-02, Johns Hopkins University Systems Research Laboratory, 2003।
- Robert N. M. Watson, Jonathan Anderson, Ben Laurie, और Kris Kennaway, “Capsicum: Practical Capabilities for UNIX”, 19th USENIX Security Symposium, 2010। <https://www.usenix.org/legacy/event/sec10/tech/full_papers/Watson.pdf>
- Henry M. Levy, *Capability-Based Computer Systems*, Digital Press, 1984।
- Fuchsia दस्तावेज़ीकरण, “Handles”। <https://fuchsia.dev/fuchsia-src/concepts/kernel/handles>
- WebAssembly System Interface। <https://wasi.dev/>
- Wikipedia, “Capability-based security”। <https://en.wikipedia.org/wiki/Capability-based_security>
